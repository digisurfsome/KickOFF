"use client";

// PRD auto-check panel — full implementation lands with Milestone 7.
import type { Id } from "@/convex/_generated/dataModel";

export function PrdCheckPanel({
  projectId,
  prdContent,
}: {
  projectId: Id<"projects">;
  prdContent: string;
}) {
  void projectId;
  void prdContent;
  return null;
}
