import { getClinicOpenStatus, type ClinicOpenStatus } from "@/shared/lib/clinic-hours";

import {
  CLINIC_TIMEZONE,
  DEFAULT_CLINIC_HOURS,
  getClinicDetails,
  type ClinicHoursDay,
} from "./clinic";

export interface ClinicHoursRow {
  weekday: number;
  label: string;
  value: string;
  isToday: boolean;
}

export interface ClinicShellData {
  name: string;
  /** Emergency / primary tap-to-call number used by the call bar. */
  phone: string;
  phoneHref: string;
  mainPhone: string;
  mainPhoneHref: string;
  address: string;
  email: string;
  timezone: string;
  hoursSummary: string;
  hoursStatus: ClinicOpenStatus;
  hoursRows: ClinicHoursRow[];
}

const WEEKDAY_LONG = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
] as const;

const WEEKDAY_ORDER = [1, 2, 3, 4, 5, 6, 0] as const;

export function telHref(phone: string): string {
  return `tel:${phone.replace(/[^\d+]/g, "")}`;
}

function weekdayLabelInTimezone(timezone: string, now = new Date()): number {
  const name = new Intl.DateTimeFormat("en-GB", {
    timeZone: timezone,
    weekday: "long",
  }).format(now);
  const index = WEEKDAY_LONG.indexOf(name as (typeof WEEKDAY_LONG)[number]);
  return index >= 0 ? index : now.getDay();
}

export function formatHoursRows(
  hours: readonly ClinicHoursDay[],
  timezone: string,
  now = new Date(),
): ClinicHoursRow[] {
  const byDay = new Map(hours.map((day) => [day.weekday, day]));
  const today = weekdayLabelInTimezone(timezone, now);
  return WEEKDAY_ORDER.map((weekday) => {
    const day = byDay.get(weekday);
    const value =
      !day || day.closed
        ? "Closed"
        : `${day.opensAt ?? ""}-${day.closesAt ?? ""}`;
    return {
      weekday,
      label: WEEKDAY_LONG[weekday],
      value,
      isToday: weekday === today,
    };
  });
}

export function summarizeHours(hours: readonly ClinicHoursDay[]): string {
  const byDay = new Map(hours.map((day) => [day.weekday, day]));
  const groups: Array<{ start: number; end: number; value: string }> = [];
  for (const weekday of WEEKDAY_ORDER) {
    const day = byDay.get(weekday);
    const value =
      !day || day.closed
        ? "Closed"
        : `${day.opensAt ?? ""}-${day.closesAt ?? ""}`;
    const current = groups[groups.length - 1];
    if (current && current.value === value) {
      current.end = weekday;
    } else {
      groups.push({ start: weekday, end: weekday, value });
    }
  }
  const short = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const parts = groups.map((group) => {
    const label =
      group.start === group.end
        ? short[group.start]
        : `${short[group.start]}-${short[group.end]}`;
    return `${label} ${group.value}`;
  });
  return `${parts.join(" · ")} · Emergency line 24/7`;
}

/** Static fallback shell data used when the public API is unavailable. */
export function getFallbackClinicShellData(now = new Date()): ClinicShellData {
  const details = getClinicDetails();
  return {
    name: details.name,
    phone: details.phone,
    phoneHref: details.phoneHref,
    mainPhone: details.phone,
    mainPhoneHref: details.phoneHref,
    address: details.address,
    email: details.email,
    timezone: details.timezone,
    hoursSummary: details.hoursSummary,
    hoursStatus: getClinicOpenStatus(
      now,
      DEFAULT_CLINIC_HOURS,
      CLINIC_TIMEZONE,
    ),
    hoursRows: formatHoursRows(DEFAULT_CLINIC_HOURS, CLINIC_TIMEZONE, now),
  };
}
