"use client";

// Documents tab — full implementation lands with Milestone 4.
import type { Id } from "@/convex/_generated/dataModel";

export function DocumentsTab({ projectId }: { projectId: Id<"projects"> }) {
  void projectId;
  return (
    <p className="py-8 text-center text-sm text-muted-foreground">
      Documents coming in Milestone 4.
    </p>
  );
}
