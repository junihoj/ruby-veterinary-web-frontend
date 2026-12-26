"use client";

import { AlertCircle } from "lucide-react";

import {
  Button,
  Label,
  Textarea,
} from "@/shared/components";

import type { HistoryUploadController } from "../hooks/use-history-upload";
import { HistoryUploadField } from "./history-upload-field";

export interface IntakeHistoryStepProps {
  notes: string;
  notesError: string | null;
  onNotesChange: (value: string) => void;
  upload: HistoryUploadController;
  signedIn: boolean;
  authPending: boolean;
  onSaveDraftBeforeLogin: () => void;
  onBack: () => void;
  onContinue: () => void;
  phone: string;
  phoneHref: string;
}

export function IntakeHistoryStep({
  notes,
  notesError,
  onNotesChange,
  upload,
  signedIn,
  authPending,
  onSaveDraftBeforeLogin,
  onBack,
  onContinue,
  phone,
  phoneHref,
}: IntakeHistoryStepProps) {
  return (
    <form
      noValidate
      className="space-y-5"
      onSubmit={(event) => {
        event.preventDefault();
        onContinue();
      }}
    >
      <div className="space-y-2">
        <Label htmlFor="intake-notes">Medical history notes (optional)</Label>
        <Textarea
          id="intake-notes"
          name="notes"
          rows={5}
          value={notes}
          onChange={(event) => onNotesChange(event.target.value)}
          placeholder="Vaccination records, past illnesses, medications, or your pets' names and anything else the clinic should know."
          aria-invalid={Boolean(notesError)}
          aria-describedby={
            notesError ? "intake-notes-hint intake-notes-error" : "intake-notes-hint"
          }
        />
        <div className="flex flex-wrap justify-between gap-2">
          <p id="intake-notes-hint" className="text-sm text-text-secondary">
            Optional. A sentence or two is plenty.
          </p>
          <p className="text-xs text-text-secondary">
            {notes.length}/4000
          </p>
        </div>
        {notesError ? (
          <p
            id="intake-notes-error"
            role="alert"
            className="flex items-start gap-1.5 text-sm text-destructive"
          >
            <AlertCircle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            {notesError}
          </p>
        ) : null}
      </div>

      <div className="space-y-3">
        <h3 className="text-base font-semibold text-text-primary">
          Upload medical history
        </h3>
        <p className="text-sm leading-relaxed text-text-secondary">
          Vaccination records, past lab work, or discharge papers help us
          prepare. Optional - skip if you don&apos;t have them.
        </p>
        <HistoryUploadField
          upload={upload}
          phone={phone}
          phoneHref={phoneHref}
          signedIn={signedIn}
          authPending={authPending}
          onSaveDraftBeforeLogin={onSaveDraftBeforeLogin}
        />
      </div>

      {upload.hasInFlight ? (
        <p role="status" className="text-sm text-text-secondary">
          Wait for uploads to finish, or cancel them, before continuing to
          review.
        </p>
      ) : null}

      <div className="flex flex-col-reverse gap-3 pt-1 sm:flex-row sm:items-center sm:justify-between">
        <Button type="button" variant="outline" size="lg" onClick={onBack}>
          Back
        </Button>
        <Button
          type="submit"
          variant="primary"
          size="lg"
          disabled={upload.hasInFlight}
          aria-busy={upload.hasInFlight}
        >
          Continue to review
        </Button>
      </div>
    </form>
  );
}
