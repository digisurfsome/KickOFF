import { AppShell } from "@/components/app-shell/AppShell";
import { BottomNav } from "@/components/kickoff/shell/BottomNav";

// Shared shell for all authenticated, chrome-bearing pages (dashboard,
// templates, settings, admin). The editor and public viewer routes live
// outside this group and render full-screen with no shell.
// The boilerplate sidebar is extended with a mobile-only bottom nav.
export default function AppLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <AppShell>
      {children}
      <BottomNav />
    </AppShell>
  );
}
