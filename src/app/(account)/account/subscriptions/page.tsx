import type { Metadata } from "next";
import Link from "next/link";

import { isSessionInvalidError } from "@/shared/api/errors";
import { Button, StatePanel } from "@/shared/components";
import { getClinicShellData } from "@/features/clinic-content/server";
import {
  expireSessionAndRedirect,
  getPageRequestContext,
  requireClientPage,
} from "@/features/auth/server";
import { SubscriptionManager } from "@/features/account";
import type {
  OwnerPetSummary,
  Subscription,
} from "@/features/account";
import {
  getMyPets,
  getMySubscriptions,
} from "@/features/account/server";

export const metadata: Metadata = {
  title: "Subscriptions",
};

export default async function AccountSubscriptionsPage() {
  const { sessionId, session } = await requireClientPage(
    "/account/subscriptions",
  );
  const requestContext = await getPageRequestContext();
  const clinic = await getClinicShellData();
  const context = {
    accessToken: session.accessToken,
    ...requestContext,
  };

  const [subscriptionsResult, petsResult] = await Promise.all([
    getMySubscriptions(context).then(
      (data): { ok: true; data: Subscription[] } => ({ ok: true, data }),
      (error: unknown) => ({ ok: false as const, error }),
    ),
    getMyPets(context).then(
      (data): { ok: true; data: OwnerPetSummary[] } => ({ ok: true, data }),
      (error: unknown) => ({ ok: false as const, error }),
    ),
  ]);

  for (const result of [subscriptionsResult, petsResult]) {
    if (!result.ok && isSessionInvalidError(result.error)) {
      await expireSessionAndRedirect(sessionId, "/account/subscriptions");
    }
  }

  if (!subscriptionsResult.ok) {
    return (
      <div className="space-y-6">
        <div className="space-y-1">
          <h1 className="text-3xl font-semibold tracking-tight text-text-primary">
            Subscriptions
          </h1>
          <p className="text-text-secondary">
            Recurring preventatives and diet deliveries.
          </p>
        </div>
        <StatePanel
          title="Your subscriptions are temporarily unavailable"
          description="Please try again shortly, or call the clinic if you need to pause or cancel a delivery now."
          phone={clinic.phone}
          phoneHref={clinic.phoneHref}
          action={
            <Button asChild variant="primary">
              <Link href="/contact">Contact the clinic</Link>
            </Button>
          }
        />
      </div>
    );
  }

  const pets = petsResult.ok ? petsResult.data : [];

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h1 className="text-3xl font-semibold tracking-tight text-text-primary">
          Subscriptions
        </h1>
        <p className="text-text-secondary">
          Recurring preventatives and diet deliveries. Pause, resume or cancel
          any time. To change a delivery frequency, call the clinic.
        </p>
      </div>
      {!petsResult.ok ? (
        <p
          role="status"
          className="rounded-md border border-warning-border bg-warning-bg p-3 text-sm text-warning"
        >
          Pet names could not be loaded, so subscriptions may not show which pet
          they are for. You can still manage them below.
        </p>
      ) : null}
      <SubscriptionManager
        subscriptions={subscriptionsResult.data}
        pets={pets}
        phone={clinic.phone}
        phoneHref={clinic.phoneHref}
      />
    </div>
  );
}
