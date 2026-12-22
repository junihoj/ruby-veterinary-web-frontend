"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import Link from "next/link";
import { AlertCircle, CheckCircle2 } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";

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

import { requestPasswordReset } from "../api/client";
import {
  forgotPasswordRequestSchema,
  type ForgotPasswordRequest,
} from "../api/schemas";
import {
  applyFieldErrors,
  authErrorMessage,
} from "./form-errors";

export interface ForgotPasswordFormProps {
  phone: string;
  phoneHref?: string;
}

export function ForgotPasswordForm({ phone }: ForgotPasswordFormProps) {
  const [serverError, setServerError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  const form = useForm<ForgotPasswordRequest>({
    resolver: zodResolver(forgotPasswordRequestSchema),
    defaultValues: { email: "" },
  });

  const mutation = useMutation({
    mutationFn: requestPasswordReset,
    onSuccess: () => {
      setServerError(null);
      setSent(true);
    },
    onError: (error) => {
      const mapped = applyFieldErrors(error, form.setError, ["email"]);
      setServerError(mapped ? null : authErrorMessage(error, phone));
    },
  });

  function onSubmit(values: ForgotPasswordRequest) {
    setServerError(null);
    form.clearErrors();
    mutation.mutate(values);
  }

  if (sent) {
    return (
      <Card>
        <CardContent className="space-y-4 p-6 text-center sm:p-8">
          <CheckCircle2
            aria-hidden="true"
            className="mx-auto size-10 text-success"
          />
          <h1 className="text-2xl font-semibold text-text-primary">
            Check your inbox
          </h1>
          <p className="text-sm text-text-secondary">
            If an account exists for that email, we&apos;ve sent a password
            reset link. The link expires shortly, so use it soon.
          </p>
          <Button asChild variant="secondary">
            <Link href="/login">Back to sign in</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardContent className="space-y-5 p-6 sm:p-8">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight text-text-primary">
            Forgot your password?
          </h1>
          <p className="text-sm text-text-secondary">
            Enter your account email and we&apos;ll send you a reset link.
          </p>
        </div>

        {serverError ? (
          <Alert variant="destructive" role="alert">
            <AlertCircle aria-hidden="true" />
            <AlertTitle>Reset request failed</AlertTitle>
            <AlertDescription>
              <p>{serverError}</p>
            </AlertDescription>
          </Alert>
        ) : null}

        <Form {...form}>
          <form
            onSubmit={form.handleSubmit(onSubmit)}
            noValidate
            className="space-y-4"
          >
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
              size="lg"
              className="w-full"
              disabled={mutation.isPending}
              aria-busy={mutation.isPending}
            >
              {mutation.isPending ? "Sending..." : "Send reset link"}
            </Button>
          </form>
        </Form>

        <p className="border-t border-border-primary pt-4 text-sm text-text-secondary">
          Remembered it?{" "}
          <Link
            href="/login"
            className="font-medium text-brand underline-offset-4 hover:underline"
          >
            Back to sign in
          </Link>
          .
        </p>
      </CardContent>
    </Card>
  );
}
