"use client";

// PRD auto-check panel: runs the mechanical check client-side over the stored
// PRD and renders pass/fail/warn items. Updates reactively when the PRD is
// re-pasted or the disallow list block is edited.
import { useMemo } from "react";
import { useQuery } from "convex/react";
import {
  AlertTriangleIcon,
  CheckCircle2Icon,
  XCircleIcon,
} from "lucide-react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { runPrdCheck, summariseCheck } from "@/components/kickoff/lib/prdCheck";

const ICONS = {
  pass: <CheckCircle2Icon className="size-4 shrink-0 text-green-600" aria-label="Pass" />,
  fail: <XCircleIcon className="size-4 shrink-0 text-red-600" aria-label="Fail" />,
  warn: (
    <AlertTriangleIcon className="size-4 shrink-0 text-yellow-600" aria-label="Warning" />
  ),
} as const;

export function PrdCheckPanel({
  projectId,
  prdContent,
}: {
  projectId: Id<"projects">;
  prdContent: string;
}) {
  const intake = useQuery(api.intake.get, { projectId });
  const disallowBlock = useQuery(api.standardText.get, { key: "prdDisallowList" });

  const items = useMemo(() => {
    if (intake === undefined || disallowBlock === undefined) return null;
    return runPrdCheck(prdContent, {
      acceptanceCriteria: (intake?.acceptanceCriteria ?? []).map((a) => a.text),
      disallowListBlock: disallowBlock?.content ?? "",
    });
  }, [prdContent, intake, disallowBlock]);

  if (items === null) {
    return <Skeleton className="h-32 w-full" data-testid="prd-check-loading" />;
  }

  const { fails, warns, passes } = summariseCheck(items);

  return (
    <Card className="py-0">
      <CardHeader className="flex flex-row flex-wrap items-center gap-2 p-4 pb-0">
        <CardTitle className="text-base">PRD auto-check</CardTitle>
        {fails > 0 ? (
          <Badge variant="destructive">{fails} failing</Badge>
        ) : (
          <Badge className="bg-green-600/10 text-green-700 dark:text-green-400">
            All checks pass
          </Badge>
        )}
        {warns > 0 && (
          <Badge className="bg-yellow-500/10 text-yellow-700 dark:text-yellow-400">
            {warns} warnings
          </Badge>
        )}
        <span className="text-xs text-muted-foreground">{passes} passed</span>
      </CardHeader>
      <CardContent className="space-y-1.5 p-4">
        {items.map((item) => (
          <div key={item.id} className="flex items-start gap-2 text-sm">
            <span className="mt-0.5">{ICONS[item.status]}</span>
            <span className="min-w-0">
              <span className="break-words">{item.label}</span>
              {item.detail && (
                <span className="block text-xs text-muted-foreground">{item.detail}</span>
              )}
            </span>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
