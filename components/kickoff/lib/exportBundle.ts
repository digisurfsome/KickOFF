// components/kickoff/lib/exportBundle.ts — pure builders for the project
// export: zip entries and the "Copy all" concatenation. Kept free of
// Next/Convex imports so they unit-test cleanly.

export type ExportDoc = { kind: string; version: number; content: string };

export const DOC_TITLES: Record<string, string> = {
  description: "Description",
  featureList: "Feature List (doc-05)",
  prdAddendum: "PRD Context Addendum (doc-06)",
  dispatch: "Dispatch Instructions (doc-07)",
  prdChecklist: "PRD Checklist (doc-00 step 5)",
  prd: "PRD",
};

/** File name → file content for the zip bundle. */
export function buildExportEntries(
  docs: ExportDoc[],
  intake: Record<string, unknown> | null,
): { name: string; content: string }[] {
  const entries = docs.map((d) => ({
    name: `${d.kind}-v${d.version}.md`,
    content: d.content,
  }));
  if (intake) {
    // Strip Convex row metadata; keep only intake fields.
    const { _id, _creationTime, projectId, ...fields } = intake as {
      _id?: unknown;
      _creationTime?: unknown;
      projectId?: unknown;
      [key: string]: unknown;
    };
    void _id;
    void _creationTime;
    void projectId;
    entries.push({ name: "intake.json", content: JSON.stringify(fields, null, 2) });
  }
  return entries;
}

/** All documents concatenated with headings, for pasting into a chat. */
export function buildCopyAll(projectName: string, docs: ExportDoc[]): string {
  const sections = docs.map(
    (d) => `## ${DOC_TITLES[d.kind] ?? d.kind} (v${d.version})\n\n${d.content}`,
  );
  return [`# ${projectName} — pipeline documents`, ...sections].join("\n\n---\n\n");
}
