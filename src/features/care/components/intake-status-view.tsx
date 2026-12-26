"use client";

import Link from "next/link";
import { AlertCircle, Phone } from "lucide-react";
import { useRef, useState } from "react";

import { AppError } from "@/shared/api/errors";
import {
  Alert,
  AlertDescription,
  AlertTitle,
  Button,
  Card,
  CardContent,
  Input,
  Label,
} from "@/shared/components";

import { getIntakeStatus } from "../api/client";
import {
  intakeSubmissionIdSchema,
  type IntakeStatusResult,
} from "../api/schemas";
import {
  describeIntakeStatus,
  IntakeStatusBadge,
} from "./intake-status-badge";

export interface IntakeStatusViewProps {
  initialId?: string;
  phone: string;
  phoneHref: string;
}

type LookupProblem =
  | { kind: "appointment"; message: string }
  | { kind: "not_found"; message: string }
  | { kind: "error"; message: string };

function mapLookupError(error: unknown, phone: string): LookupProblem {
  if (error instanceof AppError) {
    if (
      error.status === 404 ||
      error.code === "RESOURCE_NOT_FOUND" ||
      error.code === "NOT_FOUND"
    ) {
      return {
        kind: "not_found",
        message: `We couldn't find an intake with that reference in your account. Check the reference and try again, or call ${phone}.`,
      };
    }
    if (error.code === "VALIDATION_FAILED") {
      return { kind: "error", message: error.message };
    }
    if (error.status === 401) {
      return {
        kind: "error",
        message: "Please sign in again to check your intake status.",
      };
    }
    if (error.status === 429 || error.code === "RATE_LIMITED") {
      return {
        kind: "error",
        message: `Too many requests. Please wait a moment and try again, or call ${phone}.`,
      };
    }
    if (error.status >= 500) {
      return {
        kind: "error",
        message: `We couldn't check that reference just now. Please try again or call ${phone}.`,
      };
    }
    return { kind: "error", message: `${error.message}` };
  }
  return {
    kind: "error",
    message: `We couldn't check that reference just now. Please check your connection and try again, or call ${phone}.`,
  };
}

