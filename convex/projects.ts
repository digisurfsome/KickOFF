// convex/projects.ts — project CRUD. Every function starts with requireOperator.
import { mutation, query } from "./_generated/server";
import { v, ConvexError } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import type { MutationCtx } from "./_generated/server";
import { requireOperator } from "./access";
import { isValidSlug, isValidRepoUrl } from "./lib/validation";

const templateValidator = v.union(v.literal("hub-internal"), v.literal("public"));
const statusValidator = v.union(
  v.literal("active"),
  v.literal("shipped"),
  v.literal("archived"),
);

const ProjectRow = v.object({
  _id: v.id("projects"),
  _creationTime: v.number(),
  userId: v.id("users"),
  name: v.string(),
  slug: v.string(),
  template: templateValidator,
  aiProvider: v.string(),
  status: statusValidator,
  currentStep: v.number(),
  repoUrl: v.optional(v.string()),
  createdAt: v.number(),
  updatedAt: v.number(),
});

/** Default AI provider for a template. AI is out of v1 for Kickoff itself; this
 * only describes the app being planned (hub-internal apps use the shared
 * subscription worker later; nothing uses OpenRouter). */
export function defaultAiProvider(template: "hub-internal" | "public"): string {
  return template === "hub-internal" ? "subscription-worker" : "none";
}

async function getOwnedProject(
  ctx: { db: MutationCtx["db"] },
  userId: Id<"users">,
  projectId: Id<"projects">,
): Promise<Doc<"projects">> {
  const project = await ctx.db.get(projectId);
  if (!project || project.userId !== userId) {
    throw new ConvexError("Project not found.");
  }
  return project;
}

async function assertSlugAvailable(
  ctx: { db: MutationCtx["db"] },
  slug: string,
  excludeId?: Id<"projects">,
) {
  const clash = await ctx.db
    .query("projects")
    .withIndex("by_slug", (q) => q.eq("slug", slug))
    .unique();
  if (clash && clash._id !== excludeId) {
    throw new ConvexError("That slug is already in use.");
  }
}

async function getBlockContent(
  ctx: { db: MutationCtx["db"] },
  key: string,
): Promise<string> {
  const row = await ctx.db
    .query("standardText")
    .withIndex("by_key", (q) => q.eq("key", key))
    .unique();
  return row?.content ?? "";
}

/** Split a defaults block into one intake row per non-empty, non-comment line. */
export function linesToRows(block: string): { text: string }[] {
  return block
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !l.startsWith("#"))
    .map((text) => ({ text }));
}

export const create = mutation({
  args: {
    name: v.string(),
    slug: v.string(),
    template: templateValidator,
  },
  returns: v.object({ projectId: v.id("projects") }),
  handler: async (ctx, args) => {
    const operator = await requireOperator(ctx);
    const name = args.name.trim();
    if (!name) throw new ConvexError("Project name is required.");
    if (!isValidSlug(args.slug)) {
      throw new ConvexError("Slug may only contain a-z, 0-9, and dashes.");
    }
    await assertSlugAvailable(ctx, args.slug);

    const now = Date.now();
    const aiProvider = defaultAiProvider(args.template);
    const projectId = await ctx.db.insert("projects", {
      userId: operator._id,
      name,
      slug: args.slug,
      template: args.template,
      aiProvider,
      status: "active",
      currentStep: 0,
      createdAt: now,
      updatedAt: now,
    });

    // Pre-filled intake draft: defaults from operatorSettings and the
    // outOfScopeDefaults / acceptanceDefaults Standard Text blocks.
    const settings = await ctx.db
      .query("operatorSettings")
      .withIndex("by_user", (q) => q.eq("userId", operator._id))
      .unique();
    await ctx.db.insert("intake", {
      projectId,
      appName: name,
      slug: args.slug,
      template: args.template,
      aiProvider,
      description: "",
      problemAndGoal: "",
      targetUser: "Operator only (single-user personal app).",
      operatorEmail: settings?.defaultEmail ?? operator.email ?? "",
      repoName: args.slug,
      buildModel: settings?.defaultBuildModel ?? "Fable 5",
      userFlowNarrative: "",
      coreFeatures: [],
      supportingFeatures: [],
      dataTables: [],
      outOfScopeItems: linesToRows(await getBlockContent(ctx, "outOfScopeDefaults")),
      acceptanceCriteria: linesToRows(await getBlockContent(ctx, "acceptanceDefaults")),
      laterVersions: [],
      isDraft: true,
      updatedAt: now,
    });

    return { projectId };
  },
});

export const list = query({
  args: { status: v.optional(statusValidator) },
  returns: v.array(ProjectRow),
  handler: async (ctx, args) => {
    const operator = await requireOperator(ctx);
    const rows = args.status
      ? await ctx.db
          .query("projects")
          .withIndex("by_user_status", (q) =>
            q.eq("userId", operator._id).eq("status", args.status!),
          )
          .collect()
      : await ctx.db
          .query("projects")
          .withIndex("by_user", (q) => q.eq("userId", operator._id))
          .collect();
    return rows
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .map((p) => ({
        _id: p._id,
        _creationTime: p._creationTime,
        userId: p.userId,
        name: p.name,
        slug: p.slug,
        template: p.template,
        aiProvider: p.aiProvider,
        status: p.status,
        currentStep: p.currentStep,
        repoUrl: p.repoUrl,
        createdAt: p.createdAt,
        updatedAt: p.updatedAt,
      }));
  },
});

