// convex/documents.ts — stored, versioned documents per project.
// Generation is deterministic (convex/lib/templates.ts); stored rows are
// immutable — regeneration writes a new row with version+1.
import { mutation, query } from "./_generated/server";
import { v, ConvexError } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import { requireOperator } from "./access";
import {
  GENERATED_KINDS,
  TEMPLATES,
  type GeneratedKind,
  type StandardTextMap,
} from "./lib/templates";

const kindValidator = v.union(
  v.literal("description"),
  v.literal("featureList"),
  v.literal("prdAddendum"),
  v.literal("dispatch"),
  v.literal("prdChecklist"),
  v.literal("prd"),
);

const DocumentRow = v.object({
  _id: v.id("documents"),
  _creationTime: v.number(),
  projectId: v.id("projects"),
  kind: kindValidator,
  version: v.number(),
  content: v.string(),
  standardTextVersions: v.record(v.string(), v.number()),
  generatedAt: v.number(),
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

async function loadStandardText(ctx: QueryCtx | MutationCtx): Promise<StandardTextMap> {
  const rows = await ctx.db.query("standardText").collect();
  const map: StandardTextMap = {};
  for (const row of rows) {
    map[row.key] = { content: row.content, version: row.version };
  }
  return map;
}

async function latestVersion(
  ctx: QueryCtx | MutationCtx,
  projectId: Id<"projects">,
  kind: Doc<"documents">["kind"],
): Promise<Doc<"documents"> | null> {
  const rows = await ctx.db
    .query("documents")
    .withIndex("by_project_kind", (q) =>
      q.eq("projectId", projectId).eq("kind", kind),
    )
    .collect();
  if (rows.length === 0) return null;
  return rows.reduce((a, b) => (b.version > a.version ? b : a));
}

async function generateOne(
  ctx: MutationCtx,
  projectId: Id<"projects">,
  kind: GeneratedKind,
  intake: Doc<"intake">,
  st: StandardTextMap,
): Promise<void> {
  const { content, standardTextVersions } = TEMPLATES[kind](intake, st);
  const prev = await latestVersion(ctx, projectId, kind);
  await ctx.db.insert("documents", {
    projectId,
    kind,
    version: (prev?.version ?? 0) + 1,
    content,
    standardTextVersions,
    generatedAt: Date.now(),
  });
}

export const generateAll = mutation({
  args: { projectId: v.id("projects") },
  returns: v.null(),
  handler: async (ctx, args) => {
    const project = await requireOwnedProject(ctx, args.projectId);
    const intake = await ctx.db
      .query("intake")
      .withIndex("by_project", (q) => q.eq("projectId", args.projectId))
      .unique();
    if (!intake) throw new ConvexError("Fill in the intake first.");
    const st = await loadStandardText(ctx);
    for (const kind of GENERATED_KINDS) {
      await generateOne(ctx, args.projectId, kind, intake, st);
    }
    await ctx.db.patch(project._id, { updatedAt: Date.now() });
    return null;
  },
});

export const regenerate = mutation({
  args: {
    projectId: v.id("projects"),
    kind: v.union(
      v.literal("description"),
      v.literal("featureList"),
      v.literal("prdAddendum"),
      v.literal("dispatch"),
      v.literal("prdChecklist"),
    ),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const project = await requireOwnedProject(ctx, args.projectId);
    const intake = await ctx.db
      .query("intake")
      .withIndex("by_project", (q) => q.eq("projectId", args.projectId))
      .unique();
    if (!intake) throw new ConvexError("Fill in the intake first.");
    const st = await loadStandardText(ctx);
    await generateOne(ctx, args.projectId, args.kind, intake, st);
    await ctx.db.patch(project._id, { updatedAt: Date.now() });
    return null;
  },
});

/** Latest version of each document kind for the Documents tab. */
export const list = query({
  args: { projectId: v.id("projects") },
  returns: v.array(DocumentRow),
  handler: async (ctx, args) => {
    const operator = await requireOperator(ctx);
    const project = await ctx.db.get(args.projectId);
    if (!project || project.userId !== operator._id) return [];
    const rows = await ctx.db
      .query("documents")
      .withIndex("by_project", (q) => q.eq("projectId", args.projectId))
      .collect();
    const latest = new Map<string, Doc<"documents">>();
    for (const row of rows) {
      const cur = latest.get(row.kind);
      if (!cur || row.version > cur.version) latest.set(row.kind, row);
    }
    const order = [...GENERATED_KINDS, "prd"];
    return [...latest.values()]
      .sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind))
      .map((d) => ({
        _id: d._id,
        _creationTime: d._creationTime,
        projectId: d.projectId,
        kind: d.kind,
        version: d.version,
        content: d.content,
        standardTextVersions: d.standardTextVersions,
        generatedAt: d.generatedAt,
      }));
  },
});

export const get = query({
  args: { projectId: v.id("projects"), kind: kindValidator },
  returns: v.union(DocumentRow, v.null()),
  handler: async (ctx, args) => {
    const operator = await requireOperator(ctx);
    const project = await ctx.db.get(args.projectId);
    if (!project || project.userId !== operator._id) return null;
    const row = await latestVersion(ctx, args.projectId, args.kind);
    if (!row) return null;
    return {
      _id: row._id,
      _creationTime: row._creationTime,
      projectId: row.projectId,
      kind: row.kind,
      version: row.version,
      content: row.content,
      standardTextVersions: row.standardTextVersions,
      generatedAt: row.generatedAt,
    };
  },
});

/** Store a pasted PRD as a versioned `prd` document. */
export const savePrd = mutation({
  args: { projectId: v.id("projects"), content: v.string() },
  returns: v.object({ version: v.number() }),
  handler: async (ctx, args) => {
    const project = await requireOwnedProject(ctx, args.projectId);
    if (args.content.trim() === "") {
      throw new ConvexError("Paste the PRD before saving.");
    }
    const prev = await latestVersion(ctx, args.projectId, "prd");
    const version = (prev?.version ?? 0) + 1;
    await ctx.db.insert("documents", {
      projectId: args.projectId,
      kind: "prd",
      version,
      content: args.content,
      standardTextVersions: {},
      generatedAt: Date.now(),
    });
    await ctx.db.patch(project._id, { updatedAt: Date.now() });
    return { version };
  },
});
