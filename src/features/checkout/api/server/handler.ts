import "server-only";

import { randomUUID } from "node:crypto";

import { AppError, ERROR_CODES } from "@/shared/api/errors";
import {
  createBffHandler,
  type BffContext,
  type BffRouteHandler,
} from "@/shared/api/server/bff-handler";

import {
  checkoutRequestSchema,
  quoteRequestSchema,
} from "../schemas";
import {
  checkoutPlaceOrderUpstream,
  checkoutQuoteUpstream,
  type CheckoutServerContext,
} from "./upstream";

function checkoutContext(ctx: BffContext<unknown>): CheckoutServerContext {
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

function resolveIdempotencyKey(request: Request): string {
  const incoming = request.headers.get("idempotency-key")?.trim();
  if (incoming && incoming.length >= 8 && incoming.length <= 128) {
    return incoming;
  }
  return randomUUID();
}

/** POST /api/checkout/quote - deterministic quote for the current cart. */
export const checkoutQuoteHandler: BffRouteHandler = createBffHandler(
  {
    auth: "client",
    csrf: true,
    schema: quoteRequestSchema,
  },
  async (ctx) => checkoutQuoteUpstream(checkoutContext(ctx), ctx.body),
);

/** POST /api/checkout - place the order (201), forwarding Idempotency-Key. */
export const checkoutHandler: BffRouteHandler = createBffHandler(
  {
    auth: "client",
    csrf: true,
    schema: checkoutRequestSchema,
    successStatus: 201,
  },
  async (ctx) => {
    const idempotencyKey = resolveIdempotencyKey(ctx.request);
    return checkoutPlaceOrderUpstream(
      checkoutContext(ctx),
      ctx.body,
      idempotencyKey,
    );
  },
);

export const checkoutPlaceOrderHandler = checkoutHandler;
