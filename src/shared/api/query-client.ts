import { QueryClient } from "@tanstack/react-query";

/**
 * Defaults per frontend-development-plan.md §5.1:
 * - 30s stale for account data
 * - no global refetch-on-focus for staff tables
 * - bounded retries so auth/CSRF/validation failures surface immediately
 */
export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        gcTime: 5 * 60_000,
        refetchOnWindowFocus: false,
        retry: (failureCount, error) => {
          const status =
            error !== null && typeof error === "object" && "status" in error
              ? Number((error as { status?: unknown }).status)
              : 0;
          if (status >= 400 && status < 500) return false;
          return failureCount < 1;
        },
      },
      mutations: {
        retry: false,
      },
    },
  });
}
