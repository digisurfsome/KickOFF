"use client";

// Documents tab: generate/regenerate the five documents, preview them, paste
// the PRD, and (Milestone 7) run the PRD auto-check.
import { useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { toast } from "sonner";
import { ChevronDownIcon, FileTextIcon } from "lucide-react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { DocumentCard } from "./DocumentCard";
import { PrdCheckPanel } from "./PrdCheckPanel";
import { cn } from "@/lib/utils";

export function DocumentsTab({ projectId }: { projectId: Id<"projects"> }) {
  const documents = useQuery(api.documents.list, { projectId });
  const project = useQuery(api.projects.get, { projectId });
  const generateAll = useMutation(api.documents.generateAll);
  const regenerate = useMutation(api.documents.regenerate);
  const savePrd = useMutation(api.documents.savePrd);

  const [generating, setGenerating] = useState(false);
  const [prdDraft, setPrdDraft] = useState("");
  const [savingPrd, setSavingPrd] = useState(false);
  const [prdPreviewOpen, setPrdPreviewOpen] = useState(false);

  if (documents === undefined || project === undefined) {
    return (
      <div className="space-y-4" data-testid="documents-loading">
        {Array.from({ length: 3 }).map((_, i) => (
          <Skeleton key={i} className="h-40 w-full" />
        ))}
      </div>
    );
  }

  const generated = documents.filter((d) => d.kind !== "prd");
  const prd = documents.find((d) => d.kind === "prd") ?? null;
  const repoUrl = project?.repoUrl;

  async function handleGenerateAll() {
    setGenerating(true);
    try {
      await generateAll({ projectId });
      toast.success("Documents generated.");
    } catch (err) {
      toast.error(
        err instanceof Error && /intake/i.test(err.message)
          ? "Fill in the intake first."
          : "Could not generate documents.",
      );
    } finally {
      setGenerating(false);
    }
  }

  async function handleSavePrd() {
    setSavingPrd(true);
    try {
      const { version } = await savePrd({ projectId, content: prdDraft });
      toast.success(`PRD saved (v${version}).`);
      setPrdDraft("");
    } catch {
      toast.error("Could not save the PRD.");
    } finally {
      setSavingPrd(false);
    }
  }

  return (
    <div className="space-y-4">
      {generated.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed px-6 py-16 text-center">
          <FileTextIcon className="size-12 text-muted-foreground" />
          <h2 className="text-base font-semibold">No documents yet</h2>
          <p className="text-sm text-muted-foreground">
            Generate all five pipeline documents from the current intake.
          </p>
          <Button
            onClick={() => void handleGenerateAll()}
            disabled={generating}
            className="min-h-11"
          >
            {generating ? "Generating…" : "Generate all documents"}
          </Button>
        </div>
      ) : (
        <>
          <div className="flex justify-end">
            <Button
              variant="outline"
              onClick={() => void handleGenerateAll()}
              disabled={generating}
              className="min-h-11"
            >
              {generating ? "Generating…" : "Regenerate all"}
            </Button>
          </div>
          {generated.map((doc) => (
            <DocumentCard
              key={doc._id}
              document={doc}
              locked={doc.kind === "dispatch" && !repoUrl}
              lockedMessage="Add repo URL to unlock"
              onRegenerate={
                doc.kind === "prd"
                  ? undefined
                  : () =>
                      regenerate({
                        projectId,
                        kind: doc.kind as
                          | "description"
                          | "featureList"
                          | "prdAddendum"
                          | "dispatch"
                          | "prdChecklist",
                      }).then(() => undefined)
              }
            />
          ))}
        </>
      )}

      <section className="space-y-3 rounded-lg border p-4">
        <div className="space-y-2">
          <Label htmlFor="paste-prd">Paste PRD from AI Coder Tools</Label>
          <Textarea
            id="paste-prd"
            value={prdDraft}
            onChange={(e) => setPrdDraft(e.target.value)}
            rows={6}
            placeholder="# App name…"
            className="font-mono text-xs"
          />
        </div>
        <Button
          onClick={() => void handleSavePrd()}
          disabled={savingPrd || prdDraft.trim() === ""}
          className="min-h-11"
        >
          {savingPrd ? "Saving…" : "Save PRD"}
        </Button>

        {prd && (
          <div className="space-y-3">
            <button
              type="button"
              onClick={() => setPrdPreviewOpen((o) => !o)}
              aria-expanded={prdPreviewOpen}
              className="flex min-h-11 w-full items-center justify-between gap-2 rounded-md border px-3 py-2 text-sm font-medium"
            >
              Stored PRD (v{prd.version})
              <ChevronDownIcon
                className={cn("size-4 transition-transform", prdPreviewOpen && "rotate-180")}
              />
            </button>
            {prdPreviewOpen && (
              <pre className="max-h-96 overflow-y-auto rounded-md border bg-muted/30 p-4 font-mono text-xs whitespace-pre-wrap">
                {prd.content}
              </pre>
            )}
            <PrdCheckPanel projectId={projectId} prdContent={prd.content} />
          </div>
        )}
      </section>
    </div>
  );
}
