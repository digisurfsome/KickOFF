"use client";

// Mobile-only bottom navigation: Dashboard, New, Settings, Account.
// Fixed to the bottom, hidden at the md breakpoint and up.
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboardIcon,
  PlusCircleIcon,
  SettingsIcon,
  UserCircleIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";

const TABS = [
  { href: "/dashboard", label: "Dashboard", Icon: LayoutDashboardIcon },
  { href: "/projects/new", label: "New", Icon: PlusCircleIcon },
  { href: "/settings", label: "Settings", Icon: SettingsIcon },
  { href: "/account", label: "Account", Icon: UserCircleIcon },
] as const;

export function BottomNav() {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Primary"
      className="fixed inset-x-0 bottom-0 z-50 flex border-t bg-background md:hidden"
    >
      {TABS.map(({ href, label, Icon }) => {
        const active =
          href === "/dashboard"
            ? pathname === "/dashboard" || (pathname.startsWith("/projects") && pathname !== "/projects/new")
            : pathname === href || pathname.startsWith(`${href}/`);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 text-xs font-medium",
              active ? "text-blue-600" : "text-muted-foreground",
            )}
          >
            <Icon className="size-5" aria-hidden="true" />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
