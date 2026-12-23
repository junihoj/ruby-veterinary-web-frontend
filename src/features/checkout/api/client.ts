"use client";

import { apiFetch } from "@/shared/api/client";

import type {
  CheckoutRequestInput,
  QuoteRequestInput,
} from "./schemas";
import type { CheckoutOrder, Quote } from "./types";

export function fetchQuote(input: QuoteRequestInput): Promise<Quote> {
  return apiFetch<Quote>("/api/checkout/quote", {
    method: "POST",
    json: input,
  });
}

export function placeOrder(
  input: CheckoutRequestInput,
  idempotencyKey: string,
): Promise<CheckoutOrder> {
  return apiFetch<CheckoutOrder>("/api/checkout", {
    method: "POST",
    json: input,
    headers: { "Idempotency-Key": idempotencyKey },
  });
}
