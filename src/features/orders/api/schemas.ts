import { z } from "zod";

const UUID_PATTERN =
  "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";

/** Order ids are `ord_<uuid>`; malformed params are rejected before upstream. */
export const orderIdSchema = z
  .string()
  .trim()
  .regex(new RegExp(`^ord_${UUID_PATTERN}$`, "i"), "Invalid order id.");

/** Download grant ids are `dgr_<uuid>`. */
export const downloadGrantIdSchema = z
  .string()
  .trim()
  .regex(new RegExp(`^dgr_${UUID_PATTERN}$`, "i"), "Invalid download id.");

/**
 * GET /orders query validation. Cursor is the prefixed last order id returned
 * in `meta.pagination.cursor`; limit is 1..100 (default 20 applied by handler).
 */
export const orderListQuerySchema = z.object({
  limit: z
    .string()
    .trim()
    .regex(/^\d+$/, "Limit must be a whole number.")
    .transform((value) => Number(value))
    .pipe(
      z
        .number()
        .int("Limit must be a whole number.")
        .min(1, "Limit must be at least 1.")
        .max(100, "Limit must be 100 or fewer."),
    )
    .optional(),
  cursor: orderIdSchema.optional(),
});

export type OrderListQueryParsed = z.output<typeof orderListQuerySchema>;

export function parseOrderListQuery(input: {
  limit?: string | null;
  cursor?: string | null;
}) {
  const raw: { limit?: string; cursor?: string } = {};
  const limit = input.limit?.trim();
  if (limit) raw.limit = limit;
  const cursor = input.cursor?.trim();
  if (cursor) raw.cursor = cursor;
  return orderListQuerySchema.safeParse(raw);
}
