import "server-only";

import { upstreamRequest } from "@/shared/api/server/upstream";

import type { SubscriptionUpdateParsed } from "../schemas";
import type {
  AccountDeletionRequested,
  DataExportQueued,
  OwnerPetSummary,
  Subscription,
} from "../types";

export interface AccountServerContext {
  accessToken: string;
  requestId: string;
  clientIp: string | null;
  userAgent: string | null;
}

export function fetchMyPets(
  context: AccountServerContext,
): Promise<OwnerPetSummary[]> {
  return upstreamRequest<OwnerPetSummary[]>({
    method: "GET",
    path: "/pets",
    accessToken: context.accessToken,
    requestId: context.requestId,
    clientIp: context.clientIp,
    userAgent: context.userAgent,
  });
}

export function fetchMySubscriptions(
  context: AccountServerContext,
): Promise<Subscription[]> {
  return upstreamRequest<Subscription[]>({
    method: "GET",
    path: "/subscriptions",
    accessToken: context.accessToken,
    requestId: context.requestId,
    clientIp: context.clientIp,
    userAgent: context.userAgent,
  });
}

export function updateSubscriptionUpstream(
  context: AccountServerContext,
  subscriptionId: string,
  input: SubscriptionUpdateParsed,
): Promise<Subscription> {
  return upstreamRequest<Subscription>({
    method: "PATCH",
    path: `/subscriptions/${encodeURIComponent(subscriptionId)}`,
    body: {
      status: input.status,
      ...(input.cancelReason ? { cancelReason: input.cancelReason } : {}),
    },
    accessToken: context.accessToken,
    requestId: context.requestId,
    clientIp: context.clientIp,
    userAgent: context.userAgent,
  });
}

export function requestDataExport(
  context: AccountServerContext,
): Promise<DataExportQueued> {
  return upstreamRequest<DataExportQueued>({
    method: "GET",
    path: "/auth/me/data-export",
    accessToken: context.accessToken,
    requestId: context.requestId,
    clientIp: context.clientIp,
    userAgent: context.userAgent,
  });
}

export function requestAccountDeletion(
  context: AccountServerContext,
): Promise<AccountDeletionRequested> {
  return upstreamRequest<AccountDeletionRequested>({
    method: "POST",
    path: "/auth/me/deletion-request",
    accessToken: context.accessToken,
    requestId: context.requestId,
    clientIp: context.clientIp,
    userAgent: context.userAgent,
  });
}
