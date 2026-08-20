// convex/operatorSettings.ts — per-operator defaults used to pre-fill intakes.
import { mutation, query } from "./_generated/server";
import { v } from "convex/values";
import { requireOperator } from "./access";

const templateValidator = v.union(v.literal("hub-internal"), v.literal("public"));

export const get = query({
  args: {},
  returns: v.object({
    defaultEmail: v.optional(v.string()),
    defaultBuildModel: v.optional(v.string()),
    defaultTemplate: v.optional(templateValidator),
  }),
  handler: async (ctx) => {
    const operator = await requireOperator(ctx);
    const row = await ctx.db
      .query("operatorSettings")
      .withIndex("by_user", (q) => q.eq("userId", operator._id))
      .unique();
    return {
      defaultEmail: row?.defaultEmail ?? operator.email,
      defaultBuildModel: row?.defaultBuildModel ?? "Fable 5",
      defaultTemplate: row?.defaultTemplate ?? "hub-internal",
    };
  },
});

export const upsert = mutation({
  args: {
    defaultEmail: v.optional(v.string()),
    defaultBuildModel: v.optional(v.string()),
    defaultTemplate: v.optional(templateValidator),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const operator = await requireOperator(ctx);
    const existing = await ctx.db
      .query("operatorSettings")
      .withIndex("by_user", (q) => q.eq("userId", operator._id))
      .unique();
    if (existing) {
      await ctx.db.patch(existing._id, args);
    } else {
      await ctx.db.insert("operatorSettings", { userId: operator._id, ...args });
    }
    return null;
  },
});
