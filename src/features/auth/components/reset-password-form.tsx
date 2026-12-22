"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import Link from "next/link";
import { AlertCircle, CheckCircle2, Eye, EyeOff } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";

import { AppError } from "@/shared/api/errors";
import {
  Alert,
  AlertDescription,
  AlertTitle,
  Button,
  Card,
  CardContent,
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
  Input,
  StatePanel,
} from "@/shared/components";

import { resetPassword } from "../api/client";
import {
  resetPasswordFormSchema,
  type ResetPasswordFormValues,
} from "../api/schemas";
import {
  applyFieldErrors,
  authErrorMessage,
} from "./form-errors";

export interface ResetPasswordFormProps {
  token: string | null;
  phone: string;
  phoneHref: string;
}

export function ResetPasswordForm({
  token,
  phone,
  phoneHref,
}: ResetPasswordFormProps) {
  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [invalidToken, setInvalidToken] = useState(false);
  const [updated, setUpdated] = useState(false);

  const form = useForm<ResetPasswordFormValues>({
    resolver: zodResolver(resetPasswordFormSchema),
    defaultValues: { newPassword: "", confirmPassword: "" },
  });

  const mutation = useMutation({
    mutationFn: (newPassword: string) =>
      resetPassword({ token: token ?? "", newPassword }),
    onSuccess: () => {
      setServerError(null);
      setUpdated(true);
    },
    onError: (error) => {
      if (
        error instanceof AppError &&
        (error.code === "INVALID_TOKEN" || error.status === 400)
      ) {
        setInvalidToken(true);
        return;
      }
      const mapped = applyFieldErrors(error, form.setError, [
        "newPassword",
        "confirmPassword",
      ]);
      setServerError(mapped ? null : authErrorMessage(error, phone));
    },
  });

  function onSubmit(values: ResetPasswordFormValues) {
    setServerError(null);
    form.clearErrors();
    mutation.mutate(values.newPassword);
  }

  if (!token || invalidToken) {
    return (
      <StatePanel
        title="This reset link is invalid or expired"
        description="Request a new password reset email and use the newest link."
        action={
          <Button asChild variant="primary">
            <Link href="/forgot-password">Request a new link</Link>
          </Button>
        }
        phone={phone}
        phoneHref={phoneHref}
      />
    );
  }

  if (updated) {
    return (
      <Card>
        <CardContent className="space-y-4 p-6 text-center sm:p-8">
          <CheckCircle2
            aria-hidden="true"
            className="mx-auto size-10 text-success"
          />
          <h1 className="text-2xl font-semibold text-text-primary">
            Password updated
          </h1>
          <p className="text-sm text-text-secondary">
            Your password has been changed. Sign in with your new password.
          </p>
          <Button asChild variant="primary" size="lg">
            <Link href="/login">Sign in</Link>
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
            Choose a new password
          </h1>
          <p className="text-sm text-text-secondary">
            Use at least 10 characters.
          </p>
        </div>

        {serverError ? (
          <Alert variant="destructive" role="alert">
            <AlertCircle aria-hidden="true" />
            <AlertTitle>Password not updated</AlertTitle>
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
              name="newPassword"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>New password</FormLabel>
                  <div className="relative">
                    <FormControl>
                      <Input
                        type={showPassword ? "text" : "password"}
                        autoComplete="new-password"
                        className="pr-12"
                        {...field}
                      />
                    </FormControl>
                    <button
                      type="button"
                      onClick={() => setShowPassword((value) => !value)}
                      className="absolute inset-y-0 right-0 inline-flex w-11 items-center justify-center text-text-secondary hover:text-text-primary"
                      aria-label={showPassword ? "Hide password" : "Show password"}
                    >
                      {showPassword ? (
                        <EyeOff aria-hidden="true" className="size-4" />
                      ) : (
                        <Eye aria-hidden="true" className="size-4" />
                      )}
                    </button>
                  </div>
                  <FormDescription>At least 10 characters.</FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="confirmPassword"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Confirm new password</FormLabel>
                  <FormControl>
                    <Input
                      type={showPassword ? "text" : "password"}
                      autoComplete="new-password"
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
              {mutation.isPending ? "Updating..." : "Update password"}
            </Button>
          </form>
        </Form>

        <p className="border-t border-border-primary pt-4 text-sm text-text-secondary">
          <Link
            href="/login"
            className="font-medium text-brand underline-offset-4 hover:underline"
          >
            Back to sign in
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}
