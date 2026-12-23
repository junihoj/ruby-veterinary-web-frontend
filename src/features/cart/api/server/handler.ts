import "server-only";

import { AppError, ERROR_CODES } from "@/shared/api/errors";
import {
  createBffHandler,
  type BffContext,
  type BffRouteHandler,
} from "@/shared/api/server/bff-handler";

import {
  addCartItemSchema,
  cartItemIdSchema,
  updateCartItemSchema,
} from "../schemas";
import type { CartServerContext } from "./upstream";
import {
  addCartItemUpstream,
  clearCartUpstream,
  fetchCartUpstream,
  removeCartItemUpstream,
  updateCartItemUpstream,
} from "./upstream";

function cartContext(ctx: BffContext<unknown>): CartServerContext {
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

function requireItemId(ctx: BffContext<unknown>): string {
  const raw = ctx.request.nextUrl.searchParams.get("itemId");
  const parsed = cartItemIdSchema.safeParse(raw);
  if (!parsed.success) {
    throw AppError.validation(
      [{ field: "itemId", issue: "Select a valid cart item." }],
      "Select a valid cart item.",
      ctx.requestId,
    );
  }
  return parsed.data;
}

/** GET /api/cart - the signed-in owner's open cart. */
export const cartGetHandler: BffRouteHandler = createBffHandler(
  { auth: "client" },
  async (ctx) => fetchCartUpstream(cartContext(ctx)),
);

/** DELETE /api/cart - remove every line (idempotent). */
export const cartClearHandler: BffRouteHandler = createBffHandler(
  { auth: "client", csrf: true },
  async (ctx) => {
    await clearCartUpstream(cartContext(ctx));
    return undefined;
  },
);

/** POST /api/cart/items - add a variant or composite selection (201). */
export const cartAddItemHandler: BffRouteHandler = createBffHandler(
  {
    auth: "client",
    csrf: true,
    schema: addCartItemSchema,
    successStatus: 201,
  },
  async (ctx) => addCartItemUpstream(cartContext(ctx), ctx.body),
);

/** PATCH /api/cart/items?itemId= - set a line quantity (0 removes). */
export const cartUpdateItemHandler: BffRouteHandler = createBffHandler(
  {
    auth: "client",
    csrf: true,
    schema: updateCartItemSchema,
  },
  async (ctx) => {
    const itemId = requireItemId(ctx);
    return updateCartItemUpstream(cartContext(ctx), itemId, ctx.body);
  },
);

/** DELETE /api/cart/items?itemId= - remove one line (idempotent, 204). */
export const cartRemoveItemHandler: BffRouteHandler = createBffHandler(
  { auth: "client", csrf: true },
  async (ctx) => {
    const itemId = requireItemId(ctx);
    await removeCartItemUpstream(cartContext(ctx), itemId);
    return undefined;
  },
);
