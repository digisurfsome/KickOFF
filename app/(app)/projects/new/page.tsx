"use client";

// /projects/new — quick fields + optional intake JSON import, then continue to
// the full intake form.
import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation, useQuery } from "convex/react";
import { toast } from "sonner";
import { ChevronLeftIcon } from "lucide-react";
import { api } from "@/convex/_generated/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ImportIntakeSection } from "@/components/kickoff/intake/ImportIntakeSection";
import {
  EMPTY_INTAKE,
  type IntakeFormValues,
} from "@/components/kickoff/lib/intakeImport";
import { isValidSlug, slugify } from "@/convex/lib/validation";

export default function NewProjectPage() {
  const router = useRouter();
  const defaults = useQuery(api.operatorSettings.get, {});
  const createProject = useMutation(api.projects.create);
  const upsertIntake = useMutation(api.intake.upsert);

  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [template, setTemplate] = useState<"hub-internal" | "public" | null>(null);
  const [imported, setImported] = useState<Partial<IntakeFormValues>>({});
  const [slugError, setSlugError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Default template from Settings once loaded (unless the user picked one).
  const templateValue = template ?? defaults?.defaultTemplate ?? "hub-internal";

  const slugCheck = useQuery(
    api.projects.isSlugAvailable,
    slug ? { slug } : "skip",
  );

  function handleName(value: string) {
    setName(value);
    if (!slugTouched) setSlug(slugify(value));
  }

  function applyImport(values: Partial<IntakeFormValues>) {
    setImported((prev) => ({ ...prev, ...values }));
    if (values.appName) handleName(values.appName);
    if (values.slug) {
      setSlug(values.slug);
      setSlugTouched(true);
    }
    if (values.template) setTemplate(values.template);
    toast.success("Intake JSON imported.");
  }

  function validateSlug(): boolean {
    if (!isValidSlug(slug)) {
      setSlugError("Slug may only contain a-z, 0-9, and dashes.");
      return false;
    }
    if (slugCheck && !slugCheck.available) {
      setSlugError("That slug is already in use.");
      return false;
    }
    setSlugError(null);
    return true;
  }

  const creatingRef = useRef(false);
  async function create(navigateTo: "intake" | "close") {
    if (creatingRef.current) return;
    if (!name.trim()) {
      toast.error("App name is required.");
      return;
    }
    if (!validateSlug()) return;
    creatingRef.current = true;
    setSaving(true);
    try {
      const { projectId } = await createProject({
        name: name.trim(),
        slug,
        template: templateValue,
      });
      // Apply any imported intake fields on top of the server-created draft.
      if (Object.keys(imported).length > 0) {
        const serverIntake = { projectId, ...buildIntakePayload(imported, name, slug, templateValue, defaults) };
        await upsertIntake(serverIntake);
      }
      router.push(
        navigateTo === "intake" ? `/projects/${projectId}/intake` : "/dashboard",
      );
    } catch (err) {
      creatingRef.current = false;
      const message =
        err instanceof Error && /slug/i.test(err.message)
          ? "That slug is already in use."
          : "Could not create the project.";
      toast.error(message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-lg px-4 py-6 pb-24 md:pb-6">
      <div className="mb-6 flex items-center gap-2">
        <Link
          href="/dashboard"
          aria-label="Back to dashboard"
          className="flex size-11 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          <ChevronLeftIcon className="size-5" />
        </Link>
        <h1 className="text-xl font-semibold tracking-tight">New project</h1>
      </div>

      <div className="space-y-6">
        <ImportIntakeSection
          current={{ ...EMPTY_INTAKE, appName: name, slug, template: templateValue }}
          onApply={applyImport}
        />

        <div className="space-y-2">
          <Label htmlFor="new-name">App name</Label>
          <Input
            id="new-name"
            value={name}
            onChange={(e) => handleName(e.target.value)}
            placeholder="My Next App"
            required
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="new-slug">Slug</Label>
          <Input
            id="new-slug"
            value={slug}
            onChange={(e) => {
              setSlug(e.target.value);
              setSlugTouched(true);
            }}
            onBlur={validateSlug}
            placeholder="my-next-app"
            className="font-mono"
            aria-invalid={slugError ? true : undefined}
          />
          {slugError && <p className="text-sm text-destructive">{slugError}</p>}
        </div>

        <div className="space-y-2">
          <Label htmlFor="new-template">Template</Label>
          <Select
            value={templateValue}
            onValueChange={(value) => setTemplate(value as "hub-internal" | "public")}
          >
            <SelectTrigger id="new-template">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="hub-internal">Hub-Internal</SelectItem>
              <SelectItem value="public">Public</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row">
          <Button
            onClick={() => void create("intake")}
            disabled={saving}
            className="min-h-11 flex-1"
          >
            {saving ? "Creating…" : "Continue to intake"}
          </Button>
          <Button
            variant="outline"
            onClick={() => void create("close")}
            disabled={saving}
            className="min-h-11"
          >
            Save draft and close
          </Button>
        </div>
      </div>
    </div>
  );
}

// Merge imported values over the server draft defaults into a full intake
// upsert payload.
function buildIntakePayload(
  imported: Partial<IntakeFormValues>,
  name: string,
  slug: string,
  template: "hub-internal" | "public",
  defaults: { defaultEmail?: string; defaultBuildModel?: string } | undefined,
) {
  return {
    appName: imported.appName ?? name,
    slug: imported.slug ?? slug,
    repoUrl: imported.repoUrl || undefined,
    template: imported.template ?? template,
    aiProvider:
      imported.aiProvider ??
      (template === "hub-internal" ? "subscription-worker" : "none"),
    description: imported.description ?? "",
    problemAndGoal: imported.problemAndGoal ?? "",
    targetUser: imported.targetUser ?? "Operator only (single-user personal app).",
    operatorEmail: imported.operatorEmail ?? defaults?.defaultEmail ?? "",
    repoName: imported.repoName ?? (imported.slug ?? slug),
    buildModel: imported.buildModel ?? defaults?.defaultBuildModel ?? "Fable 5",
    userFlowNarrative: imported.userFlowNarrative ?? "",
    coreFeatures: imported.coreFeatures ?? [],
    supportingFeatures: imported.supportingFeatures ?? [],
    dataTables: imported.dataTables ?? [],
    outOfScopeItems: imported.outOfScopeItems ?? [],
    acceptanceCriteria: imported.acceptanceCriteria ?? [],
    laterVersions: imported.laterVersions ?? [],
    isDraft: true,
  };
}
