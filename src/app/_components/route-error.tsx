"use client";

import { Button, StatePanel } from "@/shared/components";
import { getClinicDetails } from "@/shared/config/clinic";

export interface RouteErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export function RouteError({ reset }: RouteErrorProps) {
  const clinic = getClinicDetails();
  return (
    <div className="container-clinic py-12 sm:py-16">
      <StatePanel
        title="Something went wrong"
        description="We could not load this page. Please try again, or call the clinic and we will help you directly."
        phone={clinic.phone}
        phoneHref={clinic.phoneHref}
        action={
          <Button type="button" variant="primary" onClick={reset}>
            Try again
          </Button>
        }
      />
    </div>
  );
}
