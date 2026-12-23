"use client";

import { apiFetch } from "@/shared/api/client";

import type {
  CreateSubscriptionInput,
  SubscriptionUpdateInput,
} from "./schemas";
import type {
  AccountDeletionRequested,
  DataExportQueued,
  Subscription,
} from "./types";

export function updateSubscription(
  subscriptionId: string,
  input: SubscriptionUpdateInput,
): Promise<Subscription> {
  return apiFetch<Subscription>(
    `/api/account/subscriptions/${encodeURIComponent(subscriptionId)}`,
    {
      method: "PATCH",
      json: input,
    },
  );
}

export function createSubscription(
  input: CreateSubscriptionInput,
): Promise<Subscription> {
  return apiFetch<Subscription>("/api/account/subscriptions", {
    method: "POST",
    json: input,
  });
}

export function requestDataExport(): Promise<DataExportQueued> {
  return apiFetch<DataExportQueued>("/api/account/data-export", {
    method: "POST",
  });
}

export function requestAccountDeletion(): Promise<AccountDeletionRequested> {
  return apiFetch<AccountDeletionRequested>(
    "/api/account/deletion-request",
    {
      method: "POST",
    },
  );
}
