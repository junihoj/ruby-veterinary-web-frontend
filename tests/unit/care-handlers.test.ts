import { http, HttpResponse } from "msw";
import { NextRequest } from "next/server";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import {
  buildIntakeSubmissionInput,
  EMPTY_INTAKE_DETAILS,
  intakeSubmissionApiSchema,
  MAX_HISTORY_UPLOAD_BYTES,
  putFileToSignedUrl,
  UploadAbortedError,
  UploadFailedError,
  validateHistoryFile,
  type UploadProgress,
} from "@/features/care";
import {
  intakeStatusHandler,
  intakeSubmissionHandler,
  signUploadHandler,
} from "@/features/care/server";
import { SessionCryptor } from "@/shared/api/server/session-crypto";
import { HttpSessionAuthClient } from "@/shared/api/server/session-auth-client";
import { SessionService } from "@/shared/api/server/session-service";
import { setSessionServiceForTests } from "@/shared/api/server/session-service-instance";
import { MemorySessionStore } from "@/shared/api/server/session-store";

import { makeTokenPair } from "../helpers/tokens";
import { server } from "../msw/server";

const APP_ORIGIN = "http://localhost:3001";
const API_BASE = "http://localhost:3000/api/v1";
const STORAGE_ORIGIN = "http://localhost:8333";
const TEST_KEY =
  "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";
const COOKIE_NAME =
  process.env.NODE_ENV === "production" ? "__Host-rv_session" : "rv_session";
const INTAKE_ID = "int_00000000-0000-4000-8000-000000000001";
const UPLOAD_ID = "upl_00000000-0000-4000-8000-000000000002";

const CLIENT = {
  id: "user-client-1",
  email: "owner@example.test",
  displayName: "Sam Owner",
  kind: "client" as const,
  roles: ["client"],
  emailVerified: true,
};

const VALID_INTAKE = {
  contactName: "Sam Owner",
  contactPhone: "+2348012345678",
  contactEmail: "owner@example.test",
  city: "London",
  country: "GB",
  existingClient: false,
  notes: "Biscuit is our dog.",
  historyUploadIds: [UPLOAD_ID],
};

const SIGN_BODY = {
  purpose: "medical_history",
  filename: "records.pdf",
  mimeType: "application/pdf",
  byteSize: 1024,
};

const SIGN_RESULT = {
  uploadId: UPLOAD_ID,
  objectKey: "uploads/history/abc",
  uploadUrl: `${STORAGE_ORIGIN}/ruby-veterinary/uploads/history/abc?X-Amz-Signature=1`,
  method: "PUT",
  headers: { "Content-Type": "application/pdf" },
  expiresAt: "2026-12-24T12:15:00.000Z",
};

interface Body {
  data?: Record<string, unknown>;
  error?: {
    code: string;
    message: string;
    details?: Array<{ field: string; issue: string }>;
  };
  meta?: { requestId?: string };
}

async function json(response: Response): Promise<Body> {
  return (await response.json()) as Body;
}

