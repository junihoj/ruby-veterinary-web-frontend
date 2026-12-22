"use client";

import { apiFetch } from "@/shared/api/client";

import type {
  LoginRequest,
  LoginResponse,
  RefreshResponse,
  SessionResponse,
} from "./schemas";

/** Browser callers for the auth BFF routes. Tokens never reach the browser. */
export function fetchAuthSession(): Promise<SessionResponse> {
  return apiFetch<SessionResponse>("/api/auth/session", {
    method: "GET",
    cache: "no-store",
  });
}

export function loginWithPassword(input: LoginRequest): Promise<LoginResponse> {
  return apiFetch<LoginResponse>("/api/auth/login", {
    method: "POST",
    json: input,
  });
}

export function refreshAuthSession(): Promise<RefreshResponse> {
  return apiFetch<RefreshResponse>("/api/auth/refresh", {
    method: "POST",
  });
}

export function logoutAuthSession(): Promise<void> {
  return apiFetch<void>("/api/auth/logout", {
    method: "POST",
  });
}
