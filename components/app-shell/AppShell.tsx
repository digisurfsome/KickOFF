"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useQuery } from "convex/react";
import {
  FolderKanbanIcon,
  LayoutDashboardIcon,
  NotebookPenIcon,
  RocketIcon,
  SettingsIcon,
  ShieldIcon,
} from "lucide-react";
import { api } from "@/convex/_generated/api";
import { AccountMenu } from "@/components/app-shell/AccountMenu";
import { cn } from "@/lib/utils";

type NavItem = {
  href: string;
  label: string;
  Icon: typeof LayoutDashboardIcon;
  operatorOnly?: boolean;
  /** Absolute URL that opens in a new tab (e.g. the Hub's Dev Log). */
  external?: boolean;
};

const NAV: NavItem[] = [
  { href: "/dashboard", label: "Dashboard", Icon: LayoutDashboardIcon },
  { href: "/projects", label: "Projects", Icon: FolderKanbanIcon },
  { href: "/settings", label: "Settings", Icon: SettingsIcon },
  { href: "/admin", label: "Admin", Icon: ShieldIcon, operatorOnly: true },
  // Cross-app Dev Log lives in the Hub; deep-link to this app's entries.
  {
    href: "https://hub-hill.vercel.app/devlog?app=kickoff",
    label: "Dev notes",
    Icon: NotebookPenIcon,
    external: true,
  },
];

/**
 * Authenticated app shell: branded sidebar (logo + nav + user footer) wrapping
 * the page content. Applied to every route under app/(app); the full-screen
 * editor/viewer routes live outside the group and render no shell.
 */
export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const me = useQuery(api.users.currentUser, {});
  const isOperator = me?.role === "operator";
  const items = NAV.filter((n) => !n.operatorOnly || isOperator);

  return (
    <div className="flex h-screen bg-background text-foreground">
      <aside className="hidden w-60 shrink-0 flex-col border-r bg-sidebar text-sidebar-foreground md:flex">
        {/* Brand — logo spans the available width, horizontally centred */}
        <Link
          href="/dashboard"
          className="flex items-center gap-2 px-5 py-5 transition-opacity hover:opacity-90"
        >
          <RocketIcon className="size-5" aria-hidden="true" />
          <span className="text-lg font-semibold tracking-tight">Kickoff</span>
        </Link>

        {/* Nav */}
        <nav className="flex-1 space-y-0.5 px-3 py-2">
          {items.map(({ href, label, Icon, external }) => {
            const active =
              !external && (pathname === href || pathname.startsWith(`${href}/`));
            return (
              <Link
                key={href}
                href={href}
                target={external ? "_blank" : undefined}
                rel={external ? "noreferrer" : undefined}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                  active
                    ? "bg-sidebar-accent text-sidebar-accent-foreground"
                    : "text-sidebar-foreground/70 hover:bg-sidebar-accent/60 hover:text-sidebar-foreground",
                )}
              >
                <Icon className="size-4 shrink-0" />
                {label}
              </Link>
            );
          })}
        </nav>

        {/* Account menu footer */}
        <div className="border-t border-white/10 p-2">
          {me?.email && (
            <AccountMenu email={me.email} name={me.name ?? null} />
          )}
        </div>
      </aside>

      <main className="min-w-0 flex-1 overflow-auto">{children}</main>
    </div>
  );
}
