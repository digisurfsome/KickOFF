"use client";

// The intake form: 9 field groups, step-by-step or show-all mode, autosave
// every 10 s, save-draft, inline validation, JSON import. Mobile-first with a
// sticky Back/Next footer in step mode.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { toast } from "sonner";
import { ExternalLinkIcon } from "lucide-react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ImportIntakeSection } from "./ImportIntakeSection";
import {
  DataTableRows,
  FeatureRows,
  LaterVersionRows,
  TextRows,
} from "./RepeatableRows";
import type { IntakeFormValues } from "@/components/kickoff/lib/intakeImport";
import { isValidRepoUrl, isValidSlug } from "@/convex/lib/validation";
import { cn } from "@/lib/utils";

const GROUPS = [
  "App basics",
  "Description and goals",
  "Target user and email",
  "Core features",
  "Supporting features",
  "Data tables",
  "User flow",
  "Scope and acceptance",
  "Later versions",
] as const;

type Mode = "steps" | "all";

export function IntakeForm({ projectId }: { projectId: Id<"projects"> }) {
  const intake = useQuery(api.intake.get, { projectId });
  const upsert = useMutation(api.intake.upsert);

  const [values, setValues] = useState<IntakeFormValues | null>(null);
  const [mode, setMode] = useState<Mode>("steps");
  const [step, setStep] = useState(0);
  const [errors, setErrors] = useState<Partial<Record<string, string>>>({});
  const [savedAt, setSavedAt] = useState<number | null>(null);
  const [savedVisible, setSavedVisible] = useState(false);
  const dirtyRef = useRef(false);

  // Mode preference persists per project.
  useEffect(() => {
    const stored = window.localStorage.getItem(`kickoff-intake-mode-${projectId}`);
    if (stored === "all" || stored === "steps") setMode(stored);
  }, [projectId]);
  function switchMode(next: Mode) {
    setMode(next);
    window.localStorage.setItem(`kickoff-intake-mode-${projectId}`, next);
  }

  // Hydrate local state once the intake row loads.
  useEffect(() => {
    if (intake && values === null) {
      setValues({
        appName: intake.appName,
        slug: intake.slug,
        repoUrl: intake.repoUrl ?? "",
        template: intake.template,
        aiProvider: intake.aiProvider,
        description: intake.description,
        problemAndGoal: intake.problemAndGoal,
        targetUser: intake.targetUser,
        operatorEmail: intake.operatorEmail,
        repoName: intake.repoName,
        buildModel: intake.buildModel,
        userFlowNarrative: intake.userFlowNarrative,
        coreFeatures: intake.coreFeatures,
        supportingFeatures: intake.supportingFeatures,
        dataTables: intake.dataTables,
        outOfScopeItems: intake.outOfScopeItems,
        acceptanceCriteria: intake.acceptanceCriteria,
        laterVersions: intake.laterVersions,
      });
    }
  }, [intake, values]);

  const save = useCallback(
    async (opts?: { toastOnSuccess?: boolean }) => {
      if (!values) return false;
      try {
        await upsert({
          projectId,
          ...values,
          repoUrl: values.repoUrl, // "" clears
          isDraft: true,
        });
        dirtyRef.current = false;
        setSavedAt(Date.now());
        setSavedVisible(true);
        if (opts?.toastOnSuccess) toast.success("Draft saved.");
        return true;
      } catch (err) {
        const message =
          err instanceof Error && /slug|Repo URL|email/i.test(err.message)
            ? err.message.replace(/^.*Uncaught ConvexError:?\s*/i, "")
            : "Could not save the intake.";
        toast.error(message);
        return false;
      }
    },
    [projectId, upsert, values],
  );

  // Autosave every 10 seconds while dirty.
  useEffect(() => {
    const timer = setInterval(() => {
      if (dirtyRef.current) void save();
    }, 10_000);
    return () => clearInterval(timer);
  }, [save]);

  // "Saved" indicator fades after 2 s.
  useEffect(() => {
    if (!savedVisible) return;
    const t = setTimeout(() => setSavedVisible(false), 2000);
    return () => clearTimeout(t);
  }, [savedVisible, savedAt]);

  const set = useCallback(<K extends keyof IntakeFormValues>(key: K, value: IntakeFormValues[K]) => {
    setValues((prev) => (prev ? { ...prev, [key]: value } : prev));
    dirtyRef.current = true;
  }, []);

  const slugCheck = useQuery(
    api.projects.isSlugAvailable,
    values?.slug ? { slug: values.slug, excludeProjectId: projectId } : "skip",
  );

  function validateField(field: string) {
    if (!values) return;
    setErrors((prev) => {
      const next = { ...prev };
      delete next[field];
      if (field === "appName" && values.appName.trim() === "") {
        next.appName = "App name is required.";
      }
      if (field === "slug") {
        if (!isValidSlug(values.slug)) {
          next.slug = "Slug may only contain a-z, 0-9, and dashes.";
        } else if (slugCheck && !slugCheck.available) {
          next.slug = "That slug is already in use.";
        }
      }
      if (field === "repoUrl" && values.repoUrl !== "" && !isValidRepoUrl(values.repoUrl)) {
        next.repoUrl = "Must look like https://github.com/owner/repo";
      }
      if (field === "operatorEmail" && values.operatorEmail !== "" && !values.operatorEmail.includes("@")) {
        next.operatorEmail = "Enter a valid email address.";
      }
      return next;
    });
  }

  const applyImport = useCallback(
    (imported: Partial<IntakeFormValues>) => {
      setValues((prev) => (prev ? { ...prev, ...imported } : prev));
      dirtyRef.current = true;
      toast.success("Intake JSON imported.");
    },
    [],
  );

  const groupContent = useMemo(() => {
    if (!values) return [];
    return [
      // 1 — App basics
      <div key="g0" className="space-y-4">
        <FieldText
          id="appName"
          label="App name"
          value={values.appName}
          error={errors.appName}
          onChange={(v) => set("appName", v)}
          onBlur={() => validateField("appName")}
          required
        />
        <FieldText
          id="slug"
          label="Slug"
          value={values.slug}
          error={errors.slug}
          mono
          onChange={(v) => {
            set("slug", v);
            set("repoName", v);
          }}
          onBlur={() => validateField("slug")}
        />
        <div className="space-y-2">
          <Label htmlFor="template">Template</Label>
          <Select
            value={values.template}
            onValueChange={(v) => {
              set("template", v as "hub-internal" | "public");
              set("aiProvider", v === "hub-internal" ? "subscription-worker" : "none");
            }}
          >
            <SelectTrigger id="template">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="hub-internal">Hub-Internal</SelectItem>
              <SelectItem value="public">Public</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <FieldText
          id="aiProvider"
          label="AI provider"
          value={values.aiProvider}
          onChange={(v) => set("aiProvider", v)}
        />
        <FieldText
          id="buildModel"
          label="Build model"
          value={values.buildModel}
          onChange={(v) => set("buildModel", v)}
        />
        <div className="space-y-2">
          <Label htmlFor="repoUrl">GitHub repo URL (optional while drafting)</Label>
          <Input
            id="repoUrl"
            value={values.repoUrl}
            placeholder="https://github.com/owner/repo"
            aria-invalid={errors.repoUrl ? true : undefined}
            onChange={(e) => set("repoUrl", e.target.value)}
            onBlur={() => validateField("repoUrl")}
          />
          {errors.repoUrl && <p className="text-sm text-destructive">{errors.repoUrl}</p>}
          {values.repoUrl && isValidRepoUrl(values.repoUrl) && (
            <a
              href={values.repoUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-11 items-center gap-1 text-sm text-primary hover:underline"
            >
              Open repo <ExternalLinkIcon className="size-3.5" />
            </a>
          )}
        </div>
        <FieldText
          id="repoName"
          label="Repo name"
          value={values.repoName}
          mono
          onChange={(v) => set("repoName", v)}
        />
      </div>,
      // 2 — Description and goals
      <div key="g1" className="space-y-4">
        <FieldText
          id="description"
          label="One-line description"
          value={values.description}
          onChange={(v) => set("description", v)}
        />
        <FieldTextarea
          id="problemAndGoal"
          label="Problem and goal"
          value={values.problemAndGoal}
          rows={5}
          onChange={(v) => set("problemAndGoal", v)}
        />
      </div>,
      // 3 — Target user and email
      <div key="g2" className="space-y-4">
        <FieldTextarea
          id="targetUser"
          label="Target user"
          value={values.targetUser}
          rows={3}
          onChange={(v) => set("targetUser", v)}
        />
        <FieldText
          id="operatorEmail"
          label="Operator email"
          value={values.operatorEmail}
          error={errors.operatorEmail}
          onChange={(v) => set("operatorEmail", v)}
          onBlur={() => validateField("operatorEmail")}
        />
      </div>,
      // 4 — Core features
      <FeatureRows
        key="g3"
        label="core feature"
        rows={values.coreFeatures}
        onChange={(rows) => set("coreFeatures", rows)}
      />,
      // 5 — Supporting features
      <FeatureRows
        key="g4"
        label="supporting feature"
        rows={values.supportingFeatures}
        onChange={(rows) => set("supportingFeatures", rows)}
      />,
      // 6 — Data tables
      <DataTableRows
        key="g5"
        rows={values.dataTables}
        onChange={(rows) => set("dataTables", rows)}
      />,
      // 7 — User flow
      <FieldTextarea
        key="g6"
        id="userFlowNarrative"
        label="User flow narrative"
        value={values.userFlowNarrative}
        rows={8}
        onChange={(v) => set("userFlowNarrative", v)}
      />,
      // 8 — Scope and acceptance
      <div key="g7" className="space-y-6">
        <div className="space-y-2">
          <h3 className="text-sm font-medium">Out-of-scope items</h3>
          <TextRows
            label="out-of-scope item"
            rows={values.outOfScopeItems}
            onChange={(rows) => set("outOfScopeItems", rows)}
          />
        </div>
        <div className="space-y-2">
          <h3 className="text-sm font-medium">Acceptance criteria</h3>
          <TextRows
            label="acceptance criterion"
            rows={values.acceptanceCriteria}
            onChange={(rows) => set("acceptanceCriteria", rows)}
          />
        </div>
      </div>,
      // 9 — Later versions
      <LaterVersionRows
        key="g8"
        rows={values.laterVersions}
        onChange={(rows) => set("laterVersions", rows)}
      />,
    ];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [values, errors, slugCheck, set]);

  if (intake === undefined || values === null) {
    return (
      <div className="space-y-3" data-testid="intake-loading">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-12 w-full" />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-4 pb-28 md:pb-8">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <Tabs value={mode} onValueChange={(v) => switchMode(v as Mode)}>
            <TabsList>
              <TabsTrigger value="steps">Step by step</TabsTrigger>
              <TabsTrigger value="all">Show all</TabsTrigger>
            </TabsList>
          </Tabs>
          <span
            aria-live="polite"
            className={cn(
              "text-xs text-muted-foreground transition-opacity duration-500",
              savedVisible ? "opacity-100" : "opacity-0",
            )}
          >
            Saved
          </span>
        </div>
        <Button variant="outline" onClick={() => void save({ toastOnSuccess: true })}>
          Save draft
        </Button>
      </div>

      <ImportIntakeSection current={values} onApply={applyImport} />

      {mode === "steps" ? (
        <div className="space-y-4">
          <div className="space-y-1.5">
            <p className="text-xs text-muted-foreground">
              {step + 1} of {GROUPS.length} — {GROUPS[step]}
            </p>
            <Progress value={((step + 1) / GROUPS.length) * 100} aria-label={`Group ${step + 1} of ${GROUPS.length}`} />
          </div>
          <h2 className="text-lg font-semibold">{GROUPS[step]}</h2>
          {groupContent[step]}
          <div className="fixed inset-x-0 bottom-16 z-40 flex gap-2 border-t bg-background px-4 py-3 md:static md:border-0 md:px-0">
            <Button
              variant="outline"
              className="min-h-11 flex-1"
              disabled={step === 0}
              onClick={() => setStep((s) => Math.max(0, s - 1))}
            >
              Back
            </Button>
            <Button
              className="min-h-11 flex-1"
              disabled={step === GROUPS.length - 1}
              onClick={() => {
                void save();
                setStep((s) => Math.min(GROUPS.length - 1, s + 1));
              }}
            >
              Next
            </Button>
          </div>
        </div>
      ) : (
        <div className="space-y-8">
          {GROUPS.map((title, i) => (
            <section key={title}>
              <h2 className="mb-3 text-lg font-semibold">{title}</h2>
              {groupContent[i]}
            </section>
          ))}
        </div>
      )}
    </div>
  );
}

function FieldText({
  id,
  label,
  value,
  error,
  mono,
  required,
  onChange,
  onBlur,
}: {
  id: string;
  label: string;
  value: string;
  error?: string;
  mono?: boolean;
  required?: boolean;
  onChange: (value: string) => void;
  onBlur?: () => void;
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        value={value}
        required={required}
        aria-invalid={error ? true : undefined}
        className={mono ? "font-mono" : undefined}
        onChange={(e) => onChange(e.target.value)}
        onBlur={onBlur}
      />
      {error && <p className="text-sm text-destructive">{error}</p>}
    </div>
  );
}

function FieldTextarea({
  id,
  label,
  value,
  rows,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  rows?: number;
  onChange: (value: string) => void;
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <Textarea
        id={id}
        value={value}
        rows={rows}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}
