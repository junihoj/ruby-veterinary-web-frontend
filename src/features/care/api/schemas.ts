import { z } from "zod";

/** POST /api/v1/appointment-requests runtime contract (API DTO is empty in OpenAPI). */
export const appointmentRequestApiSchema = z
  .object({
    contactName: z
      .string()
      .trim()
      .min(1, "Enter your full name.")
      .max(200, "Name must be 200 characters or fewer."),
    contactPhone: z
      .string()
      .trim()
      .regex(
        /^\+[1-9]\d{6,14}$/,
        "Enter a phone number in international format, e.g. +2348012345678.",
      ),
    contactEmail: z
      .string()
      .trim()
      .min(1, "Enter your email address.")
      .email("Enter a valid email address.")
      .max(320),
    petName: z
      .string()
      .trim()
      .min(1, "Enter your pet's name.")
      .max(200),
    petSpecies: z.enum(["dog", "cat", "other"]).optional(),
    reason: z
      .string()
      .trim()
      .min(1, "Tell us briefly how we can help.")
      .max(2000, "Please keep this under 2000 characters."),
    preferredWindowStart: z.string().optional(),
    preferredWindowEnd: z.string().optional(),
    urgency: z.enum(["routine", "soon", "urgent"]).optional(),
  })
  .superRefine((value, ctx) => {
    const start = value.preferredWindowStart?.trim();
    const end = value.preferredWindowEnd?.trim();
    if (start && Number.isNaN(Date.parse(start))) {
      ctx.addIssue({
        code: "custom",
        path: ["preferredWindowStart"],
        message: "Enter a valid preferred start date/time.",
      });
    }
    if (end && Number.isNaN(Date.parse(end))) {
      ctx.addIssue({
        code: "custom",
        path: ["preferredWindowEnd"],
        message: "Enter a valid preferred end date/time.",
      });
    }
    if (start && end && Date.parse(end) < Date.parse(start)) {
      ctx.addIssue({
        code: "custom",
        path: ["preferredWindowEnd"],
        message: "The end of the window must be after the start.",
      });
    }
  });

export type AppointmentRequestInput = z.input<
  typeof appointmentRequestApiSchema
>;
export type AppointmentRequestParsed = z.output<
  typeof appointmentRequestApiSchema
>;

export const appointmentRequestFormSchema = appointmentRequestApiSchema.and(
  z.object({
    consent: z.boolean().refine((value) => value === true, {
      message: "Please agree so we can contact you about this request.",
    }),
  }),
);

export type AppointmentRequestFormValues = z.input<
  typeof appointmentRequestFormSchema
>;

export interface AppointmentRequestResult {
  appointmentRequestId: string;
  status: string;
}
