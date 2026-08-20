"use client";

// /projects/[id]/intake — the intake form page.
import { use } from "react";
import Link from "next/link";
import { useQuery } from "convex/react";
import { ChevronLeftIcon } from "lucide-react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { IntakeForm } from "@/components/kickoff/intake/IntakeForm";
import { Skeleton } from "@/components/ui/skeleton";

export default function IntakePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const projectId = id as Id<"projects">;
  const project = useQuery(api.projects.get, { projectId });

  return (
    <div className="mx-auto max-w-2xl px-4 py-6">
      <div className="mb-6 flex items-center gap-2">
        <Link
          href={`/projects/${id}`}
          aria-label="Back to project"
          className="flex size-11 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          <ChevronLeftIcon className="size-5" />
        </Link>
        <div className="min-w-0">
          <h1 className="truncate text-xl font-semibold tracking-tight">
            {project === undefined ? "Intake" : `${project?.name ?? "Project"} — intake`}
          </h1>
        </div>
      </div>
      {project === undefined ? (
        <Skeleton className="h-64 w-full" />
      ) : project === null ? (
        <p className="text-sm text-muted-foreground">Project not found.</p>
      ) : (
        <IntakeForm projectId={projectId} />
      )}
    </div>
  );
}
