// convex/githubTokens.ts — GitHub PAT storage, write-only from the client.
// Mirrors the boilerplate userApiKeys pattern: the raw token is only readable
// through an internal query called from Convex actions; public reads return
// {configured, login, last4} and nothing else.
import {
  action,
  internalMutation,
  internalQuery,
  mutation,
  query,
} from "./_generated/server";
import { v, ConvexError } from "convex/values";
import { internal } from "./_generated/api";
import { requireOperator } from "./access";

export const getStatus = query({
  args: {},
  returns: v.object({
    configured: v.boolean(),
    login: v.union(v.string(), v.null()),
    last4: v.union(v.string(), v.null()),
  }),
  handler: async (ctx) => {
    const operator = await requireOperator(ctx);
    const row = await ctx.db
      .query("githubTokens")
      .withIndex("by_user", (q) => q.eq("userId", operator._id))
      .unique();
    if (!row) return { configured: false, login: null, last4: null };
    return { configured: true, login: row.login, last4: row.last4 };
  },
});

/** Internal-only: the raw token for GitHub API calls from actions. */
export const getTokenForUser = internalQuery({
  args: { userId: v.id("users") },
  returns: v.union(v.string(), v.null()),
  handler: async (ctx, args) => {
    const row = await ctx.db
      .query("githubTokens")
      .withIndex("by_user", (q) => q.eq("userId", args.userId))
      .unique();
    return row?.tokenEncrypted ?? null;
  },
});

/** Internal: operator gate + persist (actions have no db access). */
export const saveVerifiedToken = internalMutation({
  args: { token: v.string(), login: v.string() },
  returns: v.null(),
  handler: async (ctx, args) => {
    const operator = await requireOperator(ctx);
    const existing = await ctx.db
      .query("githubTokens")
      .withIndex("by_user", (q) => q.eq("userId", operator._id))
      .unique();
    const row = {
      userId: operator._id,
      tokenEncrypted: args.token,
      login: args.login,
      last4: args.token.slice(-4),
      verifiedAt: Date.now(),
    };
    if (existing) {
      await ctx.db.patch(existing._id, row);
    } else {
      await ctx.db.insert("githubTokens", row);
    }
    return null;
  },
});

/** Internal: the operator gate for actions (queries have db access). */
export const assertOperator = internalQuery({
  args: {},
  returns: v.id("users"),
  handler: async (ctx) => {
    const operator = await requireOperator(ctx);
    return operator._id;
  },
});

export const verifyAndSave = action({
  args: { token: v.string() },
  returns: v.object({
    configured: v.boolean(),
    login: v.union(v.string(), v.null()),
    last4: v.union(v.string(), v.null()),
    error: v.union(v.string(), v.null()),
  }),
  handler: async (ctx, args) => {
    await ctx.runQuery(internal.githubTokens.assertOperator, {});
    const token = args.token.trim();
    if (!token) {
      return { configured: false, login: null, last4: null, error: "Paste a token first." };
    }
    let response: Response;
    try {
      response = await fetch("https://api.github.com/user", {
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/vnd.github+json",
          "User-Agent": "kickoff-app",
        },
      });
    } catch {
      return {
        configured: false,
        login: null,
        last4: null,
        error: "Could not reach GitHub. Try again.",
      };
    }
    if (!response.ok) {
      return {
        configured: false,
        login: null,
        last4: null,
        error:
          response.status === 401
            ? "GitHub rejected that token (401). Check it and try again."
            : `GitHub returned ${response.status}.`,
      };
    }
    const user = (await response.json()) as { login?: string };
    if (!user.login) {
      return {
        configured: false,
        login: null,
        last4: null,
        error: "GitHub response had no login.",
      };
    }
    await ctx.runMutation(internal.githubTokens.saveVerifiedToken, {
      token,
      login: user.login,
    });
    return {
      configured: true,
      login: user.login,
      last4: token.slice(-4),
      error: null,
    };
  },
});

export const remove = mutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const operator = await requireOperator(ctx);
    const row = await ctx.db
      .query("githubTokens")
      .withIndex("by_user", (q) => q.eq("userId", operator._id))
      .unique();
    if (!row) throw new ConvexError("No GitHub token is saved.");
    await ctx.db.delete(row._id);
    return null;
  },
});
