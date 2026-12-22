"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Home,
  PawPrint,
  Phone,
  ReceiptText,
  RefreshCcw,
  ShieldCheck,
} from "lucide-react";

import { cn } from "@/shared/utils/cn";

const ITEMS = [
  { href: "/account", label: "Dashboard", icon: Home, exact: true },
  { href: "/account/pets", label: "My pets", icon: PawPrint, exact: false },
  { href: "/orders", label: "Orders", icon: ReceiptText, exact: false },
  {
    href: "/account/subscriptions",
    label: "Subscriptions",
    icon: RefreshCcw,
    exact: false,
  },
  {
    href: "/account/security",
    label: "Security",
    icon: ShieldCheck,
    exact: false,
  },
] as const;

export interface AccountNavProps {
  phone: string;
  phoneHref: string;
}

export function AccountNav({ phone, phoneHref }: AccountNavProps) {
  const pathname = usePathname();

  return (
    <nav aria-label="Account" className="space-y-4">
      <ul className="flex gap-1 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible lg:pb-0">
        {ITEMS.map((item) => {
          const active = item.exact
            ? pathname === item.href
            : pathname === item.href || pathname.startsWith(`${item.href}/`);
          const Icon = item.icon;
          return (
            <li key={item.href} className="shrink-0 lg:shrink">
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "inline-flex min-h-11 w-full items-center gap-2 whitespace-nowrap rounded-md px-3 text-sm font-medium transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
                  active
                    ? "bg-sage-100 text-sage-700 lg:border-l-4 lg:border-l-sage-600 lg:rounded-l-none dark:bg-sage-900/40 dark:text-sage-300"
                    : "text-text-secondary hover:bg-bg-secondary hover:text-text-primary",
                )}
              >
                <Icon aria-hidden="true" className="size-4 shrink-0" />
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>

      <div className="rounded-lg border border-border-primary bg-bg-warm p-3 text-sm text-text-secondary">
        <p className="font-medium text-text-primary">Need help?</p>
        <p className="mt-1 text-xs">
          Questions about your account, pets or orders?
        </p>
        <a
          href={phoneHref}
          className="mt-2 inline-flex min-h-11 items-center gap-1.5 font-semibold text-brand underline-offset-4 hover:underline"
        >
          <Phone aria-hidden="true" className="size-4" />
          Call {phone}
        </a>
      </div>
    </nav>
  );
}
