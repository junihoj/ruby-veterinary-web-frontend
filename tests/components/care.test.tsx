// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import type { AnchorHTMLAttributes, ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  AppointmentRequestForm,
  IntakeStepper,
  IntakeStatusView,
} from "@/features/care";
import { INTAKE_DRAFT_KEY } from "@/features/care/hooks/use-intake-draft";

import { server } from "../msw/server";

vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    onClick,
    ...rest
  }: {
    href: string;
    children: ReactNode;
    onClick?: AnchorHTMLAttributes<HTMLAnchorElement>["onClick"];
  } & Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href" | "onClick">) => (
    <a
      href={href}
      onClick={(event) => {
        event.preventDefault();
        onClick?.(event);
      }}
      {...rest}
    >
      {children}
    </a>
  ),
}));

if (typeof globalThis.ResizeObserver === "undefined") {
  class ResizeObserverStub {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  globalThis.ResizeObserver =
    ResizeObserverStub as unknown as typeof ResizeObserver;
}

const PHONE = "+442071234568";
const PHONE_HREF = "tel:+442071234568";
const STORAGE_ORIGIN = "http://localhost:8333";
const INTAKE_ID = "int_00000000-0000-4000-8000-000000000001";
const UPLOAD_ID = "upl_00000000-0000-4000-8000-000000000002";
const APPOINTMENT_ID = "apt_00000000-0000-4000-8000-000000000003";
const meta = { requestId: "msw" };

function withQueryClient(ui: ReactNode) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>{ui}</QueryClientProvider>,
  );
}

function stubSession(signedIn: boolean) {
  server.use(
    http.get("*/api/auth/session", () =>
      HttpResponse.json({
        data: signedIn
          ? {
              authenticated: true,
              user: {
                id: "user-1",
                email: "owner@example.test",
                displayName: "Sam Owner",
                kind: "client",
                roles: ["client"],
                permissions: [],
                emailVerified: true,
              },
            }
          : { authenticated: false, user: null },
        meta,
      }),
    ),
  );
}

class FakeUploadXHR {
  static instances: FakeUploadXHR[] = [];
  method = "";
  url = "";
  headers: Record<string, string> = {};
  withCredentials = true;
  timeout = 0;
  status = 0;
  body: unknown;
  upload: { onprogress: ((event: ProgressEvent) => void) | null } = {
    onprogress: null,
  };
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  ontimeout: (() => void) | null = null;
  onabort: (() => void) | null = null;

  open(method: string, url: string): void {
    this.method = method;
    this.url = url;
  }

  setRequestHeader(name: string, value: string): void {
    this.headers[name] = value;
  }

  send(body: unknown): void {
    this.body = body;
    FakeUploadXHR.instances.push(this);
  }

  abort(): void {
    this.onabort?.();
  }
}

function stubSign() {
  server.use(
    http.post("*/api/uploads/sign", () =>
      HttpResponse.json({
        data: {
          uploadId: UPLOAD_ID,
          objectKey: "uploads/history/records",
          uploadUrl: `${STORAGE_ORIGIN}/ruby-veterinary/uploads/history/records?sig=1`,
          method: "PUT",
          headers: { "Content-Type": "application/pdf" },
          expiresAt: new Date(Date.now() + 60_000).toISOString(),
        },
        meta,
      }),
    ),
  );
}

function stubIntakeSubmit(onSubmit?: (body: unknown, key: string | null) => void) {
  server.use(
    http.post("*/api/clients/intake", async ({ request }) => {
      const body = (await request.json()) as unknown;
      onSubmit?.(body, request.headers.get("idempotency-key"));
      return HttpResponse.json(
        {
          data: { intakeSubmissionId: INTAKE_ID, status: "received" },
          meta,
        },
        { status: 201 },
      );
    }),
  );
}

async function fillDetails(
  user: ReturnType<typeof userEvent.setup>,
  overrides: { email?: string; name?: string } = {},
) {
  await user.type(
    screen.getByLabelText("Your full name (required)"),
    overrides.name ?? "Sam Owner",
  );
  await user.type(screen.getByLabelText("Phone (required)"), "+2348012345678");
  await user.type(
    screen.getByLabelText("Email (required)"),
    overrides.email ?? "owner@example.test",
  );
}

beforeEach(() => {
  FakeUploadXHR.instances = [];
  window.sessionStorage.clear();
  vi.stubGlobal("XMLHttpRequest", FakeUploadXHR);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  window.sessionStorage.clear();
});

