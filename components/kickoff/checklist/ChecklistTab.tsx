"use client";

// The eight-step pipeline checklist: accordion of steps with sub-checks,
// inline document Copy buttons, notes, lock logic, and the step-0 GitHub
// repo creator with manual fallback.
import { useState } from "react";
import { useAction, useMutation, useQuery } from "convex/react";
import { toast } from "sonner";
import {
  CheckIcon,
  CopyIcon,
  GitBranchIcon,
  LockIcon,
} from "lucide-react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { relativeTime } from "@/components/kickoff/lib/relativeTime";
import { KIND_LABELS } from "@/components/kickoff/documents/DocumentCard";
import { lockMessage } from "@/convex/lib/steps";
import { isValidRepoUrl } from "@/convex/lib/validation";
import { cn } from "@/lib/utils";

export function ChecklistTab({ projectId }: { projectId: Id<"projects"> }) {
  const steps = useQuery(api.stepProgress.list, { projectId });
  const documents = useQuery(api.documents.list, { projectId });

  if (steps === undefined) {
    return (
      <div className="space-y-2" data-testid="checklist-loading">
        {Array.from({ length: 8 }).map((_, i) => (
          <Skeleton key={i} className="h-14 w-full" />
        ))}
      </div>
    );
  }

  const docByKind = new Map<string, { content: string }>(
    (documents ?? []).map((d) => [d.kind, d]),
  );

  return (
    <Accordion>
      {steps.map((step) => (
        <AccordionItem key={step.stepIndex} value={String(step.stepIndex)}>
          <AccordionTrigger className="min-h-14">
            <span className="flex min-w-0 items-center gap-3">
              <span
                className={cn(
                  "flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-semibold",
                  step.locked
                    ? "bg-muted text-muted-foreground"
                    : step.completed
                      ? "bg-blue-600 text-white"
                      : "bg-muted text-foreground",
                )}
                aria-hidden="true"
              >
                {step.locked ? <LockIcon className="size-4" /> : step.stepIndex}
              </span>
              <span className="min-w-0">
                <span className="flex items-center gap-2">
                  <span className="truncate font-medium">{step.title}</span>
                  {step.completed && !step.locked && (
                    <CheckIcon className="size-4 shrink-0 text-blue-600" aria-label="Complete" />
                  )}
                </span>
                {step.completed && step.completedAt && (
                  <span className="block text-xs text-muted-foreground">
                    Completed {relativeTime(step.completedAt)}
                  </span>
                )}
                {step.stepIndex === 1 && !step.vetEnabled && (
                  <span className="block text-xs text-muted-foreground">
                    Skipped — vetting disabled
                  </span>
                )}
              </span>
            </span>
          </AccordionTrigger>
          <AccordionContent>
            <StepBody
              projectId={projectId}
              step={step}
              getDocContent={(kind) => docByKind.get(kind)?.content ?? null}
            />
          </AccordionContent>
        </AccordionItem>
      ))}
    </Accordion>
  );
}

type StepData = {
  stepIndex: number;
  title: string;
  instructions: string;
  copyDocs: string[];
  completed: boolean;
  completedAt: number | null;
  note: string | null;
  subChecks: { label: string; checked: boolean; checkedAt?: number }[];
  vetEnabled: boolean;
  locked: boolean;
};

