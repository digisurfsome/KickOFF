// app/not-found.tsx — 404.
import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-3 px-6 text-center">
      <h1 className="text-2xl font-semibold tracking-tight">Page not found</h1>
      <p className="text-sm text-muted-foreground">
        That page doesn&apos;t exist or has moved.
      </p>
      <Button render={<Link href="/dashboard" />} className="min-h-11">
        Go to dashboard
      </Button>
    </div>
  );
}
