"use client";

// "Export bundle" (zip download via the export route) and "Copy all"
// (documents concatenated with headings) menu items.
import { useConvex } from "convex/react";
import { toast } from "sonner";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { buildCopyAll } from "@/components/kickoff/lib/exportBundle";

export function ExportActions({
  projectId,
  projectName,
}: {
  projectId: Id<"projects">;
  projectName: string;
  asMenuItems?: boolean;
}) {
  const convex = useConvex();

  async function exportBundle() {
    try {
      const response = await fetch(`/api/projects/${projectId}/export`);
      if (!response.ok) {
        toast.error("Could not export the bundle.");
        return;
      }
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      const match = response.headers
        .get("Content-Disposition")
        ?.match(/filename="([^"]+)"/);
      a.download = match?.[1] ?? "project-bundle.zip";
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      toast.error("Could not export the bundle.");
    }
  }

  async function copyAll() {
    try {
      const docs = await convex.query(api.documents.list, { projectId });
      if (docs.length === 0) {
        toast.error("No documents to copy yet.");
        return;
      }
      await navigator.clipboard.writeText(buildCopyAll(projectName, docs));
      toast.success("All documents copied.");
    } catch {
      toast.error("Could not copy the documents.");
    }
  }

  return (
    <>
      <DropdownMenuItem onClick={() => void exportBundle()}>
        Export bundle
      </DropdownMenuItem>
      <DropdownMenuItem onClick={() => void copyAll()}>Copy all</DropdownMenuItem>
    </>
  );
}
