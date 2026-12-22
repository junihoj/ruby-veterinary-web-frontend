import { getPublicEnv } from "./public-env";

export interface ClinicHoursDay {
  /** 0 = Sunday … 6 = Saturday */
  weekday: number;
  opensAt: string | null;
  closesAt: string | null;
  closed: boolean;
}

/**
 * Static fallback matching the API seed (business_hours). Public pages keep
 * the emergency header static/ISR; authoritative live hours are fetched from
 * GET /clinic/hours in Phase 1.
 */
export const DEFAULT_CLINIC_HOURS: readonly ClinicHoursDay[] = [
  { weekday: 1, opensAt: "09:00", closesAt: "18:00", closed: false },
  { weekday: 2, opensAt: "09:00", closesAt: "18:00", closed: false },
  { weekday: 3, opensAt: "09:00", closesAt: "18:00", closed: false },
  { weekday: 4, opensAt: "09:00", closesAt: "18:00", closed: false },
  { weekday: 5, opensAt: "09:00", closesAt: "18:00", closed: false },
  { weekday: 6, opensAt: "09:00", closesAt: "13:00", closed: false },
  { weekday: 0, opensAt: null, closesAt: null, closed: true },
];

export const CLINIC_TIMEZONE = "Europe/London";

export interface ClinicDetails {
  name: string;
  phone: string;
  phoneHref: string;
  address: string;
  email: string;
  timezone: string;
  hoursSummary: string;
}

export function formatPhoneDisplay(phone: string): string {
  const digits = phone.replace(/[^\d+]/g, "");
  if (/^\+234\d{10}$/.test(digits)) {
    return `${digits.slice(0, 4)} ${digits.slice(4, 7)} ${digits.slice(7, 10)} ${digits.slice(10)}`;
  }
  return phone;
}

export function getClinicDetails(): ClinicDetails {
  const env = getPublicEnv();
  const phone = env.NEXT_PUBLIC_CLINIC_PHONE.trim();
  return {
    name: "Ruby Veterinary Clinic",
    phone,
    phoneHref: `tel:${phone.replace(/[^\d+]/g, "")}`,
    address: env.NEXT_PUBLIC_CLINIC_ADDRESS,
    email: "hello@ruby-veterinary.example.com",
    timezone: CLINIC_TIMEZONE,
    hoursSummary: "Mon–Fri 09:00–18:00 · Sat 09:00–13:00 · Emergency line 24/7",
  };
}
