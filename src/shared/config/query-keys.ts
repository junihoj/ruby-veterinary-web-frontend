/**
 * Query-key conventions shared across features. Feature key factories extend
 * these roots so invalidation stays predictable.
 */
export const queryKeys = {
  auth: {
    session: ["auth", "session"] as const,
  },
} as const;
