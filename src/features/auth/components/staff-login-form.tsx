"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AlertCircle, Eye, EyeOff, ShieldCheck } from "lucide-react";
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
import { resolvePostLoginPath } from "@/shared/lib/safe-redirect";

import { staffLoginWithPassword } from "../api/client";
import { authQueryKey } from "../hooks/use-auth-session";
import {
  loginRequestSchema,
  type LoginRequest,
  type LoginResponse,
} from "../api/schemas";
import {
  applyFieldErrors,
  authErrorMessage,
} from "./form-errors";

export interface StaffLoginFormProps {
  phone: string;
  phoneHref: string;
}

export function StaffLoginForm({ phone, phoneHref }: StaffLoginFormProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const sessionExpired = searchParams.get("reason") === "session-expired";
  const queryClient = useQueryClient();
  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const form = useForm<LoginRequest>({
    resolver: zodResolver(loginRequestSchema),
    defaultValues: { email: "", password: "" },
  });

  const mutation = useMutation({
    mutationFn: staffLoginWithPassword,
    onSuccess: (response: LoginResponse) => {
      queryClient.setQueryData(authQueryKey, {
        authenticated: true,
        user: response.user,
      });
      router.replace(
        resolvePostLoginPath("staff", searchParams.get("returnTo")),
      );
      router.refresh();
    },
    onError: (error) => {
      const mapped = applyFieldErrors(error, form.setError, [
        "email",
        "password",
      ]);
      setServerError(mapped ? null : authErrorMessage(error, phone));
    },
  });

  function onSubmit(values: LoginRequest) {
    setServerError(null);
    form.clearErrors();
    mutation.mutate(values);
  }

  return (
    <Card>
      <CardContent className="space-y-5 p-6 sm:p-8">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 rounded-full bg-sage-50 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-sage-700 dark:bg-sage-900/40 dark:text-sage-300">
            <ShieldCheck aria-hidden="true" className="size-3.5" />
            Staff workspace
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-text-primary">
            Staff sign in
          </h1>
          <p className="text-sm text-text-secondary">
            This sign-in is for clinic staff accounts only.
          </p>
        </div>

        {sessionExpired && !serverError ? (
          <p
            role="status"
            className="flex items-start gap-2 rounded-md border border-warning-border bg-warning-bg p-3 text-sm text-warning"
          >
            <AlertCircle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            Your session ended. Sign in again to continue.
          </p>
        ) : null}

        {serverError ? (
          <Alert variant="destructive" role="alert">
            <AlertCircle aria-hidden="true" />
            <AlertTitle>Sign-in failed</AlertTitle>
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
                  <FormLabel>Work email</FormLabel>
                  <FormControl>
                    <Input
                      type="email"
                      autoComplete="username"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="password"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Password</FormLabel>
                  <div className="relative">
                    <FormControl>
                      <Input
                        type={showPassword ? "text" : "password"}
                        autoComplete="current-password"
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
              {mutation.isPending ? "Signing in..." : "Sign in to staff workspace"}
            </Button>
          </form>
        </Form>

        <p className="border-t border-border-primary pt-4 text-sm text-text-secondary">
          Client account?{" "}
          <Link
            href="/login"
            className="font-medium text-brand underline-offset-4 hover:underline"
          >
            Use the client sign-in
          </Link>
          .
        </p>
      </CardContent>
    </Card>
  );
}
