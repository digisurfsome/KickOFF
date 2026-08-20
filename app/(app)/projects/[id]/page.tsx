"use client";

// /projects/[id] — project detail: header, links, and the four tabs.
import { use, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation, useQuery } from "convex/react";
import { toast } from "sonner";
import { ChevronLeftIcon, MoreVerticalIcon } from "lucide-react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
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
import { LinksSection } from "@/components/kickoff/projects/LinksSection";
import { ChecklistTab } from "@/components/kickoff/checklist/ChecklistTab";
import { DocumentsTab } from "@/components/kickoff/documents/DocumentsTab";
import { NotesTab } from "@/components/kickoff/notes/NotesTab";
import { IntakeForm } from "@/components/kickoff/intake/IntakeForm";
import { ExportActions } from "@/components/kickoff/projects/ExportActions";

export default function ProjectDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const projectId = id as Id<"projects">;
  const router = useRouter();
  const project = useQuery(api.projects.get, { projectId });
  const duplicateProject = useMutation(api.projects.duplicate);
  const updateProject = useMutation(api.projects.update);
  const removeProject = useMutation(api.projects.remove);
  const [confirmDelete, setConfirmDelete] = useState(false);

  if (project === undefined) {
    return (
      <div className="mx-auto max-w-4xl space-y-4 px-4 py-6">
        <Skeleton className="h-10 w-2/3" />
        <Skeleton className="h-8 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }
  if (project === null) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-6">
        <p className="text-sm text-muted-foreground">Project not found.</p>
        <Button render={<Link href="/dashboard" />} variant="outline" className="mt-4">
          Go to dashboard
        </Button>
      </div>
    );
  }

  async function handleDuplicate() {
    try {
      const { projectId: copyId } = await duplicateProject({ projectId });
      toast.success("Project duplicated.");
      router.push(`/projects/${copyId}`);
    } catch {
      toast.error("Could not duplicate the project.");
    }
  }

  async function handleStatus(status: "active" | "shipped" | "archived") {
    try {
      await updateProject({ projectId, status });
      toast.success("Status updated.");
    } catch {
      toast.error("Could not update the status.");
    }
  }

  async function handleDelete() {
    try {
      await removeProject({ projectId });
      toast.success("Project deleted.");
      router.push("/dashboard");
    } catch {
      toast.error("Could not delete the project.");
    }
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-6 pb-24 md:pb-8">
      <div className="mb-4 flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <Link
            href="/dashboard"
            aria-label="Back to dashboard"
            className="flex size-11 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <ChevronLeftIcon className="size-5" />
          </Link>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="truncate text-xl font-semibold tracking-tight" title={project.name}>
                {project.name}
              </h1>
              <Badge variant="secondary" className="capitalize">
                {project.status}
              </Badge>
            </div>
            <p className="truncate font-mono text-xs text-muted-foreground">{project.slug}</p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <Button
            variant="outline"
            size="sm"
            className="min-h-11"
            render={<Link href={`/projects/${id}/intake`} />}
          >
            Edit intake
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger
              aria-label="Project actions"
              className="flex size-11 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <MoreVerticalIcon className="size-4" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => void handleDuplicate()}>
                Duplicate
              </DropdownMenuItem>
              {project.status !== "shipped" && (
                <DropdownMenuItem onClick={() => void handleStatus("shipped")}>
                  Mark as shipped
                </DropdownMenuItem>
              )}
              {project.status !== "archived" ? (
                <DropdownMenuItem onClick={() => void handleStatus("archived")}>
                  Archive
                </DropdownMenuItem>
              ) : (
                <DropdownMenuItem onClick={() => void handleStatus("active")}>
                  Reactivate
                </DropdownMenuItem>
              )}
              <DropdownMenuSeparator />
              <ExportActions projectId={projectId} projectName={project.name} asMenuItems />
              <DropdownMenuSeparator />
              <DropdownMenuItem
                className="text-destructive focus:text-destructive"
                onClick={() => setConfirmDelete(true)}
              >
                Delete
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      <div className="mb-6">
        <LinksSection projectId={projectId} />
      </div>

      <Tabs defaultValue="checklist">
        <TabsList className="w-full justify-start overflow-x-auto">
          <TabsTrigger value="checklist">Checklist</TabsTrigger>
          <TabsTrigger value="documents">Documents</TabsTrigger>
          <TabsTrigger value="intake">Intake</TabsTrigger>
          <TabsTrigger value="notes">Notes</TabsTrigger>
        </TabsList>
        <TabsContent value="checklist" className="pt-4">
          <ChecklistTab projectId={projectId} />
        </TabsContent>
        <TabsContent value="documents" className="pt-4">
          <DocumentsTab projectId={projectId} />
        </TabsContent>
        <TabsContent value="intake" className="pt-4">
          <IntakeForm projectId={projectId} />
        </TabsContent>
        <TabsContent value="notes" className="pt-4">
          <NotesTab projectId={projectId} />
        </TabsContent>
      </Tabs>

      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete project?</AlertDialogTitle>
            <AlertDialogDescription>
              This permanently deletes “{project.name}” and everything it owns:
              intake, generated documents, checklist progress, notes, and links.
              This cannot be undone.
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
