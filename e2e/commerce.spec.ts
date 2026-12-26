import { createHmac } from "node:crypto";

import AxeBuilder from "@axe-core/playwright";
import {
  expect,
  test,
  type APIRequestContext,
  type Page,
} from "@playwright/test";

const BASE_URL = process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3001";
const API_URL = process.env.E2E_API_URL ?? "http://localhost:3000/api/v1";
const WEBHOOK_SECRET =
  process.env.PAYMENT_WEBHOOK_SECRET ??
  "dev-payment-webhook-secret-change-me";

interface ApiProductSummary {
  id: string;
  name: string;
  slug: string;
  productType: string;
  purchasable: boolean;
  requiresPrescription: boolean;
  isVirtual: boolean;
  isDownloadable: boolean;
  category: { slug: string; name: string };
}

interface ApiVariant {
  id: string;
  name: string;
  active: boolean;
  availableQuantity: number;
  isDefault: boolean;
}

interface ApiProductDetail extends ApiProductSummary {
  variants: ApiVariant[];
}

async function listProducts(): Promise<ApiProductSummary[]> {
  const response = await fetch(`${API_URL}/products?limit=100`);
  if (!response.ok) return [];
  const payload = (await response.json()) as { data?: ApiProductSummary[] };
  return payload.data ?? [];
}

async function getProduct(slug: string): Promise<ApiProductDetail | null> {
  const response = await fetch(`${API_URL}/products/${encodeURIComponent(slug)}`);
  if (!response.ok) return null;
  const payload = (await response.json()) as { data?: ApiProductDetail };
  return payload.data ?? null;
}

async function findPurchasableProduct(): Promise<ApiProductDetail> {
  const products = await listProducts();
  for (const summary of products) {
    if (
      !summary.purchasable ||
      !["simple", "variable"].includes(summary.productType) ||
      summary.requiresPrescription ||
      summary.isVirtual ||
      summary.isDownloadable
    ) {
      continue;
    }
    const detail = await getProduct(summary.slug);
    if (
      detail &&
      detail.variants.some(
        (variant) => variant.active && variant.availableQuantity > 0,
      )
    ) {
      return detail;
    }
  }
  throw new Error("No purchasable physical product found in the seeded store.");
}

async function registerClient(
  request: APIRequestContext,
  email: string,
  password: string,
) {
  const response = await request.post(`${BASE_URL}/api/auth/register`, {
    data: {
      email,
      password,
      displayName: "E2E Shopper",
      phone: "+2348012345678",
    },
    headers: { Origin: BASE_URL },
  });
  expect(response.status(), await response.text()).toBe(201);
}

