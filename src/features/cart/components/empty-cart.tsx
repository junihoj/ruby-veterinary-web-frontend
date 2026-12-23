import Link from "next/link";

import { Button, StatePanel } from "@/shared/components";

export interface EmptyCartProps {
  phone: string;
  phoneHref: string;
  onNavigate?: () => void;
}

export function EmptyCart({ phone, phoneHref, onNavigate }: EmptyCartProps) {
  return (
    <StatePanel
      title="Your cart is empty"
      description="Browse the clinic store for parasite prevention, diets, supplements and prescription items."
      phone={phone}
      phoneHref={phoneHref}
      action={
        <Button asChild variant="primary">
          <Link href="/store" onClick={onNavigate}>
            Browse the store
          </Link>
        </Button>
      }
    />
  );
}
