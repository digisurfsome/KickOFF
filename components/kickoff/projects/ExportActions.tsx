"use client";

// "Export bundle" and "Copy all" actions — full implementation lands with
// Milestone 6 (zip route + document concatenation).
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import type { Id } from "@/convex/_generated/dataModel";
import { toast } from "sonner";

export function ExportActions({
  projectId,
  projectName,
  asMenuItems,
}: {
  projectId: Id<"projects">;
  projectName: string;
  asMenuItems?: boolean;
}) {
  void projectId;
  void projectName;
  void asMenuItems;
  return (
    <>
      <DropdownMenuItem onClick={() => toast.info("Export arrives in Milestone 6.")}>
        Export bundle
      </DropdownMenuItem>
      <DropdownMenuItem onClick={() => toast.info("Copy all arrives in Milestone 6.")}>
        Copy all
      </DropdownMenuItem>
    </>
  );
}
