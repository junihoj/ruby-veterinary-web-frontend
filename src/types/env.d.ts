/**
 * Documented environment contract for this app. Runtime validation lives in
 * `shared/config/env.server.ts` (server-only) and `shared/config/public-env.ts`
 * (browser-visible), both parsed with Zod at the boundary.
 */
declare global {
  namespace NodeJS {
    interface ProcessEnv {
      NODE_ENV?: "development" | "test" | "production";
      NEXT_PUBLIC_API_URL?: string;
      NEXT_PUBLIC_CHAT_ENABLED?: string;
      NEXT_PUBLIC_CHAT_SOCKET_PATH?: string;
      NEXT_PUBLIC_CLINIC_PHONE?: string;
      NEXT_PUBLIC_CLINIC_ADDRESS?: string;
      API_INTERNAL_URL?: string;
      APP_ORIGIN?: string;
      CSRF_EXTRA_ORIGINS?: string;
      SESSION_REDIS_URL?: string;
      SESSION_REDIS_KEY_PREFIX?: string;
      SESSION_ENCRYPTION_KEY?: string;
      SESSION_TTL_SECONDS?: string;
      SESSION_REFRESH_SKEW_SECONDS?: string;
      SESSION_REFRESH_LOCK_TTL_MS?: string;
      SESSION_REFRESH_WAIT_TIMEOUT_MS?: string;
      SESSION_REFRESH_POLL_INTERVAL_MS?: string;
      UPSTREAM_TIMEOUT_MS?: string;
      TRUSTED_CLIENT_IP_HEADER?: string;
      API_PUBLIC_ORIGIN?: string;
      STORAGE_PUBLIC_ORIGIN?: string;
      MEDIA_PUBLIC_ORIGINS?: string;
    }
  }
}

export {};
