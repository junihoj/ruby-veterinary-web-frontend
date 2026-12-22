import { z } from "zod";

/**
 * Isomorphic auth contracts used by both React Hook Form (Phase 1) and the
 * BFF auth handlers. Upstream response schemas stay server-side in
 * `api/server/upstream.ts`.
 */

const emailField = z
  .string()
  .trim()
  .min(1, "Enter your email address.")
  .email("Enter a valid email address.")
  .transform((value) => value.toLowerCase());

export const loginRequestSchema = z.object({
  email: emailField,
  password: z.string().min(1, "Enter your password."),
});

export type LoginRequest = z.input<typeof loginRequestSchema>;
export type LoginRequestParsed = z.output<typeof loginRequestSchema>;

export const registerRequestSchema = z.object({
  email: emailField,
  password: z
    .string()
    .min(10, "Password must be at least 10 characters.")
    .max(200, "Password must be 200 characters or fewer."),
  displayName: z
    .string()
    .trim()
    .max(200, "Name must be 200 characters or fewer.")
    .optional()
    .transform((value) => (value && value.length > 0 ? value : undefined)),
  phone: z
    .string()
    .trim()
    .max(40, "Phone must be 40 characters or fewer.")
    .optional()
    .transform((value) => (value && value.length > 0 ? value : undefined)),
});

export type RegisterRequest = z.input<typeof registerRequestSchema>;
export type RegisterRequestParsed = z.output<typeof registerRequestSchema>;

export const registerFormSchema = z
  .object({
    displayName: z
      .string()
      .trim()
      .min(1, "Enter your full name.")
      .max(200, "Name must be 200 characters or fewer."),
    email: emailField,
    phone: z
      .string()
      .trim()
      .max(40, "Phone must be 40 characters or fewer.")
      .optional(),
    password: z
      .string()
      .min(10, "Password must be at least 10 characters.")
      .max(200, "Password must be 200 characters or fewer."),
    confirmPassword: z.string().min(1, "Confirm your password."),
    consent: z.boolean().refine((value) => value === true, {
      message: "Please agree to the terms and privacy policy to continue.",
    }),
  })
  .refine((value) => value.password === value.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match.",
  });

export type RegisterFormValues = z.input<typeof registerFormSchema>;

export const forgotPasswordRequestSchema = z.object({
  email: emailField,
});

export type ForgotPasswordRequest = z.input<
  typeof forgotPasswordRequestSchema
>;

export const resetPasswordRequestSchema = z.object({
  token: z
    .string()
    .min(1, "Reset token is missing.")
    .max(4096, "Reset token is too long."),
  newPassword: z
    .string()
    .min(10, "Password must be at least 10 characters.")
    .max(200, "Password must be 200 characters or fewer."),
});

export type ResetPasswordRequest = z.input<typeof resetPasswordRequestSchema>;
export type ResetPasswordRequestParsed = z.output<
  typeof resetPasswordRequestSchema
>;

export const resetPasswordFormSchema = z
  .object({
    newPassword: z
      .string()
      .min(10, "Password must be at least 10 characters.")
      .max(200, "Password must be 200 characters or fewer."),
    confirmPassword: z.string().min(1, "Confirm your new password."),
  })
  .refine((value) => value.newPassword === value.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match.",
  });

export type ResetPasswordFormValues = z.input<typeof resetPasswordFormSchema>;

export const verifyEmailRequestSchema = z.object({
  token: z
    .string()
    .min(1, "Verification token is missing.")
    .max(4096, "Verification token is too long."),
});

export type VerifyEmailRequest = z.input<typeof verifyEmailRequestSchema>;

export const authUserResponseSchema = z.object({
  id: z.string().min(1),
  email: z.string().min(1),
  displayName: z.string().nullable(),
  kind: z.enum(["client", "staff"]),
  roles: z.array(z.string()),
  emailVerified: z.boolean(),
});

export type AuthUserResponse = z.infer<typeof authUserResponseSchema>;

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

export interface RegisterResponse {
  user: AuthUserResponse;
}

export interface AcceptedResponse {
  status: "accepted";
}

export interface VerifiedEmailResponse {
  status: "verified";
}
