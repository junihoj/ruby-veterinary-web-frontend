"use client";

import { Check, AlertCircle, Phone } from "lucide-react";
import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";

import { useAuthSession } from "@/features/auth";
import { AppError } from "@/shared/api/errors";
import {
  Alert,
  AlertDescription,
  AlertTitle,
  Card,
  CardContent,
  Skeleton,
} from "@/shared/components";
import { getFieldErrorDetails } from "@/shared/lib/form-errors";
import { cn } from "@/shared/utils/cn";

import { submitIntake } from "../api/client";
import {
  buildIntakeSubmissionInput,
  EMPTY_INTAKE_DETAILS,
  intakeConsentSchema,
  intakeDetailsStepSchema,
  intakeNotesSchema,
  type IntakeDetailsValues,
  type IntakeSubmissionResult,
} from "../api/schemas";
import {
  useHistoryUpload,
} from "../hooks/use-history-upload";
import {
  clearIntakeDraft,
  useIntakeDraft,
  writeIntakeDraft,
} from "../hooks/use-intake-draft";
import { CareEmergencyNote } from "./care-emergency-note";
import {
  IntakeDetailsStep,
  type IntakeDetailsErrors,
} from "./intake-details-step";
import { IntakeHistoryStep } from "./intake-history-step";
import { IntakeReviewStep } from "./intake-review-step";
import { IntakeConfirmation } from "./intake-confirmation";

export interface IntakeStepperProps {
  phone: string;
  phoneHref: string;
}

const STEPS = [
  { number: 1, label: "Your details" },
  { number: 2, label: "Medical history" },
  { number: 3, label: "Review" },
] as const;

const DETAILS_FIELDS: ReadonlyArray<keyof IntakeDetailsValues> = [
  "contactName",
  "contactPhone",
  "contactEmail",
  "addressLine1",
  "addressLine2",
  "city",
  "postalCode",
  "country",
  "existingClient",
];

