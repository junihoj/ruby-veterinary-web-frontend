import Link from "next/link";
import type { ReactNode } from "react";

/**
 * Distinct staff shell for protected staff routes. Deliberately different from
 * the owner shell so staff always know which workspace they are in. Phase 5
 * adds permission-aware navigation, search and alert affordances.
 */
export function StaffShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-bg-secondary">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      <header className="border-b border-border-primary bg-sage-900 text-white">
        <div className="container-clinic flex flex-wrap items-center justify-between gap-3 py-3">
          <div className="flex items-center gap-3">
            <Link
              href="/staff"
              className="text-base font-semibold tracking-tight text-white"
            >
              Ruby Veterinary
            </Link>
            <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-xs font-medium uppercase tracking-wide">
              Staff workspace
            </span>
          </div>
          <nav aria-label="Staff" className="flex items-center gap-4 text-sm">
            <Link
              href="/staff"
              className="inline-flex min-h-11 items-center text-white/90 hover:text-white"
            >
              Dashboard
            </Link>
            <Link
              href="/"
              className="inline-flex min-h-11 items-center text-white/90 hover:text-white"
            >
              Clinic site
            </Link>
          </nav>
        </div>
      </header>

      <main
        id="main-content"
        tabIndex={-1}
        className="container-clinic flex-1 py-8 outline-none"
      >
        {children}
      </main>
    </div>
  );
}
