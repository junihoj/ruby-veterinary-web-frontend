import { z } from "zod";

export const fulfilmentMethodSchema = z.enum(["ship", "pickup", "digital"]);
export type FulfilmentMethod = z.infer<typeof fulfilmentMethodSchema>;

const optionalAddressField = (max: number, label: string) =>
  z
    .string()
    .trim()
    .max(max, `${label} must be ${max} characters or fewer.`)
    .optional()
    .transform((value) => (value && value.length > 0 ? value : undefined));

/** API shipping address shape shared by quote and checkout requests. */
export const shippingAddressSchema = z
  .object({
    line1: optionalAddressField(200, "Address line 1"),
    line2: optionalAddressField(200, "Address line 2"),
    city: optionalAddressField(120, "Town or city"),
    postalCode: optionalAddressField(20, "Postcode"),
    country: optionalAddressField(60, "Country"),
  })
  .strict();

export type ShippingAddressInput = z.input<typeof shippingAddressSchema>;
export type ShippingAddressParsed = z.output<typeof shippingAddressSchema>;

/**
 * POST /checkout/quote runtime shape. `fulfilmentMethod` defaults to ship on
 * the API; card/payment fields are rejected at the BFF.
 */
export const quoteRequestSchema = z
  .object({
    fulfilmentMethod: fulfilmentMethodSchema.optional(),
    shippingAddress: shippingAddressSchema.optional(),
  })
  .strict();

export type QuoteRequestInput = z.input<typeof quoteRequestSchema>;
export type QuoteRequestParsed = z.output<typeof quoteRequestSchema>;

/**
 * POST /checkout runtime shape. No card data and no paymentMethodToken: the
 * browser only ever leaves our origin for the hosted gateway URL.
 */
export const checkoutRequestSchema = z
  .object({
    fulfilmentMethod: fulfilmentMethodSchema,
    shippingAddress: shippingAddressSchema.optional(),
  })
  .strict();

export type CheckoutRequestInput = z.input<typeof checkoutRequestSchema>;
export type CheckoutRequestParsed = z.output<typeof checkoutRequestSchema>;

/** Raw controlled values for the delivery address form. */
export interface ShippingAddressValues {
  line1: string;
  line2: string;
  city: string;
  postalCode: string;
  country: string;
}

export const EMPTY_SHIPPING_ADDRESS: ShippingAddressValues = {
  line1: "",
  line2: "",
  city: "",
  postalCode: "",
  country: "",
};

/**
 * Client-side delivery validation: delivery requires line1, city, postalCode
 * and country. The API remains the final authority on accepted addresses.
 */
export const deliveryAddressFormSchema = z.object({
  line1: z
    .string()
    .trim()
    .min(1, "Enter the first line of the delivery address.")
    .max(200, "Address line 1 must be 200 characters or fewer."),
  line2: z
    .string()
    .trim()
    .max(200, "Address line 2 must be 200 characters or fewer.")
    .optional()
    .transform((value) => (value && value.length > 0 ? value : undefined)),
  city: z
    .string()
    .trim()
    .min(1, "Enter the town or city.")
    .max(120, "Town or city must be 120 characters or fewer."),
  postalCode: z
    .string()
    .trim()
    .min(1, "Enter the postcode.")
    .max(20, "Postcode must be 20 characters or fewer."),
  country: z
    .string()
    .trim()
    .min(1, "Enter the country.")
    .max(60, "Country must be 60 characters or fewer."),
});

export type DeliveryAddressParsed = z.output<typeof deliveryAddressFormSchema>;

export function deliveryAddressErrors(
  error: z.ZodError,
): Partial<Record<keyof ShippingAddressValues, string>> {
  const result: Partial<Record<keyof ShippingAddressValues, string>> = {};
  for (const issue of error.issues) {
    const field = issue.path[0];
    if (
      field === "line1" ||
      field === "line2" ||
      field === "city" ||
      field === "postalCode" ||
      field === "country"
    ) {
      if (!result[field]) result[field] = issue.message;
    }
  }
  return result;
}

/** Normalize form values into the API shipping address payload when valid. */
export function parseDeliveryAddress(
  values: ShippingAddressValues,
):
  | { success: true; data: DeliveryAddressParsed }
  | {
      success: false;
      errors: Partial<Record<keyof ShippingAddressValues, string>>;
    } {
  const parsed = deliveryAddressFormSchema.safeParse(values);
  if (!parsed.success) {
    return { success: false, errors: deliveryAddressErrors(parsed.error) };
  }
  return { success: true, data: parsed.data };
}
