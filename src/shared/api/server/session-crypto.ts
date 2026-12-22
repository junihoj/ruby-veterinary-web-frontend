import "server-only";

import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
  timingSafeEqual,
} from "node:crypto";

import { AppError } from "@/shared/api/errors";
import type { TokenPair } from "./session-types";

const VERSION = "v1";
const IV_BYTES = 12;
const ALGORITHM = "aes-256-gcm";

/**
 * Accept a base64/base64url-encoded 32-byte key or a 64-character hex key.
 * Returns the 32-byte key buffer or throws a descriptive configuration error.
 */
export function parseEncryptionKey(raw: string): Buffer {
  const trimmed = raw.trim();
  if (!trimmed) {
    throw new Error("SESSION_ENCRYPTION_KEY is required.");
  }
  let key: Buffer;
  if (/^[0-9a-fA-F]{64}$/.test(trimmed)) {
    key = Buffer.from(trimmed, "hex");
  } else {
    key = Buffer.from(trimmed, "base64");
  }
  if (key.length !== 32) {
    throw new Error(
      "SESSION_ENCRYPTION_KEY must be 32 bytes (base64/base64url or 64-char hex).",
    );
  }
  return key;
}

/** AES-256-GCM token sealing with a key from environment configuration. */
export class SessionCryptor {
  private readonly key: Buffer;

  constructor(key: string | Buffer) {
    this.key = typeof key === "string" ? parseEncryptionKey(key) : key;
    if (this.key.length !== 32) {
      throw new Error("SessionCryptor requires a 32-byte key.");
    }
  }

  seal(tokens: Pick<TokenPair, "accessToken" | "refreshToken">): string {
    const iv = randomBytes(IV_BYTES);
    const cipher = createCipheriv(ALGORITHM, this.key, iv);
    const plaintext = Buffer.from(
      JSON.stringify({
        accessToken: tokens.accessToken,
        refreshToken: tokens.refreshToken,
      }),
      "utf8",
    );
    const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()]);
    const tag = cipher.getAuthTag();
    return [
      VERSION,
      iv.toString("base64url"),
      tag.toString("base64url"),
      ciphertext.toString("base64url"),
    ].join(".");
  }

  open(sealed: string): Pick<TokenPair, "accessToken" | "refreshToken"> {
    try {
      const [version, ivEncoded, tagEncoded, dataEncoded] = sealed.split(".");
      if (version !== VERSION || !ivEncoded || !tagEncoded || !dataEncoded) {
        throw new Error("Unsupported session token format.");
      }
      const iv = Buffer.from(ivEncoded, "base64url");
      const tag = Buffer.from(tagEncoded, "base64url");
      const data = Buffer.from(dataEncoded, "base64url");
      const decipher = createDecipheriv(ALGORITHM, this.key, iv);
      decipher.setAuthTag(tag);
      const plaintext = Buffer.concat([decipher.update(data), decipher.final()]);
      const parsed = JSON.parse(plaintext.toString("utf8")) as {
        accessToken?: unknown;
        refreshToken?: unknown;
      };
      if (
        typeof parsed.accessToken !== "string" ||
        typeof parsed.refreshToken !== "string"
      ) {
        throw new Error("Session token payload is malformed.");
      }
      return {
        accessToken: parsed.accessToken,
        refreshToken: parsed.refreshToken,
      };
    } catch (cause) {
      throw new AppError({
        code: "SESSION_CORRUPT",
        message: "Your session could not be read. Please sign in again.",
        status: 401,
        cause,
      });
    }
  }
}

/** Constant-time comparison helper for lock tokens. */
export function safeTokenEquals(a: string, b: string): boolean {
  const left = createHash("sha256").update(a).digest();
  const right = createHash("sha256").update(b).digest();
  return timingSafeEqual(left, right);
}
