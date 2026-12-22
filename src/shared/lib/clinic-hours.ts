import type { ClinicHoursDay } from "@/shared/config/clinic";

export interface ClinicOpenStatus {
  open: boolean;
  /** "Open now" or "Closed" */
  label: string;
  /** "closes 18:00" / "opens 09:00 tomorrow" / "opens 09:00 Mon" */
  detail: string;
}

const WEEKDAY_INDEX: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

const SHORT_DAY = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

function parseMinutes(value: string | null): number | null {
  if (!value) return null;
  const match = /^(\d{1,2}):(\d{2})$/.exec(value.trim());
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) return null;
  return hours * 60 + minutes;
}

function formatMinutes(minutes: number): string {
  const hours = String(Math.floor(minutes / 60)).padStart(2, "0");
  const mins = String(minutes % 60).padStart(2, "0");
  return `${hours}:${mins}`;
}

function getZonedNow(
  now: Date,
  timezone: string,
): { weekday: number; minutes: number } {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: timezone,
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const map = new Map(parts.map((part) => [part.type, part.value]));
  const weekday = WEEKDAY_INDEX[map.get("weekday") ?? ""] ?? now.getDay();
  const hour = Number(map.get("hour") ?? "0");
  const minute = Number(map.get("minute") ?? "0");
  return { weekday, minutes: hour * 60 + minute };
}

/**
 * Compute the open/closed state in the clinic timezone from static business
 * hours. Deterministic for a supplied `now`, so server rendering and tests
 * agree. The public shell still displays the raw hours text if this status is
 * degraded or JavaScript is unavailable.
 */
export function getClinicOpenStatus(
  now: Date,
  hours: readonly ClinicHoursDay[],
  timezone: string,
): ClinicOpenStatus {
  const zoned = getZonedNow(now, timezone);
  const byDay = new Map(hours.map((day) => [day.weekday, day]));
  const today = byDay.get(zoned.weekday);

  if (today && !today.closed) {
    const opens = parseMinutes(today.opensAt);
    const closes = parseMinutes(today.closesAt);
    if (opens !== null && closes !== null && closes > opens) {
      if (zoned.minutes >= opens && zoned.minutes < closes) {
        return {
          open: true,
          label: "Open now",
          detail: `closes ${formatMinutes(closes)}`,
        };
      }
      if (zoned.minutes < opens) {
        return {
          open: false,
          label: "Closed",
          detail: `opens ${formatMinutes(opens)} today`,
        };
      }
    }
  }

  for (let offset = 1; offset <= 7; offset += 1) {
    const weekday = (zoned.weekday + offset) % 7;
    const day = byDay.get(weekday);
    if (!day || day.closed) continue;
    const opens = parseMinutes(day.opensAt);
    if (opens === null) continue;
    const when = offset === 1 ? "tomorrow" : SHORT_DAY[weekday];
    return {
      open: false,
      label: "Closed",
      detail: `opens ${formatMinutes(opens)} ${when}`,
    };
  }

  return { open: false, label: "Closed", detail: "call us for hours" };
}
