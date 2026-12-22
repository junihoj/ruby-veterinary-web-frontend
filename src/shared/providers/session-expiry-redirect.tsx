"use client";

import { useQueryClient } from "@tanstack/react-query";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef } from "react";

import { queryKeys } from "@/shared/config/query-keys";
import { buildLoginHref, sanitizeReturnTo } from "@/shared/lib/safe-redirect";
import { SESSION_EXPIRED_EVENT } from "@/shared/lib/session-events";

/**
 * Turns a protected-call 401 into a single safe redirect to login with the
 * current path preserved as returnTo and a neutral session-ended reason.
 */
export function SessionExpiryRedirect() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const pathname = usePathname();
  const redirecting = useRef(false);

  useEffect(() => {
    redirecting.current = false;
  }, [pathname]);

  useEffect(() => {
    function onExpired() {
      if (redirecting.current) return;
      const path = window.location.pathname;
      if (
        path === "/login" ||
        path.startsWith("/login/") ||
        path === "/staff/login"
      ) {
        return;
      }
      redirecting.current = true;
      queryClient.setQueryData(queryKeys.auth.session, {
        authenticated: false,
        user: null,
      });
      queryClient.removeQueries({
        predicate: (query) => query.queryKey[0] !== "auth",
      });
      const current = `${window.location.pathname}${window.location.search}`;
      const returnTo = sanitizeReturnTo(current, "/account");
      router.replace(
        buildLoginHref(returnTo, "/account", { reason: "session-expired" }),
      );
    }

    window.addEventListener(SESSION_EXPIRED_EVENT, onExpired);
    return () => window.removeEventListener(SESSION_EXPIRED_EVENT, onExpired);
  }, [queryClient, router]);

  return null;
}
