"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useRef, useState } from "react";

import { fetchOrderDetail, listOrders } from "@/features/orders";
import type { OrderSummary } from "@/features/orders";
import { queryKeys } from "@/shared/config/query-keys";

import {
  classifyReturnOrder,
  findOrderByPaymentReference,
} from "../components/order-return-matcher";

const DEFAULT_POLL_MS = 2500;
const DEFAULT_TIMEOUT_MS = 60_000;

export type ReturnStatus =
  | "missing"
  | "searching"
  | "confirming"
  | "success"
  | "failed"
  | "rx"
  | "timeout";

export interface UseReturnPollingOptions {
  pollMs?: number;
  timeoutMs?: number;
}

export interface ReturnPollingState {
  status: ReturnStatus;
  order: OrderSummary | null;
  isChecking: boolean;
  checkAgain: () => void;
}

/**
 * Resolve a hosted-payment return reference to one of the owner's orders.
 * Polls the order list while the webhook/DB catches up, then polls the matched
 * order until paid/failed, with a bounded timeout and explicit "Check again".
 */
export function useReturnPolling(
  reference: string | null,
  options: UseReturnPollingOptions = {},
): ReturnPollingState {
  const pollMs = options.pollMs ?? DEFAULT_POLL_MS;
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const queryClient = useQueryClient();
  const trimmed = reference?.trim() || null;
  const [cycle, setCycle] = useState(0);
  const [timedOut, setTimedOut] = useState(false);
  const deadlineRef = useRef(0);
  const invalidatedRef = useRef<string | null>(null);

  useEffect(() => {
    deadlineRef.current = Date.now() + timeoutMs;
    if (!trimmed) return;
    const timer = setTimeout(() => setTimedOut(true), timeoutMs);
    return () => clearTimeout(timer);
  }, [trimmed, cycle, timeoutMs]);

  const lookupQuery = useQuery<OrderSummary[]>({
    queryKey: [...queryKeys.orders.returnLookup(trimmed ?? "missing"), cycle],
    queryFn: async () => (await listOrders({ limit: 100 })).orders,
    enabled: Boolean(trimmed),
    staleTime: 0,
    retry: false,
    refetchInterval: (query) => {
      if (!trimmed) return false;
      const data = query.state.data;
      if (data && findOrderByPaymentReference(data, trimmed)) return false;
      if (Date.now() >= deadlineRef.current) return false;
      return pollMs;
    },
  });

  const matched =
    trimmed && lookupQuery.data
      ? findOrderByPaymentReference(lookupQuery.data, trimmed)
      : null;
  const matchedId = matched?.id ?? null;

  const detailQuery = useQuery<OrderSummary>({
    queryKey: [
      ...queryKeys.orders.detail(matchedId ?? "missing"),
      "return",
      cycle,
    ],
    queryFn: () => fetchOrderDetail(matchedId as string),
    enabled: Boolean(matchedId),
    initialData: matched ?? undefined,
    initialDataUpdatedAt: matched ? 0 : undefined,
    staleTime: 0,
    retry: false,
    refetchInterval: (query) => {
      const current = query.state.data;
      if (current && classifyReturnOrder(current) !== "pending") return false;
      if (Date.now() >= deadlineRef.current) return false;
      return pollMs;
    },
  });

  const order = detailQuery.data ?? matched;
  const orderKind = order ? classifyReturnOrder(order) : null;

  useEffect(() => {
    if (orderKind !== "success" || !order) return;
    const marker = `${order.id}:${cycle}`;
    if (invalidatedRef.current === marker) return;
    invalidatedRef.current = marker;
    void queryClient.invalidateQueries({ queryKey: queryKeys.cart.root });
    void queryClient.invalidateQueries({ queryKey: queryKeys.orders.root });
  }, [cycle, order, orderKind, queryClient]);

  const checkAgain = useCallback(() => {
    deadlineRef.current = Date.now() + timeoutMs;
    setTimedOut(false);
    setCycle((value) => value + 1);
  }, [timeoutMs]);

  let status: ReturnStatus;
  if (!trimmed) {
    status = "missing";
  } else if (order) {
    if (orderKind === "success") status = "success";
    else if (orderKind === "failed") status = "failed";
    else if (orderKind === "rx") status = "rx";
    else if (timedOut) status = "timeout";
    else status = "confirming";
  } else if (timedOut) {
    status = "timeout";
  } else {
    status = "searching";
  }

  return {
    status,
    order: order ?? null,
    isChecking: lookupQuery.isFetching || detailQuery.isFetching,
    checkAgain,
  };
}
