"use client";

// Settings → GitHub: paste a PAT, verify against GET /user, show status by
// login + last4 only, delete with confirmation. The raw token is never
// readable from the client after saving.
import { useState } from "react";
import { useAction, useMutation, useQuery } from "convex/react";
import { toast } from "sonner";
import { AlertCircleIcon, CheckCircle2Icon } from "lucide-react";
import { api } from "@/convex/_generated/api";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

export function GithubSection() {
  const status = useQuery(api.githubTokens.getStatus, {});
  const verifyAndSave = useAction(api.githubTokens.verifyAndSave);
  const removeToken = useMutation(api.githubTokens.remove);

  const [token, setToken] = useState("");
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (status === undefined) {
    return <Skeleton className="h-40 w-full" data-testid="github-loading" />;
  }

  async function handleVerify() {
    setVerifying(true);
    setError(null);
    try {
      const result = await verifyAndSave({ token });
      if (result.configured) {
        toast.success(`Token verified for ${result.login}.`);
        setToken("");
      } else {
        setError(result.error ?? "Verification failed.");
      }
    } catch {
      setError("Something went wrong verifying the token.");
    } finally {
      setVerifying(false);
    }
  }

  async function handleDelete() {
    try {
      await removeToken({});
      toast.success("GitHub token deleted.");
    } catch {
      toast.error("Could not delete the token.");
    }
  }

  return (
    <Card>
      <CardContent className="space-y-4 p-4">
        <p className="flex items-center gap-2 text-sm">
          {status.configured ? (
            <>
              <CheckCircle2Icon className="size-4 text-green-600" />
              Token: configured (login:{" "}
              <span className="font-mono">{status.login}</span>, …
              <span className="font-mono">{status.last4}</span>)
            </>
          ) : (
            <>
              <AlertCircleIcon className="size-4 text-muted-foreground" />
              Token: not configured
            </>
          )}
        </p>

        <div className="space-y-2">
          <Label htmlFor="github-token">Personal access token</Label>
          <Input
            id="github-token"
            type="password"
            placeholder="ghp_…"
            value={token}
            onChange={(e) => setToken(e.target.value)}
          />
          <p className="text-xs text-muted-foreground">
            Needs permission to create repositories from templates. Verified
            with a live call before saving; only the login and last four
            characters are ever shown again.
          </p>
        </div>

        {error && (
          <Alert variant="destructive">
            <AlertTitle>Verification failed</AlertTitle>
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        <div className="flex flex-wrap gap-2">
          <Button
            onClick={() => void handleVerify()}
            disabled={verifying || token.trim() === ""}
            className="min-h-11"
          >
            {verifying ? "Verifying…" : "Verify and save"}
          </Button>
          {status.configured && (
            <AlertDialog>
              <AlertDialogTrigger
                render={
                  <Button variant="destructive" className="min-h-11">
                    Delete token
                  </Button>
                }
              />
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Delete GitHub token?</AlertDialogTitle>
                  <AlertDialogDescription>
                    You will need to re-enter it to create repos.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction
                    className="bg-destructive text-white hover:bg-destructive/90"
                    onClick={() => void handleDelete()}
                  >
                    Delete token
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
