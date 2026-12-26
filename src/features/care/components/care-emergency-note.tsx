import { AlertCircle } from "lucide-react";

export interface CareEmergencyNoteProps {
  phone: string;
  phoneHref: string;
  className?: string;
}

/**
 * Emergency-first notice for care forms. The phone link always accompanies any
 * form action so an emergency owner is never pushed into a form.
 */
export function CareEmergencyNote({
  phone,
  phoneHref,
  className,
}: CareEmergencyNoteProps) {
  return (
    <div
      className={
        className ??
        "flex items-start gap-3 rounded-lg border border-brand/30 bg-ruby-50 p-4 text-sm text-text-primary dark:border-brand/40 dark:bg-bg-secondary"
      }
    >
      <AlertCircle
        aria-hidden="true"
        className="mt-0.5 size-5 shrink-0 text-brand"
      />
      <p className="leading-relaxed">
        Is this an emergency? Do not wait on a form -{" "}
        <a
          href={phoneHref}
          className="font-semibold text-brand underline-offset-4 hover:underline"
        >
          call {phone} now
        </a>
        .
      </p>
    </div>
  );
}
