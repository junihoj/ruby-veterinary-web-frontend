import type { FieldValues, Path, UseFormSetError } from "react-hook-form";

import { AppError, ERROR_CODES } from "@/shared/api/errors";
import { getFieldErrorDetails } from "@/shared/lib/form-errors";

export function authErrorMessage(error: unknown, phone: string): string {
  if (!(error instanceof AppError)) {
    return "Something went wrong. Please try again.";
  }
  if (error.status === 401 || error.code === "INVALID_CREDENTIALS") {
    return "Email or password is incorrect.";
  }
  if (error.code === "EMAIL_TAKEN") {
    return "An account with this email already exists.";
  }
  if (error.status === 429 || error.code === ERROR_CODES.RATE_LIMITED) {
    return "Too many attempts. Please wait a few minutes and try again.";
  }
  if (error.status >= 500) {
    return `${error.message} If you need help now, call ${phone}.`;
  }
  return error.message;
}

export function applyFieldErrors<T extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<T>,
  allowed: readonly Path<T>[],
): boolean {
  let mapped = false;
  for (const detail of getFieldErrorDetails(error)) {
    if ((allowed as readonly string[]).includes(detail.field)) {
      setError(detail.field as Path<T>, {
        type: "server",
        message: detail.issue,
      });
      mapped = true;
    }
  }
  return mapped;
}
