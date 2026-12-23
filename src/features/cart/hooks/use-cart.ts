"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { queryKeys } from "@/shared/config/query-keys";

import {
  addCartItem,
  clearCart,
  getCart,
  removeCartItem,
  updateCartItem,
} from "../api/client";
import type {
  AddCartItemInput,
  UpdateCartItemInput,
} from "../api/schemas";
import type { Cart } from "../api/types";
import { openCartDrawer } from "./use-cart-drawer";

export const cartQueryKey = queryKeys.cart.root;

export function useCart(options: { enabled?: boolean } = {}) {
  return useQuery<Cart>({
    queryKey: cartQueryKey,
    queryFn: getCart,
    enabled: options.enabled ?? true,
    staleTime: 15_000,
    retry: false,
  });
}

export function useAddCartItem() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: AddCartItemInput) => addCartItem(input),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: cartQueryKey });
      openCartDrawer();
    },
  });
}

export function useUpdateCartItem() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (variables: {
      itemId: string;
      input: UpdateCartItemInput;
    }) => updateCartItem(variables.itemId, variables.input),
    onSuccess: (cart) => {
      // PATCH returns the refreshed cart, so the badge/drawer update at once.
      queryClient.setQueryData<Cart>(cartQueryKey, cart);
    },
  });
}

export function useRemoveCartItem() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (itemId: string) => removeCartItem(itemId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: cartQueryKey });
    },
  });
}

export function useClearCart() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => clearCart(),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: cartQueryKey });
    },
  });
}