describe("AppointmentRequestForm", () => {
  it("keeps emergency call info visible and confirms a request without claiming a booking", async () => {
    const user = userEvent.setup({ delay: null });
    let submittedBody: unknown;
    let submittedKey: string | null = null;
    server.use(
      http.post("*/api/appointment-requests", async ({ request }) => {
        submittedBody = await request.json();
        submittedKey = request.headers.get("idempotency-key");
        return HttpResponse.json(
          {
            data: { appointmentRequestId: APPOINTMENT_ID, status: "received" },
            meta,
          },
          { status: 201 },
        );
      }),
    );
    withQueryClient(
      <AppointmentRequestForm phone={PHONE} phoneHref={PHONE_HREF} />,
    );

    expect(screen.getByText(/Is this an emergency/i)).toBeInTheDocument();
    expect(
      screen.getAllByRole("link", { name: /\+442071234568/ })[0],
    ).toHaveAttribute("href", PHONE_HREF);

    await user.click(screen.getByRole("button", { name: "Send request" }));
    expect(await screen.findByText("Enter your full name.")).toBeInTheDocument();

    await user.type(
      screen.getByLabelText("Your full name (required)"),
      "Sam Owner",
    );
    await user.type(screen.getByLabelText("Phone (required)"), "+2348012345678");
    await user.type(
      screen.getByLabelText("Email (required)"),
      "owner@example.test",
    );
    await user.type(
      screen.getByLabelText("Your pet's name (required)"),
      "Biscuit",
    );
    await user.type(
      screen.getByLabelText("How can we help? (required)"),
      "Biscuit has been limping.",
    );
    await user.click(
      screen.getByRole("checkbox", { name: /I agree that the clinic/i }),
    );
    await user.click(screen.getByRole("button", { name: "Send request" }));

    expect(
      await screen.findByRole("heading", { name: "Request received" }),
    ).toBeInTheDocument();
    expect(screen.getByText(APPOINTMENT_ID)).toBeInTheDocument();
    expect(screen.getByText(/not a confirmed booking/i)).toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: /Check intake status/i }),
    ).not.toBeInTheDocument();
    expect(submittedBody).not.toHaveProperty("consent");
    expect(submittedKey).toBeTruthy();
  });

  it("reuses the idempotency key for identical retries and rotates it after edits", async () => {
    const user = userEvent.setup({ delay: null });
    const keys: Array<string | null> = [];
    let calls = 0;
    server.use(
      http.post("*/api/appointment-requests", ({ request }) => {
        keys.push(request.headers.get("idempotency-key"));
        calls += 1;
        if (calls <= 2) {
          return HttpResponse.json(
            {
              error: {
                code: "UPSTREAM_UNAVAILABLE",
                message: "The clinic service is temporarily unavailable.",
                requestId: "upstream",
              },
            },
            { status: 503 },
          );
        }
        return HttpResponse.json(
          {
            data: { appointmentRequestId: APPOINTMENT_ID, status: "received" },
            meta,
          },
          { status: 201 },
        );
      }),
    );
    withQueryClient(
      <AppointmentRequestForm phone={PHONE} phoneHref={PHONE_HREF} />,
    );
    await user.type(
      screen.getByLabelText("Your full name (required)"),
      "Sam Owner",
    );
    await user.type(screen.getByLabelText("Phone (required)"), "+2348012345678");
    await user.type(
      screen.getByLabelText("Email (required)"),
      "owner@example.test",
    );
    await user.type(
      screen.getByLabelText("Your pet's name (required)"),
      "Biscuit",
    );
    await user.type(
      screen.getByLabelText("How can we help? (required)"),
      "Limping since yesterday.",
    );
    await user.click(
      screen.getByRole("checkbox", { name: /I agree that the clinic/i }),
    );

    await user.click(screen.getByRole("button", { name: "Send request" }));
    await screen.findByRole("alert");
    await user.click(screen.getByRole("button", { name: "Send request" }));
    await waitFor(() => expect(keys).toHaveLength(2));
    expect(keys[1]).toBe(keys[0]);

    const reason = screen.getByLabelText("How can we help? (required)");
    await user.clear(reason);
    await user.type(reason, "Limping and not eating.");
    await user.click(screen.getByRole("button", { name: "Send request" }));
    await waitFor(() => expect(keys).toHaveLength(3));
    expect(keys[2]).not.toBe(keys[0]);
  });
});

