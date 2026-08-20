"use client";

// Pipeline checklist tab — full implementation lands with Milestone 5.
import type { Id } from "@/convex/_generated/dataModel";

export function ChecklistTab({ projectId }: { projectId: Id<"projects"> }) {
  void projectId;
  return (
    <p className="py-8 text-center text-sm text-muted-foreground">
      Checklist coming in Milestone 5.
    </p>
  );
}
