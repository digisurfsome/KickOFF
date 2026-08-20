"use client";

// /unauthorised — authenticated but not an operator.
import { useRouter } from "next/navigation";
import { useAuthActions } from "@convex-dev/auth/react";
import { Button } from "@/components/ui/button";

export default function UnauthorisedPage() {
  const { signOut } = useAuthActions();
  const router = useRouter();

  async function handleSignOut() {
    await signOut();
    router.push("/signin");
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-3 px-6 text-center">
      <h1 className="text-2xl font-semibold tracking-tight">Access restricted</h1>
      <p className="max-w-md text-sm text-muted-foreground">
        Kickoff is operator-only. Your account doesn&apos;t have the operator
        role, so there&apos;s nothing here for it to see.
      </p>
      <Button
        variant="destructive"
        className="min-h-11"
        onClick={() => void handleSignOut()}
      >
        Sign out
      </Button>
    </div>
  );
}
