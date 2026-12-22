import { describe, expect, it } from "vitest";

import {
  SessionCryptor,
  parseEncryptionKey,
  safeTokenEquals,
} from "@/shared/api/server/session-crypto";

const HEX_KEY = "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";
const BASE64_KEY = Buffer.from(HEX_KEY, "hex").toString("base64");
const TOKENS = {
  accessToken: "access-token-value",
  refreshToken: "refresh-token-value",
};

describe("parseEncryptionKey", () => {
  it("accepts 64-char hex and base64 keys representing 32 bytes", () => {
    expect(parseEncryptionKey(HEX_KEY)).toHaveLength(32);
    expect(parseEncryptionKey(BASE64_KEY)).toHaveLength(32);
  });

  it("rejects empty, short or malformed keys", () => {
    expect(() => parseEncryptionKey("")).toThrow(/required/);
    expect(() => parseEncryptionKey("short")).toThrow(/32 bytes/);
    expect(() => parseEncryptionKey("zzzz")).toThrow(/32 bytes/);
  });
});

describe("SessionCryptor", () => {
  it("seals and opens tokens with AES-256-GCM", () => {
    const cryptor = new SessionCryptor(HEX_KEY);
    const sealed = cryptor.seal(TOKENS);
    expect(sealed.startsWith("v1.")).toBe(true);
    expect(sealed).not.toContain(TOKENS.accessToken);
    expect(sealed).not.toContain(TOKENS.refreshToken);
    expect(cryptor.open(sealed)).toEqual(TOKENS);
  });

  it("uses a fresh nonce per seal", () => {
    const cryptor = new SessionCryptor(HEX_KEY);
    expect(cryptor.seal(TOKENS)).not.toBe(cryptor.seal(TOKENS));
  });

  it("rejects tampered ciphertext, wrong keys, and malformed payloads", () => {
    const cryptor = new SessionCryptor(HEX_KEY);
    const sealed = cryptor.seal(TOKENS);
    const parts = sealed.split(".");
    parts[3] = `${parts[3].slice(0, -2)}aa`;
    expect(() => cryptor.open(parts.join("."))).toThrow(/could not be read/);

    const other = new SessionCryptor("abcdef0123456789abcdef0123456789abcdef0123456789abcdef0123456789");
    expect(() => other.open(sealed)).toThrow(/could not be read/);
    expect(() => cryptor.open("v2.a.b.c")).toThrow(/could not be read/);
    expect(() => cryptor.open("garbage")).toThrow(/could not be read/);

    try {
      cryptor.open("garbage");
    } catch (error) {
      expect(error).toMatchObject({ status: 401, code: "SESSION_CORRUPT" });
    }
  });
});

describe("safeTokenEquals", () => {
  it("compares tokens without direct string equality", () => {
    expect(safeTokenEquals("abc", "abc")).toBe(true);
    expect(safeTokenEquals("abc", "abd")).toBe(false);
  });
});