export const get = query({
  args: { projectId: v.id("projects") },
  returns: v.union(ProjectRow, v.null()),
  handler: async (ctx, args) => {
    const operator = await requireOperator(ctx);
    const p = await ctx.db.get(args.projectId);
    if (!p || p.userId !== operator._id) return null;
    return {
      _id: p._id,
      _creationTime: p._creationTime,
      userId: p.userId,
      name: p.name,
      slug: p.slug,
      template: p.template,
      aiProvider: p.aiProvider,
      status: p.status,
      currentStep: p.currentStep,
      repoUrl: p.repoUrl,
      createdAt: p.createdAt,
      updatedAt: p.updatedAt,
    };
  },
});

export const update = mutation({
  args: {
    projectId: v.id("projects"),
    name: v.optional(v.string()),
    slug: v.optional(v.string()),
    status: v.optional(statusValidator),
    repoUrl: v.optional(v.union(v.string(), v.null())),
    currentStep: v.optional(v.number()),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const operator = await requireOperator(ctx);
    const project = await getOwnedProject(ctx, operator._id, args.projectId);

    const patch: Partial<Doc<"projects">> = {};
    if (args.name !== undefined) {
      if (!args.name.trim()) throw new ConvexError("Project name is required.");
      patch.name = args.name.trim();
    }
    if (args.slug !== undefined) {
      if (!isValidSlug(args.slug)) {
        throw new ConvexError("Slug may only contain a-z, 0-9, and dashes.");
      }
      await assertSlugAvailable(ctx, args.slug, project._id);
      patch.slug = args.slug;
    }
    if (args.status !== undefined) patch.status = args.status;
    if (args.repoUrl !== undefined) {
      if (args.repoUrl === null) {
        patch.repoUrl = undefined;
      } else {
        if (!isValidRepoUrl(args.repoUrl)) {
          throw new ConvexError(
            "Repo URL must look like https://github.com/owner/repo",
          );
        }
        patch.repoUrl = args.repoUrl;
      }
    }
    if (args.currentStep !== undefined) {
      if (args.currentStep < 0 || args.currentStep > 7) {
        throw new ConvexError("currentStep must be between 0 and 7.");
      }
      patch.currentStep = args.currentStep;
    }
    await ctx.db.patch(project._id, { ...patch, updatedAt: Date.now() });
    return null;
  },
});

export const duplicate = mutation({
  args: { projectId: v.id("projects") },
  returns: v.object({ projectId: v.id("projects") }),
  handler: async (ctx, args) => {
    const operator = await requireOperator(ctx);
    const source = await getOwnedProject(ctx, operator._id, args.projectId);
    const sourceIntake = await ctx.db
      .query("intake")
      .withIndex("by_project", (q) => q.eq("projectId", source._id))
      .unique();

    // Find a free "<slug>-copy[-n]" slug.
    let slug = `${source.slug}-copy`;
    for (let n = 2; ; n++) {
      const clash = await ctx.db
        .query("projects")
        .withIndex("by_slug", (q) => q.eq("slug", slug))
        .unique();
      if (!clash) break;
      slug = `${source.slug}-copy-${n}`;
    }

    const now = Date.now();
    // Checklist progress, documents, and repo URL are intentionally NOT copied.
    const projectId = await ctx.db.insert("projects", {
      userId: operator._id,
      name: `${source.name} (copy)`,
      slug,
      template: source.template,
      aiProvider: source.aiProvider,
      status: "active",
      currentStep: 0,
      createdAt: now,
      updatedAt: now,
    });

    if (sourceIntake) {
      const { _id, _creationTime, ...intakeData } = sourceIntake;
      void _id;
      void _creationTime;
      await ctx.db.insert("intake", {
        ...intakeData,
        projectId,
        slug,
        repoName: slug,
        repoUrl: undefined,
        isDraft: true,
        updatedAt: now,
      });
    }
    return { projectId };
  },
});

export const remove = mutation({
  args: { projectId: v.id("projects") },
  returns: v.null(),
  handler: async (ctx, args) => {
    const operator = await requireOperator(ctx);
    const project = await getOwnedProject(ctx, operator._id, args.projectId);
    for (const table of [
      "intake",
      "documents",
      "stepProgress",
      "projectNotes",
      "projectLinks",
    ] as const) {
      const rows = await ctx.db
        .query(table)
        .withIndex("by_project", (q) => q.eq("projectId", project._id))
        .collect();
      await Promise.all(rows.map((r) => ctx.db.delete(r._id)));
    }
    await ctx.db.delete(project._id);
    return null;
  },
});

export const isSlugAvailable = query({
  args: { slug: v.string(), excludeProjectId: v.optional(v.id("projects")) },
  returns: v.object({ available: v.boolean(), valid: v.boolean() }),
  handler: async (ctx, args) => {
    await requireOperator(ctx);
    if (!isValidSlug(args.slug)) return { available: false, valid: false };
    const clash = await ctx.db
      .query("projects")
      .withIndex("by_slug", (q) => q.eq("slug", args.slug))
      .unique();
    return {
      valid: true,
      available: !clash || clash._id === args.excludeProjectId,
    };
  },
});
