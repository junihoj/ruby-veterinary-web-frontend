import { AppError } from "@/shared/api/errors";

export interface FieldErrorDetail {
  field: string;
  issue: string;
}

/**
 * Extract BFF/API field-level validation details from an AppError so forms can
 * map them back onto inputs. Unknown shapes return an empty list.
 */
export function getFieldErrorDetails(error: unknown): FieldErrorDetail[] {
  if (!(error instanceof AppError) || !Array.isArray(error.details)) return [];
  const result: FieldErrorDetail[] = [];
  for (const detail of error.details) {
    if (
      detail !== null &&
      typeof detail === "object" &&
      "field" in detail &&
      "issue" in detail &&
      typeof (detail as { field?: unknown }).field === "string" &&
      typeof (detail as { issue?: unknown }).issue === "string"
    ) {
      result.push({
        field: (detail as { field: string }).field,
        issue: (detail as { issue: string }).issue,
      });
    }
  }
  return result;
}
