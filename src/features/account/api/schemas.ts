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

/**
 * POST /subscriptions - auto-refill creation from a paid order detail.
 * Consent is an explicit literal `true`; card/payment fields are never accepted.
 */
export const createSubscriptionSchema = z.object({
  variantId: z.string().trim().min(1, "Select an item.").max(120),
  frequency: z.enum(["monthly", "quarterly"]),
  petId: z
    .string()
    .trim()
    .max(120)
    .optional()
    .transform((value) => (value && value.length > 0 ? value : undefined)),
  sourceOrderId: z.string().trim().min(1, "Order is required.").max(120),
  consent: z.literal(true),
});

export type CreateSubscriptionInput = z.input<typeof createSubscriptionSchema>;
export type CreateSubscriptionParsed = z.output<typeof createSubscriptionSchema>;
