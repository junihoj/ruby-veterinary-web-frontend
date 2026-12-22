import "server-only";

import { AppError } from "@/shared/api/errors";
import { publicUpstreamRequest } from "@/shared/api/server/public-upstream";

import type {
  ClinicContact,
  ClinicDocumentDownload,
  ClinicDocumentSummary,
  ClinicHours,
  ServiceDetail,
  ServiceSummary,
  StaffProfile,
} from "../types";

async function fetchAllPages<T>(
  path: string,
  query: Record<string, string | number | undefined> = {},
): Promise<T[]> {
  const items: T[] = [];
  let cursor: string | undefined;
  // Bound the loop defensively; public content is small but a broken upstream
  // cursor must never hang a render.
  for (let page = 0; page < 20; page += 1) {
    const result = await publicUpstreamRequest<T[]>({
      path,
      query: { ...query, limit: 100, ...(cursor ? { cursor } : {}) },
    });
    items.push(...result.data);
    const pagination = result.meta?.pagination;
    if (!pagination?.hasMore || !pagination.cursor) break;
    cursor = pagination.cursor;
  }
  return items;
}

export async function fetchClinicContact(): Promise<ClinicContact> {
  const result = await publicUpstreamRequest<ClinicContact>({
    path: "/clinic/contact",
  });
  return result.data;
}

export async function fetchClinicHours(): Promise<ClinicHours> {
  const result = await publicUpstreamRequest<ClinicHours>({
    path: "/clinic/hours",
  });
  return result.data;
}

export function fetchServices(): Promise<ServiceSummary[]> {
  return fetchAllPages<ServiceSummary>("/services");
}

export async function fetchServiceBySlug(slug: string): Promise<ServiceDetail> {
  const result = await publicUpstreamRequest<ServiceDetail>({
    path: `/services/${encodeURIComponent(slug)}`,
  });
  return result.data;
}

export function fetchStaff(): Promise<StaffProfile[]> {
  return fetchAllPages<StaffProfile>("/staff");
}

export async function fetchStaffBySlug(slug: string): Promise<StaffProfile> {
  const result = await publicUpstreamRequest<StaffProfile>({
    path: `/staff/${encodeURIComponent(slug)}`,
  });
  return result.data;
}

export function fetchDocuments(): Promise<ClinicDocumentSummary[]> {
  return fetchAllPages<ClinicDocumentSummary>("/documents");
}

export async function fetchDocumentDownload(
  id: string,
): Promise<ClinicDocumentDownload> {
  const result = await publicUpstreamRequest<ClinicDocumentDownload>({
    path: `/documents/${encodeURIComponent(id)}`,
  });
  return result.data;
}

/** True when the upstream returned a 404 (content missing / unpublished). */
export function isNotFoundError(error: unknown): boolean {
  return error instanceof AppError && error.status === 404;
}

/** True when the upstream is unavailable (degrade instead of crashing). */
export function isDegradedError(error: unknown): boolean {
  if (!(error instanceof AppError)) return false;
  return error.status >= 500 || error.code === "UPSTREAM_UNAVAILABLE";
}
