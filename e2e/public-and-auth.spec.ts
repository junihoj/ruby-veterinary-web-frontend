import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const BASE_URL = process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3001";
const API_URL =
  process.env.E2E_API_URL ?? "http://localhost:3000/api/v1";

async function firstFromApi<T>(
  path: string,
): Promise<T | null> {
  try {
    const response = await fetch(`${API_URL}${path}`);
    if (!response.ok) return null;
    const payload = (await response.json()) as { data?: T[] };
    return payload.data?.[0] ?? null;
  } catch {
    return null;
  }
}

async function listFromApi<T>(path: string): Promise<T[]> {
  try {
    const response = await fetch(`${API_URL}${path}`);
    if (!response.ok) return [];
    const payload = (await response.json()) as { data?: T[] };
    return payload.data ?? [];
  } catch {
    return [];
  }
}

async function publicRoutes(): Promise<string[]> {
  const routes = [
    "/",
    "/services",
    "/team",
    "/contact",
    "/blog",
    "/newsletter",
    "/newsletter/confirm",
    "/newsletter/unsubscribe",
    "/privacy",
    "/store",
    "/login",
    "/register",
    "/forgot-password",
    "/reset-password",
    "/verify-email",
    "/staff/login",
  ];

  const service = await firstFromApi<{ slug: string }>("/services?limit=1");
  if (service?.slug) routes.push(`/services/${service.slug}`);
  const staff = await firstFromApi<{ slug: string }>("/staff?limit=1");
  if (staff?.slug) routes.push(`/team/${staff.slug}`);
  const article = await firstFromApi<{ slug: string }>("/articles?limit=1");
  if (article?.slug) routes.push(`/blog/${article.slug}`);
  const categories = await listFromApi<{ slug: string }>("/categories");
  if (categories[0]?.slug) routes.push(`/blog/category/${categories[0].slug}`);
  const tags = await listFromApi<{ slug: string }>("/tags");
  if (tags[0]?.slug) routes.push(`/blog/tag/${tags[0].slug}`);
  const product = await firstFromApi<{ slug: string }>("/products?limit=1");
  if (product?.slug) routes.push(`/store/${product.slug}`);
  const productCategory = await firstFromApi<{ slug: string }>(
    "/product-categories?hideEmpty=true",
  );
  if (productCategory?.slug) {
    routes.push(`/store/category/${productCategory.slug}`);
  }

  return routes;
}

test.describe("emergency clarity", () => {
  test("every public/auth route shows phone, hours and location within 3 seconds", async ({
    page,
  }) => {
    // Cold Next dev compiles each route on first visit; the 3-second assertions
    // below still enforce the emergency shell on every route once parsed.
    test.setTimeout(180_000);
    const routes = await publicRoutes();
    for (const route of routes) {
      await page.goto(route, { waitUntil: "domcontentloaded" });

      const bar = page.getByTestId("emergency-call-bar");
      await expect(bar, `call bar on ${route}`).toBeVisible({ timeout: 3000 });
      await expect(bar.getByRole("link").first()).toHaveAttribute(
        "href",
        /^tel:/,
      );
      await expect(
        page.getByTestId("clinic-hours-chip").first(),
        `hours chip on ${route}`,
      ).toBeVisible({ timeout: 3000 });
      await expect(
        page.getByText(/1 Ruby Lane/i).first(),
        `address on ${route}`,
      ).toBeVisible({ timeout: 3000 });
    }
  });
});

