import { z } from "zod";

/** POST /api/v1/newsletter/subscribe runtime shape (OpenAPI DTO is empty). */
export const newsletterSubscribeSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, "Enter your email address.")
    .email("Enter a valid email address.")
    .max(320, "Email must be 320 characters or fewer.")
    .transform((value) => value.toLowerCase()),
  source: z.string().trim().max(100).optional(),
});

export type NewsletterSubscribeInput = z.input<
  typeof newsletterSubscribeSchema
>;
export type NewsletterSubscribeParsed = z.output<
  typeof newsletterSubscribeSchema
>;
