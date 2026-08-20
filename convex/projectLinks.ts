// convex/projectLinks.ts — the five per-project link fields.
import { mutation, query } from "./_generated/server";
import { v, ConvexError } from "convex/values";
import { requireOperator } from "./access";

const linkFields = {
  repoUrl: v.optional(v.string()),
  vercelUrl: v.optional(v.string()),
  convexDashboardUrl: v.optional(v.string()),
  liveUrl: v.optional(v.string()),
  hubCardUrl: v.optional(v.string()),
};

const LinksRow = v.object({
  _id: v.id("projectLinks"),
  _creationTime: v.number(),
  projectId: v.id("projects"),
  ...linkFields,
  updatedAt: v.number(),
});

export const get = query({
  args: { projectId: v.id("projects") },
  returns: v.union(LinksRow, v.null()),
  handler: async (ctx, args) => {
    const operator = await requireOperator(ctx);
    const project = await ctx.db.get(args.projectId);
    if (!project || project.userId !== operator._id) return null;
    const row = await ctx.db
      .query("projectLinks")
      .withIndex("by_project", (q) => q.eq("projectId", args.projectId))
      .unique();
    return row ?? null;
  },
});

export const upsert = mutation({
  args: { projectId: v.id("projects"), ...linkFields },
  returns: v.null(),
  handler: async (ctx, args) => {
    const operator = await requireOperator(ctx);
    const project = await ctx.db.get(args.projectId);
    if (!project || project.userId !== operator._id) {
      throw new ConvexError("Project not found.");
    }
    const { projectId, ...fields } = args;
    // Normalise empty strings to undefined so unset chips render as "Add".
    const clean = Object.fromEntries(
      Object.entries(fields).map(([k, val]) => [k, val === "" ? undefined : val]),
    );
    const existing = await ctx.db
      .query("projectLinks")
      .withIndex("by_project", (q) => q.eq("projectId", projectId))
      .unique();
    if (existing) {
      await ctx.db.patch(existing._id, { ...clean, updatedAt: Date.now() });
    } else {
      await ctx.db.insert("projectLinks", {
        projectId,
        ...clean,
        updatedAt: Date.now(),
      });
    }
    return null;
  },
});