export function IntakeStatusView({
  initialId,
  phone,
  phoneHref,
}: IntakeStatusViewProps) {
  const [reference, setReference] = useState(initialId?.trim() ?? "");
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [problem, setProblem] = useState<LookupProblem | null>(null);
  const [result, setResult] = useState<IntakeStatusResult | null>(null);
  const [pending, setPending] = useState(false);
  const resultRef = useRef<HTMLHeadingElement | null>(null);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFieldError(null);
    setProblem(null);
    setResult(null);

    const trimmed = reference.trim();
    if (!trimmed) {
      setFieldError("Enter your intake reference.");
      return;
    }
    if (/^apt_/i.test(trimmed)) {
      setProblem({
        kind: "appointment",
        message:
          "Appointment request status isn't available online yet. Call the clinic with your reference and we'll give you an update.",
      });
      return;
    }
    const parsed = intakeSubmissionIdSchema.safeParse(trimmed);
    if (!parsed.success) {
      setFieldError(
        "Enter a valid intake reference starting with int_, as shown on your confirmation.",
      );
      return;
    }

    setPending(true);
    try {
      const response = await getIntakeStatus(parsed.data);
      setResult(response);
      requestAnimationFrame(() => resultRef.current?.focus());
    } catch (error) {
      setProblem(mapLookupError(error, phone));
    } finally {
      setPending(false);
    }
  }

  const presentation = result ? describeIntakeStatus(result.status) : null;

  return (
    <div className="space-y-6">
      <Card>
        <CardContent className="space-y-5 p-6 sm:p-8">
          <div className="space-y-1">
            <h2 className="text-2xl font-semibold tracking-tight text-text-primary">
              Check your intake status
            </h2>
            <p className="text-sm text-text-secondary">
              Enter the intake reference from your confirmation. You must be
              signed in to the account you used when you submitted it.
            </p>
          </div>

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="intake-reference">Intake reference</Label>
              <Input
                id="intake-reference"
                name="reference"
                autoComplete="off"
                spellCheck={false}
                placeholder="int_00000000-0000-4000-8000-000000000001"
                value={reference}
                onChange={(event) => {
                  setReference(event.target.value);
                  if (fieldError) setFieldError(null);
                }}
                aria-invalid={fieldError !== null}
                aria-describedby={
                  fieldError ? "intake-reference-hint intake-reference-error" : "intake-reference-hint"
                }
              />
              <p
                id="intake-reference-hint"
                className="text-sm text-text-secondary"
              >
                Starts with int_ and is shown on your intake confirmation.
              </p>
              {fieldError ? (
                <p
                  id="intake-reference-error"
                  role="alert"
                  className="flex items-start gap-1.5 text-sm text-destructive"
                >
                  <AlertCircle
                    aria-hidden="true"
                    className="mt-0.5 size-4 shrink-0"
                  />
                  {fieldError}
                </p>
              ) : null}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Button
                type="submit"
                variant="primary"
                size="lg"
                disabled={pending}
                aria-busy={pending}
              >
                {pending ? "Checking status..." : "Check status"}
              </Button>
              <a
                href={phoneHref}
                className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-brand underline-offset-4 hover:underline"
              >
                <Phone aria-hidden="true" className="size-4" />
                Lost your reference? Call {phone}
              </a>
            </div>
          </form>
        </CardContent>
      </Card>

      {problem ? (
        <div
          role={problem.kind === "appointment" ? "status" : "alert"}
          className={
            problem.kind === "not_found"
              ? "space-y-2 rounded-lg border border-error-border bg-error-bg p-4 text-sm text-error"
              : "space-y-2 rounded-lg border border-warning-border bg-warning-bg p-4 text-sm text-warning"
          }
        >
          <p className="flex items-start gap-2 font-semibold">
            <AlertCircle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            {problem.kind === "appointment"
              ? "Appointment request status"
              : problem.kind === "not_found"
                ? "No intake found"
                : "We couldn't check that status"}
          </p>
          <p className="text-text-primary">{problem.message}</p>
          <p className="text-text-secondary">
            Need help now?{" "}
            <a
              href={phoneHref}
              className="font-semibold text-brand underline-offset-4 hover:underline"
            >
              Call {phone}
            </a>
          </p>
        </div>
      ) : null}

      {result && presentation ? (
        <section
          aria-labelledby="intake-status-result-heading"
          role="status"
          className="space-y-4 rounded-lg border border-border-primary bg-bg-elevated p-5 shadow-sm"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <h2
                id="intake-status-result-heading"
                ref={resultRef}
                tabIndex={-1}
                className="text-xl font-semibold text-text-primary outline-none"
              >
                Intake {result.id}
              </h2>
              <p className="font-mono text-xs text-text-secondary">
                {result.id}
              </p>
            </div>
            <IntakeStatusBadge status={result.status} />
          </div>
          <p className="text-base leading-relaxed text-text-primary">
            {presentation.description}
          </p>
          {result.status === "accepted" ? (
            <Button asChild variant="primary">
              <Link href="/account/pets">View my pets</Link>
            </Button>
          ) : null}
          {result.status === "rejected" ? (
            <Button asChild variant="brand-emergency">
              <a href={phoneHref}>
                <Phone aria-hidden="true" />
                Call {phone}
              </a>
            </Button>
          ) : null}
        </section>
      ) : null}

      <Alert>
        <AlertCircle aria-hidden="true" />
        <AlertTitle>What can be checked online</AlertTitle>
        <AlertDescription>
          <p>
            Online status is available for new-client intake submissions you
            sent while signed in. Appointment requests can&apos;t be checked
            online yet - call {phone} with your reference.
          </p>
          <p>
            <a
              href={phoneHref}
              className="inline-flex min-h-9 items-center gap-1.5 font-semibold text-brand underline-offset-4 hover:underline"
            >
              <Phone aria-hidden="true" className="size-4" />
              Call {phone}
            </a>
          </p>
        </AlertDescription>
      </Alert>
    </div>
  );
}