function request(
  path: string,
  options: {
    method?: string;
    body?: unknown;
    cookie?: string;
    origin?: string | null;
    headers?: Record<string, string>;
  } = {},
): NextRequest {
  const headers = new Headers();
  if (options.origin !== null) headers.set("origin", APP_ORIGIN);
  if (options.cookie) headers.set("cookie", options.cookie);
  if (options.body !== undefined) headers.set("content-type", "application/json");
  for (const [key, value] of Object.entries(options.headers ?? {})) {
    headers.set(key, value);
  }
  return new NextRequest(new URL(path, APP_ORIGIN), {
    method: options.method ?? "POST",
    headers,
    body:
      options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
}

function setupSessionService(): SessionService {
  const service = new SessionService({
    store: new MemorySessionStore(),
    cryptor: new SessionCryptor(TEST_KEY),
    authClient: new HttpSessionAuthClient(),
    sessionTtlSeconds: 2_592_000,
    refreshSkewMs: 60_000,
    lockTtlMs: 5_000,
    waitTimeoutMs: 500,
    pollIntervalMs: 5,
  });
  setSessionServiceForTests(service);
  return service;
}

async function createClientSession(service: SessionService) {
  const tokens = makeTokenPair("care", {
    kind: "client",
    roles: ["client"],
    permissions: [],
  });
  const created = await service.createSession(
    { tokens, user: CLIENT },
    { requestId: "req-care-login", clientIp: null, userAgent: null },
  );
  return {
    cookie: `${COOKIE_NAME}=${created.sessionId}`,
    tokens,
  };
}

beforeEach(() => {
  setupSessionService();
  vi.stubEnv("STORAGE_PUBLIC_ORIGIN", STORAGE_ORIGIN);
});

afterEach(() => {
  setSessionServiceForTests(null);
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("care schema and client-side helpers", () => {
  it("rejects unsupported fields and enforces phone, country and upload limits", () => {
    const parsed = intakeSubmissionApiSchema.safeParse(VALID_INTAKE);
    expect(parsed.success).toBe(true);
    expect(
      intakeSubmissionApiSchema.safeParse({
        ...VALID_INTAKE,
        preferredContact: "phone",
      }).success,
    ).toBe(false);
    expect(
      intakeSubmissionApiSchema.safeParse({
        ...VALID_INTAKE,
        contactPhone: "08012345678",
      }).success,
    ).toBe(false);
    expect(
      intakeSubmissionApiSchema.safeParse({
        ...VALID_INTAKE,
        country: "GBR",
      }).success,
    ).toBe(false);
    expect(
      intakeSubmissionApiSchema.safeParse({
        ...VALID_INTAKE,
        historyUploadIds: [UPLOAD_ID, UPLOAD_ID],
      }).success,
    ).toBe(false);
    expect(
      intakeSubmissionApiSchema.safeParse({
        ...VALID_INTAKE,
        historyUploadIds: Array.from(
          { length: 9 },
          (_, index) =>
            `upl_00000000-0000-4000-8000-${String(index + 1).padStart(12, "0")}`,
        ),
      }).success,
    ).toBe(false);
  });

  it("builds a trimmed payload and omits empty optional fields", () => {
    const input = buildIntakeSubmissionInput({
      details: {
        ...EMPTY_INTAKE_DETAILS,
        contactName: "  Sam Owner  ",
        contactPhone: "+2348012345678",
        contactEmail: " owner@example.test ",
        country: "gb",
      },
      notes: "   ",
      historyUploadIds: [],
    });
    expect(input).toEqual({
      contactName: "Sam Owner",
      contactPhone: "+2348012345678",
      contactEmail: "owner@example.test",
      country: "GB",
      existingClient: false,
    });
  });

  it("validates history files by type and the 10 MB cap", () => {
    expect(
      validateHistoryFile({ name: "scan.pdf", type: "", size: 1024 }),
    ).toEqual({ ok: true, mimeType: "application/pdf" });
    expect(
      validateHistoryFile({ name: "photo.jpg", type: "", size: 1024 }),
    ).toEqual({ ok: true, mimeType: "image/jpeg" });
    expect(
      validateHistoryFile({ name: "notes.txt", type: "text/plain", size: 10 })
        .ok,
    ).toBe(false);
    expect(
      validateHistoryFile({ name: "empty.pdf", type: "application/pdf", size: 0 })
        .ok,
    ).toBe(false);
    const tooBig = validateHistoryFile({
      name: "records.pdf",
      type: "application/pdf",
      size: MAX_HISTORY_UPLOAD_BYTES + 1,
    });
    expect(tooBig.ok).toBe(false);
    if (!tooBig.ok) expect(tooBig.message).toContain("10 MB");
  });
});

describe("intake submission BFF handler", () => {
  it("forwards optional-session anonymous intake with idempotency and client IP", async () => {
    const received: Array<{
      body: unknown;
      auth: string | null;
      key: string | null;
      forwardedFor: string | null;
      requestId: string | null;
    }> = [];
    server.use(
      http.post(`${API_BASE}/clients/intake`, async ({ request: req }) => {
        received.push({
          body: await req.json(),
          auth: req.headers.get("authorization"),
          key: req.headers.get("idempotency-key"),
          forwardedFor: req.headers.get("x-forwarded-for"),
          requestId: req.headers.get("x-request-id"),
        });
        return HttpResponse.json(
          {
            data: { intakeSubmissionId: INTAKE_ID, status: "received" },
            meta: { requestId: "upstream" },
          },
          { status: 201 },
        );
      }),
    );

    const response = await intakeSubmissionHandler(
      request("/api/clients/intake", {
        body: VALID_INTAKE,
        headers: {
          "idempotency-key": "3b241101-e2bb-4255-8caf-4136c566a962",
          "x-forwarded-for": "198.51.100.7, 203.0.113.9",
          "x-request-id": "req-care-intake",
        },
      }),
    );

    expect(response.status).toBe(201);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(received[0]).toEqual({
      body: VALID_INTAKE,
      auth: null,
      key: "3b241101-e2bb-4255-8caf-4136c566a962",
      forwardedFor: "203.0.113.9",
      requestId: "req-care-intake",
    });
    const body = await json(response);
    expect(body.data?.intakeSubmissionId).toBe(INTAKE_ID);
    expect(body.data?.status).toBe("received");
  });

  it("forwards the session bearer for signed-in intake and generates a key when absent", async () => {
    const service = setupSessionService();
    const { cookie, tokens } = await createClientSession(service);
    let authHeader: string | null = null;
    let key: string | null = null;
    server.use(
      http.post(`${API_BASE}/clients/intake`, ({ request: req }) => {
        authHeader = req.headers.get("authorization");
        key = req.headers.get("idempotency-key");
        return HttpResponse.json(
          {
            data: { intakeSubmissionId: INTAKE_ID, status: "received" },
            meta: { requestId: "upstream" },
          },
          { status: 201 },
        );
      }),
    );

    const response = await intakeSubmissionHandler(
      request("/api/clients/intake", { body: VALID_INTAKE, cookie }),
    );
    expect(response.status).toBe(201);
    expect(authHeader).toBe(`Bearer ${tokens.accessToken}`);
    expect(key).toBeTruthy();
    expect((key as unknown as string).length).toBeGreaterThanOrEqual(8);
  });

  it("rejects missing CSRF and invalid bodies without calling upstream", async () => {
    let called = false;
    server.use(
      http.post(`${API_BASE}/clients/intake`, () => {
        called = true;
        return HttpResponse.json({ data: {} });
      }),
    );
    const noCsrf = await intakeSubmissionHandler(
      request("/api/clients/intake", {
        body: VALID_INTAKE,
        origin: null,
      }),
    );
    expect(noCsrf.status).toBe(403);
    expect((await json(noCsrf)).error?.code).toBe("CSRF_REJECTED");

    const invalid = await intakeSubmissionHandler(
      request("/api/clients/intake", {
        body: { ...VALID_INTAKE, contactPhone: "bad", notes: "" },
      }),
    );
    expect(invalid.status).toBe(422);
    expect(called).toBe(false);
    expect((await json(invalid)).error?.details?.[0]?.field).toBe(
      "contactPhone",
    );
  });

  it("maps upstream rate limits with Retry-After", async () => {
    server.use(
      http.post(`${API_BASE}/clients/intake`, () =>
        HttpResponse.json(
          {
            error: {
              code: "RATE_LIMITED",
              message: "Too many requests.",
              requestId: "upstream",
            },
          },
          { status: 429, headers: { "Retry-After": "600" } },
        ),
      ),
    );
    const response = await intakeSubmissionHandler(
      request("/api/clients/intake", { body: VALID_INTAKE }),
    );
    expect(response.status).toBe(429);
    expect(response.headers.get("retry-after")).toBe("600");
  });
});

describe("upload signing BFF handler", () => {
  it("requires a client session and CSRF", async () => {
    let called = false;
    server.use(
      http.post(`${API_BASE}/uploads/sign`, () => {
        called = true;
        return HttpResponse.json({ data: SIGN_RESULT });
      }),
    );
    const noSession = await signUploadHandler(
      request("/api/uploads/sign", { body: SIGN_BODY }),
    );
    expect(noSession.status).toBe(401);
    expect((await json(noSession)).error?.code).toBe("UNAUTHENTICATED");

    const service = setupSessionService();
    const { cookie } = await createClientSession(service);
    const noCsrf = await signUploadHandler(
      request("/api/uploads/sign", { body: SIGN_BODY, cookie, origin: null }),
    );
    expect(noCsrf.status).toBe(403);
    expect(called).toBe(false);
  });

  it("enforces the 10 MB cap as 413 UPLOAD_TOO_LARGE without upstream", async () => {
    const service = setupSessionService();
    const { cookie } = await createClientSession(service);
    let called = false;
    server.use(
      http.post(`${API_BASE}/uploads/sign`, () => {
        called = true;
        return HttpResponse.json({ data: SIGN_RESULT });
      }),
    );
    const response = await signUploadHandler(
      request("/api/uploads/sign", {
        cookie,
        body: { ...SIGN_BODY, byteSize: MAX_HISTORY_UPLOAD_BYTES + 1 },
      }),
    );
    expect(response.status).toBe(413);
    expect((await json(response)).error?.code).toBe("UPLOAD_TOO_LARGE");
    expect(called).toBe(false);
  });

  it("signs exactly 10 MB with the session bearer and validates the URL origin", async () => {
    const service = setupSessionService();
    const { cookie, tokens } = await createClientSession(service);
    let authHeader: string | null = null;
    let receivedBody: unknown;
    server.use(
      http.post(`${API_BASE}/uploads/sign`, async ({ request: req }) => {
        authHeader = req.headers.get("authorization");
        receivedBody = await req.json();
        return HttpResponse.json({
          data: SIGN_RESULT,
          meta: { requestId: "upstream" },
        });
      }),
    );

    const response = await signUploadHandler(
      request("/api/uploads/sign", {
        cookie,
        body: { ...SIGN_BODY, byteSize: MAX_HISTORY_UPLOAD_BYTES },
      }),
    );
    expect(response.status).toBe(200);
    expect(authHeader).toBe(`Bearer ${tokens.accessToken}`);
    expect(receivedBody).toEqual({
      ...SIGN_BODY,
      byteSize: MAX_HISTORY_UPLOAD_BYTES,
    });
    const body = await json(response);
    expect(body.data?.uploadId).toBe(UPLOAD_ID);
    expect(body.data?.method).toBe("PUT");
    expect(body.data?.headers).toEqual({ "Content-Type": "application/pdf" });
  });

  it("rejects an upload URL outside configured storage origins", async () => {
    const service = setupSessionService();
    const { cookie } = await createClientSession(service);
    server.use(
      http.post(`${API_BASE}/uploads/sign`, () =>
        HttpResponse.json({
          data: { ...SIGN_RESULT, uploadUrl: "https://evil.example.test/x" },
        }),
      ),
    );
    const response = await signUploadHandler(
      request("/api/uploads/sign", { cookie, body: SIGN_BODY }),
    );
    expect(response.status).toBe(503);
    expect((await json(response)).error?.code).toBe("UPSTREAM_INVALID_RESPONSE");
  });

  it("rejects unsupported purpose values before upstream", async () => {
    const service = setupSessionService();
    const { cookie } = await createClientSession(service);
    let called = false;
    server.use(
      http.post(`${API_BASE}/uploads/sign`, () => {
        called = true;
        return HttpResponse.json({ data: SIGN_RESULT });
      }),
    );
    const response = await signUploadHandler(
      request("/api/uploads/sign", {
        cookie,
        body: { ...SIGN_BODY, purpose: "cms_media" },
      }),
    );
    expect(response.status).toBe(422);
    expect(called).toBe(false);
  });
});

describe("intake status BFF handler", () => {
  it("requires a client session and rejects malformed references before upstream", async () => {
    let called = false;
    server.use(
      http.get(`${API_BASE}/clients/intake/*/status`, () => {
        called = true;
        return HttpResponse.json({ data: { id: INTAKE_ID, status: "received" } });
      }),
    );
    const noSession = await intakeStatusHandler(
      request(`/api/clients/intake/${INTAKE_ID}/status`, { method: "GET" }),
      { params: Promise.resolve({ id: INTAKE_ID }) },
    );
    expect(noSession.status).toBe(401);

    const service = setupSessionService();
    const { cookie } = await createClientSession(service);
    const apt = await intakeStatusHandler(
      request("/api/clients/intake/apt_00000000-0000-4000-8000-000000000001/status", {
        method: "GET",
        cookie,
      }),
      {
        params: Promise.resolve({
          id: "apt_00000000-0000-4000-8000-000000000001",
        }),
      },
    );
    expect(apt.status).toBe(422);
    expect((await json(apt)).error?.code).toBe("VALIDATION_FAILED");
    expect(called).toBe(false);
  });

  it("forwards a valid owner-scoped lookup with the session bearer", async () => {
    const service = setupSessionService();
    const { cookie, tokens } = await createClientSession(service);
    let authHeader: string | null = null;
    let path = "";
    server.use(
      http.get(`${API_BASE}/clients/intake/:id/status`, ({ request: req }) => {
        authHeader = req.headers.get("authorization");
        path = new URL(req.url).pathname;
        return HttpResponse.json({
          data: { id: INTAKE_ID, status: "in_review" },
          meta: { requestId: "upstream" },
        });
      }),
    );
    const response = await intakeStatusHandler(
      request(`/api/clients/intake/${INTAKE_ID}/status`, {
        method: "GET",
        cookie,
      }),
      { params: Promise.resolve({ id: INTAKE_ID }) },
    );
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(authHeader).toBe(`Bearer ${tokens.accessToken}`);
    expect(path).toBe(`/api/v1/clients/intake/${INTAKE_ID}/status`);
    expect((await json(response)).data).toEqual({
      id: INTAKE_ID,
      status: "in_review",
    });
  });

  it("passes through the neutral 404 for unknown or foreign references", async () => {
    const service = setupSessionService();
    const { cookie } = await createClientSession(service);
    server.use(
      http.get(`${API_BASE}/clients/intake/:id/status`, () =>
        HttpResponse.json(
          {
            error: {
              code: "RESOURCE_NOT_FOUND",
              message: "Intake submission not found.",
              requestId: "upstream",
            },
          },
          { status: 404 },
        ),
      ),
    );
    const response = await intakeStatusHandler(
      request(`/api/clients/intake/${INTAKE_ID}/status`, {
        method: "GET",
        cookie,
      }),
      { params: Promise.resolve({ id: INTAKE_ID }) },
    );
    expect(response.status).toBe(404);
    expect((await json(response)).error?.code).toBe("RESOURCE_NOT_FOUND");
  });
});

class FakeXMLHttpRequest {
  static instances: FakeXMLHttpRequest[] = [];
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
    FakeXMLHttpRequest.instances.push(this);
  }

  abort(): void {
    this.onabort?.();
  }
}

describe("browser direct upload helper", () => {
  it("PUTs only returned headers without credentials and reports progress", async () => {
    FakeXMLHttpRequest.instances = [];
    vi.stubGlobal("XMLHttpRequest", FakeXMLHttpRequest);
    const progress: UploadProgress[] = [];
    const file = new Blob(["pdf-bytes"], { type: "application/pdf" });
    const handle = putFileToSignedUrl({
      uploadUrl: `${STORAGE_ORIGIN}/bucket/key?sig=1`,
      headers: { "Content-Type": "application/pdf" },
      file,
      onProgress: (value) => progress.push(value),
    });
    const xhr = FakeXMLHttpRequest.instances[0];
    expect(xhr?.method).toBe("PUT");
    expect(xhr?.url).toBe(`${STORAGE_ORIGIN}/bucket/key?sig=1`);
    expect(xhr?.withCredentials).toBe(false);
    expect(xhr?.headers).toEqual({ "Content-Type": "application/pdf" });
    expect(xhr?.body).toBe(file);

    xhr?.upload.onprogress?.({
      lengthComputable: true,
      loaded: 4,
      total: 8,
    } as ProgressEvent);
    expect(progress.at(-1)?.percent).toBe(50);
    if (xhr) xhr.status = 200;
    xhr?.onload?.();
    await expect(handle.promise).resolves.toBeUndefined();
    expect(progress.at(-1)?.percent).toBe(100);
  });

  it("rejects non-2xx, abort and invalid upload URLs", async () => {
    FakeXMLHttpRequest.instances = [];
    vi.stubGlobal("XMLHttpRequest", FakeXMLHttpRequest);
    const file = new Blob(["pdf-bytes"], { type: "application/pdf" });

    const failed = putFileToSignedUrl({
      uploadUrl: `${STORAGE_ORIGIN}/bucket/key`,
      headers: {},
      file,
    });
    const failedXhr = FakeXMLHttpRequest.instances[0];
    if (failedXhr) failedXhr.status = 500;
    failedXhr?.onload?.();
    await expect(failed.promise).rejects.toBeInstanceOf(UploadFailedError);

    const aborted = putFileToSignedUrl({
      uploadUrl: `${STORAGE_ORIGIN}/bucket/key`,
      headers: {},
      file,
    });
    aborted.abort();
    await expect(aborted.promise).rejects.toBeInstanceOf(UploadAbortedError);

    const before = FakeXMLHttpRequest.instances.length;
    const invalid = putFileToSignedUrl({
      uploadUrl: "javascript:alert(1)",
      headers: {},
      file,
    });
    await expect(invalid.promise).rejects.toBeInstanceOf(UploadFailedError);
    expect(FakeXMLHttpRequest.instances.length).toBe(before);
  });
});