describe("IntakeStepper", () => {
  it("shows a sign-in prompt instead of a file input when signed out and saves a one-time draft", async () => {
    const user = userEvent.setup({ delay: null });
    stubSession(false);
    withQueryClient(<IntakeStepper phone={PHONE} phoneHref={PHONE_HREF} />);

    await fillDetails(user);
    await user.click(
      screen.getByRole("button", { name: "Continue to medical history" }),
    );
    expect(
      await screen.findByRole("heading", { name: "Medical history" }),
    ).toBeInTheDocument();
    expect(
      await screen.findByText("Sign in to attach medical history"),
    ).toBeInTheDocument();
    expect(
      screen.queryByLabelText("Medical history files"),
    ).not.toBeInTheDocument();

    const signInLink = screen.getByRole("link", {
      name: "Sign in to upload files",
    });
    expect(signInLink).toHaveAttribute(
      "href",
      "/login?returnTo=%2Fintake",
    );
    await user.click(signInLink);
    const stored = window.sessionStorage.getItem(INTAKE_DRAFT_KEY);
    expect(stored).toContain("Sam Owner");
    expect(JSON.parse(stored ?? "{}")).toMatchObject({
      step: 2,
      details: { contactEmail: "owner@example.test" },
    });
  });

  it("allows an anonymous intake without files and does not show a status link", async () => {
    const user = userEvent.setup({ delay: null });
    stubSession(false);
    let submittedBody: Record<string, unknown> | null = null;
    stubIntakeSubmit((body) => {
      submittedBody = body as Record<string, unknown>;
    });
    withQueryClient(<IntakeStepper phone={PHONE} phoneHref={PHONE_HREF} />);

    await fillDetails(user);
    await user.click(
      screen.getByRole("button", { name: "Continue to medical history" }),
    );
    await screen.findByText("Sign in to attach medical history");
    await user.click(
      screen.getByRole("button", { name: "Continue to review" }),
    );

    expect(
      await screen.findByRole("heading", { name: "Review" }),
    ).toBeInTheDocument();
    await user.click(
      screen.getByRole("checkbox", { name: /I agree that the clinic/i }),
    );
    await user.click(screen.getByRole("button", { name: "Send intake" }));

    expect(
      await screen.findByRole("heading", { name: "Intake received" }),
    ).toBeInTheDocument();
    expect(screen.getByText(INTAKE_ID)).toBeInTheDocument();
    expect(screen.getByText(/submitted without signing in/i)).toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: "Check intake status" }),
    ).not.toBeInTheDocument();
    expect(submittedBody).not.toHaveProperty("historyUploadIds");
    expect(submittedBody).toMatchObject({
      contactName: "Sam Owner",
      contactEmail: "owner@example.test",
      existingClient: false,
    });
  });

  it("restores a draft after hydration and clears it from sessionStorage", async () => {
    stubSession(true);
    window.sessionStorage.setItem(
      INTAKE_DRAFT_KEY,
      JSON.stringify({
        details: {
          contactName: "Restored Owner",
          contactPhone: "+2348012345678",
          contactEmail: "restored@example.test",
          addressLine1: "",
          addressLine2: "",
          city: "",
          postalCode: "",
          country: "",
          existingClient: false,
        },
        notes: "Restored notes",
        step: 2,
      }),
    );
    withQueryClient(<IntakeStepper phone={PHONE} phoneHref={PHONE_HREF} />);
    expect(
      await screen.findByRole("heading", { name: "Medical history" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/restored the details you entered/i),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Medical history notes (optional)")).toHaveValue(
      "Restored notes",
    );
    await waitFor(() =>
      expect(window.sessionStorage.getItem(INTAKE_DRAFT_KEY)).toBeNull(),
    );
  });

  it("signs, uploads to storage, includes ready ids in review payload, and links to status when signed in", async () => {
    const user = userEvent.setup({ delay: null });
    stubSession(true);
    let signBody: Record<string, unknown> | null = null;
    server.use(
      http.post("*/api/uploads/sign", async ({ request }) => {
        signBody = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json({
          data: {
            uploadId: UPLOAD_ID,
            objectKey: "uploads/history/records",
            uploadUrl: `${STORAGE_ORIGIN}/ruby-veterinary/uploads/history/records?sig=1`,
            method: "PUT",
            headers: { "Content-Type": "application/pdf" },
            expiresAt: new Date(Date.now() + 60_000).toISOString(),
          },
          meta,
        });
      }),
    );
    let submittedBody: Record<string, unknown> | null = null;
    stubIntakeSubmit((body) => {
      submittedBody = body as Record<string, unknown>;
    });

    withQueryClient(<IntakeStepper phone={PHONE} phoneHref={PHONE_HREF} />);
    await fillDetails(user);
    await user.click(
      screen.getByRole("button", { name: "Continue to medical history" }),
    );
    const fileInput = await screen.findByLabelText("Medical history files");
    await user.type(
      screen.getByLabelText("Medical history notes (optional)"),
      "Biscuit is our dog.",
    );

    const file = new File(["%PDF-1.4 test"], "records.pdf", {
      type: "application/pdf",
    });
    await user.upload(fileInput, file);
    await waitFor(() => expect(FakeUploadXHR.instances).toHaveLength(1));
    const xhr = FakeUploadXHR.instances[0];
    expect(xhr?.method).toBe("PUT");
    expect(xhr?.withCredentials).toBe(false);
    expect(xhr?.headers).toEqual({ "Content-Type": "application/pdf" });
    await act(async () => {
      xhr?.upload.onprogress?.({
        lengthComputable: true,
        loaded: 50,
        total: 100,
      } as ProgressEvent);
    });
    expect(
      screen.getByText("Uploading records.pdf, 50 percent"),
    ).toBeInTheDocument();
    if (xhr) xhr.status = 200;
    await act(async () => {
      xhr?.onload?.();
    });

    expect(
      await screen.findByText("1 file uploaded"),
    ).toBeInTheDocument();
    expect(screen.getByText("Uploaded")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /^view$/i }),
    ).not.toBeInTheDocument();
    expect(signBody).toEqual({
      purpose: "medical_history",
      filename: "records.pdf",
      mimeType: "application/pdf",
      byteSize: file.size,
    });
    expect(
      screen.queryByRole("button", { name: "Continue to review" }),
    ).toBeEnabled();
    expect(window.sessionStorage.getItem(INTAKE_DRAFT_KEY)).toBeNull();

    await user.click(
      screen.getByRole("button", { name: "Continue to review" }),
    );
    expect(
      await screen.findByRole("heading", { name: "Review" }),
    ).toBeInTheDocument();
    expect(screen.getByText("records.pdf")).toBeInTheDocument();
    await user.click(
      screen.getByRole("checkbox", { name: /I agree that the clinic/i }),
    );
    await user.click(screen.getByRole("button", { name: "Send intake" }));

    expect(
      await screen.findByRole("heading", { name: "Intake received" }),
    ).toBeInTheDocument();
    expect(submittedBody).toMatchObject({
      historyUploadIds: [UPLOAD_ID],
      notes: "Biscuit is our dog.",
    });
    expect(
      screen.getByRole("link", { name: "Check intake status" }),
    ).toHaveAttribute(
      "href",
      `/intake/status?id=${encodeURIComponent(INTAKE_ID)}`,
    );
  });

  it("excludes failed uploads from the submission payload and offers retry/remove", async () => {
    const user = userEvent.setup({ delay: null });
    stubSession(true);
    stubSign();
    let submittedBody: Record<string, unknown> | null = null;
    stubIntakeSubmit((body) => {
      submittedBody = body as Record<string, unknown>;
    });
    withQueryClient(<IntakeStepper phone={PHONE} phoneHref={PHONE_HREF} />);
    await fillDetails(user);
    await user.click(
      screen.getByRole("button", { name: "Continue to medical history" }),
    );
    const fileInput = await screen.findByLabelText("Medical history files");
    await user.upload(
      fileInput,
      new File(["%PDF-1.4 test"], "records.pdf", {
        type: "application/pdf",
      }),
    );
    await waitFor(() => expect(FakeUploadXHR.instances).toHaveLength(1));
    const xhr = FakeUploadXHR.instances[0];
    if (xhr) xhr.status = 500;
    await act(async () => {
      xhr?.onload?.();
    });
    expect(
      await screen.findByRole("button", { name: /Retry upload of records.pdf/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Remove records.pdf/i }),
    ).toBeInTheDocument();

    await user.click(
      screen.getByRole("button", { name: "Continue to review" }),
    );
    await screen.findByRole("heading", { name: "Review" });
    expect(screen.getByText("No files attached.")).toBeInTheDocument();
    await user.click(
      screen.getByRole("checkbox", { name: /I agree that the clinic/i }),
    );
    await user.click(screen.getByRole("button", { name: "Send intake" }));
    await screen.findByRole("heading", { name: "Intake received" });
    expect(submittedBody).not.toHaveProperty("historyUploadIds");
  });

  it("rejects unsupported files before signing", async () => {
    const user = userEvent.setup({ delay: null });
    stubSession(true);
    let signCalled = false;
    server.use(
      http.post("*/api/uploads/sign", () => {
        signCalled = true;
        return HttpResponse.json({ data: {} });
      }),
    );
    withQueryClient(<IntakeStepper phone={PHONE} phoneHref={PHONE_HREF} />);
    await fillDetails(user);
    await user.click(
      screen.getByRole("button", { name: "Continue to medical history" }),
    );
    const fileInput = await screen.findByLabelText("Medical history files");
    fireEvent.change(fileInput, {
      target: {
        files: [new File(["hello"], "notes.txt", { type: "text/plain" })],
      },
    });
    expect(
      await screen.findByText(/notes\.txt is not a PDF or JPEG/i),
    ).toBeInTheDocument();
    expect(signCalled).toBe(false);
  });
});

