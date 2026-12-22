import { z } from "zod";

/** PATCH /subscriptions/{id} runtime request shape (API DTO is empty in OpenAPI). */
export const subscriptionUpdateSchema = z.object({
  status: z.enum(["active", "paused", "cancelled"]),
  cancelReason: z
    .string()
    .trim()
    .max(500, "Cancellation reason must be 500 characters or fewer.")
    .optional()
    .transform((value) => (value && value.length > 0 ? value : undefined)),
});

export type SubscriptionUpdateInput = z.input<typeof subscriptionUpdateSchema>;
export type SubscriptionUpdateParsed = z.output<typeof subscriptionUpdateSchema>;

export const subscriptionIdSchema = z
  .string()
  .regex(/^sub_[0-9a-f-]{36}$/i, "Invalid subscription id.");
