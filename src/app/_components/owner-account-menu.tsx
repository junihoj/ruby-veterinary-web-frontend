"use client";

import Link from "next/link";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import {
  authQueryKey,
  logoutAuthSession,
  useAuthSession,
} from "@/features/auth";
import { Button } from "@/shared/components";

/**
 * Client island in the public owner shell. Calls GET /api/auth/session so the
 * shell itself never reads cookies and public pages remain static/ISR.
 */
export function OwnerAccountMenu() {
  const queryClient = useQueryClient();
  const { data, isPending, isError } = useAuthSession();
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState(false);

  async function handleSignOut() {
    setSigningOut(true);
    setSignOutError(false);
    try {
      await logoutAuthSession();
      queryClient.setQueryData(authQueryKey, {
        authenticated: false,
        user: null,
      });
      await queryClient.invalidateQueries({ queryKey: authQueryKey });
    } catch {
      setSignOutError(true);
    } finally {
      setSigningOut(false);
    }
  }

  if (isPending) {
    return (
      <span className="text-sm text-text-secondary" aria-live="polite">
        Account…
      </span>
    );
  }

  if (isError || !data?.authenticated || !data.user) {
    return (
      <Button asChild variant="ghost" size="sm">
        <Link href="/login">Sign in</Link>
      </Button>
    );
  }

  const destination = data.user.kind === "staff" ? "/staff" : "/account";
  const label = data.user.displayName?.trim() || data.user.email;

  return (
    <div className="flex items-center gap-1">
      <Button asChild variant="ghost" size="sm">
        <Link href={destination} className="max-w-36 truncate">
          {label}
        </Link>
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        onClick={handleSignOut}
        disabled={signingOut}
        aria-busy={signingOut}
      >
        {signingOut ? "Signing out…" : "Sign out"}
      </Button>
      {signOutError ? (
        <span role="status" className="text-xs text-error">
          Could not sign out. Please try again.
        </span>
      ) : null}
    </div>
  );
}