describe("IntakeStatusView", () => {
  it("explains that appointment status is unavailable without calling the API", async () => {
    const user = userEvent.setup({ delay: null });
    let called = false;
    server.use(
      http.get("*/api/clients/intake/:id/status", () => {
        called = true;
        return HttpResponse.json({ data: { id: INTAKE_ID, status: "received" } });
      }),
    );
    render(<IntakeStatusView phone={PHONE} phoneHref={PHONE_HREF} />);
    expect(screen.queryByLabelText(/email/i)).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Check status" }));
    expect(
      await screen.findByText("Enter your intake reference."),
    ).toBeInTheDocument();

    await user.type(
      screen.getByLabelText("Intake reference"),
      "apt_00000000-0000-4000-8000-000000000001",
    );
    await user.click(screen.getByRole("button", { name: "Check status" }));
    expect(
      await screen.findByText(/Appointment request status isn't available online/i),
    ).toBeInTheDocument();
    const statusPanel = screen.getByRole("status");
    expect(
      within(statusPanel).getByRole("link", { name: /Call/ }),
    ).toHaveAttribute("href", PHONE_HREF);
    expect(called).toBe(false);
  });

  it("renders known, unknown and not-found statuses with phone fallback", async () => {
    const user = userEvent.setup({ delay: null });
    let nextStatus = "received";
    let nextNotFound = false;
    server.use(
      http.get("*/api/clients/intake/:id/status", () =>
        nextNotFound
          ? HttpResponse.json(
              {
                error: {
                  code: "RESOURCE_NOT_FOUND",
                  message: "Intake submission not found.",
                  requestId: "upstream",
                },
              },
              { status: 404 },
            )
          : HttpResponse.json({
              data: { id: INTAKE_ID, status: nextStatus },
              meta,
            }),
      ),
    );
    render(
      <IntakeStatusView
        initialId={INTAKE_ID}
        phone={PHONE}
        phoneHref={PHONE_HREF}
      />,
    );
    expect(screen.getByLabelText("Intake reference")).toHaveValue(INTAKE_ID);
    await user.click(screen.getByRole("button", { name: "Check status" }));
    expect(
      await screen.findByText(/We've got your intake/i),
    ).toBeInTheDocument();
    expect(screen.getByText("Received")).toBeInTheDocument();

    nextStatus = "on_hold";
    await user.click(screen.getByRole("button", { name: "Check status" }));
    expect(
      await screen.findByText(/We can't display this status right now/i),
    ).toBeInTheDocument();
    expect(screen.getByText("Unknown status")).toBeInTheDocument();

    nextNotFound = true;
    await user.click(screen.getByRole("button", { name: "Check status" }));
    expect(await screen.findByText("No intake found")).toBeInTheDocument();
    expect(
      screen.getByText(/couldn't find an intake with that reference in your account/i),
    ).toBeInTheDocument();

    nextNotFound = false;
    nextStatus = "accepted";
    await user.click(screen.getByRole("button", { name: "Check status" }));
    expect(
      await screen.findByRole("link", { name: "View my pets" }),
    ).toHaveAttribute("href", "/account/pets");
  });
});
