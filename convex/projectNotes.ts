// convex/projectNotes.ts — timestamped per-project log entries.
import { mutation, query } from "./_generated/server";
import { v, ConvexError } from "convex/values";
import { requireOperator } from "./access";

const NoteRow = v.object({
  _id: v.id("projectNotes"),
  _creationTime: v.number(),
  projectId: v.id("projects"),
  userId: v.id("users"),
  body: v.string(),
  createdAt: v.number(),
});

export const list = query({
  args: { projectId: v.id("projects") },
  returns: v.array(NoteRow),
  handler: async (ctx, args) => {
    const operator = await requireOperator(ctx);
    const project = await ctx.db.get(args.projectId);
    if (!project || project.userId !== operator._id) return [];
    const rows = await ctx.db
      .query("projectNotes")
      .withIndex("by_project", (q) => q.eq("projectId", args.projectId))
      .collect();
    return rows.sort((a, b) => b.createdAt - a.createdAt);
  },
});

export const add = mutation({
  args: { projectId: v.id("projects"), body: v.string() },
  returns: v.id("projectNotes"),
  handler: async (ctx, args) => {
    const operator = await requireOperator(ctx);
    const project = await ctx.db.get(args.projectId);
    if (!project || project.userId !== operator._id) {
      throw new ConvexError("Project not found.");
    }
    const body = args.body.trim();
    if (!body) throw new ConvexError("Write a note first.");
    return await ctx.db.insert("projectNotes", {
      projectId: args.projectId,
      userId: operator._id,
      body,
      createdAt: Date.now(),
    });
  },
});

export const remove = mutation({
  args: { noteId: v.id("projectNotes") },
  returns: v.null(),
  handler: async (ctx, args) => {
    const operator = await requireOperator(ctx);
    const note = await ctx.db.get(args.noteId);
    if (!note) throw new ConvexError("Note not found.");
    const project = await ctx.db.get(note.projectId);
    if (!project || project.userId !== operator._id) {
      throw new ConvexError("Note not found.");
    }
    await ctx.db.delete(args.noteId);
    return null;
  },
});
