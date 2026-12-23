import "server-only";

import { upstreamRequest } from "@/shared/api/server/upstream";

import type { AddCartItemParsed, UpdateCartItemParsed } from "../schemas";
import type { Cart, CartItem } from "../types";

export interface CartServerContext {
  accessToken: string;
  requestId: string;
  clientIp: string | null;
  userAgent: string | null;
}

function baseOptions(context: CartServerContext) {
  return {
    accessToken: context.accessToken,
    requestId: context.requestId,
    clientIp: context.clientIp,
    userAgent: context.userAgent,
  };
}

export function fetchCartUpstream(context: CartServerContext): Promise<Cart> {
  return upstreamRequest<Cart>({
    method: "GET",
    path: "/cart",
    ...baseOptions(context),
  });
}

export function addCartItemUpstream(
  context: CartServerContext,
  input: AddCartItemParsed,
): Promise<CartItem> {
  return upstreamRequest<CartItem>({
    method: "POST",
    path: "/cart/items",
    body: {
      quantity: input.quantity,
      ...(input.variantId ? { variantId: input.variantId } : {}),
      ...(input.petId ? { petId: input.petId } : {}),
      ...(input.components?.length
        ? {
            components: input.components.map((component) => ({
              slotId: component.slotId,
              productId: component.productId,
              variantId: component.variantId,
              quantity: component.quantity,
            })),
          }
        : {}),
    },
    ...baseOptions(context),
  });
}

export function updateCartItemUpstream(
  context: CartServerContext,
  itemId: string,
  input: UpdateCartItemParsed,
): Promise<Cart> {
  return upstreamRequest<Cart>({
    method: "PATCH",
    path: `/cart/items?itemId=${encodeURIComponent(itemId)}`,
    body: { quantity: input.quantity },
    ...baseOptions(context),
  });
}

export function removeCartItemUpstream(
  context: CartServerContext,
  itemId: string,
): Promise<void> {
  return upstreamRequest<void>({
    method: "DELETE",
    path: `/cart/items?itemId=${encodeURIComponent(itemId)}`,
    ...baseOptions(context),
  });
}

export function clearCartUpstream(context: CartServerContext): Promise<void> {
  return upstreamRequest<void>({
    method: "DELETE",
    path: "/cart",
    ...baseOptions(context),
  });
}
