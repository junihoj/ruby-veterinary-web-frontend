import { z } from "zod";

import { formatFileSize } from "@/shared/lib/format";

const UUID_PATTERN =
  "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
const E164_PATTERN = /^\+[1-9]\d{6,14}$/;
const ISO_COUNTRY_PATTERN = /^[A-Za-z]{2}$/;

export const MAX_HISTORY_UPLOAD_BYTES = 10_485_760;
export const MAX_HISTORY_UPLOADS = 8;
export const HISTORY_UPLOAD_MIME_TYPES = [
  "application/pdf",
  "image/jpeg",
] as const;
export type HistoryUploadMimeType = (typeof HISTORY_UPLOAD_MIME_TYPES)[number];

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
        E164_PATTERN,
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

const optionalText = (max: number, label: string) =>
  z
    .string()
    .trim()
    .max(max, `${label} must be ${max} characters or fewer.`)
    .optional()
    .transform((value) => (value && value.length > 0 ? value : undefined));

const countrySchema = z
  .string()
  .trim()
  .refine(
    (value) => value.length === 0 || ISO_COUNTRY_PATTERN.test(value),
    "Enter a 2-letter country code, e.g. GB.",
  )
  .optional()
  .transform((value) => (value && value.length > 0 ? value.toUpperCase() : undefined));

/** Upload ids are `upl_<uuid>`; intake ids are `int_<uuid>`. */
export const historyUploadIdSchema = z
  .string()
  .trim()
  .regex(new RegExp(`^upl_${UUID_PATTERN}$`, "i"), "Invalid upload id.");

export const intakeSubmissionIdSchema = z
  .string()
  .trim()
  .regex(
    new RegExp(`^int_${UUID_PATTERN}$`, "i"),
    "Enter a valid intake reference starting with int_.",
  );

/**
 * POST /api/v1/clients/intake runtime contract (API DTO is empty in OpenAPI).
 * Strict: fields the API does not collect (e.g. preferredContact) are rejected
 * instead of being silently dropped.
 */
export const intakeSubmissionApiSchema = z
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
        E164_PATTERN,
        "Enter a phone number in international format, e.g. +2348012345678.",
      ),
    contactEmail: z
      .string()
      .trim()
      .min(1, "Enter your email address.")
      .email("Enter a valid email address.")
      .max(320, "Email must be 320 characters or fewer."),
    addressLine1: optionalText(300, "Address line 1"),
    addressLine2: optionalText(300, "Address line 2"),
    city: optionalText(100, "Town or city"),
    postalCode: optionalText(20, "Postcode"),
    country: countrySchema,
    existingClient: z.boolean().optional(),
    notes: optionalText(4000, "Notes"),
    historyUploadIds: z
      .array(historyUploadIdSchema)
      .max(
        MAX_HISTORY_UPLOADS,
        `You can attach up to ${MAX_HISTORY_UPLOADS} files.`,
      )
      .refine(
        (ids) =>
          new Set(ids.map((id) => id.toLowerCase())).size === ids.length,
        "Each file can only be attached once.",
      )
      .optional(),
  })
  .strict();

export type IntakeSubmissionInput = z.input<typeof intakeSubmissionApiSchema>;
export type IntakeSubmissionParsed = z.output<typeof intakeSubmissionApiSchema>;

export interface IntakeSubmissionResult {
  intakeSubmissionId: string;
  status: string;
}

/** Raw controlled values for the intake details step. */
export interface IntakeDetailsValues {
  contactName: string;
  contactPhone: string;
  contactEmail: string;
  addressLine1: string;
  addressLine2: string;
  city: string;
  postalCode: string;
  country: string;
  existingClient: boolean;
}

export const EMPTY_INTAKE_DETAILS: IntakeDetailsValues = {
  contactName: "",
  contactPhone: "",
  contactEmail: "",
  addressLine1: "",
  addressLine2: "",
  city: "",
  postalCode: "",
  country: "",
  existingClient: false,
};

export const intakeDetailsStepSchema = z.object({
  contactName: z
    .string()
    .trim()
    .min(1, "Enter your full name.")
    .max(200, "Name must be 200 characters or fewer."),
  contactPhone: z
    .string()
    .trim()
    .regex(
      E164_PATTERN,
      "Enter a phone number in international format, e.g. +2348012345678.",
    ),
  contactEmail: z
    .string()
    .trim()
    .min(1, "Enter your email address.")
    .email("Enter a valid email address.")
    .max(320, "Email must be 320 characters or fewer."),
  addressLine1: z
    .string()
    .trim()
    .max(300, "Address line 1 must be 300 characters or fewer."),
  addressLine2: z
    .string()
    .trim()
    .max(300, "Address line 2 must be 300 characters or fewer."),
  city: z.string().trim().max(100, "Town or city must be 100 characters or fewer."),
  postalCode: z
    .string()
    .trim()
    .max(20, "Postcode must be 20 characters or fewer."),
  country: z
    .string()
    .trim()
    .refine(
      (value) => value.length === 0 || ISO_COUNTRY_PATTERN.test(value),
      "Enter a 2-letter country code, e.g. GB.",
    ),
  existingClient: z.boolean(),
});

