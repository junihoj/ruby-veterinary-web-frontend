import { AppError, ERROR_CODES } from "@/shared/api/errors";

export function accountActionErrorMessage(
  error: unknown,
  phone: string,
  fallback = "We could not complete that request. Please try again.",
): string {
  if (!(error instanceof AppError)) return fallback;
  if (error.code === "PAYMENT_METHOD_REQUIRED") {
    return `Resuming this subscription requires a stored payment method. Call ${phone} to update your payment details.`;
  }
  if (error.status === 404) {
    return "That record could not be found. Refresh the page and try again.";
  }
  if (error.status === 401) {
    return "Your session has ended. Please sign in again.";
  }
  if (error.status === 429 || error.code === ERROR_CODES.RATE_LIMITED) {
    return "Too many requests. Please wait a moment and try again.";
  }
  if (error.status >= 500) {
    return `${error.message} If you need help now, call ${phone}.`;
  }
  return error.message;
}