function newIdempotencyKey(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `intake-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
}

function intakeErrorMessage(error: unknown, phone: string): string {
  if (error instanceof AppError) {
    const suffix = error.requestId ? ` (reference: ${error.requestId})` : "";
    if (error.status === 429 || error.code === "RATE_LIMITED") {
      return `Too many requests. Please wait a moment and try again, or call ${phone}.${suffix}`;
    }
    if (error.code === "IDEMPOTENCY_CONFLICT") {
      return "These intake details changed while being sent. Please check them and send again.";
    }
    if (error.status >= 500) {
      return `${error.message} If you need help now, call ${phone}.${suffix}`;
    }
    return `${error.message}${suffix}`;
  }
  return `We could not send your intake. Please try again or call ${phone}.`;
}

function subscribeToHydration() {
  return () => {};
}

function getClientHydrationSnapshot() {
  return true;
}

function getServerHydrationSnapshot() {
  return false;
}

/**
 * SessionStorage draft state is only read after hydration so the server HTML
 * and the first client render always match. The inner component then owns the
 * complete form state.
 */
export function IntakeStepper(props: IntakeStepperProps) {
  const hydrated = useSyncExternalStore(
    subscribeToHydration,
    getClientHydrationSnapshot,
    getServerHydrationSnapshot,
  );
  if (!hydrated) {
    return (
      <Card>
        <CardContent className="space-y-4 p-6 sm:p-8">
          <p role="status" className="text-sm text-text-secondary">
            Loading intake form...
          </p>
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-11 w-full" />
          <Skeleton className="h-11 w-full" />
          <Skeleton className="h-32 w-full" />
        </CardContent>
      </Card>
    );
  }
  return <IntakeStepperClient {...props} />;
}

function IntakeStepperClient({ phone, phoneHref }: IntakeStepperProps) {
  const {
    details,
    setDetails,
    notes,
    setNotes,
    restored,
    restoredStep,
    clearSavedDraft,
  } = useIntakeDraft();
  const [step, setStep] = useState<1 | 2 | 3>(restoredStep ?? 1);
  const [detailErrors, setDetailErrors] = useState<IntakeDetailsErrors>({});
  const [notesError, setNotesError] = useState<string | null>(null);
  const [consent, setConsent] = useState(false);
  const [consentError, setConsentError] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState<{
    result: IntakeSubmissionResult;
    signedIn: boolean;
    contactName: string;
  } | null>(null);
  const [restoredNotice, setRestoredNotice] = useState(restored);
  const headingRef = useRef<HTMLHeadingElement | null>(null);
  const firstStepRender = useRef(true);
  const idempotencyRef = useRef<{ key: string; payload: string } | null>(null);

  const auth = useAuthSession();
  const signedIn =
    auth.data?.authenticated === true && auth.data.user?.kind === "client";
  const authPending = auth.isPending;

  const saveDraftBeforeLogin = () => {
    writeIntakeDraft({ details, notes, step: 2 });
  };

  const upload = useHistoryUpload({
    onBeforeSign: saveDraftBeforeLogin,
    onAfterSignAttempt: (sessionExpired) => {
      if (!sessionExpired) clearSavedDraft();
    },
  });

  useEffect(() => {
    if (firstStepRender.current) {
      firstStepRender.current = false;
      return;
    }
    headingRef.current?.focus();
  }, [step]);

  function updateDetails(patch: Partial<IntakeDetailsValues>): void {
    setRestoredNotice(false);
    setDetails((current) => ({ ...current, ...patch }));
    const keys = Object.keys(patch) as Array<keyof IntakeDetailsValues>;
    if (keys.some((key) => detailErrors[key])) {
      setDetailErrors((current) => {
        const next = { ...current };
        for (const key of keys) delete next[key];
        return next;
      });
    }
  }

  function handleContinueDetails(): void {
    setRestoredNotice(false);
    const parsed = intakeDetailsStepSchema.safeParse(details);
    if (!parsed.success) {
      const next: IntakeDetailsErrors = {};
      for (const issue of parsed.error.issues) {
        const field = issue.path[0];
        if (
          typeof field === "string" &&
          (DETAILS_FIELDS as readonly string[]).includes(field) &&
          !next[field as keyof IntakeDetailsValues]
        ) {
          next[field as keyof IntakeDetailsValues] = issue.message;
        }
      }
      setDetailErrors(next);
      return;
    }
    setDetailErrors({});
    setServerError(null);
    setStep(2);
  }

  function handleContinueHistory(): void {
    const parsed = intakeNotesSchema.safeParse({ notes });
    if (!parsed.success) {
      setNotesError(
        parsed.error.issues[0]?.message ??
          "Please keep your notes under 4000 characters.",
      );
      return;
    }
    setNotesError(null);
    setServerError(null);
    setStep(3);
  }

  async function handleSubmit(): Promise<void> {
    setServerError(null);
    setConsentError(null);

    const detailsParsed = intakeDetailsStepSchema.safeParse(details);
    if (!detailsParsed.success) {
      const next: IntakeDetailsErrors = {};
      for (const issue of detailsParsed.error.issues) {
        const field = issue.path[0];
        if (
          typeof field === "string" &&
          (DETAILS_FIELDS as readonly string[]).includes(field) &&
          !next[field as keyof IntakeDetailsValues]
        ) {
          next[field as keyof IntakeDetailsValues] = issue.message;
        }
      }
      setDetailErrors(next);
      setStep(1);
      return;
    }
    const notesParsed = intakeNotesSchema.safeParse({ notes });
    if (!notesParsed.success) {
      setNotesError(
        notesParsed.error.issues[0]?.message ??
          "Please keep your notes under 4000 characters.",
      );
      setStep(2);
      return;
    }
    const consentParsed = intakeConsentSchema.safeParse({ consent });
    if (!consentParsed.success) {
      setConsentError(
        consentParsed.error.issues[0]?.message ??
          "Please agree so the clinic can contact you about this intake.",
      );
      return;
    }

    const input = buildIntakeSubmissionInput({
      details,
      notes,
      historyUploadIds: upload.readyUploadIds,
    });
    const payload = JSON.stringify(input);
    const existing = idempotencyRef.current;
    const key =
      existing && existing.payload === payload
        ? existing.key
        : newIdempotencyKey();
    idempotencyRef.current = { key, payload };

    setSubmitting(true);
    try {
      const result = await submitIntake(input, key);
      idempotencyRef.current = null;
      clearIntakeDraft();
      setSubmitted({
        result,
        signedIn,
        contactName: details.contactName.trim(),
      });
    } catch (error) {
      if (error instanceof AppError && error.code === "IDEMPOTENCY_CONFLICT") {
        idempotencyRef.current = null;
      }
      const mapped: IntakeDetailsErrors = {};
      let nextNotesError: string | null = null;
      let uploadIssue = false;
      for (const detail of getFieldErrorDetails(error)) {
        const field = detail.field.split(".")[0] ?? detail.field;
        if ((DETAILS_FIELDS as readonly string[]).includes(field)) {
          mapped[field as keyof IntakeDetailsValues] ??= detail.issue;
        } else if (field === "notes") {
          nextNotesError ??= detail.issue;
        } else if (field === "historyUploadIds") {
          uploadIssue = true;
        }
      }
      if (Object.keys(mapped).length > 0) {
        setDetailErrors(mapped);
        setServerError("Please check the highlighted details.");
        setStep(1);
      } else if (nextNotesError || uploadIssue) {
        if (nextNotesError) setNotesError(nextNotesError);
        setServerError(
          uploadIssue
            ? "One or more files could not be attached. Please remove or re-upload them and try again."
            : "Please check the highlighted fields.",
        );
        setStep(2);
      } else {
        setServerError(intakeErrorMessage(error, phone));
      }
    } finally {
      setSubmitting(false);
    }
  }

  function startOver(): void {
    clearIntakeDraft();
    idempotencyRef.current = null;
    upload.resetUploads();
    setDetails(EMPTY_INTAKE_DETAILS);
    setNotes("");
    setConsent(false);
    setDetailErrors({});
    setNotesError(null);
    setConsentError(null);
    setServerError(null);
    setSubmitted(null);
    setRestoredNotice(false);
    setStep(1);
  }

  if (submitted) {
    return (
      <IntakeConfirmation
        result={submitted.result}
        contactName={submitted.contactName}
        signedIn={submitted.signedIn}
        phone={phone}
        phoneHref={phoneHref}
        onStartOver={startOver}
      />
    );
  }

  const currentTitle =
    step === 1 ? "Your details" : step === 2 ? "Medical history" : "Review";

  return (
    <Card>
      <CardContent className="space-y-6 p-5 sm:p-8">
        <div className="space-y-2">
          <p className="text-sm font-medium text-text-secondary sm:hidden">
            Step {step} of 3
          </p>
          <ol
            aria-label="Intake progress"
            className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm sm:gap-x-4"
          >
            {STEPS.map((item) => {
              const isActive = step === item.number;
              const isComplete = step > item.number;
              return (
                <li
                  key={item.number}
                  aria-current={isActive ? "step" : undefined}
                  className="flex items-center gap-2"
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      "flex size-7 items-center justify-center rounded-full text-xs font-semibold",
                      isActive && "bg-primary text-primary-foreground",
                      isComplete &&
                        "bg-success-bg text-success ring-1 ring-success-border",
                      !isActive &&
                        !isComplete &&
                        "bg-bg-tertiary text-text-secondary",
                    )}
                  >
                    {isComplete ? <Check className="size-4" /> : item.number}
                  </span>
                  <span
                    className={cn(
                      isActive
                        ? "font-semibold text-text-primary"
                        : "text-text-secondary",
                    )}
                  >
                    {item.label}
                    {isComplete ? (
                      <span className="sr-only"> (completed)</span>
                    ) : null}
                  </span>
                </li>
              );
            })}
          </ol>
        </div>

        <div className="space-y-1">
          <h2
            ref={headingRef}
            tabIndex={-1}
            className="text-2xl font-semibold tracking-tight text-text-primary outline-none"
          >
            {currentTitle}
          </h2>
          {step === 1 ? (
            <p className="text-sm text-text-secondary">
              Step 1 of 3. This intake isn&apos;t an appointment or a client
              record until the clinic reviews it.
            </p>
          ) : null}
          {step === 2 ? (
            <p className="text-sm text-text-secondary">
              Step 2 of 3. Add anything that helps our team prepare. All fields
              on this step are optional.
            </p>
          ) : null}
          {step === 3 ? (
            <p className="text-sm text-text-secondary">
              Step 3 of 3. Check everything before sending it to the clinic.
            </p>
          ) : null}
        </div>

        {restoredNotice ? (
          <p
            role="status"
            className="rounded-md border border-info-border bg-info-bg p-3 text-sm text-info"
          >
            We restored the details you entered before signing in. Please select
            any files again.
          </p>
        ) : null}

        <CareEmergencyNote phone={phone} phoneHref={phoneHref} />

        {serverError && step !== 3 ? (
          <Alert variant="destructive" role="alert">
            <AlertCircle aria-hidden="true" />
            <AlertTitle>We could not send your intake</AlertTitle>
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

        {step === 1 ? (
          <IntakeDetailsStep
            values={details}
            errors={detailErrors}
            onChange={updateDetails}
            onContinue={handleContinueDetails}
          />
        ) : null}

        {step === 2 ? (
          <IntakeHistoryStep
            notes={notes}
            notesError={notesError}
            onNotesChange={(value) => {
              setRestoredNotice(false);
              setNotes(value);
              if (notesError) setNotesError(null);
            }}
            upload={upload}
            signedIn={signedIn}
            authPending={authPending}
            onSaveDraftBeforeLogin={saveDraftBeforeLogin}
            onBack={() => {
              setServerError(null);
              setStep(1);
            }}
            onContinue={handleContinueHistory}
            phone={phone}
            phoneHref={phoneHref}
          />
        ) : null}

        {step === 3 ? (
          <IntakeReviewStep
            details={details}
            notes={notes}
            files={upload.items}
            consent={consent}
            consentError={consentError}
            onConsentChange={(checked) => {
              setConsent(checked);
              if (consentError) setConsentError(null);
            }}
            onEditDetails={() => {
              setServerError(null);
              setStep(1);
            }}
            onEditHistory={() => {
              setServerError(null);
              setStep(2);
            }}
            onBack={() => {
              setServerError(null);
              setStep(2);
            }}
            onSubmit={() => {
              void handleSubmit();
            }}
            submitting={submitting}
            serverError={serverError}
            phone={phone}
            phoneHref={phoneHref}
          />
        ) : null}

        <p className="flex flex-wrap items-center justify-center gap-1.5 border-t border-border-primary pt-4 text-sm text-text-secondary">
          <Phone aria-hidden="true" className="size-4 text-text-secondary" />
          Need help?{" "}
          <a
            href={phoneHref}
            className="inline-flex min-h-11 items-center font-semibold text-brand underline-offset-4 hover:underline"
          >
            Call {phone}
          </a>
        </p>
      </CardContent>
    </Card>
  );
}
