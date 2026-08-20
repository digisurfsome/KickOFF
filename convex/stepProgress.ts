// convex/stepProgress.ts — per-project checklist state for the eight steps.
// Rows are materialised lazily; the `list` query merges stored rows with the
// static step definitions so the UI always sees all eight steps.
import { internalMutation, mutation, query } from "./_generated/server";
import { v, ConvexError } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import { requireOperator } from "./access";
import {
  STEP_DEFS,
  VETTING_SUB_CHECK,
  computeCurrentStep,
  isStepLocked,
  type LockContext,
} from "./lib/steps";

const subCheckValidator = v.object({
  label: v.string(),
  checked: v.boolean(),
  checkedAt: v.optional(v.number()),
});

const StepRow = v.object({
  stepIndex: v.number(),
  title: v.string(),
  instructions: v.string(),
  copyDocs: v.array(v.string()),
  completed: v.boolean(),
  completedAt: v.union(v.number(), v.null()),
  note: v.union(v.string(), v.null()),
  subChecks: v.array(subCheckValidator),
  vetEnabled: v.boolean(),
  locked: v.boolean(),
});

async function requireOwnedProject(
  ctx: QueryCtx | MutationCtx,
  projectId: Id<"projects">,
): Promise<Doc<"projects">> {
  const operator = await requireOperator(ctx);
  const project = await ctx.db.get(projectId);
  if (!project || project.userId !== operator._id) {
    throw new ConvexError("Project not found.");
  }
  return project;
}

async function loadRows(
  ctx: QueryCtx | MutationCtx,
  projectId: Id<"projects">,
): Promise<Map<number, Doc<"stepProgress">>> {
  const rows = await ctx.db
    .query("stepProgress")
    .withIndex("by_project", (q) => q.eq("projectId", projectId))
    .collect();
  return new Map(rows.map((r) => [r.stepIndex, r]));
}

function defaultSubChecks(stepIndex: number, vetEnabled: boolean) {
  if (stepIndex === 1) {
    return vetEnabled ? [{ label: VETTING_SUB_CHECK, checked: false }] : [];
  }
  return STEP_DEFS[stepIndex].defaultSubChecks.map((label) => ({
    label,
    checked: false,
  }));
}

function lockContext(
  project: Doc<"projects">,
  rows: Map<number, Doc<"stepProgress">>,
): LockContext {
  return {
    repoUrlSaved: !!project.repoUrl,
    step0Done: rows.get(0)?.completed ?? false,
    step6Done: rows.get(6)?.completed ?? false,
  };
}

/** Get (or lazily create) the stored row for one step. */
async function materialiseRow(
  ctx: MutationCtx,
  projectId: Id<"projects">,
  stepIndex: number,
): Promise<Doc<"stepProgress">> {
  const existing = await ctx.db
    .query("stepProgress")
    .withIndex("by_project_step", (q) =>
      q.eq("projectId", projectId).eq("stepIndex", stepIndex),
    )
    .unique();
  if (existing) return existing;
  const id = await ctx.db.insert("stepProgress", {
    projectId,
    stepIndex,
    completed: false,
    subChecks: defaultSubChecks(stepIndex, false),
    vetEnabled: stepIndex === 1 ? false : undefined,
  });
  return (await ctx.db.get(id))!;
}

/** Recompute and store the project's current step from row completion. */
async function syncCurrentStep(ctx: MutationCtx, projectId: Id<"projects">) {
  const rows = await loadRows(ctx, projectId);
  const completed = Array.from({ length: 8 }, (_, i) => {
    if (i === 1) {
      const row = rows.get(1);
      // Vetting off = auto-complete (skipped).
      if (!row || !row.vetEnabled) return true;
      return row.completed;
    }
    return rows.get(i)?.completed ?? false;
  });
  const currentStep = computeCurrentStep(completed);
  await ctx.db.patch(projectId, { currentStep, updatedAt: Date.now() });
  return currentStep;
}

export const list = query({
  args: { projectId: v.id("projects") },
  returns: v.array(StepRow),
  handler: async (ctx, args) => {
    const project = await requireOwnedProject(ctx, args.projectId);
    const rows = await loadRows(ctx, args.projectId);
    const locks = lockContext(project, rows);
    return STEP_DEFS.map((def) => {
      const row = rows.get(def.index);
      const vetEnabled = def.index === 1 ? (row?.vetEnabled ?? false) : false;
      const completed =
        def.index === 1 && !vetEnabled ? true : (row?.completed ?? false);
      return {
        stepIndex: def.index,
        title: def.title,
        instructions: def.instructions,
        copyDocs: def.copyDocs,
        completed,
        completedAt: row?.completedAt ?? null,
        note: row?.note ?? null,
        subChecks: row?.subChecks ?? defaultSubChecks(def.index, vetEnabled),
        vetEnabled,
        locked: isStepLocked(def.index, locks),
      };
    });
  },
});

