import AxeBuilder from "@axe-core/playwright";
import {
  expect,
  test,
  type APIRequestContext,
  type Page,
} from "@playwright/test";

const BASE_URL = process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3001";
const STORAGE_ORIGIN = new URL(
  process.env.STORAGE_PUBLIC_ORIGIN ?? "http://localhost:8333",
).origin;

async function registerClient(
  request: APIRequestContext,
  email: string,
  password: string,
) {
  const response = await request.post(`${BASE_URL}/api/auth/register`, {
    data: {
      email,
      password,
      displayName: "E2E Care",
      phone: "+2348012345678",
    },
    headers: { Origin: BASE_URL },
  });
  expect(response.status(), await response.text()).toBe(201);
}

async function signIn(page: Page, email: string, password: string) {
  await page.goto("/login");
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
}

async function expectNoSeriousAxe(page: Page, label: string) {
  const results = await new AxeBuilder({ page }).analyze();
  const serious = results.violations.filter((violation) =>
    ["serious", "critical"].includes(violation.impact ?? ""),
  );
  expect(
    serious,
    `${label}: ${serious
      .map(
        (violation) =>
          `${violation.id}: ${violation.help} (${violation.nodes.length} nodes)`,
      )
      .join("\n")}`,
  ).toEqual([]);
}

async function fillIntakeDetails(
  page: Page,
  overrides: { name?: string; email?: string } = {},
) {
  await page
    .getByLabel("Your full name (required)")
    .fill(overrides.name ?? "E2E Intake");
  await page.getByLabel("Phone (required)").fill("+2348012345678");
  await page
    .getByLabel("Email (required)")
    .fill(overrides.email ?? "intake@example.test");
}

