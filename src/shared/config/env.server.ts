import "server-only";

import { z } from "zod";

import { parseEncryptionKey } from "@/shared/api/server/session-crypto";

/** Development-only fallback; production must provide a real 32-byte key. */
export const DEV_SESSION_ENCRYPTION_KEY =
  Buffer.from("0123456789abcdef0123456789abcdef", "utf8").toString("base64");

const urlString = z.string().trim().url();

const baseEnvSchema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  API_INTERNAL_URL: urlString.default("http://localhost:3000/api/v1"),
  APP_ORIGIN: urlString.default("http://localhost:3001"),
  CSRF_EXTRA_ORIGINS: z.string().optional(),
  SESSION_REDIS_URL: z
    .string()
    .trim()
    .optional()
    .transform((value) => (value ? value : undefined)),
  SESSION_REDIS_KEY_PREFIX: z.string().min(1).default("web:sess:"),
  SESSION_ENCRYPTION_KEY: z.string().trim().optional(),
  SESSION_TTL_SECONDS: z.coerce.number().int().positive().default(2_592_000),
  SESSION_REFRESH_SKEW_SECONDS: z.coerce.number().int().nonnegative().default(60),
  SESSION_REFRESH_LOCK_TTL_MS: z.coerce.number().int().positive().default(10_000),
  SESSION_REFRESH_WAIT_TIMEOUT_MS: z.coerce.number().int().positive().default(3_000),
  SESSION_REFRESH_POLL_INTERVAL_MS: z.coerce.number().int().positive().default(50),
  UPSTREAM_TIMEOUT_MS: z.coerce.number().int().positive().default(10_000),
  TRUSTED_CLIENT_IP_HEADER: z.string().min(1).default("x-forwarded-for"),
});

export type ServerEnv = z.infer<typeof baseEnvSchema> & {
  SESSION_ENCRYPTION_KEY: string;
  SESSION_REDIS_URL: string | undefined;
  allowedOrigins: string[];
};

let cached: ServerEnv | null = null;

function parseServerEnv(raw: Record<string, string | undefined>): ServerEnv {
  const parsed = baseEnvSchema.safeParse({
    NODE_ENV: raw.NODE_ENV,
    API_INTERNAL_URL: raw.API_INTERNAL_URL,
    APP_ORIGIN: raw.APP_ORIGIN,
    CSRF_EXTRA_ORIGINS: raw.CSRF_EXTRA_ORIGINS,
    SESSION_REDIS_URL: raw.SESSION_REDIS_URL,
    SESSION_REDIS_KEY_PREFIX: raw.SESSION_REDIS_KEY_PREFIX,
    SESSION_ENCRYPTION_KEY: raw.SESSION_ENCRYPTION_KEY,
    SESSION_TTL_SECONDS: raw.SESSION_TTL_SECONDS,
    SESSION_REFRESH_SKEW_SECONDS: raw.SESSION_REFRESH_SKEW_SECONDS,
    SESSION_REFRESH_LOCK_TTL_MS: raw.SESSION_REFRESH_LOCK_TTL_MS,
    SESSION_REFRESH_WAIT_TIMEOUT_MS: raw.SESSION_REFRESH_WAIT_TIMEOUT_MS,
    SESSION_REFRESH_POLL_INTERVAL_MS: raw.SESSION_REFRESH_POLL_INTERVAL_MS,
    UPSTREAM_TIMEOUT_MS: raw.UPSTREAM_TIMEOUT_MS,
    TRUSTED_CLIENT_IP_HEADER: raw.TRUSTED_CLIENT_IP_HEADER,
  });

  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
      .join("; ");
    throw new Error(`Invalid server environment: ${issues}`);
  }

  const env = parsed.data;
  const isProduction = env.NODE_ENV === "production";
  let encryptionKey = env.SESSION_ENCRYPTION_KEY;

  if (isProduction) {
    if (!encryptionKey) {
      throw new Error(
        "Invalid server environment: SESSION_ENCRYPTION_KEY is required in production.",
      );
    }
    if (!env.SESSION_REDIS_URL) {
      throw new Error(
        "Invalid server environment: SESSION_REDIS_URL is required in production (in-memory sessions are dev/test only).",
      );
    }
  } else {
    encryptionKey ||= DEV_SESSION_ENCRYPTION_KEY;
  }

  try {
    parseEncryptionKey(encryptionKey);
  } catch (error) {
    throw new Error(
      `Invalid server environment: SESSION_ENCRYPTION_KEY: ${
        error instanceof Error ? error.message : String(error)
      }`,
    );
  }

  const allowedOrigins = [
    env.APP_ORIGIN,
    ...(env.CSRF_EXTRA_ORIGINS ?? "")
      .split(",")
      .map((origin) => origin.trim())
      .filter(Boolean),
  ];

  return {
    ...env,
    SESSION_ENCRYPTION_KEY: encryptionKey,
    allowedOrigins: [...new Set(allowedOrigins)],
  };
}

export function getServerEnv(): ServerEnv {
  if (cached) return cached;
  cached = parseServerEnv(process.env);
  return cached;
}

/** Test helper: parse an explicit env object without touching process.env. */
export function parseServerEnvForTests(
  raw: Record<string, string | undefined>,
): ServerEnv {
  return parseServerEnv(raw);
}

export function resetServerEnvCache(): void {
  cached = null;
}
