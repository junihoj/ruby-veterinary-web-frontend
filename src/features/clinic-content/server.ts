import "server-only";

import {
  formatHoursRows,
  getFallbackClinicShellData,
  summarizeHours,
  telHref,
  type ClinicShellData,
} from "@/shared/config/clinic-shell";
import {
  DEFAULT_CLINIC_HOURS,
  type ClinicHoursDay,
} from "@/shared/config/clinic";
import { getClinicOpenStatus } from "@/shared/lib/clinic-hours";

import {
  fetchClinicContact,
  fetchClinicHours,
  fetchDocumentDownload,
  fetchDocuments,
  fetchServiceBySlug,
  fetchServices,
  fetchStaff,
  fetchStaffBySlug,
  isDegradedError,
  isNotFoundError,
} from "./api/server/upstream";
import type {
  ClinicContact,
  ClinicDocumentDownload,
  ClinicDocumentSummary,
  ClinicHours,
  ServiceDetail,
  ServiceSummary,
  StaffProfile,
} from "./api/types";

export { documentDownloadHandler } from "./api/server/handler";

export {
  fetchClinicContact as getClinicContact,
  fetchClinicHours as getClinicHours,
  fetchDocumentDownload as getDocumentDownload,
  fetchDocuments as getDocuments,
  fetchServiceBySlug as getServiceBySlug,
  fetchServices as getServices,
  fetchStaff as getStaff,
  fetchStaffBySlug as getStaffBySlug,
  isDegradedError,
  isNotFoundError,
  type ClinicContact,
  type ClinicDocumentDownload,
  type ClinicDocumentSummary,
  type ClinicHours,
  type ServiceDetail,
  type ServiceSummary,
  type StaffProfile,
};

export function formatAddress(address: ClinicContact["address"]): string {
  return [
    address.line1,
    address.line2,
    address.city,
    address.region,
    address.postalCode,
    address.country,
  ]
    .filter((part): part is string => Boolean(part && part.trim()))
    .join(", ");
}

export function formatClinicTime(value: string | null | undefined): string | null {
  if (!value) return null;
  return value.length >= 5 ? value.slice(0, 5) : value;
}

function toClinicHoursDays(hours: ClinicHours): ClinicHoursDay[] {
  const byDay = new Map(
    hours.standard.map((day) => [
      day.weekday,
      {
        weekday: day.weekday,
        opensAt: day.opensAt ? formatClinicTime(day.opensAt) : null,
        closesAt: day.closesAt ? formatClinicTime(day.closesAt) : null,
        closed: day.closed,
      } satisfies ClinicHoursDay,
    ]),
  );
  return [...byDay.values()];
}

export function clinicShellFromApi(
  contact: ClinicContact,
  hours: ClinicHours,
  now = new Date(),
): ClinicShellData {
  const standardDays = toClinicHoursDays(hours);
  const days = standardDays.length > 0 ? standardDays : [...DEFAULT_CLINIC_HOURS];
  const timezone = hours.timezone || "Europe/London";
  const staticStatus = getClinicOpenStatus(now, days, timezone);
  const closesAt = formatClinicTime(hours.effectiveToday.closesAt);
  const opensAt = formatClinicTime(hours.effectiveToday.opensAt);
  const hoursStatus = hours.openNow
    ? {
        open: true,
        label: "Open now",
        detail: closesAt ? `closes ${closesAt}` : "open now",
      }
    : {
        open: false,
        label: "Closed",
        detail:
          !hours.effectiveToday.closed && opensAt
            ? `opens ${opensAt} today`
            : staticStatus.detail,
      };
  const emergencyPhone = contact.emergencyPhone || contact.mainPhone;
  const mainPhone = contact.mainPhone || emergencyPhone;
  return {
    name: contact.name,
    phone: emergencyPhone,
    phoneHref: telHref(emergencyPhone),
    mainPhone,
    mainPhoneHref: telHref(mainPhone),
    address: formatAddress(contact.address),
    email: contact.email ?? getFallbackClinicShellData(now).email,
    timezone,
    hoursSummary: summarizeHours(days),
    hoursStatus,
    hoursRows: formatHoursRows(days, timezone, now),
  };
}

/**
 * Shell clinic data used by layouts. Never throws: falls back to static env
 * defaults when the public API is unavailable so emergency information stays
 * on screen.
 */
export async function getClinicShellData(
  now = new Date(),
): Promise<ClinicShellData> {
  try {
    const [contact, hours] = await Promise.all([
      fetchClinicContact(),
      fetchClinicHours(),
    ]);
    return clinicShellFromApi(contact, hours, now);
  } catch {
    return getFallbackClinicShellData(now);
  }
}
