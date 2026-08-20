"use client";

// One document card: header (name, version, timestamp), actions (Copy,
// Download, Regenerate), and a rendered markdown preview.
import { useMemo, useState } from "react";
import { marked } from "marked";
import { toast } from "sonner";
import {
  CopyIcon,
  DownloadIcon,
  LockIcon,
  RefreshCwIcon,
} from "lucide-react";
import type { Doc } from "@/convex/_generated/dataModel";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { relativeTime } from "@/components/kickoff/lib/relativeTime";

export const KIND_LABELS: Record<Doc<"documents">["kind"], string> = {
  description: "Description",
  featureList: "Feature List (doc-05)",
  prdAddendum: "PRD Context Addendum (doc-06)",
  dispatch: "Dispatch Instructions (doc-07)",
  prdChecklist: "PRD Checklist (doc-00 step 5)",
  prd: "PRD (pasted)",
};

export function DocumentCard({
  document: doc,
  locked,
  lockedMessage,
  onRegenerate,
}: {
  document: Pick<Doc<"documents">, "kind" | "version" | "content" | "generatedAt">;
  /** Dispatch card: Copy disabled until a repo URL is saved. */
  locked?: boolean;
  lockedMessage?: string;
  onRegenerate?: () => Promise<void>;
}) {
  const [confirmingRegen, setConfirmingRegen] = useState(false);
  const [regenerating, setRegenerating] = useState(false);

  const html = useMemo(
    () => marked.parse(doc.content, { async: false }),
    [doc.content],
  );

  async function copy() {
    await navigator.clipboard.writeText(doc.content);
    toast.success("Copied.");
  }

  function download() {
    const blob = new Blob([doc.content], { type: "text/markdown" });
    const url = URL.createObjectURL(blob);
    const a = window.document.createElement("a");
    a.href = url;
    a.download = `${doc.kind}-v${doc.version}.md`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function regenerate() {
    if (!onRegenerate) return;
    setRegenerating(true);
    try {
      await onRegenerate();
      toast.success("Regenerated.");
    } catch {
      toast.error("Could not regenerate.");
    } finally {
      setRegenerating(false);
      setConfirmingRegen(false);
    }
  }

  return (
    <Card className="py-0">
      <CardHeader className="flex flex-row flex-wrap items-center gap-2 p-4 pb-0">
        <CardTitle className="text-base">{KIND_LABELS[doc.kind]}</CardTitle>
        <Badge variant="secondary">v{doc.version}</Badge>
        <span className="text-xs text-muted-foreground">
          {relativeTime(doc.generatedAt)}
        </span>
      </CardHeader>
      <CardContent className="space-y-3 p-4">
        <div className="flex flex-wrap items-center gap-2">
          {locked ? (
            <Tooltip>
              <TooltipTrigger
                render={
                  <span className="inline-flex">
                    <Button variant="outline" size="sm" className="min-h-11" disabled>
                      <LockIcon /> Copy
                    </Button>
                  </span>
                }
              />
              <TooltipContent>{lockedMessage ?? "Locked."}</TooltipContent>
            </Tooltip>
          ) : (
            <Button variant="outline" size="sm" className="min-h-11" onClick={() => void copy()}>
              <CopyIcon /> Copy
            </Button>
          )}
          <Button variant="outline" size="sm" className="min-h-11" onClick={download}>
            <DownloadIcon /> Download .md
          </Button>
          {onRegenerate &&
            (confirmingRegen && doc.version >= 1 ? (
              <span className="inline-flex items-center gap-2 text-sm">
                Regenerate and replace v{doc.version}?
                <Button
                  size="sm"
                  className="min-h-11"
                  disabled={regenerating}
                  onClick={() => void regenerate()}
                >
                  Confirm
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="min-h-11"
                  onClick={() => setConfirmingRegen(false)}
                >
                  Cancel
                </Button>
              </span>
            ) : (
              <Button
                variant="outline"
                size="sm"
                className="min-h-11"
                disabled={regenerating}
                onClick={() => {
                  if (doc.version > 1) setConfirmingRegen(true);
                  else void regenerate();
                }}
              >
                <RefreshCwIcon /> Regenerate
              </Button>
            ))}
        </div>

        {locked ? (
          <p className="rounded-md border border-dashed p-4 text-sm text-muted-foreground">
            {doc.content}
          </p>
        ) : (
          <div
            className="prose prose-sm dark:prose-invert max-h-96 max-w-none overflow-y-auto rounded-md border bg-muted/30 p-4 font-mono md:max-h-[32rem] [&_code]:font-mono"
            // Content is operator-authored markdown rendered locally.
            dangerouslySetInnerHTML={{ __html: html }}
          />
        )}
      </CardContent>
    </Card>
  );
}
