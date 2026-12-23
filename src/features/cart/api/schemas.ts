import { z } from "zod";

const idString = (label: string) =>
  z.string().trim().min(1, `${label} is required.`).max(120, `${label} is too long.`);

/** POST /cart/items nested composite selection. */
export const cartComponentSchema = z.object({
  slotId: idString("Slot"),
  productId: idString("Product"),
  variantId: idString("Variant"),
  quantity: z
    .number()
    .int("Quantity must be a whole number.")
    .min(1, "Quantity must be at least 1.")
    .max(999, "Quantity must be 999 or fewer."),
});

/**
 * POST /cart/items runtime shape. Either a `variantId` (simple/variable/fixed
 * composite) or `components[]` (sum-priced composite) identifies the item.
 * Card/payment fields are never accepted.
 */
export const addCartItemSchema = z
  .object({
    variantId: z
      .string()
      .trim()
      .max(120, "Variant is too long.")
      .optional()
      .transform((value) => (value && value.length > 0 ? value : undefined)),
    quantity: z
      .number()
      .int("Quantity must be a whole number.")
      .min(1, "Quantity must be at least 1.")
      .max(999, "Quantity must be 999 or fewer."),
    petId: z
      .string()
      .trim()
      .max(120, "Pet is too long.")
      .optional()
      .transform((value) => (value && value.length > 0 ? value : undefined)),
    components: z
      .array(cartComponentSchema)
      .max(50, "Too many selections.")
      .optional(),
  })
  .strict()
  .refine(
    (value) =>
      Boolean(value.variantId) ||
      (Array.isArray(value.components) && value.components.length > 0),
    { message: "Choose a variant or selections for this item." },
  );

/** PATCH /cart/items?itemId= - quantity 0 removes the line. */
export const updateCartItemSchema = z
  .object({
    quantity: z
      .number()
      .int("Quantity must be a whole number.")
      .min(0, "Quantity cannot be negative.")
      .max(999, "Quantity must be 999 or fewer."),
  })
  .strict();

export type AddCartItemInput = z.input<typeof addCartItemSchema>;
export type AddCartItemParsed = z.output<typeof addCartItemSchema>;
export type UpdateCartItemInput = z.input<typeof updateCartItemSchema>;
export type UpdateCartItemParsed = z.output<typeof updateCartItemSchema>;

/** Cart line ids are `cit_<uuid>`; anything else is rejected before upstream. */
export const cartItemIdSchema = z
  .string()
  .trim()
  .regex(
    /^cit_[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
    "Select a valid cart item.",
  );
