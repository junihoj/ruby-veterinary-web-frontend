"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { AlertCircle, CheckCircle2, Mail } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";

import { AppError, isDegradedError } from "@/shared/api/errors";
import {
  Alert,
  AlertDescription,
  AlertTitle,
  Button,
  Card,
  CardContent,
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
  Input,
} from "@/shared/components";
import { getFieldErrorDetails } from "@/shared/lib/form-errors";
import { cn } from "@/shared/utils/cn";

import { subscribeNewsletter } from "../api/client";
import {
  newsletterSubscribeSchema,
  type NewsletterSubscribeInput,
} from "../api/schemas";

export interface NewsletterFormProps {
  source: string;
  phone: string;
  phoneHref: string;
  variant?: "card" | "compact";
  className?: string;
}

export function NewsletterForm({
  source,
  phone,
  phoneHref,
  variant = "card",
  className,
}: NewsletterFormProps) {
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);

  const form = useForm<NewsletterSubscribeInput>({
    resolver: zodResolver(newsletterSubscribeSchema),
    defaultValues: { email: "", source },
  });

  const mutation = useMutation({
    mutationFn: (email: string) =>
      subscribeNewsletter({ email, source }),
    onSuccess: () => {
      setServerError(null);
      setSuccessMessage(
        `Thanks. Check your inbox to confirm your subscription. If you don't hear from us, call ${phone}.`,
      );
      form.reset({ email: "", source });
    },
    onError: (error) => {
      let mapped = false;
      for (const detail of getFieldErrorDetails(error)) {
        if (detail.field === "email") {
          form.setError("email", { type: "server", message: detail.issue });
          mapped = true;
        }
      }
      if (mapped) {
        setServerError(null);
        return;
      }
      if (error instanceof AppError && error.status === 429) {
        setServerError(
          `Too many requests. Please wait a few minutes and try again, or call ${phone}.`,
        );
        return;
      }
      if (isDegradedError(error)) {
        setServerError(
          `We could not reach the clinic service. Please try again or call ${phone}.`,
        );
        return;
      }
      setServerError(
        error instanceof AppError
          ? error.message
          : "We could not subscribe you right now. Please try again.",
      );
    },
  });

  function onSubmit(values: NewsletterSubscribeInput) {
    setSuccessMessage(null);
    setServerError(null);
    form.clearErrors();
    mutation.mutate(values.email);
  }

  const compact = variant === "compact";

  return (
    <Card
      className={cn(
        "border-sage-200 bg-sage-50 shadow-none dark:border-sage-800 dark:bg-bg-secondary",
        className,
      )}
    >
      <CardContent className={cn("space-y-3", compact ? "p-4" : "p-6")}>
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Mail
              aria-hidden="true"
              className="size-5 text-sage-700 dark:text-sage-300"
            />
            <h2
              className={cn(
                "font-semibold text-text-primary",
                compact ? "text-base" : "text-xl",
              )}
            >
              Monthly clinic notes
            </h2>
          </div>
          <p className="text-sm text-text-secondary">
            One email a month: seasonal warnings, vaccination reminders and new
            services. No sales spam.
          </p>
        </div>

        {successMessage ? (
          <p
            role="status"
            className="flex items-start gap-2 rounded-md border border-success-border bg-success-bg p-3 text-sm text-success"
          >
            <CheckCircle2 aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            {successMessage}
          </p>
        ) : null}

        {serverError ? (
          <Alert variant="destructive" role="alert">
            <AlertCircle aria-hidden="true" />
            <AlertTitle>Subscription not sent</AlertTitle>
            <AlertDescription>
              <p>{serverError}</p>
              <p>
                Need help?{" "}
                <a href={phoneHref} className="font-semibold underline">
                  Call {phone}
                </a>
              </p>
            </AlertDescription>
          </Alert>
        ) : null}

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} noValidate className="space-y-3">
            <FormField
              control={form.control}
              name="email"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Email address</FormLabel>
                  <FormControl>
                    <Input
                      type="email"
                      autoComplete="email"
                      placeholder="you@example.com"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <Button
              type="submit"
              variant="primary"
              className="w-full"
              disabled={mutation.isPending}
              aria-busy={mutation.isPending}
            >
              {mutation.isPending ? "Subscribing..." : "Subscribe"}
            </Button>
          </form>
        </Form>
        <p className="text-xs text-text-secondary">
          We store your email only to send this newsletter. Unsubscribe any
          time. See our{" "}
          <a href="/privacy" className="underline underline-offset-4">
            privacy policy
          </a>
          .
        </p>
      </CardContent>
    </Card>
  );
}
