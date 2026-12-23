import "server-only";

import { upstreamRequest } from "@/shared/api/server/upstream";

import type {
  CheckoutRequestParsed,
  QuoteRequestParsed,
  ShippingAddressParsed,
} from "../schemas";
import type { CheckoutOrder, Quote } from "../types";

export interface CheckoutServerContext {
  accessToken: string;
  requestId: string;
  clientIp: string | null;
  userAgent: string | null;
}

function baseOptions(context: CheckoutServerContext) {
  return {
    accessToken: context.accessToken,
    requestId: context.requestId,
    clientIp: context.clientIp,
    userAgent: context.userAgent,
  };
}

function compactAddress(address: ShippingAddressParsed) {
  return {
    ...(address.line1 ? { line1: address.line1 } : {}),
    ...(address.line2 ? { line2: address.line2 } : {}),
    ...(address.city ? { city: address.city } : {}),
    ...(address.postalCode ? { postalCode: address.postalCode } : {}),
    ...(address.country ? { country: address.country } : {}),
  };
}

export function checkoutQuoteUpstream(
  context: CheckoutServerContext,
  input: QuoteRequestParsed,
): Promise<Quote> {
  return upstreamRequest<Quote>({
    method: "POST",
    path: "/checkout/quote",
    body: {
      ...(input.fulfilmentMethod
        ? { fulfilmentMethod: input.fulfilmentMethod }
        : {}),
      ...(input.shippingAddress
        ? { shippingAddress: compactAddress(input.shippingAddress) }
        : {}),
    },
    ...baseOptions(context),
  });
}

export function checkoutPlaceOrderUpstream(
  context: CheckoutServerContext,
  input: CheckoutRequestParsed,
  idempotencyKey: string,
): Promise<CheckoutOrder> {
  return upstreamRequest<CheckoutOrder>({
    method: "POST",
    path: "/checkout",
    body: {
      fulfilmentMethod: input.fulfilmentMethod,
      ...(input.shippingAddress
        ? { shippingAddress: compactAddress(input.shippingAddress) }
        : {}),
    },
    idempotencyKey,
    ...baseOptions(context),
  });
}
