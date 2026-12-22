"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { AlertCircle, CheckCircle2, Phone } from "lucide-react";

import { Button, Card, CardContent } from "@/shared/components";

export interface NewsletterStatusProps {
  kind: "confirm" | "unsubscribe";
  phone: string;
  phoneHref: string;
}

export function NewsletterStatus({
  kind,
  phone,
  phoneHref,
}: NewsletterStatusProps) {
  const searchParams = useSearchParams();
  const status = searchParams.get("status");

  if (kind === "unsubscribe") {
    return (
      <Card>
        <CardContent className="space-y-4 p-6 text-center sm:p-8">
          <CheckCircle2
            aria-hidden="true"
            className="mx-auto size-10 text-success"
          />
          <h1 className="text-2xl font-semibold text-text-primary">
            You are unsubscribed
          </h1>
          <p className="text-sm text-text-secondary">
            You will no longer receive clinic newsletter emails. If this was a
            mistake, you can subscribe again any time.
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <Button asChild variant="secondary">
              <Link href="/newsletter">Subscribe again</Link>
            </Button>
            <Button asChild variant="outline">
              <Link href="/">Back to the clinic</Link>
            </Button>
          </div>
          <p className="text-sm text-text-secondary">
            Questions?{" "}
            <a
              href={phoneHref}
              className="inline-flex items-center gap-1 font-semibold text-brand underline-offset-4 hover:underline"
            >
              <Phone aria-hidden="true" className="size-4" />
              Call {phone}
            </a>
          </p>
        </CardContent>
      </Card>
    );
  }

  const confirmed = status === "confirmed";

  return (
    <Card>
      <CardContent className="space-y-4 p-6 text-center sm:p-8">
        {confirmed ? (
          <CheckCircle2
            aria-hidden="true"
            className="mx-auto size-10 text-success"
          />
        ) : (
          <AlertCircle
            aria-hidden="true"
            className="mx-auto size-10 text-error"
          />
        )}
        <h1 className="text-2xl font-semibold text-text-primary">
          {confirmed
            ? "Email confirmed"
            : "This link is invalid or has expired"}
        </h1>
        <p className="text-sm text-text-secondary">
          {confirmed
            ? "Thanks for confirming your newsletter subscription. You will hear from us once a month with clinic notes."
            : "We could not confirm your subscription. Request a new subscription or contact the clinic and we will help."}
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          {confirmed ? (
            <Button asChild variant="primary">
              <Link href="/blog">Read the clinic blog</Link>
            </Button>
          ) : (
            <Button asChild variant="primary">
              <Link href="/newsletter">Subscribe again</Link>
            </Button>
          )}
          <Button asChild variant="outline">
            <Link href="/">Back to the clinic</Link>
          </Button>
        </div>
        <p className="text-sm text-text-secondary">
          Need help?{" "}
          <a
            href={phoneHref}
            className="inline-flex items-center gap-1 font-semibold text-brand underline-offset-4 hover:underline"
          >
            <Phone aria-hidden="true" className="size-4" />
            Call {phone}
          </a>
        </p>
      </CardContent>
    </Card>
  );
}
