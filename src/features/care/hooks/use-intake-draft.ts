"use client";

import { useEffect, useState } from "react";
import { z } from "zod";

import {
  EMPTY_INTAKE_DETAILS,
  intakeDetailsStepSchema,
  type IntakeDetailsValues,
} from "../api/schemas";

export const INTAKE_DRAFT_KEY = "rv:intake-draft:v1";

export interface IntakeDraft {
  details: IntakeDetailsValues;
  notes: string;
  step: 1 | 2;
}

const intakeDraftSchema = z.object({
  details: intakeDetailsStepSchema,
  notes: z.string().trim().max(4000),
  step: z.union([z.literal(1), z.literal(2)]),
});

/**
 * One-time handoff across a sign-in redirect only. This is not server-side
 * save/resume and never contains file bytes, upload URLs or tokens.
 */
export function writeIntakeDraft(draft: IntakeDraft): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(INTAKE_DRAFT_KEY, JSON.stringify(draft));
  } catch {
    // Storage can be unavailable (private mode/quota); login still works but
    // the owner will need to re-enter details afterwards.
  }
}

export function clearIntakeDraft(): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(INTAKE_DRAFT_KEY);
  } catch {
    // Ignore unavailable storage.
  }
}

export function readIntakeDraft(): IntakeDraft | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(INTAKE_DRAFT_KEY);
    if (!raw) return null;
    const parsed = intakeDraftSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export function readAndClearIntakeDraft(): IntakeDraft | null {
  const draft = readIntakeDraft();
  clearIntakeDraft();
  return draft;
}

export function useIntakeDraft() {
  const [initialDraft] = useState<IntakeDraft | null>(() => readIntakeDraft());
  const [details, setDetails] = useState<IntakeDetailsValues>(
    initialDraft?.details ?? EMPTY_INTAKE_DETAILS,
  );
  const [notes, setNotes] = useState(initialDraft?.notes ?? "");

  // Remove the one-time handoff from storage after this mount, without
  // mutating React state inside the effect.
  useEffect(() => {
    if (initialDraft) clearIntakeDraft();
  }, [initialDraft]);

  return {
    details,
    setDetails,
    notes,
    setNotes,
    restored: initialDraft !== null,
    restoredStep: initialDraft?.step ?? null,
    clearSavedDraft: clearIntakeDraft,
  };
}
