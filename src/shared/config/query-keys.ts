/**
 * Query-key conventions shared across features. Feature key factories extend
 * these roots so invalidation stays predictable.
 */
export const queryKeys = {
  auth: {
    session: ["auth", "session"] as const,
  },
  account: {
    root: ["account"] as const,
    pets: ["account", "pets"] as const,
    subscriptions: ["account", "subscriptions"] as const,
  },
  orders: {
    root: ["orders"] as const,
    list: ["orders", "list"] as const,
  },
} as const;
