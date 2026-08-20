"use client";

// Notes tab — full implementation lands with Milestone 6.
import type { Id } from "@/convex/_generated/dataModel";

export function NotesTab({ projectId }: { projectId: Id<"projects"> }) {
  void projectId;
  return (
    <p className="py-8 text-center text-sm text-muted-foreground">
      Notes coming in Milestone 6.
    </p>
  );
}
