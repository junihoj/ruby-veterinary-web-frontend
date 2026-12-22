import { z } from "zod";

/**
 * Isomorphic auth contracts used by both React Hook Form (Phase 1) and the
 * BFF login handler. Upstream response schemas stay server-side in
 * `api/server/upstream.ts`.
 */

export const loginRequestSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, "Enter your email address.")
    .email("Enter a valid email address.")
    .transform((value) => value.toLowerCase()),
  password: z.string().min(1, "Enter your password."),
});

export type LoginRequest = z.input<typeof loginRequestSchema>;
export type LoginRequestParsed = z.output<typeof loginRequestSchema>;

export const sessionUserSchema = z.object({
  id: z.string().min(1),
  email: z.string().min(1),
  displayName: z.string().nullable(),
  kind: z.enum(["client", "staff"]),
  roles: z.array(z.string()),
  permissions: z.array(z.string()),
  emailVerified: z.boolean(),
});

export type SessionUserResponse = z.infer<typeof sessionUserSchema>;

export const sessionResponseSchema = z.object({
  authenticated: z.boolean(),
  user: sessionUserSchema.nullable(),
});

export type SessionResponse = z.infer<typeof sessionResponseSchema>;

export interface LoginResponse {
  user: SessionUserResponse;
}

export interface RefreshResponse {
  user: SessionUserResponse;
}
