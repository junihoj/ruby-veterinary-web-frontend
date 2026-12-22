"use client";

import { useQuery } from "@tanstack/react-query";

import { queryKeys } from "@/shared/config/query-keys";

import { fetchAuthSession } from "../api/client";

export const authQueryKey = queryKeys.auth.session;

/** Client-side session query for the owner shell account island. */
export function useAuthSession() {
  return useQuery({
    queryKey: authQueryKey,
    queryFn: fetchAuthSession,
    staleTime: 30_000,
  });
}
