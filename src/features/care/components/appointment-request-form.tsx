"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { AlertCircle, CheckCircle2, Phone } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";

import { AppError } from "@/shared/api/errors";
import {
  Alert,
  AlertDescription,
  AlertTitle,
  Button,
  Card,
  CardContent,
  Checkbox,
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Textarea,
} from "@/shared/components";
import { getFieldErrorDetails } from "@/shared/lib/form-errors";

import { submitAppointmentRequest } from "../api/client";
import {
  appointmentRequestFormSchema,
  type AppointmentRequestFormValues,
  type AppointmentRequestInput,
  type AppointmentRequestResult,
} from "../api/schemas";
import { CareEmergencyNote } from "./care-emergency-note";

export interface AppointmentRequestFormProps {
  phone: string;
  phoneHref: string;
}

const FIELD_NAMES: ReadonlyArray<keyof AppointmentRequestFormValues> = [
  "contactName",
  "contactPhone",
  "contactEmail",
  "petName",
  "petSpecies",
  "reason",
  "preferredWindowStart",
  "preferredWindowEnd",
  "urgency",
  "consent",
];

function newIdempotencyKey(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `req-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
}

function toIsoOrUndefined(value: string | undefined): string | undefined {
  const trimmed = value?.trim();
  if (!trimmed) return undefined;
  const date = new Date(trimmed);
  return Number.isNaN(date.getTime()) ? trimmed : date.toISOString();
}

function errorMessage(error: unknown, phone: string): string {
  if (error instanceof AppError) {
    const suffix = error.requestId ? ` (reference: ${error.requestId})` : "";
    if (error.status === 429 || error.code === "RATE_LIMITED") {
      return `Too many requests. Please wait a moment and try again, or call ${phone}.${suffix}`;
    }
    if (error.code === "IDEMPOTENCY_CONFLICT") {
      return "This request changed while it was being sent. Please check your details and send it again.";
    }
    if (error.status >= 500) {
      return `${error.message} If you need help now, call ${phone}.${suffix}`;
    }
    return `${error.message}${suffix}`;
  }
  return `We could not send your request. Please try again or call ${phone}.`;
}

function statusLabel(status: string): string {
  return status.replaceAll("_", " ");
}

export function AppointmentRequestForm({
  phone,
  phoneHref,
}: AppointmentRequestFormProps) {
  const [idempotency, setIdempotency] = useState<{
    key: string;
    payload: string;
  } | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState<AppointmentRequestResult | null>(
    null,
  );

  const form = useForm<AppointmentRequestFormValues>({
    resolver: zodResolver(appointmentRequestFormSchema),
    defaultValues: {
      contactName: "",
      contactPhone: "",
      contactEmail: "",
      petName: "",
      petSpecies: undefined,
      reason: "",
      preferredWindowStart: "",
      preferredWindowEnd: "",
      urgency: "routine",
      consent: false,
    },
  });

  const mutation = useMutation({
    mutationFn: ({
      input,
      key,
    }: {
      input: AppointmentRequestInput;
      key: string;
    }) => submitAppointmentRequest(input, key),
    onSuccess: (result) => {
      setServerError(null);
      setSubmitted(result);
      setIdempotency(null);
      form.reset();
    },
    onError: (error) => {
      if (error instanceof AppError && error.code === "IDEMPOTENCY_CONFLICT") {
        setIdempotency(null);
      }
      let mapped = false;
      for (const detail of getFieldErrorDetails(error)) {
        if (
          (FIELD_NAMES as readonly string[]).includes(detail.field)
        ) {
          form.setError(detail.field as keyof AppointmentRequestFormValues, {
            type: "server",
            message: detail.issue,
          });
          mapped = true;
        }
      }
      setServerError(
        mapped
          ? "Please check the highlighted fields."
          : errorMessage(error, phone),
      );
    },
  });

  function onSubmit(values: AppointmentRequestFormValues) {
    setServerError(null);
    form.clearErrors();
    const input: AppointmentRequestInput = {
      contactName: values.contactName.trim(),
      contactPhone: values.contactPhone.trim(),
      contactEmail: values.contactEmail.trim(),
      petName: values.petName.trim(),
      ...(values.petSpecies ? { petSpecies: values.petSpecies } : {}),
      reason: values.reason.trim(),
      ...(values.preferredWindowStart
        ? { preferredWindowStart: toIsoOrUndefined(values.preferredWindowStart) }
        : {}),
      ...(values.preferredWindowEnd
        ? { preferredWindowEnd: toIsoOrUndefined(values.preferredWindowEnd) }
        : {}),
      urgency: values.urgency ?? "routine",
    };
    const payload = JSON.stringify(input);
    const key =
      idempotency && idempotency.payload === payload
        ? idempotency.key
        : newIdempotencyKey();
    setIdempotency({ key, payload });
    mutation.mutate({ input, key });
  }

  if (submitted) {
    return (
      <Card id="appointment-request">
        <CardContent className="space-y-5 p-6 sm:p-8">
          <div className="flex items-start gap-3">
            <CheckCircle2
              aria-hidden="true"
              className="mt-0.5 size-6 shrink-0 text-success"
            />
            <div className="space-y-1">
              <h2 className="text-2xl font-semibold text-text-primary">
                Request received
              </h2>
              <p className="text-sm text-text-secondary" role="status">
                Thank you. This is a request, not a confirmed booking. Our team
                will contact you using the details you provided to agree a time.
                If your pet needs urgent help, please call the clinic now.
              </p>
            </div>
          </div>
          <dl className="grid gap-2 rounded-lg border border-border-primary bg-bg-warm p-4 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-text-secondary">Request reference</dt>
              <dd className="font-mono text-text-primary">
                {submitted.appointmentRequestId}
              </dd>
            </div>
            <div>
              <dt className="text-text-secondary">Status</dt>
              <dd className="capitalize text-text-primary">
                {statusLabel(submitted.status)}
              </dd>
            </div>
          </dl>
          <p className="text-sm text-text-secondary">
            Appointment request status is not available to check online yet.
            Keep this reference and call the clinic if you need an update.
          </p>
          <CareEmergencyNote phone={phone} phoneHref={phoneHref} />
          <div className="flex flex-wrap items-center gap-3">
            <Button asChild variant="brand-emergency">
              <a href={phoneHref}>
                <Phone aria-hidden="true" />
                Call now - {phone}
              </a>
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setSubmitted(null);
                setServerError(null);
                form.reset();
              }}
            >
              Submit another request
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card id="appointment-request">
      <CardContent className="space-y-6 p-6 sm:p-8">
        <div className="space-y-3">
          <h2 className="text-2xl font-semibold tracking-tight text-text-primary">
            Request an appointment
          </h2>
          <p className="text-sm leading-relaxed text-text-secondary">
            Tell us a little about your pet and how we can help. This is a
            request, not a confirmed booking - our team will contact you to
            agree a time.
          </p>
          <CareEmergencyNote phone={phone} phoneHref={phoneHref} />
        </div>

        {serverError ? (
          <Alert variant="destructive" role="alert">
            <AlertCircle aria-hidden="true" />
            <AlertTitle>We could not send your request</AlertTitle>
            <AlertDescription>
              <p>{serverError}</p>
              <p>
                Need help now?{" "}
                <a href={phoneHref} className="font-semibold underline">
                  Call {phone}
                </a>
              </p>
            </AlertDescription>
          </Alert>
        ) : null}

        <Form {...form}>
          <form
            onSubmit={form.handleSubmit(onSubmit)}
            noValidate
            className="space-y-5"
          >
            <div className="grid gap-4 sm:grid-cols-3">
              <FormField
                control={form.control}
                name="contactName"
                render={({ field }) => (
                  <FormItem className="sm:col-span-2">
                    <FormLabel>Your full name (required)</FormLabel>
                    <FormControl>
                      <Input autoComplete="name" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="contactPhone"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Phone (required)</FormLabel>
                    <FormControl>
                      <Input
                        type="tel"
                        autoComplete="tel"
                        placeholder="+2348012345678"
                        {...field}
                      />
                    </FormControl>
                    <FormDescription>
                      International format, e.g. +2348012345678.
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control}
              name="contactEmail"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Email (required)</FormLabel>
                  <FormControl>
                    <Input type="email" autoComplete="email" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                control={form.control}
                name="petName"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Your pet&apos;s name (required)</FormLabel>
                    <FormControl>
                      <Input {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="petSpecies"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Pet species</FormLabel>
                    <Select
                      value={field.value ?? ""}
                      onValueChange={(value) =>
                        field.onChange(value || undefined)
                      }
                    >
                      <FormControl>
                        <SelectTrigger className="w-full">
                          <SelectValue placeholder="Select species" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="dog">Dog</SelectItem>
                        <SelectItem value="cat">Cat</SelectItem>
                        <SelectItem value="other">Other</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control}
              name="reason"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>How can we help? (required)</FormLabel>
                  <FormControl>
                    <Textarea
                      rows={4}
                      placeholder="Describe the reason for your request, symptoms or questions."
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                control={form.control}
                name="urgency"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Urgency</FormLabel>
                    <Select
                      value={field.value ?? "routine"}
                      onValueChange={field.onChange}
                    >
                      <FormControl>
                        <SelectTrigger className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="routine">Routine</SelectItem>
                        <SelectItem value="soon">Soon</SelectItem>
                        <SelectItem value="urgent">Urgent</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormDescription>
                      This helps us prioritise. For a life-threatening emergency,
                      call {phone} now.
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <div className="grid gap-4 sm:grid-cols-2">
                <FormField
                  control={form.control}
                  name="preferredWindowStart"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Preferred from (optional)</FormLabel>
                      <FormControl>
                        <Input
                          type="datetime-local"
                          {...field}
                          value={field.value ?? ""}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="preferredWindowEnd"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Preferred to (optional)</FormLabel>
                      <FormControl>
                        <Input
                          type="datetime-local"
                          {...field}
                          value={field.value ?? ""}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            </div>

            <FormField
              control={form.control}
              name="consent"
              render={({ field }) => (
                <FormItem className="flex flex-row items-start gap-3 space-y-0">
                  <FormControl>
                    <Checkbox
                      checked={field.value}
                      onCheckedChange={(checked) =>
                        field.onChange(checked === true)
                      }
                    />
                  </FormControl>
                  <div className="space-y-1 leading-tight">
                    <FormLabel className="font-normal">
                      I agree that the clinic may contact me about this request.
                    </FormLabel>
                    <FormDescription>
                      Read our{" "}
                      <a
                        href="/privacy"
                        className="font-medium text-brand underline underline-offset-4"
                      >
                        privacy policy
                      </a>
                      .
                    </FormDescription>
                    <FormMessage />
                  </div>
                </FormItem>
              )}
            />

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Button
                type="submit"
                variant="primary"
                size="lg"
                disabled={mutation.isPending}
                aria-busy={mutation.isPending}
              >
                {mutation.isPending ? "Sending request..." : "Send request"}
              </Button>
              <a
                href={phoneHref}
                className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-brand underline-offset-4 hover:underline"
              >
                <Phone aria-hidden="true" className="size-4" />
                Prefer to call? {phone}
              </a>
            </div>
          </form>
        </Form>
      </CardContent>
    </Card>
  );
}
