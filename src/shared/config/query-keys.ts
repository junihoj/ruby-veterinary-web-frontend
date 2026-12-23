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
    detail: (id: string) => ["order", id] as const,
    downloads: (id: string) => ["order-downloads", id] as const,
    returnLookup: (reference: string) =>
      ["orders", "return", reference] as const,
  },
  cart: {
    root: ["cart"] as const,
  },
  checkout: {
    quote: ["checkout", "quote"] as const,
  },
} as const;