async function signIn(page: Page, email: string, password: string) {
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

async function expectEmergencyShell(page: Page, label: string) {
  await expect(
    page.getByTestId("emergency-call-bar"),
    `emergency call bar on ${label}`,
  ).toBeVisible();
  await expect(
    page.getByTestId("clinic-hours-chip").first(),
    `hours chip on ${label}`,
  ).toBeVisible();
  await expect(
    page.getByText(/1 Ruby Lane/i).first(),
    `clinic address on ${label}`,
  ).toBeVisible();
}

test.describe("commerce", () => {
  test.describe.configure({ mode: "serial" });

  test("catalog smoke, product shapes and axe", async ({ page }) => {
    await page.goto("/store");
    await expectEmergencyShell(page, "/store");
    await expect(
      page.getByRole("heading", { name: "Shop the store" }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Pet type" }),
    ).toBeVisible();
    await expectNoSeriousAxe(page, "/store");

    const product = await findPurchasableProduct();
    const directLink = page.locator(`a[href="/store/${product.slug}"]`).first();
    if (await directLink.isVisible().catch(() => false)) {
      await expect(directLink).toBeVisible();
    } else {
      await page.goto(`/store?q=${encodeURIComponent(product.name)}`);
      await expect(
        page.locator(`a[href="/store/${product.slug}"]`).first(),
      ).toBeVisible();
    }
    await expect(
      page.getByRole("button", { name: /add to cart/i }),
    ).toHaveCount(0);

    await page.goto(`/store/${product.slug}`);
    await expectEmergencyShell(page, `/store/${product.slug}`);
    await expect(
      page.getByRole("heading", { name: product.name, level: 1 }),
    ).toBeVisible();
    await expectNoSeriousAxe(page, `/store/${product.slug}`);

    const all = await listProducts();
    const grouped = all.find((item) => item.productType === "grouped");
    if (grouped) {
      await page.goto(`/store/${grouped.slug}`);
      await expect(
        page.getByRole("heading", { name: grouped.name, level: 1 }),
      ).toBeVisible();
      await expect(page.getByText(/Bundle contents/i)).toBeVisible();
    }
    const external = all.find((item) => item.productType === "external");
    if (external) {
      await page.goto(`/store/${external.slug}`);
      await expect(
        page.getByRole("heading", { name: external.name, level: 1 }),
      ).toBeVisible();
    }
    const rx = all.find((item) => item.requiresPrescription);
    if (rx) {
      await page.goto(`/store/${rx.slug}`);
      await expect(page.getByText("Prescription required").first()).toBeVisible();
    }
  });

  test("purchase happy path with hosted payment return and webhook", async ({
    page,
    request,
  }) => {
    const product = await findPurchasableProduct();
    const email = `e2e-commerce-${Date.now()}-${Math.floor(Math.random() * 1_000_000)}@example.test`;
    const password = "e2e-commerce-password";
    await registerClient(request, email, password);

    // Signed-out add-to-cart prompts sign-in and returns to the same PDP.
    await page.goto(`/store/${product.slug}`);
    await expectEmergencyShell(page, `/store/${product.slug}`);
    await page.getByRole("link", { name: /Sign in to add to cart/i }).click();
    await expect(page).toHaveURL(/\/login\?returnTo=/);
    expect(new URL(page.url()).searchParams.get("returnTo")).toBe(
      `/store/${product.slug}`,
    );
    await signIn(page, email, password);
    await expect(page).toHaveURL(new RegExp(`/store/${product.slug}$`));

    await expect(
      page.getByRole("button", { name: "Add to cart" }),
    ).toBeEnabled();
    await page.getByRole("button", { name: "Add to cart" }).click();
    const cartDrawer = page.getByRole("dialog", { name: "Your cart" });
    await expect(cartDrawer).toBeVisible();
    await expect(cartDrawer.getByText("1 item", { exact: true })).toBeVisible();
    await cartDrawer.getByRole("button", { name: "Close" }).click();
    await expect(cartDrawer).toBeHidden();
    await expect(
      page.getByRole("button", { name: /^Cart, 1 item$/ }),
    ).toBeVisible();

    await page.goto("/cart");
    await expectEmergencyShell(page, "/cart");
    await expect(page.getByText(product.name).first()).toBeVisible();
    await page.getByRole("link", { name: /Continue to checkout/i }).click();
    await expect(page).toHaveURL(/\/checkout$/);
    await expectEmergencyShell(page, "/checkout");

    await page.getByLabel(/Pick up at the clinic/i).check();
    await expect(page.getByText("Ready for pickup at the clinic")).toBeVisible();
    await expect(page.getByText("Total", { exact: true })).toBeVisible();

    let paymentReference = "";
    await page.route("https://mock-payments.local/**", async (route) => {
      const url = new URL(route.request().url());
      paymentReference = url.pathname.split("/").filter(Boolean).pop() ?? "";
      const returnUrl = `${BASE_URL}/checkout/return?reference=${encodeURIComponent(paymentReference)}`;
      await route.fulfill({
        status: 200,
        contentType: "text/html",
        body: `<!doctype html><title>Mock gateway</title><script>window.location.replace(${JSON.stringify(returnUrl)})</script>`,
      });
    });

    type CheckoutPayload = {
      data: {
        id: string;
        grandTotal: string;
        currency: string;
        payment?: { gatewayPaymentRef: string | null } | null;
      };
    };
    let checkoutPayload: CheckoutPayload | undefined;
    await page.route("**/api/checkout", async (route) => {
      if (route.request().method() !== "POST") {
        await route.continue();
        return;
      }
      // Read the body before handing the response to the page: the app
      // immediately navigates to the hosted gateway, which discards the
      // response body from Playwright's cache.
      const response = await route.fetch();
      const body = await response.text();
      checkoutPayload = JSON.parse(body) as CheckoutPayload;
      await route.fulfill({ response, body });
    });

    const [checkoutResponse] = await Promise.all([
      page.waitForResponse(
        (response) =>
          response.url().endsWith("/api/checkout") &&
          response.request().method() === "POST",
      ),
      page.getByRole("button", { name: "Place order" }).click(),
    ]);
    expect(checkoutResponse.status()).toBe(201);
    expect(checkoutPayload).toBeDefined();
    const order = checkoutPayload!.data;
    await expect(page).toHaveURL(/\/checkout\/return\?reference=/);
    await expectEmergencyShell(page, "/checkout/return");
    const reference =
      order.payment?.gatewayPaymentRef ?? paymentReference ?? "";
    expect(reference.length).toBeGreaterThan(0);

    const webhookBody = JSON.stringify({
      id: `evt_e2e_${Date.now()}`,
      type: "payment_intent.succeeded",
      data: {
        payment_ref: reference,
        amount: order.grandTotal,
        currency: order.currency,
      },
    });
    const signature = createHmac("sha256", WEBHOOK_SECRET)
      .update(webhookBody)
      .digest("hex");
    const webhook = await request.post(`${API_URL}/webhooks/payments`, {
      data: webhookBody,
      headers: {
        "Content-Type": "application/json",
        "X-Provider-Signature": signature,
      },
    });
    expect(webhook.status(), await webhook.text()).toBe(200);

    await expect(
      page.getByRole("heading", { name: "Payment received" }),
    ).toBeVisible({ timeout: 30_000 });
    await page.getByRole("link", { name: "View order details" }).click();
    // Cold dev compiles the order detail route on first client navigation.
    await expect(page).toHaveURL(new RegExp(`/orders/${order.id}$`), {
      timeout: 30_000,
    });
    await expect(
      page.getByRole("heading", { name: "Payment received" }),
    ).toBeVisible();
    await expectEmergencyShell(page, `/orders/${order.id}`);
    await expectNoSeriousAxe(page, `/orders/${order.id}`);

    await page.goto("/orders");
    await expectEmergencyShell(page, "/orders");
    await expect(
      page.locator(`a[href="/orders/${order.id}"]`).first(),
    ).toBeVisible();

    await page.goto("/cart");
    await expect(
      page.getByRole("heading", { name: "Your cart is empty" }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: /Call/i }).first(),
    ).toBeVisible();
    await expectEmergencyShell(page, "/cart");

    // Unknown (or another owner's) order id renders the neutral not-found
    // state. The account loading boundary streams the shell as 200 before the
    // page resolves, so Next emits a noindex soft-404 instead of a 404 status.
    const missingOrder = await page.goto(
      "/orders/ord_00000000-0000-4000-8000-999999999999",
    );
    expect(missingOrder?.ok()).toBe(true);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
      "content",
      /noindex/,
    );
    await expect(
      page.getByRole("heading", { name: "We couldn't find that page" }),
    ).toBeVisible();
  });
});
