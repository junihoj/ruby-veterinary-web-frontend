import { http, HttpResponse } from "msw";
import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";

import { documentDownloadHandler } from "@/features/clinic-content/server";
import {
  clinicShellFromApi,
  formatAddress,
  getClinicShellData,
  getServices,
} from "@/features/clinic-content/server";
import type {
  ClinicContact,
  ClinicHours,
} from "@/features/clinic-content/api/types";

import { server } from "../msw/server";

const API_BASE = "http://localhost:3000/api/v1";

const CONTACT: ClinicContact = {
  name: "Ruby Veterinary Clinic",
  address: {
    line1: "1 Ruby Lane",
    line2: null,
    city: "London",
    region: null,
    postalCode: "SW1A 1AA",
    country: "GB",
  },
  mainPhone: "+442071234567",
  emergencyPhone: "+442071234568",
  email: "hello@example.test",
  whatsappDisplay: null,
  mapUrl: "https://maps.example.test",
  socialLinks: {},
};

const HOURS: ClinicHours = {
  timezone: "Europe/London",
  openNow: true,
  standard: [
    { weekday: 1, opensAt: "09:00:00", closesAt: "18:00:00", closed: false },
    { weekday: 2, opensAt: "09:00:00", closesAt: "18:00:00", closed: false },
    { weekday: 3, opensAt: "09:00:00", closesAt: "18:00:00", closed: false },
    { weekday: 4, opensAt: "09:00:00", closesAt: "18:00:00", closed: false },
    { weekday: 5, opensAt: "09:00:00", closesAt: "18:00:00", closed: false },
    { weekday: 6, opensAt: "09:00:00", closesAt: "13:00:00", closed: false },
    { weekday: 0, opensAt: null, closesAt: null, closed: true },
  ],
  holidays: [],
  exceptions: [],
  effectiveToday: {
    date: "2026-12-21",
    opensAt: "09:00:00",
    closesAt: "18:00:00",
    closed: false,
    source: "standard",
  },
  upcomingExceptions: [],
};

describe("clinic content shell mapping", () => {
  it("maps API contact and hours into shell data", () => {
    const now = new Date("2026-12-21T10:00:00Z");
    const shell = clinicShellFromApi(CONTACT, HOURS, now);
    expect(shell.name).toBe("Ruby Veterinary Clinic");
    expect(shell.phone).toBe("+442071234568");
    expect(shell.phoneHref).toBe("tel:+442071234568");
    expect(shell.mainPhone).toBe("+442071234567");
    expect(shell.address).toBe("1 Ruby Lane, London, SW1A 1AA, GB");
    expect(shell.hoursStatus).toEqual({
      open: true,
      label: "Open now",
      detail: "closes 18:00",
    });
    expect(shell.hoursRows).toHaveLength(7);
    expect(shell.hoursSummary).toContain("Mon-Fri 09:00-18:00");
    expect(shell.hoursSummary).toContain("Emergency line 24/7");
  });

  it("formats address parts while dropping empty values", () => {
    expect(formatAddress(CONTACT.address)).toBe(
      "1 Ruby Lane, London, SW1A 1AA, GB",
    );
  });

  it("falls back to static shell data when the API is unavailable", async () => {
    server.use(
      http.get(`${API_BASE}/clinic/contact`, () => HttpResponse.error()),
      http.get(`${API_BASE}/clinic/hours`, () => HttpResponse.error()),
    );
    const shell = await getClinicShellData();
    expect(shell.name).toBe("Ruby Veterinary Clinic");
    expect(shell.phone).toBeTruthy();
    expect(shell.address).toContain("Ruby Lane");
    expect(shell.hoursRows).toHaveLength(7);
  });
});

describe("clinic content public loaders", () => {
  it("follows pagination for services", async () => {
    const requests: string[] = [];
    server.use(
      http.get(`${API_BASE}/services`, ({ request }) => {
        requests.push(request.url);
        const cursor = new URL(request.url).searchParams.get("cursor");
        const data = [
          {
            id: cursor
              ? "svc_00000000-0000-4000-8000-000000000002"
              : "svc_00000000-0000-4000-8000-000000000001",
            name: cursor ? "Dental" : "Consultation",
            slug: cursor ? "dental" : "consultation",
            summary: "Summary",
            baselinePrice: "45",
            currency: "GBP",
            category: "consultation",
            featured: false,
          },
        ];
        return HttpResponse.json({
          data,
          meta: {
            pagination: {
              limit: 100,
              cursor: cursor ? null : "svc_00000000-0000-4000-8000-000000000001",
              hasMore: !cursor,
            },
          },
        });
      }),
    );
    const services = await getServices();
    expect(services.map((service) => service.slug)).toEqual([
      "consultation",
      "dental",
    ]);
    expect(requests).toHaveLength(2);
    expect(requests[1]).toContain("cursor=");
  });

  it("document download handler redirects to the signed storage URL", async () => {
    server.use(
      http.get(`${API_BASE}/documents/doc_1`, () =>
        HttpResponse.json({
          data: {
            downloadUrl: "https://storage.example.test/signed/doc.pdf",
            expiresAt: "2026-12-22T12:00:00.000Z",
          },
          meta: { requestId: "upstream" },
        }),
      ),
    );
    const response = await documentDownloadHandler(
      new NextRequest("http://localhost:3001/api/documents/doc_1/download"),
      { params: Promise.resolve({ id: "doc_1" }) },
    );
    expect(response.status).toBe(302);
    expect(response.headers.get("location")).toBe(
      "https://storage.example.test/signed/doc.pdf",
    );
    expect(response.headers.get("cache-control")).toBe("no-store");
  });

  it("document download handler maps missing documents to 404", async () => {
    server.use(
      http.get(`${API_BASE}/documents/missing`, () =>
        HttpResponse.json(
          {
            error: {
              code: "RESOURCE_NOT_FOUND",
              message: "Document not found.",
              requestId: "upstream",
            },
          },
          { status: 404 },
        ),
      ),
    );
    const response = await documentDownloadHandler(
      new NextRequest("http://localhost:3001/api/documents/missing/download"),
      { params: Promise.resolve({ id: "missing" }) },
    );
    expect(response.status).toBe(404);
    const body = (await response.json()) as { error?: { code?: string } };
    expect(body.error?.code).toBe("RESOURCE_NOT_FOUND");
  });
});
