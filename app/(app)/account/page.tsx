"use client";

// /account — profile, password change, and sign out. Reuses the boilerplate
// Profile and Security forms.
import { useRouter } from "next/navigation";
import { useQuery } from "convex/react";
import { useAuthActions } from "@convex-dev/auth/react";
import { api } from "@/convex/_generated/api";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { ProfileForm } from "@/components/settings/ProfileForm";
import { SecurityForm } from "@/components/settings/SecurityForm";

export default function AccountPage() {
  const me = useQuery(api.users.currentUser, {});
  const { signOut } = useAuthActions();
  const router = useRouter();

  async function handleSignOut() {
    await signOut();
    router.push("/signin");
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-6 pb-24 md:pb-8">
      <div className="mb-6">
        <h1 className="text-xl font-semibold tracking-tight">Account</h1>
        <p className="mt-0.5 text-sm text-muted-foreground">
          Profile, password, and session.
        </p>
      </div>

      <div className="space-y-8">
        <section>
          <h2 className="mb-3 text-lg font-semibold">Profile</h2>
          {me === undefined ? (
            <Skeleton className="h-32 w-full" />
          ) : (
            <div className="space-y-3">
              {me?.role && (
                <p className="flex items-center gap-2 text-sm">
                  Role: <Badge variant="secondary">{me.role}</Badge>
                </p>
              )}
              <ProfileForm />
            </div>
          )}
        </section>

        <section>
          <h2 className="mb-3 text-lg font-semibold">Change password</h2>
          <SecurityForm />
        </section>

        <section>
          <h2 className="mb-3 text-lg font-semibold">Session</h2>
          <Card>
            <CardContent className="p-4">
              <Button
                variant="destructive"
                className="min-h-11"
                onClick={() => void handleSignOut()}
              >
                Sign out
              </Button>
            </CardContent>
          </Card>
        </section>
      </div>
    </div>
  );
}
