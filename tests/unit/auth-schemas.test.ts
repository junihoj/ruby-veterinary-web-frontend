import { describe, expect, it } from "vitest";

import {
  forgotPasswordRequestSchema,
  loginRequestSchema,
  registerFormSchema,
  registerRequestSchema,
  resetPasswordFormSchema,
  resetPasswordRequestSchema,
  sessionUserSchema,
  verifyEmailRequestSchema,
} from "@/features/auth/api/schemas";

describe("loginRequestSchema", () => {
  it("trims and lowercases the email while preserving the password", () => {
    const parsed = loginRequestSchema.parse({
      email: "  Owner@Example.TEST ",
      password: "  secret pass ",
    });
    expect(parsed).toEqual({
      email: "owner@example.test",
      password: "  secret pass ",
    });
  });

  it("reports field-level errors for invalid email and missing password", () => {
    const result = loginRequestSchema.safeParse({
      email: "not-an-email",
      password: "",
    });
    expect(result.success).toBe(false);
    if (result.success) return;
    const fields = result.error.issues.map((issue) => issue.path.join("."));
    expect(fields).toContain("email");
    expect(fields).toContain("password");
  });

  it("validates registration, password and verification contracts", () => {
    const register = registerRequestSchema.parse({
      email: " New@Example.TEST ",
      password: "1234567890",
      displayName: " ",
      phone: "",
    });
    expect(register).toEqual({
      email: "new@example.test",
      password: "1234567890",
      displayName: undefined,
      phone: undefined,
    });
    expect(
      registerRequestSchema.safeParse({
        email: "a@b.co",
        password: "short",
      }).success,
    ).toBe(false);
    expect(
      registerFormSchema.safeParse({
        displayName: "Sam",
        email: "owner@example.test",
        phone: "",
        password: "1234567890",
        confirmPassword: "1234567891",
        consent: true,
      }).success,
    ).toBe(false);
    expect(forgotPasswordRequestSchema.safeParse({ email: "a@b.co" }).success).toBe(
      true,
    );
    expect(
      resetPasswordRequestSchema.safeParse({
        token: "token",
        newPassword: "1234567890",
      }).success,
    ).toBe(true);
    expect(
      resetPasswordFormSchema.safeParse({
        newPassword: "1234567890",
        confirmPassword: "1234567890",
      }).success,
    ).toBe(true);
    expect(verifyEmailRequestSchema.safeParse({ token: "token" }).success).toBe(
      true,
    );
  });

  it("accepts the minimum shape of a session user", () => {
    const parsed = sessionUserSchema.parse({
      id: "user-1",
      email: "owner@example.test",
      displayName: null,
      kind: "client",
      roles: ["client"],
      permissions: [],
      emailVerified: false,
    });
    expect(parsed.kind).toBe("client");
    expect(parsed.displayName).toBeNull();
  });
});