function StepBody({
  projectId,
  step,
  getDocContent,
}: {
  projectId: Id<"projects">;
  step: StepData;
  getDocContent: (kind: string) => string | null;
}) {
  const tickSubCheck = useMutation(api.stepProgress.tickSubCheck);
  const setCompleted = useMutation(api.stepProgress.setCompleted);
  const setNote = useMutation(api.stepProgress.setNote);
  const setVetEnabled = useMutation(api.stepProgress.setVetEnabled);
  const [noteOpen, setNoteOpen] = useState(!!step.note);
  const [noteDraft, setNoteDraft] = useState(step.note ?? "");

  async function handleSubCheck(label: string, checked: boolean) {
    try {
      const result = await tickSubCheck({
        projectId,
        stepIndex: step.stepIndex,
        label,
        checked,
      });
      if (result.stepCompleted && checked) {
        toast.success(`Step ${step.stepIndex} complete`);
      }
    } catch {
      toast.error("Could not update the checklist.");
    }
  }

  async function handleCompleted(checked: boolean) {
    try {
      await setCompleted({ projectId, stepIndex: step.stepIndex, completed: checked });
      if (checked) toast.success(`Step ${step.stepIndex} complete`);
    } catch {
      toast.error("This step is locked.");
    }
  }

  if (step.locked) {
    return (
      <div className="space-y-3 pl-11">
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <LockIcon className="size-4" /> {lockMessage(step.stepIndex)}
        </p>
        {step.copyDocs.map((kind) => (
          <Button key={kind} variant="outline" size="sm" className="min-h-11" disabled>
            <LockIcon /> Copy {KIND_LABELS[kind as keyof typeof KIND_LABELS] ?? kind}
          </Button>
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-4 pl-11">
      <p className="text-sm text-muted-foreground">{step.instructions}</p>

      {step.stepIndex === 0 && <Step0RepoCreator projectId={projectId} step={step} />}

      {step.stepIndex === 1 && (
        <div className="flex min-h-11 items-center gap-3">
          <Switch
            id="vet-toggle"
            checked={step.vetEnabled}
            onCheckedChange={(checked) =>
              void setVetEnabled({ projectId, enabled: checked === true }).catch(() =>
                toast.error("Could not update the toggle."),
              )
            }
          />
          <Label htmlFor="vet-toggle">Vet this idea first</Label>
        </div>
      )}

      {step.copyDocs.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {step.copyDocs.map((kind) => {
            const content = getDocContent(kind);
            return (
              <Button
                key={kind}
                variant="outline"
                size="sm"
                className="min-h-11"
                disabled={!content}
                onClick={() => {
                  if (!content) return;
                  void navigator.clipboard.writeText(content).then(() => toast.success("Copied."));
                }}
              >
                <CopyIcon /> Copy {KIND_LABELS[kind as keyof typeof KIND_LABELS] ?? kind}
              </Button>
            );
          })}
        </div>
      )}

      {step.subChecks.length > 0 && (
        <div className="space-y-1">
          {step.subChecks.map((sub) => (
            <label
              key={sub.label}
              className="flex min-h-11 cursor-pointer items-center gap-3 rounded-md px-1 text-sm hover:bg-muted/50"
            >
              <Checkbox
                checked={sub.checked}
                onCheckedChange={(checked) =>
                  void handleSubCheck(sub.label, checked === true)
                }
              />
              {sub.label}
            </label>
          ))}
        </div>
      )}

      {step.subChecks.length === 0 && step.stepIndex !== 1 && (
        <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-md px-1 text-sm font-medium hover:bg-muted/50">
          <Checkbox
            checked={step.completed}
            onCheckedChange={(checked) => void handleCompleted(checked === true)}
          />
          Mark step complete
        </label>
      )}

      <div>
        {noteOpen ? (
          <div className="space-y-1.5">
            <Label htmlFor={`note-${step.stepIndex}`}>Note</Label>
            <Textarea
              id={`note-${step.stepIndex}`}
              value={noteDraft}
              rows={2}
              onChange={(e) => setNoteDraft(e.target.value)}
              onBlur={() =>
                void setNote({
                  projectId,
                  stepIndex: step.stepIndex,
                  note: noteDraft,
                }).catch(() => toast.error("Could not save the note."))
              }
            />
          </div>
        ) : (
          <button
            type="button"
            className="min-h-11 text-sm text-primary hover:underline"
            onClick={() => setNoteOpen(true)}
          >
            Add note
          </button>
        )}
      </div>
    </div>
  );
}

function Step0RepoCreator({
  projectId,
  step,
}: {
  projectId: Id<"projects">;
  step: StepData;
}) {
  const createRepo = useAction(api.github.createRepoFromTemplate);
  const updateProject = useMutation(api.projects.update);
  const tickSubCheck = useMutation(api.stepProgress.tickSubCheck);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [nameExists, setNameExists] = useState(false);
  const [manualOpen, setManualOpen] = useState(false);
  const [manualUrl, setManualUrl] = useState("");

  async function handleCreate() {
    setCreating(true);
    setError(null);
    setNameExists(false);
    try {
      const result = await createRepo({ projectId });
      if (result.status === "created") {
        toast.success("Repo created and URL saved.");
      } else if (result.status === "name-exists") {
        setNameExists(true);
      } else {
        setError(result.message);
      }
    } catch {
      setError("Something went wrong talking to the server.");
    } finally {
      setCreating(false);
    }
  }

  async function saveManualUrl() {
    if (!isValidRepoUrl(manualUrl)) {
      setError("Repo URL must look like https://github.com/owner/repo");
      return;
    }
    setError(null);
    try {
      await updateProject({ projectId, repoUrl: manualUrl });
      await tickSubCheck({ projectId, stepIndex: 0, label: "URL saved", checked: true });
      toast.success("Repo URL saved.");
      setNameExists(false);
    } catch {
      setError("Could not save the URL.");
    }
  }

  return (
    <div className="space-y-3">
      <Button
        onClick={() => void handleCreate()}
        disabled={creating || step.completed}
        className="min-h-11"
      >
        <GitBranchIcon /> {creating ? "Creating…" : "Create repo from boilerplate"}
      </Button>

      {nameExists && (
        <Alert>
          <AlertTitle>That repo name already exists</AlertTitle>
          <AlertDescription>
            <div className="flex flex-wrap gap-2 pt-1">
              <Button
                variant="outline"
                size="sm"
                className="min-h-11"
                onClick={() => {
                  setManualOpen(true);
                  setNameExists(false);
                }}
              >
                Use existing repo
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="min-h-11"
                onClick={() => toast.info("Edit the slug on the Intake tab, then retry.")}
              >
                Pick another slug
              </Button>
            </div>
          </AlertDescription>
        </Alert>
      )}

      {error && (
        <Alert variant="destructive">
          <AlertTitle>GitHub error</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <button
        type="button"
        className="min-h-11 text-sm text-primary hover:underline"
        onClick={() => setManualOpen((o) => !o)}
      >
        {manualOpen ? "Hide manual fallback" : "Create manually instead"}
      </button>
      {manualOpen && (
        <div className="space-y-2 rounded-md border p-3">
          <p className="text-sm text-muted-foreground">
            On GitHub, open the boilerplate template and use “Use this template”
            to create a private repo named after the slug. Then paste the new
            repo URL here.
          </p>
          <div className="flex gap-2">
            <Input
              aria-label="Repo URL"
              value={manualUrl}
              placeholder="https://github.com/owner/repo"
              onChange={(e) => setManualUrl(e.target.value)}
            />
            <Button className="min-h-11 shrink-0" onClick={() => void saveManualUrl()}>
              Save URL
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
