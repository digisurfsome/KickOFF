"use client";

// Dashboard projects list: status filter, card grid, empty state, delete
// confirmation with cascade warning.
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation, useQuery } from "convex/react";
import { toast } from "sonner";
import { FolderPlusIcon, PlusIcon } from "lucide-react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { ProjectCard } from "./ProjectCard";

type StatusFilter = "active" | "shipped" | "archived" | "all";

export function ProjectsList() {
  const router = useRouter();
  const [filter, setFilter] = useState<StatusFilter>("active");
  const projects = useQuery(
    api.projects.list,
    filter === "all" ? {} : { status: filter },
  );
  const removeProject = useMutation(api.projects.remove);
  const duplicateProject = useMutation(api.projects.duplicate);
  const updateProject = useMutation(api.projects.update);
  const [pendingDelete, setPendingDelete] = useState<{
    id: Id<"projects">;
    name: string;
  } | null>(null);

  async function handleDelete() {
    if (!pendingDelete) return;
    try {
      await removeProject({ projectId: pendingDelete.id });
      toast.success("Project deleted.");
    } catch {
      toast.error("Could not delete the project.");
    } finally {
      setPendingDelete(null);
    }
  }

  async function handleDuplicate(id: Id<"projects">) {
    try {
      const { projectId } = await duplicateProject({ projectId: id });
      toast.success("Project duplicated.");
      router.push(`/projects/${projectId}`);
    } catch {
      toast.error("Could not duplicate the project.");
    }
  }

  async function handleStatus(id: Id<"projects">, status: "active" | "shipped" | "archived") {
    try {
      await updateProject({ projectId: id, status });
      toast.success(
        status === "archived" ? "Project archived." : status === "shipped" ? "Marked as shipped." : "Project reactivated.",
      );
    } catch {
      toast.error("Could not update the project.");
    }
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-6 pb-24 md:pb-6">
      <div className="mb-6 flex items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Projects</h1>
          <p className="mt-0.5 text-sm text-muted-foreground">
            Intake to documents to shipped, one checklist at a time.
          </p>
        </div>
        <Button render={<Link href="/projects/new" />}>
          <PlusIcon /> New project
        </Button>
      </div>

      <Tabs
        value={filter}
        onValueChange={(value) => setFilter(value as StatusFilter)}
        className="mb-4"
      >
        <TabsList>
          <TabsTrigger value="active">Active</TabsTrigger>
          <TabsTrigger value="shipped">Shipped</TabsTrigger>
          <TabsTrigger value="archived">Archived</TabsTrigger>
          <TabsTrigger value="all">All</TabsTrigger>
        </TabsList>
      </Tabs>

      {projects === undefined ? (
        <div
          data-testid="projects-loading"
          className="grid grid-cols-1 gap-4 md:grid-cols-2"
        >
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-36 rounded-lg" />
          ))}
        </div>
      ) : projects.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed px-6 py-16 text-center">
          <FolderPlusIcon className="size-12 text-muted-foreground" />
          <h2 className="text-base font-semibold">No projects yet</h2>
          <p className="text-sm text-muted-foreground">
            Create your first project to start the pipeline.
          </p>
          <Button render={<Link href="/projects/new" />}>
            <PlusIcon /> New project
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {projects.map((p) => (
            <ProjectCard
              key={p._id}
              project={p}
              onDuplicate={() => void handleDuplicate(p._id)}
              onArchive={() => void handleStatus(p._id, "archived")}
              onShip={() => void handleStatus(p._id, "shipped")}
              onReactivate={() => void handleStatus(p._id, "active")}
              onDelete={() => setPendingDelete({ id: p._id, name: p.name })}
            />
          ))}
        </div>
      )}

      <AlertDialog
        open={pendingDelete !== null}
        onOpenChange={(open) => {
          if (!open) setPendingDelete(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete project?</AlertDialogTitle>
            <AlertDialogDescription>
              This permanently deletes “{pendingDelete?.name}” and everything it
              owns: intake, generated documents, checklist progress, notes, and
              links. This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-white hover:bg-destructive/90"
              onClick={() => void handleDelete()}
            >
              Delete project
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