export const intakeNotesSchema = z.object({
  notes: z
    .string()
    .trim()
    .max(4000, "Please keep this under 4000 characters."),
});

export const intakeConsentSchema = z.object({
  consent: z.boolean().refine((value) => value === true, {
    message: "Please agree so the clinic can contact you about this intake.",
  }),
});

/** Normalize validated step values plus ready upload ids into the API payload. */
export function buildIntakeSubmissionInput(input: {
  details: IntakeDetailsValues;
  notes: string;
  historyUploadIds: readonly string[];
}): IntakeSubmissionInput {
  const optional = (value: string) => {
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : undefined;
  };
  const addressLine1 = optional(input.details.addressLine1);
  const addressLine2 = optional(input.details.addressLine2);
  const city = optional(input.details.city);
  const postalCode = optional(input.details.postalCode);
  const country = optional(input.details.country)?.toUpperCase();
  const notes = optional(input.notes);
  return {
    contactName: input.details.contactName.trim(),
    contactPhone: input.details.contactPhone.trim(),
    contactEmail: input.details.contactEmail.trim(),
    ...(addressLine1 ? { addressLine1 } : {}),
    ...(addressLine2 ? { addressLine2 } : {}),
    ...(city ? { city } : {}),
    ...(postalCode ? { postalCode } : {}),
    ...(country ? { country } : {}),
    existingClient: input.details.existingClient,
    ...(notes ? { notes } : {}),
    ...(input.historyUploadIds.length > 0
      ? { historyUploadIds: [...input.historyUploadIds] }
      : {}),
  };
}

/** Client-side validation for history files before signing/uploading. */
export function normalizeHistoryFileMimeType(file: {
  name: string;
  type: string;
}): HistoryUploadMimeType | null {
  const type = file.type.trim().toLowerCase();
  if (type === "application/pdf") return "application/pdf";
  if (type === "image/jpeg" || type === "image/jpg") return "image/jpeg";
  if (type.length > 0) return null;
  const name = file.name.trim().toLowerCase();
  if (name.endsWith(".pdf")) return "application/pdf";
  if (name.endsWith(".jpg") || name.endsWith(".jpeg")) return "image/jpeg";
  return null;
}

export function validateHistoryFile(file: {
  name: string;
  type: string;
  size: number;
}):
  | { ok: true; mimeType: HistoryUploadMimeType }
  | { ok: false; message: string } {
  const mimeType = normalizeHistoryFileMimeType(file);
  if (!mimeType) {
    return {
      ok: false,
      message: `${file.name} is not a PDF or JPEG. Choose a PDF, JPG or JPEG file.`,
    };
  }
  if (file.size <= 0) {
    return { ok: false, message: `${file.name} is empty. Choose another file.` };
  }
  if (file.size > MAX_HISTORY_UPLOAD_BYTES) {
    const sizeLabel =
      file.size >= 11 * 1024 * 1024
        ? formatFileSize(file.size)
        : "larger than 10 MB";
    return {
      ok: false,
      message: `${file.name} is ${sizeLabel} - files must be 10 MB or smaller.`,
    };
  }
  return { ok: true, mimeType };
}

/** POST /uploads/sign body for medical-history uploads. */
export const signUploadApiSchema = z
  .object({
    purpose: z.literal("medical_history"),
    filename: z
      .string()
      .trim()
      .min(1, "File name is required.")
      .max(255, "File name must be 255 characters or fewer."),
    mimeType: z.enum(HISTORY_UPLOAD_MIME_TYPES),
    // The 10 MB cap is enforced in the handler as 413 UPLOAD_TOO_LARGE.
    byteSize: z
      .number()
      .int("File size must be a whole number of bytes.")
      .min(1, "File size must be at least 1 byte."),
  })
  .strict();

export type SignUploadInput = z.input<typeof signUploadApiSchema>;
export type SignUploadParsed = z.output<typeof signUploadApiSchema>;

export const signUploadResultSchema = z.object({
  uploadId: z.string().regex(/^upl_[0-9a-f-]{36}$/i, "Invalid upload id."),
  objectKey: z.string().min(1),
  uploadUrl: z.string().min(1),
  method: z.literal("PUT"),
  headers: z.record(z.string(), z.string()),
  expiresAt: z
    .string()
    .min(1)
    .refine(
      (value) => !Number.isNaN(Date.parse(value)),
      "Invalid upload expiry.",
    ),
});

export type SignUploadResult = z.infer<typeof signUploadResultSchema>;

export const intakeStatusResultSchema = z.object({
  id: z.string().min(1),
  status: z.string().min(1),
});

export interface IntakeStatusResult {
  id: string;
  status: string;
}

export const KNOWN_INTAKE_STATUSES = [
  "received",
  "in_review",
  "accepted",
  "rejected",
] as const;
export type KnownIntakeStatus = (typeof KNOWN_INTAKE_STATUSES)[number];
