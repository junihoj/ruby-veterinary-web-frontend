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
  Checkbox,
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
  Input,
} from "@/shared/components";

import { registerAccount } from "../api/client";
import {
  registerFormSchema,
  type RegisterFormValues,
  type RegisterRequest,
} from "../api/schemas";
import {
  applyFieldErrors,
  authErrorMessage,
} from "./form-errors";

export interface RegisterFormProps {
  phone: string;
  phoneHref: string;
}

export function RegisterForm({ phone, phoneHref }: RegisterFormProps) {
  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [registered, setRegistered] = useState(false);

  const form = useForm<RegisterFormValues>({
    resolver: zodResolver(registerFormSchema),
    defaultValues: {
      displayName: "",
      email: "",
      phone: "",
      password: "",
      confirmPassword: "",
      consent: false,
    },
  });

  const mutation = useMutation({
    mutationFn: (input: RegisterRequest) => registerAccount(input),
    onSuccess: () => {
      setServerError(null);
      setRegistered(true);
    },
    onError: (error) => {
      const mapped = applyFieldErrors(error, form.setError, [
        "displayName",
        "email",
        "phone",
        "password",
        "confirmPassword",
      ]);
      if (error instanceof AppError && error.code === "EMAIL_TAKEN") {
        form.setError("email", {
          type: "server",
          message: error.message,
        });
        setServerError(null);
        return;
      }
      setServerError(mapped ? null : authErrorMessage(error, phone));
    },
  });

  function onSubmit(values: RegisterFormValues) {
    setServerError(null);
    form.clearErrors();
    mutation.mutate({
      email: values.email,
      password: values.password,
      displayName: values.displayName,
      ...(values.phone?.trim() ? { phone: values.phone.trim() } : {}),
    });
  }

  if (registered) {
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
            We created your account. Open the verification link in our email to
            verify your address, then sign in.
          </p>
          <p className="text-sm text-text-secondary">
            Can&apos;t find it? Check your spam folder or call{" "}
            <a
              href={phoneHref}
              className="font-semibold text-brand underline-offset-4 hover:underline"
            >
              {phone}
            </a>
            .
          </p>
          <Button asChild variant="primary" size="lg">
            <Link href="/login">Continue to sign in</Link>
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
            Create your account
          </h1>
          <p className="text-sm text-text-secondary">
            Save time on appointments, order history and prescription requests.
          </p>
        </div>

        {serverError ? (
          <Alert variant="destructive" role="alert">
            <AlertCircle aria-hidden="true" />
            <AlertTitle>Account not created</AlertTitle>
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
              name="displayName"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Full name (required)</FormLabel>
                  <FormControl>
                    <Input autoComplete="name" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="email"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Email address (required)</FormLabel>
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
            <FormField
              control={form.control}
              name="phone"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Phone (optional)</FormLabel>
                  <FormControl>
                    <Input type="tel" autoComplete="tel" {...field} />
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
                  <FormLabel>Password (required)</FormLabel>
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
                  <FormLabel>Confirm password (required)</FormLabel>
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
            <FormField
              control={form.control}
              name="consent"
              render={({ field }) => (
                <FormItem className="flex flex-row items-start gap-3 space-y-0">
                  <FormControl>
                    <Checkbox
                      checked={field.value}
                      onCheckedChange={(checked) =>
                        field.onChange(checked === true)
                      }
                    />
                  </FormControl>
                  <div className="space-y-1 leading-tight">
                    <FormLabel className="font-normal">
                      I agree to the privacy policy and terms of use.
                    </FormLabel>
                    <FormDescription>
                      See our{" "}
                      <Link
                        href="/privacy"
                        className="font-medium text-brand underline underline-offset-4"
                      >
                        privacy policy
                      </Link>
                      .
                    </FormDescription>
                    <FormMessage />
                  </div>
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
              {mutation.isPending ? "Creating account..." : "Create account"}
            </Button>
          </form>
        </Form>

        <p className="border-t border-border-primary pt-4 text-sm text-text-secondary">
          Already have an account?{" "}
          <Link
            href="/login"
            className="font-medium text-brand underline-offset-4 hover:underline"
          >
            Sign in
          </Link>
          .
        </p>
      </CardContent>
    </Card>
  );
}
