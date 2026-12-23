import { ShieldAlert } from "lucide-react";

export interface RxHoldNoticeProps {
  className?: string;
}

export function RxHoldNotice({ className }: RxHoldNoticeProps) {
  return (
    <section
      aria-labelledby="rx-hold-heading"
      className={
        className ??
        "flex items-start gap-3 rounded-lg border border-warning-border bg-warning-bg p-4 text-sm text-warning"
      }
    >
      <ShieldAlert aria-hidden="true" className="mt-0.5 size-5 shrink-0" />
      <div className="space-y-1">
        <h2 id="rx-hold-heading" className="font-semibold">
          Prescription items need vet approval
        </h2>
        <p className="text-text-primary">
          Prescription items are reviewed by our vet before payment. We&apos;ll
          email you when it&apos;s approved and a payment link is ready.
        </p>
      </div>
    </section>
  );
}
