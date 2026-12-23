"use client";

import { useQuery } from "@tanstack/react-query";

import { apiFetch } from "@/shared/api/client";
import { queryKeys } from "@/shared/config/query-keys";

import type { CartPet } from "../api/types";

async function fetchCartPets(): Promise<CartPet[]> {
  try {
    const pets = await apiFetch<CartPet[]>("/api/pets");
    return Array.isArray(pets) ? pets : [];
  } catch {
    // Pet labels and Rx claim pickers degrade to a neutral fallback.
    return [];
  }
}

/**
 * Owner pets for Rx claims and cart line pet chips. Failures are non-fatal so
 * a pets outage never blocks cart or storefront rendering.
 */
export function useCartPets(enabled = true) {
  return useQuery<CartPet[]>({
    queryKey: queryKeys.account.pets,
    queryFn: fetchCartPets,
    enabled,
    staleTime: 60_000,
    retry: false,
  });
}
