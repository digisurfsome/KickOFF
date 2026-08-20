// convex/intake.ts — the one intake row per project. `upsert` accepts partial
// payloads and merges over the existing row so imports and autosaves never
// wipe fields they didn't touch.
import { mutation, query } from "./_generated/server";
import { v, ConvexError } from "convex/values";
import { requireOperator } from "./access";
import { isValidSlug, isValidRepoUrl } from "./lib/validation";

const templateValidator = v.union(v.literal("hub-internal"), v.literal("public"));
const featureRow = v.object({ title: v.string(), detail: v.string() });
const textRow = v.object({ text: v.string() });
const laterRow = v.object({
  title: v.string(),
  detail: v.string(),
  versionTag: v.union(v.literal("v2"), v.literal("v3"), v.literal("later")),
});
const dataTableRow = v.object({
  tableName: v.string(),
  fields: v.string(),
  indexes: v.string(),
});

const intakeFields = {
  appName: v.string(),
  slug: v.string(),
  repoUrl: v.optional(v.string()),
  template: templateValidator,
  aiProvider: v.string(),
  description: v.string(),
  problemAndGoal: v.string(),
  targetUser: v.string(),
  operatorEmail: v.string(),
  repoName: v.string(),
  buildModel: v.string(),
  userFlowNarrative: v.string(),
  coreFeatures: v.array(featureRow),
  supportingFeatures: v.array(featureRow),
  dataTables: v.array(dataTableRow),
  outOfScopeItems: v.array(textRow),
  acceptanceCriteria: v.array(textRow),
  laterVersions: v.array(laterRow),
  isDraft: v.boolean(),
};

const optionalIntakeFields = {
  appName: v.optional(v.string()),
  slug: v.optional(v.string()),
  repoUrl: v.optional(v.string()),
  template: v.optional(templateValidator),
  aiProvider: v.optional(v.string()),
  description: v.optional(v.string()),
  problemAndGoal: v.optional(v.string()),
  targetUser: v.optional(v.string()),
  operatorEmail: v.optional(v.string()),
  repoName: v.optional(v.string()),
  buildModel: v.optional(v.string()),
  userFlowNarrative: v.optional(v.string()),
  coreFeatures: v.optional(v.array(featureRow)),
  supportingFeatures: v.optional(v.array(featureRow)),
  dataTables: v.optional(v.array(dataTableRow)),
  outOfScopeItems: v.optional(v.array(textRow)),
  acceptanceCriteria: v.optional(v.array(textRow)),
  laterVersions: v.optional(v.array(laterRow)),
  isDraft: v.optional(v.boolean()),
};

const IntakeRow = v.object({
  _id: v.id("intake"),
  _creationTime: v.number(),
  projectId: v.id("projects"),
  ...intakeFields,
  updatedAt: v.number(),
});

export const get = query({
  args: { projectId: v.id("projects") },
  returns: v.union(IntakeRow, v.null()),
  handler: async (ctx, args) => {
    const operator = await requireOperator(ctx);
    const project = await ctx.db.get(args.projectId);
    if (!project || project.userId !== operator._id) return null;
    const row = await ctx.db
      .query("intake")
      .withIndex("by_project", (q) => q.eq("projectId", args.projectId))
      .unique();
    return row ?? null;
  },
});

export const upsert = mutation({
  args: {
    projectId: v.id("projects"),
    ...optionalIntakeFields,
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const operator = await requireOperator(ctx);
    const project = await ctx.db.get(args.projectId);
    if (!project || project.userId !== operator._id) {
      throw new ConvexError("Project not found.");
    }

    // Server-side validation mirrors the inline client validation.
    if (args.slug !== undefined && !isValidSlug(args.slug)) {
      throw new ConvexError("Slug may only contain a-z, 0-9, and dashes.");
    }
    if (
      args.repoUrl !== undefined &&
      args.repoUrl !== "" &&
      !isValidRepoUrl(args.repoUrl)
    ) {
      throw new ConvexError("Repo URL must look like https://github.com/owner/repo");
    }
    if (args.operatorEmail && !args.operatorEmail.includes("@")) {
      throw new ConvexError("Operator email must be a valid email address.");
    }
    if (args.slug !== undefined && args.slug !== project.slug) {
      const clash = await ctx.db
        .query("projects")
        .withIndex("by_slug", (q) => q.eq("slug", args.slug!))
        .unique();
      if (clash && clash._id !== project._id) {
        throw new ConvexError("That slug is already in use.");
      }
    }

    const { projectId, ...fields } = args;
    const repoUrlProvided = fields.repoUrl !== undefined;
    const repoUrl = fields.repoUrl === "" ? undefined : fields.repoUrl;
    const now = Date.now();

    const existing = await ctx.db
      .query("intake")
      .withIndex("by_project", (q) => q.eq("projectId", projectId))
      .unique();
    if (existing) {
      // Drop unspecified fields so the patch merges over the existing row.
      // repoUrl stays when provided (even as "" → cleared to undefined).
      const patch: Record<string, unknown> = { updatedAt: now };
      for (const [key, value] of Object.entries(fields)) {
        if (value !== undefined) patch[key] = value;
      }
      if (repoUrlProvided) patch.repoUrl = repoUrl;
      await ctx.db.patch(existing._id, patch);
    } else {
      // A row is normally created by projects.create; this covers legacy rows.
      await ctx.db.insert("intake", {
        projectId,
        appName: fields.appName ?? project.name,
        slug: fields.slug ?? project.slug,
        repoUrl,
        template: fields.template ?? project.template,
        aiProvider: fields.aiProvider ?? project.aiProvider,
        description: fields.description ?? "",
        problemAndGoal: fields.problemAndGoal ?? "",
        targetUser: fields.targetUser ?? "",
        operatorEmail: fields.operatorEmail ?? "",
        repoName: fields.repoName ?? project.slug,
        buildModel: fields.buildModel ?? "Fable 5",
        userFlowNarrative: fields.userFlowNarrative ?? "",
        coreFeatures: fields.coreFeatures ?? [],
        supportingFeatures: fields.supportingFeatures ?? [],
        dataTables: fields.dataTables ?? [],
        outOfScopeItems: fields.outOfScopeItems ?? [],
        acceptanceCriteria: fields.acceptanceCriteria ?? [],
        laterVersions: fields.laterVersions ?? [],
        isDraft: fields.isDraft ?? true,
        updatedAt: now,
      });
    }

    // Keep the project row's mirrored fields in sync.
    const projectPatch: Record<string, unknown> = { updatedAt: now };
    if (fields.appName !== undefined && fields.appName.trim() !== "") {
      projectPatch.name = fields.appName.trim();
    }
    if (fields.slug !== undefined) projectPatch.slug = fields.slug;
    if (fields.template !== undefined) projectPatch.template = fields.template;
    if (fields.aiProvider !== undefined) projectPatch.aiProvider = fields.aiProvider;
    if (repoUrlProvided) projectPatch.repoUrl = repoUrl;
    await ctx.db.patch(projectId, projectPatch);
    return null;
  },
});
