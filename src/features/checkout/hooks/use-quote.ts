"use client";

import { useQuery } from "@tanstack/react-query";

import { queryKeys } from "@/shared/config/query-keys";

import { fetchQuote } from "../api/client";
import type {
  FulfilmentMethod,
  ShippingAddressParsed,
} from "../api/schemas";
import type { Quote } from "../api/types";

export interface UseQuoteParams {
  fulfilmentMethod: FulfilmentMethod;
  shippingAddress?: ShippingAddressParsed;
  enabled?: boolean;
}

export function quoteQueryKey(
  fulfilmentMethod: FulfilmentMethod,
  shippingAddress?: ShippingAddressParsed,
) {
  return [
    ...queryKeys.checkout.quote,
    fulfilmentMethod,
    shippingAddress ? JSON.stringify(shippingAddress) : "none",
  ] as const;
}

export function useQuote({
  fulfilmentMethod,
  shippingAddress,
  enabled = true,
}: UseQuoteParams) {
  return useQuery<Quote>({
    queryKey: quoteQueryKey(fulfilmentMethod, shippingAddress),
    queryFn: () =>
      fetchQuote({
        fulfilmentMethod,
        ...(shippingAddress ? { shippingAddress } : {}),
      }),
    enabled,
    staleTime: 15_000,
    retry: false,
  });
}
