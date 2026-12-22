import { describe, expect, it } from "vitest";

import {
  loginRequestSchema,
  sessionUserSchema,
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
