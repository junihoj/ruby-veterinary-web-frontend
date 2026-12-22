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
import { PetsList } from "@/features/account";
import type { OwnerPetSummary } from "@/features/account";
import { getMyPets } from "@/features/account/server";

export const metadata: Metadata = {
  title: "My pets",
};

export default async function AccountPetsPage() {
  const { sessionId, session } = await requireClientPage("/account/pets");
  const requestContext = await getPageRequestContext();
  const clinic = await getClinicShellData();

  let pets: OwnerPetSummary[];
  try {
    pets = await getMyPets({
      accessToken: session.accessToken,
      ...requestContext,
    });
  } catch (error) {
    if (isSessionInvalidError(error)) {
      await expireSessionAndRedirect(sessionId, "/account/pets");
    }
    return (
      <div className="space-y-6">
        <div className="space-y-1">
          <h1 className="text-3xl font-semibold tracking-tight text-text-primary">
            My pets
          </h1>
          <p className="text-text-secondary">
            Each pet has its own record with our vets.
          </p>
        </div>
        <StatePanel
          title="Your pet records are temporarily unavailable"
          description="Please try again shortly, or call the clinic and we can help with your pet's record."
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

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h1 className="text-3xl font-semibold tracking-tight text-text-primary">
          My pets
        </h1>
        <p className="text-text-secondary">
          Each pet has its own record with our vets. Pet details are managed by
          the clinic; call us if anything needs updating.
        </p>
      </div>
      <PetsList
        pets={pets}
        phone={clinic.phone}
        phoneHref={clinic.phoneHref}
      />
    </div>
  );
}