test.describe("auth and public forms", () => {
  test.describe.configure({ mode: "serial" });

  const email = `e2e-${Date.now()}-${Math.floor(Math.random() * 1_000_000)}@example.test`;
  const password = "e2e-password-123";

  async function signIn(page: Page, targetEmail = email) {
    await page.goto("/login");
    await page.getByLabel("Email address").fill(targetEmail);
    await page.getByLabel("Password", { exact: true }).fill(password);
    await page.getByRole("button", { name: "Sign in" }).click();
  }

  test("register, login, refresh, reload and logout", async ({ page }) => {
    await page.goto("/register");
    await page.getByLabel("Full name (required)").fill("E2E Owner");
    await page.getByLabel("Email address (required)").fill(email);
    await page.getByLabel("Phone (optional)").fill("+2348012345678");
    await page
      .getByLabel("Password (required)", { exact: true })
      .fill(password);
    await page.getByLabel("Confirm password (required)").fill(password);
    await page.getByRole("checkbox").check();
    await page.getByRole("button", { name: "Create account" }).click();

    await expect(
      page.getByRole("heading", { name: "Check your inbox" }),
    ).toBeVisible();

    await signIn(page);
    await expect(page).toHaveURL(/\/account$/);
    await expect(
      page.getByRole("heading", { name: "Your account" }),
    ).toBeVisible();

    const refresh = await page.request.post(`${BASE_URL}/api/auth/refresh`, {
      headers: { Origin: BASE_URL },
    });
    expect(refresh.status()).toBe(200);

    await page.reload();
    await expect(
      page.getByRole("heading", { name: "Your account" }),
    ).toBeVisible();

    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page.getByRole("link", { name: "Sign in" }).first()).toBeVisible();
    await page.goto("/account");
    await expect(page).toHaveURL(/\/login\?returnTo=/);
  });

  test("validates safe and unsafe returnTo targets", async ({ page }) => {
    await page.goto("/login?returnTo=%2Faccount");
    await page.getByLabel("Email address").fill(email);
    await page.getByLabel("Password", { exact: true }).fill(password);
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page).toHaveURL(/\/account$/);

    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page.getByRole("link", { name: "Sign in" }).first()).toBeVisible();

    await page.goto(
      "/login?returnTo=https%3A%2F%2Fevil.example%2Fsteal-account",
    );
    await page.getByLabel("Email address").fill(email);
    await page.getByLabel("Password", { exact: true }).fill(password);
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page).toHaveURL(/\/account$/);
    expect(new URL(page.url()).origin).toBe(BASE_URL);
  });

  test("newsletter subscribe validates and confirms neutrally", async ({ page }) => {
    await page.goto("/newsletter");
    const form = page.locator("#main-content");
    await form.getByLabel("Email address").fill("not-an-email");
    await form.getByRole("button", { name: "Subscribe" }).click();
    await expect(form.getByText("Enter a valid email address.")).toBeVisible();

    await form
      .getByLabel("Email address")
      .fill(`newsletter-${Date.now()}@example.test`);
    await form.getByRole("button", { name: "Subscribe" }).click();
    await expect(form.getByRole("status")).toContainText(
      "Check your inbox to confirm your subscription",
    );
  });

  test("contact page submits an appointment request with reason/description", async ({
    page,
  }) => {
    await page.goto("/contact");
    const form = page.locator("#appointment-request");

    await form.getByRole("button", { name: "Send request" }).click();
    await expect(form.getByText("Enter your full name.")).toBeVisible();

    await form.getByLabel("Your full name (required)").fill("E2E Contact");
    await form.getByLabel("Phone (required)").fill("+2348012345678");
    await form.getByLabel("Email (required)").fill("contact@example.test");
    await form.getByLabel("Your pet's name (required)").fill("Biscuit");
    await form
      .getByLabel("How can we help? (required)")
      .fill("Biscuit has been limping on her back leg since yesterday.");
    await form.getByRole("checkbox").check();
    await form.getByRole("button", { name: "Send request" }).click();

    await expect(
      form.getByRole("heading", { name: "Request received" }),
    ).toBeVisible();
    await expect(form.getByText(/apt_[0-9a-f-]{36}/)).toBeVisible();
  });
});

test.describe("accessibility smoke", () => {
  for (const route of ["/", "/services", "/blog", "/login", "/register", "/contact", "/team"]) {
    test(`axe has no serious/critical violations on ${route}`, async ({
      page,
    }) => {
      await page.goto(route);
      const results = await new AxeBuilder({ page }).analyze();
      const serious = results.violations.filter((violation) =>
        ["serious", "critical"].includes(violation.impact ?? ""),
      );
      expect(
        serious,
        serious
          .map(
            (violation) =>
              `${violation.id}: ${violation.help} (${violation.nodes.length} nodes)`,
          )
          .join("\n"),
      ).toEqual([]);
    });
  }
});
