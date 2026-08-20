// convex/standardText.ts — the editable Standard Text store.
// Eleven blocks seeded from convex/lib/seedContent.ts; editing a block bumps
// its version. Documents record the versions they were generated with.
import { internalMutation, mutation, query } from "./_generated/server";
import { v, ConvexError } from "convex/values";
import { requireOperator } from "./access";
import { SEED_BLOCKS, BLOCK_KEYS } from "./lib/seedContent";

const BlockRow = v.object({
  _id: v.id("standardText"),
  key: v.string(),
  content: v.string(),
  version: v.number(),
  updatedAt: v.number(),
});

// Idempotent seed, run from the CLI: `npx convex run standardText:seed`.
// internalMutation (like seed:bootstrapOperator) — not callable by clients.
export const seed = internalMutation({
  args: {},
  returns: v.object({ seeded: v.number(), skipped: v.number() }),
  handler: async (ctx) => {
    let seeded = 0;
    let skipped = 0;
    for (const key of BLOCK_KEYS) {
      const existing = await ctx.db
        .query("standardText")
        .withIndex("by_key", (q) => q.eq("key", key))
        .unique();
      if (existing) {
        skipped++;
        continue;
      }
      await ctx.db.insert("standardText", {
        key,
        content: SEED_BLOCKS[key],
        version: 1,
        updatedAt: Date.now(),
      });
      seeded++;
    }
    return { seeded, skipped };
  },
});

export const list = query({
  args: {},
  returns: v.array(BlockRow),
  handler: async (ctx) => {
    await requireOperator(ctx);
    const rows = await ctx.db.query("standardText").collect();
    return rows
      .map(({ _id, key, content, version, updatedAt }) => ({
        _id,
        key,
        content,
        version,
        updatedAt,
      }))
      .sort((a, b) => BLOCK_KEYS.indexOf(a.key) - BLOCK_KEYS.indexOf(b.key));
  },
});

export const get = query({
  args: { key: v.string() },
  returns: v.union(BlockRow, v.null()),
  handler: async (ctx, args) => {
    await requireOperator(ctx);
    const row = await ctx.db
      .query("standardText")
      .withIndex("by_key", (q) => q.eq("key", args.key))
      .unique();
    if (!row) return null;
    return {
      _id: row._id,
      key: row.key,
      content: row.content,
      version: row.version,
      updatedAt: row.updatedAt,
    };
  },
});

export const update = mutation({
  args: { key: v.string(), content: v.string() },
  returns: v.object({ version: v.number() }),
  handler: async (ctx, args) => {
    await requireOperator(ctx);
    const row = await ctx.db
      .query("standardText")
      .withIndex("by_key", (q) => q.eq("key", args.key))
      .unique();
    if (!row) throw new ConvexError(`Unknown Standard Text block: ${args.key}`);
    const version = row.version + 1;
    await ctx.db.patch(row._id, {
      content: args.content,
      version,
      updatedAt: Date.now(),
    });
    return { version };
  },
});
