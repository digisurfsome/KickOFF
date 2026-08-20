// convex/github.ts — create the app repo from the boilerplate template via the
// GitHub API. Runs in a Convex action so the token never transits the browser.
// Errors are returned as structured results, never thrown to the UI.
import { action, internalQuery } from "./_generated/server";
import { v, ConvexError } from "convex/values";
import { internal } from "./_generated/api";
import { requireOperator } from "./access";

/** Internal: everything the action needs, gated + gathered in one query. */
export const getRepoCreationContext = internalQuery({
  args: { projectId: v.id("projects") },
  returns: v.object({
    userId: v.id("users"),
    slug: v.string(),
    templateRepo: v.string(),
  }),
  handler: async (ctx, args) => {
    const operator = await requireOperator(ctx);
    const project = await ctx.db.get(args.projectId);
    if (!project || project.userId !== operator._id) {
      throw new ConvexError("Project not found.");
    }
    const block = await ctx.db
      .query("standardText")
      .withIndex("by_key", (q) => q.eq("key", "templateRepo"))
      .unique();
    const templateRepo = block?.content.trim() ?? "";
    if (!/^[\w.-]+\/[\w.-]+$/.test(templateRepo)) {
      throw new ConvexError(
        "The templateRepo Standard Text block must be owner/repo. Fix it in Settings.",
      );
    }
    return { userId: operator._id, slug: project.slug, templateRepo };
  },
});

type CreateRepoResult =
  | { status: "created"; repoUrl: string }
  | { status: "name-exists"; message: string }
  | { status: "error"; message: string };

const resultValidator = v.union(
  v.object({
    status: v.literal("created"),
    repoUrl: v.string(),
  }),
  v.object({
    status: v.literal("name-exists"),
    message: v.string(),
  }),
  v.object({
    status: v.literal("error"),
    message: v.string(),
  }),
);

export const createRepoFromTemplate = action({
  args: { projectId: v.id("projects") },
  returns: resultValidator,
  handler: async (ctx, args): Promise<CreateRepoResult> => {
    const { userId, slug, templateRepo } = await ctx.runQuery(
      internal.github.getRepoCreationContext,
      { projectId: args.projectId },
    );
    const token = await ctx.runQuery(internal.githubTokens.getTokenForUser, {
      userId,
    });
    if (!token) {
      return {
        status: "error" as const,
        message: "No GitHub token saved. Add one in Settings first.",
      };
    }

    let response: Response;
    try {
      response = await fetch(
        `https://api.github.com/repos/${templateRepo}/generate`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            Accept: "application/vnd.github+json",
            "User-Agent": "kickoff-app",
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ name: slug, private: true }),
        },
      );
    } catch {
      return {
        status: "error" as const,
        message: "Could not reach GitHub. Try again.",
      };
    }

    if (response.status === 422) {
      return {
        status: "name-exists" as const,
        message: `A repo named "${slug}" already exists on your account.`,
      };
    }
    if (!response.ok) {
      let message = `GitHub returned ${response.status}.`;
      try {
        const body = (await response.json()) as { message?: string };
        if (body.message) message = `GitHub: ${body.message} (${response.status})`;
      } catch {
        // keep the generic message
      }
      console.error("createRepoFromTemplate failed", response.status, message);
      return { status: "error" as const, message };
    }

    const repo = (await response.json()) as { html_url?: string };
    if (!repo.html_url) {
      return {
        status: "error" as const,
        message: "GitHub created the repo but returned no URL.",
      };
    }
    await ctx.runMutation(internal.stepProgress.recordRepoCreated, {
      projectId: args.projectId,
      repoUrl: repo.html_url,
    });
    return { status: "created" as const, repoUrl: repo.html_url };
  },
});
