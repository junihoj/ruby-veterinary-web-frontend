import type { SessionKind, TokenPair } from "@/shared/api/server/session-types";

export interface TestTokenClaims {
  sub: string;
  kind: SessionKind;
  roles: string[];
  permissions: string[];
  ver?: number;
}

/** Build an unsigned JWT-shaped access token for server-side claim decoding. */
export function makeAccessToken(claims: TestTokenClaims, label = "token"): string {
  const header = Buffer.from(
    JSON.stringify({ alg: "HS256", typ: "JWT" }),
    "utf8",
  ).toString("base64url");
  const payload = Buffer.from(
    JSON.stringify({
      sub: claims.sub,
      kind: claims.kind,
      roles: claims.roles,
      permissions: claims.permissions,
      ...(claims.ver !== undefined ? { ver: claims.ver } : {}),
      jti: label,
    }),
    "utf8",
  ).toString("base64url");
  return `${header}.${payload}.test-signature`;
}

export function makeTokenPair(
  label: string,
  options: {
    expiresIn?: number;
    sub?: string;
    kind?: SessionKind;
    roles?: string[];
    permissions?: string[];
  } = {},
): TokenPair {
  return {
    accessToken: makeAccessToken(
      {
        sub: options.sub ?? "user-1",
        kind: options.kind ?? "client",
        roles: options.roles ?? ["client"],
        permissions: options.permissions ?? ["pets:read"],
      },
      label,
    ),
    refreshToken: `refresh-${label}`,
    tokenType: "Bearer",
    expiresIn: options.expiresIn ?? 900,
  };
}
