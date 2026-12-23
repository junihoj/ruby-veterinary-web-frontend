import "server-only";

import { AppError, ERROR_CODES } from "@/shared/api/errors";
import {
  createBffHandler,
  type BffContext,
  type BffRouteHandler,
} from "@/shared/api/server/bff-handler";
import { jsonResponse } from "@/shared/api/server/responses";

import {
  downloadGrantIdSchema,
  orderIdSchema,
  parseOrderListQuery,
} from "../schemas";
import type { OrdersServerContext } from "./upstream";
import {
  fetchMyOrdersPage,
  fetchOrderDetail,
  fetchOrderDownloads,
  issueDownloadUrl,
} from "./upstream";

function ordersContext(ctx: BffContext<unknown>): OrdersServerContext {
  if (!ctx.session) {
    throw AppError.unauthenticated(
      "Please sign in to continue.",
      ERROR_CODES.UNAUTHENTICATED,
      ctx.requestId,
    );
  }
  return {
    accessToken: ctx.session.session.accessToken,
    requestId: ctx.requestId,
    clientIp: ctx.clientIp,
    userAgent: ctx.userAgent,
  };
}

function requirePrefixedParam(
  ctx: BffContext<unknown>,
  name: string,
  schema: { safeParse: (value: unknown) => { success: boolean; data?: string } },
  message: string,
): string {
  const parsed = schema.safeParse(ctx.params[name]);
  if (!parsed.success || !parsed.data) {
    throw AppError.validation(
      [{ field: name, issue: message }],
      message,
      ctx.requestId,
    );
  }
  return parsed.data;
}

/** GET /api/orders?limit=&cursor= - owner order history with pagination meta. */
export const orderListHandler: BffRouteHandler = createBffHandler(
  { auth: "client" },
  async (ctx) => {
    const search = ctx.request.nextUrl.searchParams;
    const parsed = parseOrderListQuery({
      limit: search.get("limit"),
      cursor: search.get("cursor"),
    });
    if (!parsed.success) {
      throw AppError.validation(
        parsed.error.issues.map((issue) => ({
          field: issue.path.map(String).join("."),
          issue: issue.message,
        })),
        "Please check the highlighted fields.",
        ctx.requestId,
      );
    }
    const result = await fetchMyOrdersPage(ordersContext(ctx), {
      ...(parsed.data.limit !== undefined ? { limit: parsed.data.limit } : {}),
      ...(parsed.data.cursor ? { cursor: parsed.data.cursor } : {}),
    });
    return jsonResponse(ctx.requestId, result.orders, {
      meta: { pagination: result.pagination },
    });
  },
);

/** GET /api/orders/[id] - one owned order including payment/fulfilment state. */
export const orderDetailHandler: BffRouteHandler = createBffHandler(
  { auth: "client" },
  async (ctx) => {
    const id = requirePrefixedParam(
      ctx,
      "id",
      orderIdSchema,
      "Invalid order id.",
    );
    return fetchOrderDetail(ordersContext(ctx), id);
  },
);

/** GET /api/orders/[id]/downloads - file-level download grants for an order. */
export const orderDownloadsHandler: BffRouteHandler = createBffHandler(
  { auth: "client" },
  async (ctx) => {
    const id = requirePrefixedParam(
      ctx,
      "id",
      orderIdSchema,
      "Invalid order id.",
    );
    return fetchOrderDownloads(ordersContext(ctx), id);
  },
);

/** POST /api/downloads/[grantId]/url - issue a short-lived signed download URL. */
export const downloadUrlHandler: BffRouteHandler = createBffHandler(
  { auth: "client", csrf: true },
  async (ctx) => {
    const grantId = requirePrefixedParam(
      ctx,
      "grantId",
      downloadGrantIdSchema,
      "Invalid download id.",
    );
    return issueDownloadUrl(ordersContext(ctx), grantId);
  },
);
