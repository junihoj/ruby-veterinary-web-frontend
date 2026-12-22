import { PawPrint, Phone } from "lucide-react";

import { Badge, Card, CardContent } from "@/shared/components";

import type { OwnerPetSummary } from "../api/types";

export interface PetsListProps {
  pets: readonly OwnerPetSummary[];
  phone: string;
  phoneHref: string;
}

function speciesLabel(species: string): string {
  return species
    .split(/[-_\s]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function petInitials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export function PetsList({ pets, phone, phoneHref }: PetsListProps) {
  if (pets.length === 0) {
    return (
      <Card className="bg-sage-50 dark:bg-bg-secondary">
        <CardContent className="flex flex-col items-center gap-3 px-6 py-10 text-center">
          <span className="inline-flex size-12 items-center justify-center rounded-full bg-bg-elevated text-sage-700 dark:text-sage-300">
            <PawPrint aria-hidden="true" className="size-6" />
          </span>
          <h2 className="text-xl font-semibold text-text-primary">
            No pets on your account yet
          </h2>
          <p className="max-w-md text-sm text-text-secondary">
            Pets appear here after the clinic accepts your intake or first
            appointment. If you have already registered with us, call the clinic
            and we&apos;ll link your pet&apos;s record.
          </p>
          <a
            href={phoneHref}
            className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-brand underline-offset-4 hover:underline"
          >
            <Phone aria-hidden="true" className="size-4" />
            Call {phone}
          </a>
        </CardContent>
      </Card>
    );
  }

  return (
    <ul className="grid gap-5 md:grid-cols-2">
      {pets.map((pet) => (
        <li key={pet.id}>
          <Card className="h-full">
            <CardContent className="flex items-start gap-4 p-5">
              <span
                aria-hidden="true"
                className="flex size-14 shrink-0 items-center justify-center rounded-full bg-sage-50 text-lg font-semibold text-sage-700 dark:bg-sage-900/40 dark:text-sage-300"
              >
                {petInitials(pet.name)}
              </span>
              <div className="min-w-0 flex-1 space-y-2">
                <div>
                  <h2 className="text-xl font-semibold tracking-tight text-text-primary">
                    {pet.name}
                  </h2>
                  <p className="text-sm text-text-secondary">
                    {speciesLabel(pet.species)}
                    {pet.breed ? ` · ${pet.breed}` : ""}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="secondary" className="capitalize">
                    {pet.status}
                  </Badge>
                </div>
              </div>
            </CardContent>
          </Card>
        </li>
      ))}
    </ul>
  );
}