/** Tick/untick a step's completion checkbox. */
export const setCompleted = mutation({
  args: {
    projectId: v.id("projects"),
    stepIndex: v.number(),
    completed: v.boolean(),
  },
  returns: v.object({ currentStep: v.number() }),
  handler: async (ctx, args) => {
    const project = await requireOwnedProject(ctx, args.projectId);
    if (args.stepIndex < 0 || args.stepIndex > 7) {
      throw new ConvexError("stepIndex must be 0-7.");
    }
    const rows = await loadRows(ctx, args.projectId);
    if (args.completed && isStepLocked(args.stepIndex, lockContext(project, rows))) {
      throw new ConvexError("This step is locked.");
    }
    const row = await materialiseRow(ctx, args.projectId, args.stepIndex);
    await ctx.db.patch(row._id, {
      completed: args.completed,
      completedAt: args.completed ? Date.now() : undefined,
    });
    const currentStep = await syncCurrentStep(ctx, args.projectId);
    return { currentStep };
  },
});

/** Tick/untick one sub-check; completing the last one completes the step. */
export const tickSubCheck = mutation({
  args: {
    projectId: v.id("projects"),
    stepIndex: v.number(),
    label: v.string(),
    checked: v.boolean(),
  },
  returns: v.object({
    stepCompleted: v.boolean(),
    currentStep: v.number(),
  }),
  handler: async (ctx, args) => {
    const project = await requireOwnedProject(ctx, args.projectId);
    if (args.stepIndex < 0 || args.stepIndex > 7) {
      throw new ConvexError("stepIndex must be 0-7.");
    }
    const rows = await loadRows(ctx, args.projectId);
    if (args.checked && isStepLocked(args.stepIndex, lockContext(project, rows))) {
      throw new ConvexError("This step is locked.");
    }
    const row = await materialiseRow(ctx, args.projectId, args.stepIndex);
    // Materialised rows for step 1 may predate the vet toggle; ensure the
    // vetting sub-check exists when vetting is on.
    let subChecks = row.subChecks;
    if (
      args.stepIndex === 1 &&
      row.vetEnabled &&
      !subChecks.some((s) => s.label === VETTING_SUB_CHECK)
    ) {
      subChecks = [...subChecks, { label: VETTING_SUB_CHECK, checked: false }];
    }
    if (!subChecks.some((s) => s.label === args.label)) {
      throw new ConvexError(`Unknown sub-check: ${args.label}`);
    }
    const updated = subChecks.map((s) =>
      s.label === args.label
        ? {
            label: s.label,
            checked: args.checked,
            checkedAt: args.checked ? Date.now() : undefined,
          }
        : s,
    );
    const allChecked = updated.length > 0 && updated.every((s) => s.checked);
    await ctx.db.patch(row._id, {
      subChecks: updated,
      completed: allChecked,
      completedAt: allChecked ? Date.now() : undefined,
    });
    const currentStep = await syncCurrentStep(ctx, args.projectId);
    return { stepCompleted: allChecked, currentStep };
  },
});

export const setNote = mutation({
  args: {
    projectId: v.id("projects"),
    stepIndex: v.number(),
    note: v.string(),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    await requireOwnedProject(ctx, args.projectId);
    if (args.stepIndex < 0 || args.stepIndex > 7) {
      throw new ConvexError("stepIndex must be 0-7.");
    }
    const row = await materialiseRow(ctx, args.projectId, args.stepIndex);
    await ctx.db.patch(row._id, {
      note: args.note.trim() === "" ? undefined : args.note,
    });
    return null;
  },
});

/** Step 1 only: toggle "Vet this idea first". */
export const setVetEnabled = mutation({
  args: { projectId: v.id("projects"), enabled: v.boolean() },
  returns: v.object({ currentStep: v.number() }),
  handler: async (ctx, args) => {
    await requireOwnedProject(ctx, args.projectId);
    const row = await materialiseRow(ctx, args.projectId, 1);
    const subChecks = args.enabled
      ? row.subChecks.some((s) => s.label === VETTING_SUB_CHECK)
        ? row.subChecks
        : [...row.subChecks, { label: VETTING_SUB_CHECK, checked: false }]
      : row.subChecks.filter((s) => s.label !== VETTING_SUB_CHECK);
    await ctx.db.patch(row._id, {
      vetEnabled: args.enabled,
      subChecks,
      // Turning vetting on reopens the step; off marks it skipped-complete.
      completed: args.enabled ? subChecks.every((s) => s.checked) && subChecks.length > 0 : false,
      completedAt: undefined,
    });
    const currentStep = await syncCurrentStep(ctx, args.projectId);
    return { currentStep };
  },
});

/** Internal: called by the GitHub action after a successful repo creation. */
export const recordRepoCreated = internalMutation({
  args: { projectId: v.id("projects"), repoUrl: v.string() },
  returns: v.null(),
  handler: async (ctx, args) => {
    const project = await ctx.db.get(args.projectId);
    if (!project) throw new ConvexError("Project not found.");
    const now = Date.now();
    await ctx.db.patch(args.projectId, { repoUrl: args.repoUrl, updatedAt: now });
    const intake = await ctx.db
      .query("intake")
      .withIndex("by_project", (q) => q.eq("projectId", args.projectId))
      .unique();
    if (intake) await ctx.db.patch(intake._id, { repoUrl: args.repoUrl, updatedAt: now });

    const row = await materialiseRow(ctx, args.projectId, 0);
    const subChecks = row.subChecks.map((s) => ({
      label: s.label,
      checked: true,
      checkedAt: now,
    }));
    await ctx.db.patch(row._id, {
      subChecks,
      completed: true,
      completedAt: now,
    });
    await syncCurrentStep(ctx, args.projectId);
    return null;
  },
});
