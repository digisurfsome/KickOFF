"use client";

// app/error.tsx — unexpected-error boundary.
import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-3 px-6 text-center">
      <h1 className="text-2xl font-semibold tracking-tight">Something went wrong</h1>
      <p className="max-w-md text-sm text-muted-foreground">
        {error.digest ? `Error reference: ${error.digest}` : "An unexpected error occurred."}
      </p>
      <div className="flex gap-2">
        <Button onClick={reset} className="min-h-11">
          Reload
        </Button>
        <Button variant="outline" render={<Link href="/dashboard" />} className="min-h-11">
          Go to dashboard
        </Button>
      </div>
    </div>
  );
}
