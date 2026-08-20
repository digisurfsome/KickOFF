"use client";

// One dashboard project card: name, badges, slug, progress, footer meta, and
// the three-dot menu. The whole card navigates to the project detail page.
import { useRouter } from "next/navigation";
import { MoreVerticalIcon } from "lucide-react";
import type { Doc } from "@/convex/_generated/dataModel";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { relativeTime } from "@/components/kickoff/lib/relativeTime";
import { cn } from "@/lib/utils";

type Project = Pick<
  Doc<"projects">,
  | "_id"
  | "name"
  | "slug"
  | "template"
  | "status"
  | "currentStep"
  | "repoUrl"
  | "updatedAt"
>;

const TOTAL_STEPS = 7; // steps are 0-7; "Step n of 7"

export function ProjectCard({
  project,
  onDuplicate,
  onArchive,
  onShip,
  onReactivate,
  onDelete,
}: {
  project: Project;
  onDuplicate: () => void;
  onArchive: () => void;
  onShip: () => void;
  onReactivate: () => void;
  onDelete: () => void;
}) {
  const router = useRouter();
  const noRepo = !project.repoUrl && project.currentStep === 0;
  const progressPct = (project.currentStep / TOTAL_STEPS) * 100;

  return (
    <Card
      role="link"
      tabIndex={0}
      aria-label={`Open project ${project.name}`}
      onClick={() => router.push(`/projects/${project._id}`)}
      onKeyDown={(e) => {
        if (e.key === "Enter") router.push(`/projects/${project._id}`);
      }}
      className="cursor-pointer py-0 transition-colors hover:border-primary/40 focus-visible:ring-[3px] focus-visible:ring-ring/50"
    >
      <CardContent className="space-y-3 p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <span className="truncate font-semibold" title={project.name}>
              {project.name}
            </span>
            <Badge
              className={cn(
                project.template === "hub-internal"
                  ? "bg-blue-600/10 text-blue-700 dark:text-blue-400"
                  : "bg-green-600/10 text-green-700 dark:text-green-400",
              )}
            >
              {project.template === "hub-internal" ? "Hub-Internal" : "Public"}
            </Badge>
            <Badge variant="secondary" className="capitalize">
              {project.status}
            </Badge>
          </div>

          <DropdownMenu>
            <DropdownMenuTrigger
              aria-label={`Project actions for ${project.name}`}
              onClick={(e) => e.stopPropagation()}
              className="flex size-11 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <MoreVerticalIcon className="size-4" />
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="end"
              onClick={(e) => e.stopPropagation()}
            >
              <DropdownMenuItem onClick={() => router.push(`/projects/${project._id}`)}>
                Open
              </DropdownMenuItem>
              <DropdownMenuItem onClick={onDuplicate}>Duplicate</DropdownMenuItem>
              {project.status !== "shipped" && (
                <DropdownMenuItem onClick={onShip}>Mark as shipped</DropdownMenuItem>
              )}
              {project.status !== "archived" ? (
                <DropdownMenuItem onClick={onArchive}>Archive</DropdownMenuItem>
              ) : (
                <DropdownMenuItem onClick={onReactivate}>Reactivate</DropdownMenuItem>
              )}
              <DropdownMenuSeparator />
              <DropdownMenuItem
                className="text-destructive focus:text-destructive"
                onClick={onDelete}
              >
                Delete
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        <p
          className="truncate font-mono text-xs text-muted-foreground"
          title={project.slug}
        >
          {project.slug}
        </p>

        <div className="space-y-1.5">
          <p className="text-xs text-muted-foreground">
            Step {project.currentStep} of {TOTAL_STEPS}
          </p>
          <Progress value={progressPct} aria-label={`Step ${project.currentStep} of ${TOTAL_STEPS}`} />
        </div>

        <div className="flex items-center justify-between gap-2 pb-1">
          <span className="text-xs text-muted-foreground">
            Updated {relativeTime(project.updatedAt)}
          </span>
          {noRepo && (
            <Badge variant="destructive">No repo</Badge>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
