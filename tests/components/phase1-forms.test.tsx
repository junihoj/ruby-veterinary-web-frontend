// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { afterEach, describe, expect, it } from "vitest";

import { ServiceCard, StaffCard } from "@/features/clinic-content";
import type {
  ServiceSummary,
  StaffProfile,
} from "@/features/clinic-content";
import { NewsletterForm } from "@/features/publishing";

import { server } from "../msw/server";

afterEach(() => {
  cleanup();
});

function withQueryClient(ui: React.ReactNode) {
  const client = new QueryClient({
    defaultOptions: { mutations: { retry: false }, queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>{ui}</QueryClientProvider>,
  );
}

const SERVICE: ServiceSummary = {
  id: "svc_00000000-0000-4000-8000-000000000001",
  name: "Consultation",
  slug: "consultation",
  summary: "A thorough nose-to-tail health check.",
  baselinePrice: "45",
  currency: "GBP",
  category: "consultation",
  featured: true,
};

const STAFF: StaffProfile = {
  id: "stf_00000000-0000-4000-8000-000000000001",
  slug: "dr-ada-lovelace",
  displayName: "Dr. Ada Lovelace",
  title: "Veterinarian",
  credentials: ["BVetMed"],
  accreditations: ["RCVS"],
  bioMd: "Ada has a special interest in feline medicine.",
  photoUrl: null,
  specialisms: ["feline"],
};

describe("public content cards", () => {
  it("renders a service card with baseline price and detail link", () => {
    render(<ServiceCard service={SERVICE} />);
    expect(screen.getByRole("heading", { name: "Consultation" })).toBeInTheDocument();
    expect(screen.getByText(/From/)).toHaveTextContent("45");
    expect(screen.getByRole("link", { name: /Details/i })).toHaveAttribute(
      "href",
      "/services/consultation",
    );
  });

  it("links a staff card to the slug profile URL", () => {
    render(<StaffCard profile={STAFF} />);
    expect(screen.getByText("Dr. Ada Lovelace")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /View profile/i })).toHaveAttribute(
      "href",
      "/team/dr-ada-lovelace",
    );
  });
});

describe("NewsletterForm", () => {
  it("validates email and shows a neutral success message with phone fallback", async () => {
    const user = userEvent.setup();
    server.use(
      http.post("*/api/newsletter/subscribe", async ({ request }) => {
        const body = (await request.json()) as { email: string; source?: string };
        return HttpResponse.json(
          {
            data: { email: body.email, status: "pending" },
            meta: { requestId: "req-1" },
          },
          { status: 201 },
        );
      }),
    );

    withQueryClient(
      <NewsletterForm
        source="footer"
        phone="+442071234568"
        phoneHref="tel:+442071234568"
      />,
    );

    await user.click(screen.getByRole("button", { name: "Subscribe" }));
    expect(await screen.findByText("Enter your email address.")).toBeInTheDocument();

    await user.type(screen.getByLabelText("Email address"), "owner@example.test");
    await user.click(screen.getByRole("button", { name: "Subscribe" }));

    await waitFor(() =>
      expect(screen.getByRole("status")).toHaveTextContent(
        "Check your inbox to confirm your subscription",
      ),
    );
    expect(screen.getByRole("status")).toHaveTextContent("+442071234568");
  });
});
