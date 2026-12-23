"use client";

import { apiFetch } from "@/shared/api/client";

import type { AddCartItemInput, UpdateCartItemInput } from "./schemas";
import type { Cart, CartItem } from "./types";

export function getCart(): Promise<Cart> {
  return apiFetch<Cart>("/api/cart");
}

export function addCartItem(input: AddCartItemInput): Promise<CartItem> {
  return apiFetch<CartItem>("/api/cart/items", {
    method: "POST",
    json: input,
  });
}

export function updateCartItem(
  itemId: string,
  input: UpdateCartItemInput,
): Promise<Cart> {
  return apiFetch<Cart>(
    `/api/cart/items?itemId=${encodeURIComponent(itemId)}`,
    {
      method: "PATCH",
      json: input,
    },
  );
}

export function removeCartItem(itemId: string): Promise<void> {
  return apiFetch<void>(
    `/api/cart/items?itemId=${encodeURIComponent(itemId)}`,
    {
      method: "DELETE",
    },
  );
}

export function clearCart(): Promise<void> {
  return apiFetch<void>("/api/cart", { method: "DELETE" });
}