test.describe("care area", () => {
  test.describe.configure({ mode: "serial" });

  test("appointment request keeps emergency info visible and confirms a request, not a booking", async ({
    page,
  }) => {
    await page.goto("/appointments");
    await expect(page.getByTestId("emergency-call-bar")).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Request an appointment", level: 1 }),
    ).toBeVisible();
    await expect(page.getByText(/Is this an emergency/i)).toBeVisible();

    await page.getByRole("button", { name: "Send request" }).click();
    await expect(page.getByText("Enter your full name.")).toBeVisible();

    await page
      .getByLabel("Your full name (required)")
      .fill("E2E Appointment");
    await page.getByLabel("Phone (required)").fill("+2348012345678");
    await page
      .getByLabel("Email (required)")
      .fill("appointment@example.test");
    await page.getByLabel("Your pet's name (required)").fill("Biscuit");
    await page
      .getByLabel("How can we help? (required)")
      .fill("Biscuit has been limping since yesterday.");
    await page.getByRole("checkbox").check();

    const responsePromise = page.waitForResponse(
      (response) =>
        response.url().endsWith("/api/appointment-requests") &&
        response.request().method() === "POST",
    );
    await page.getByRole("button", { name: "Send request" }).click();
    expect((await responsePromise).status()).toBe(201);

    await expect(
      page.getByRole("heading", { name: "Request received" }),
    ).toBeVisible();
    await expect(page.getByText(/apt_[0-9a-f-]{36}/)).toBeVisible();
    await expect(
      page.getByRole("status").filter({ hasText: /not a confirmed booking/i }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: /Check intake status/i }),
    ).toHaveCount(0);
    await expectNoSeriousAxe(page, "/appointments");
  });

  test("signed-in intake uploads a file directly to storage and checks status", async ({
    page,
    request,
  }) => {
    const email = `e2e-care-${Date.now()}-${Math.floor(Math.random() * 1_000_000)}@example.test`;
    const password = "e2e-care-password";
    await registerClient(request, email, password);
    await signIn(page, email, password);
    await expect(page).toHaveURL(/\/account$/);

    await page.goto("/intake");
    await expect(page.getByTestId("emergency-call-bar")).toBeVisible();
    await fillIntakeDetails(page);
    await page
      .getByRole("button", { name: "Continue to medical history" })
      .click();
    await expect(
      page.getByRole("heading", { name: "Medical history", exact: true }),
    ).toBeVisible();

    const fileInput = page.locator("#history-files");
    await expect(fileInput).toBeVisible();
    await page
      .getByLabel("Medical history notes (optional)")
      .fill("Biscuit is our dog and has past vaccination records.");

    const signResponsePromise = page.waitForResponse(
      (response) =>
        response.url().endsWith("/api/uploads/sign") &&
        response.request().method() === "POST",
    );
    const putResponsePromise = page.waitForResponse(
      (response) =>
        response.url().startsWith(`${STORAGE_ORIGIN}/`) &&
        response.request().method() === "PUT",
    );
    await fileInput.setInputFiles({
      name: "records.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.from("%PDF-1.4\nE2E history fixture\n%%EOF"),
    });
    expect((await signResponsePromise).status()).toBe(200);
    const putResponse = await putResponsePromise;
    expect(putResponse.status()).toBeGreaterThanOrEqual(200);
    expect(putResponse.status()).toBeLessThan(300);

    await expect(page.getByText("1 file uploaded")).toBeVisible();
    await expect(page.getByText("Uploaded", { exact: true })).toBeVisible();
    await expect(
      page.getByRole("button", { name: /^View$/i }),
    ).toHaveCount(0);
    await expectNoSeriousAxe(page, "/intake medical history");

    await page
      .getByRole("button", { name: "Continue to review" })
      .click();
    await expect(page.getByRole("heading", { name: "Review" })).toBeVisible();
    await page.getByRole("checkbox", { name: /I agree that the clinic/i }).check();

    const intakeResponsePromise = page.waitForResponse(
      (response) =>
        response.url().endsWith("/api/clients/intake") &&
        response.request().method() === "POST",
    );
    await page.getByRole("button", { name: "Send intake" }).click();
    const intakeResponse = await intakeResponsePromise;
    expect(intakeResponse.status()).toBe(201);
    const intakePayload = (await intakeResponse.json()) as {
      data: { intakeSubmissionId: string; status: string };
    };
    const intakeId = intakePayload.data.intakeSubmissionId;
    expect(intakeId).toMatch(/^int_/);

    await expect(
      page.getByRole("heading", { name: "Intake received" }),
    ).toBeVisible();
    await expect(page.getByText(intakeId)).toBeVisible();
    const statusLink = page.getByRole("link", { name: "Check intake status" });
    await expect(statusLink).toHaveAttribute(
      "href",
      `/intake/status?id=${encodeURIComponent(intakeId)}`,
    );
    await statusLink.click();
    await expect(page).toHaveURL(
      new RegExp(`/intake/status\\?id=${encodeURIComponent(intakeId)}`),
    );
    await expect(
      page.getByLabel("Intake reference"),
    ).toHaveValue(intakeId);
    const statusResponsePromise = page.waitForResponse(
      (response) =>
        response.url().includes(`/api/clients/intake/${intakeId}/status`) &&
        response.request().method() === "GET",
    );
    await page.getByRole("button", { name: "Check status" }).click();
    expect((await statusResponsePromise).status()).toBe(200);
    await expect(page.getByText("Received", { exact: true })).toBeVisible();
    await expect(page.getByText(/We've got your intake/i)).toBeVisible();
    await expectNoSeriousAxe(page, "/intake/status");
  });

  test("signed-out upload prompt hands off a draft across sign-in", async ({
    page,
    request,
  }) => {
    const email = `e2e-care-draft-${Date.now()}-${Math.floor(Math.random() * 1_000_000)}@example.test`;
    const password = "e2e-care-draft-password";
    await registerClient(request, email, password);

    await page.goto("/intake");
    await fillIntakeDetails(page, { name: "Draft Owner" });
    await page
      .getByRole("button", { name: "Continue to medical history" })
      .click();
    await expect(
      page.getByText("Sign in to attach medical history"),
    ).toBeVisible();
    await expect(page.locator("#history-files")).toHaveCount(0);
    await page
      .getByLabel("Medical history notes (optional)")
      .fill("Notes kept across sign-in");

    await page.getByRole("link", { name: "Sign in to upload files" }).click();
    await expect(page).toHaveURL(/\/login\?returnTo=%2Fintake$/);
    await page.getByLabel("Email address").fill(email);
    await page.getByLabel("Password", { exact: true }).fill(password);
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page).toHaveURL(/\/intake$/);

    await expect(
      page.getByRole("heading", { name: "Medical history", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByText(/restored the details you entered before signing in/i),
    ).toBeVisible();
    await expect(
      page.getByLabel("Medical history notes (optional)"),
    ).toHaveValue("Notes kept across sign-in");
    await expect(page.locator("#history-files")).toBeVisible();
    await page.getByRole("button", { name: "Back" }).click();
    await expect(page.getByLabel("Your full name (required)")).toHaveValue(
      "Draft Owner",
    );
  });

  test("status page explains gaps and handles not-found references with phone fallback", async ({
    page,
    request,
  }) => {
    const email = `e2e-care-status-${Date.now()}-${Math.floor(Math.random() * 1_000_000)}@example.test`;
    const password = "e2e-care-status-password";
    await registerClient(request, email, password);
    await signIn(page, email, password);
    await expect(page).toHaveURL(/\/account$/);

    await page.goto("/intake/status");
    const reference = page.getByLabel("Intake reference");
    await reference.fill("apt_00000000-0000-4000-8000-000000000001");
    await page.getByRole("button", { name: "Check status" }).click();
    await expect(
      page.getByText(/Appointment request status isn't available online/i),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: /Call \+/ }).first(),
    ).toHaveAttribute("href", /^tel:/);

    await reference.fill("int_00000000-0000-4000-8000-999999999999");
    const notFoundPromise = page.waitForResponse(
      (response) =>
        response.url().includes("/api/clients/intake/") &&
        response.url().endsWith("/status") &&
        response.request().method() === "GET",
    );
    await page.getByRole("button", { name: "Check status" }).click();
    expect((await notFoundPromise).status()).toBe(404);
    await expect(page.getByText("No intake found")).toBeVisible();
    await expect(
      page.getByText(/couldn't find an intake with that reference/i),
    ).toBeVisible();
    await expectNoSeriousAxe(page, "/intake/status edge states");
  });

  test("status page redirects signed-out owners to login preserving the reference", async ({
    browser,
  }) => {
    const context = await browser.newContext();
    const page = await context.newPage();
    await page.goto(
      "/intake/status?id=int_00000000-0000-4000-8000-000000000001",
    );
    await expect(page).toHaveURL(
      /\/login\?returnTo=%2Fintake%2Fstatus%3Fid%3Dint_/,
    );
    await context.close();
  });

  test("intake and appointments keep emergency information and axe clean", async ({
    page,
  }) => {
    await page.goto("/intake");
    await expect(page.getByTestId("emergency-call-bar")).toBeVisible();
    await expectNoSeriousAxe(page, "/intake");
  });
});
