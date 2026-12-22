"use client";

import { apiFetch } from "@/shared/api/client";

import type {
  AcceptedResponse,
  ForgotPasswordRequest,
  LoginRequest,
  LoginResponse,
  RefreshResponse,
  RegisterRequest,
  RegisterResponse,
  ResetPasswordRequest,
  SessionResponse,
  VerifiedEmailResponse,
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

export function staffLoginWithPassword(
  input: LoginRequest,
): Promise<LoginResponse> {
  return apiFetch<LoginResponse>("/api/auth/staff/login", {
    method: "POST",
    json: input,
  });
}

export function registerAccount(
  input: RegisterRequest,
): Promise<RegisterResponse> {
  return apiFetch<RegisterResponse>("/api/auth/register", {
    method: "POST",
    json: input,
  });
}

export function requestPasswordReset(
  input: ForgotPasswordRequest,
): Promise<AcceptedResponse> {
  return apiFetch<AcceptedResponse>("/api/auth/forgot-password", {
    method: "POST",
    json: input,
  });
}

export function resetPassword(input: ResetPasswordRequest): Promise<void> {
  return apiFetch<void>("/api/auth/reset-password", {
    method: "POST",
    json: input,
  });
}

export function verifyEmailToken(token: string): Promise<VerifiedEmailResponse> {
  return apiFetch<VerifiedEmailResponse>("/api/auth/verify-email", {
    method: "POST",
    json: { token },
  });
}

export function resendVerificationEmail(): Promise<AcceptedResponse> {
  return apiFetch<AcceptedResponse>("/api/auth/resend-verification", {
    method: "POST",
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
