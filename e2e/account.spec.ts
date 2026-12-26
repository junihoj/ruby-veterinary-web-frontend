import AxeBuilder from "@axe-core/playwright";
import {
  expect,
  test,
  type APIRequestContext,
  type Page,
} from "@playwright/test";

const BASE_URL = process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3001";

async function registerClient(
  request: APIRequestContext,
  email: string,
  password: string,
) {
  const response = await request.post(`${BASE_URL}/api/auth/register`, {
    data: {
      email,
      password,
      displayName: "E2E Account",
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

test.describe("account area", () => {
  test.describe.configure({ mode: "serial" });

  test("dashboard, pets, subscriptions, orders, security actions and session expiry", async ({
    page,
    request,
  }) => {
    const email = `e2e-account-${Date.now()}-${Math.floor(Math.random() * 1_000_000)}@example.test`;
    const password = "e2e-account-password";
    await registerClient(request, email, password);
    await signIn(page, email, password);
    await expect(page).toHaveURL(/\/account$/);
    await expect(
      page.getByRole("heading", { name: /Hello, E2E Account/i }),
    ).toBeVisible();
    await expect(page.getByTestId("emergency-call-bar")).toBeVisible();
    await expectNoSeriousAxe(page, "/account");

    await page.goto("/account/pets");
    await expect(page.getByRole("heading", { name: "My pets" })).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "No pets on your account yet" }),
    ).toBeVisible();
    await expectNoSeriousAxe(page, "/account/pets");

    await page.goto("/account/subscriptions");
    await expect(
      page.getByRole("heading", { name: "Subscriptions", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "No subscriptions yet" }),
    ).toBeVisible();
    await expectNoSeriousAxe(page, "/account/subscriptions");

    await page.goto("/orders");
    await expect(
      page.getByRole("heading", { name: "Orders", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "No orders yet" }),
    ).toBeVisible();
    await expectNoSeriousAxe(page, "/orders");

    await page.goto("/account/security");
    await expect(
      page.getByRole("heading", { name: "Security & privacy" }),
    ).toBeVisible();
    await expectNoSeriousAxe(page, "/account/security");

    const security = page.locator("#main-content");
    await security.getByRole("button", { name: "Request data export" }).click();
    await expect(page.getByText(/Export requested\./)).toBeVisible();
    await security
      .getByRole("button", { name: "Resend verification email" })
      .click();
    await expect(page.getByText(/Verification email requested\./)).toBeVisible();
    await security
      .getByRole("button", { name: "Send password reset email" })
      .click();
    await expect(page.getByText(/email is on its way/)).toBeVisible();

    // Simulate a stale/revoked session (cookie still present, server record
    // gone): the next protected call 401s with SESSION_EXPIRED and the client
    // redirects to login with returnTo.
    await page.context().clearCookies();
    await page.context().addCookies([
      {
        name: "rv_session",
        value: "stale-session-id",
        url: BASE_URL,
        httpOnly: true,
        sameSite: "Lax",
      },
    ]);
    await security.getByRole("button", { name: "Request data export" }).click();
    await expect(page).toHaveURL(
      /\/login\?returnTo=%2Faccount%2Fsecurity&reason=session-expired$/,
    );
    await expect(
      page.getByText(/Your session ended\. Sign in again to continue/),
    ).toBeVisible();
    await page.getByLabel("Email address").fill(email);
    await page.getByLabel("Password", { exact: true }).fill(password);
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page).toHaveURL(/\/account\/security$/);
    await expect(
      page.getByRole("heading", { name: "Security & privacy" }),
    ).toBeVisible();
  });

  test("account deletion requires acknowledgement and signs the user out", async ({
    page,
    request,
  }) => {
    const email = `e2e-delete-${Date.now()}-${Math.floor(Math.random() * 1_000_000)}@example.test`;
    const password = "e2e-delete-password";
    await registerClient(request, email, password);
    await signIn(page, email, password);
    await expect(page).toHaveURL(/\/account$/);
    await page.goto("/account/security");

    await page
      .getByRole("button", { name: "Request account deletion" })
      .click();
    const dialog = page.getByRole("dialog", {
      name: "Request account deletion?",
    });
    await expect(dialog).toBeVisible();
    await expect(
      dialog.getByRole("button", { name: "Request account deletion" }),
    ).toBeDisabled();
    await dialog.getByRole("button", { name: "Keep my account" }).click();
    await expect(dialog).toBeHidden();

    await page
      .getByRole("button", { name: "Request account deletion" })
      .click();
    const secondDialog = page.getByRole("dialog", {
      name: "Request account deletion?",
    });
    await secondDialog.getByRole("checkbox").check();
    await secondDialog
      .getByRole("button", { name: "Request account deletion" })
      .click();

    await expect(page).toHaveURL(/\/account\/deletion-requested$/);
    await expect(
      page.getByRole("heading", { name: "Account deletion request received" }),
    ).toBeVisible();
    await expectNoSeriousAxe(page, "/account/deletion-requested");

    await page.goto("/account");
    await expect(page).toHaveURL(/\/login\?returnTo=%2Faccount$/);
  });
});
