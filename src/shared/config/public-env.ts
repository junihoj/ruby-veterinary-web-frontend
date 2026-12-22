import { z } from "zod";

/**
 * Public browser-visible configuration only. Never put API secrets or tokens
 * behind NEXT_PUBLIC_*.
 */
const publicEnvSchema = z.object({
  NEXT_PUBLIC_API_URL: z.string().url().default("http://localhost:3000/api/v1"),
  NEXT_PUBLIC_CHAT_ENABLED: z
    .string()
    .optional()
    .transform((value) => value === "true"),
  NEXT_PUBLIC_CHAT_SOCKET_PATH: z
    .string()
    .default("/api/v1/chat/socket.io"),
  NEXT_PUBLIC_CLINIC_PHONE: z.string().min(1).default("+2348139640640"),
  NEXT_PUBLIC_CLINIC_ADDRESS: z
    .string()
    .min(1)
    .default("1 Ruby Lane, London, GB"),
});

export type PublicEnv = z.infer<typeof publicEnvSchema>;

let cached: PublicEnv | null = null;

export function getPublicEnv(): PublicEnv {
  if (cached) return cached;
  const parsed = publicEnvSchema.safeParse({
    NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL,
    NEXT_PUBLIC_CHAT_ENABLED: process.env.NEXT_PUBLIC_CHAT_ENABLED,
    NEXT_PUBLIC_CHAT_SOCKET_PATH: process.env.NEXT_PUBLIC_CHAT_SOCKET_PATH,
    NEXT_PUBLIC_CLINIC_PHONE: process.env.NEXT_PUBLIC_CLINIC_PHONE,
    NEXT_PUBLIC_CLINIC_ADDRESS: process.env.NEXT_PUBLIC_CLINIC_ADDRESS,
  });
  if (!parsed.success) {
    throw new Error(
      `Invalid public environment: ${parsed.error.issues
        .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
        .join("; ")}`,
    );
  }
  cached = parsed.data;
  return cached;
}

/** Test helper: clear the memoized public env. */
export function resetPublicEnvCache(): void {
  cached = null;
}
