import { CLINIC_TIMEZONE } from "@/shared/config/clinic";

/** Format an ISO-8601 date in the clinic timezone, e.g. "14 Mar 2026". */
export function formatClinicDate(
  value: string | Date | null | undefined,
  options: Intl.DateTimeFormatOptions = {
    day: "numeric",
    month: "short",
    year: "numeric",
  },
): string {
  if (!value) return "";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: CLINIC_TIMEZONE,
    ...options,
  }).format(date);
}

/** Format an ISO-8601 timestamp with clinic-local date and time. */
export function formatClinicDateTime(
  value: string | Date | null | undefined,
): string {
  return formatClinicDate(value, {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
}
