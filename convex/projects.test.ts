// convex/projects.test.ts
import { convexTest } from "convex-test";
import { describe, expect, test } from "vitest";
import schema from "./schema";
import { api, internal } from "./_generated/api";
import { isValidSlug, isValidRepoUrl, slugify } from "./lib/validation";
import { linesToRows } from "./projects";

const modules = import.meta.glob("./**/*.ts");

async function operatorSession() {
  const t = convexTest(schema, modules);
  const userId = await t.run((ctx) =>
    ctx.db.insert("users", {
      email: "op@x.com",
      role: "operator",
      status: "active",
    }),
  );
  return { t, asOp: t.withIdentity({ subject: userId }), userId };
}

describe("slug validation helpers", () => {
  test("isValidSlug accepts [a-z0-9-] only", () => {
    expect(isValidSlug("kickoff")).toBe(true);
    expect(isValidSlug("my-app-2")).toBe(true);
    expect(isValidSlug("My-App")).toBe(false);
    expect(isValidSlug("app_1")).toBe(false);
    expect(isValidSlug("app one")).toBe(false);
    expect(isValidSlug("")).toBe(false);
  });

  test("isValidRepoUrl requires https://github.com/owner/repo", () => {
    expect(isValidRepoUrl("https://github.com/digisurfsome/KickOFF")).toBe(true);
    expect(isValidRepoUrl("https://github.com/a/b/")).toBe(true);
    expect(isValidRepoUrl("http://github.com/a/b")).toBe(false);
    expect(isValidRepoUrl("https://gitlab.com/a/b")).toBe(false);
    expect(isValidRepoUrl("https://github.com/only-owner")).toBe(false);
  });

  test("slugify derives a clean slug from an app name", () => {
    expect(slugify("My Cool App")).toBe("my-cool-app");
    expect(slugify("  Weird__Name!! 2 ")).toBe("weird-name-2");
  });

  test("linesToRows splits a defaults block into rows, skipping comments", () => {
    expect(linesToRows("a\n# skip\n\n b ")).toEqual([{ text: "a" }, { text: "b" }]);
  });
});

describe("projects.create", () => {
  test("creates a project plus a pre-filled intake draft", async () => {
    const { t, asOp } = await operatorSession();
    await t.mutation(internal.standardText.seed, {});
    const { projectId } = await asOp.mutation(api.projects.create, {
      name: "Kickoff",
      slug: "kickoff",
      template: "hub-internal",
    });
    const project = await asOp.query(api.projects.get, { projectId });
    expect(project?.status).toBe("active");
    expect(project?.currentStep).toBe(0);
    expect(project?.aiProvider).toBe("subscription-worker");

    const intake = await asOp.query(api.intake.get, { projectId });
    expect(intake?.isDraft).toBe(true);
    expect(intake?.buildModel).toBe("Fable 5");
    expect(intake?.repoName).toBe("kickoff");
    // Pre-filled from the Standard Text defaults blocks.
    expect(intake!.outOfScopeItems.length).toBeGreaterThan(3);
    expect(intake!.acceptanceCriteria.length).toBeGreaterThan(3);
  });

  test("rejects invalid and duplicate slugs", async () => {
    const { asOp } = await operatorSession();
    await expect(
      asOp.mutation(api.projects.create, { name: "X", slug: "Bad Slug", template: "public" }),
    ).rejects.toThrow(/a-z, 0-9/);
    await asOp.mutation(api.projects.create, { name: "X", slug: "x", template: "public" });
    await expect(
      asOp.mutation(api.projects.create, { name: "Y", slug: "x", template: "public" }),
    ).rejects.toThrow(/already in use/);
  });

  test("rejects non-operator callers", async () => {
    const { t } = await operatorSession();
    await expect(
      t.mutation(api.projects.create, { name: "X", slug: "x", template: "public" }),
    ).rejects.toThrow(/Not signed in/);
  });
});

describe("projects.duplicate", () => {
  test("copies intake (incl. later versions), resets progress/docs/repo", async () => {
    const { t, asOp } = await operatorSession();
    const { projectId } = await asOp.mutation(api.projects.create, {
      name: "Source",
      slug: "source",
      template: "hub-internal",
    });
    const intake = (await asOp.query(api.intake.get, { projectId }))!;
    await asOp.mutation(api.intake.upsert, {
      projectId,
      appName: intake.appName,
      slug: intake.slug,
      repoUrl: "https://github.com/o/source",
      template: intake.template,
      aiProvider: intake.aiProvider,
      description: "Source app",
      problemAndGoal: intake.problemAndGoal,
      targetUser: intake.targetUser,
      operatorEmail: intake.operatorEmail,
      repoName: intake.repoName,
      buildModel: intake.buildModel,
      userFlowNarrative: intake.userFlowNarrative,
      coreFeatures: [{ title: "Core", detail: "d" }],
      supportingFeatures: intake.supportingFeatures,
      dataTables: intake.dataTables,
      outOfScopeItems: intake.outOfScopeItems,
      acceptanceCriteria: intake.acceptanceCriteria,
      laterVersions: [{ title: "L", detail: "d", versionTag: "v2" }],
      isDraft: false,
    });
    // Simulate progress + documents on the source.
    await t.run(async (ctx) => {
      await ctx.db.insert("stepProgress", {
        projectId,
        stepIndex: 0,
        completed: true,
        subChecks: [],
      });
      await ctx.db.insert("documents", {
        projectId,
        kind: "description",
        version: 3,
        content: "x",
        standardTextVersions: {},
        generatedAt: Date.now(),
      });
    });

    const { projectId: copyId } = await asOp.mutation(api.projects.duplicate, {
      projectId,
    });
    const copy = (await asOp.query(api.projects.get, { projectId: copyId }))!;
    expect(copy.slug).toBe("source-copy");
    expect(copy.currentStep).toBe(0);
    expect(copy.repoUrl).toBeUndefined();

    const copyIntake = (await asOp.query(api.intake.get, { projectId: copyId }))!;
    expect(copyIntake.coreFeatures).toEqual([{ title: "Core", detail: "d" }]);
    expect(copyIntake.laterVersions).toEqual([
      { title: "L", detail: "d", versionTag: "v2" },
    ]);
    expect(copyIntake.repoUrl).toBeUndefined();
    expect(copyIntake.isDraft).toBe(true);

    const copyRows = await t.run(async (ctx) => ({
      steps: await ctx.db
        .query("stepProgress")
        .withIndex("by_project", (q) => q.eq("projectId", copyId))
        .collect(),
      docs: await ctx.db
        .query("documents")
        .withIndex("by_project", (q) => q.eq("projectId", copyId))
        .collect(),
    }));
    expect(copyRows.steps).toHaveLength(0);
    expect(copyRows.docs).toHaveLength(0);

    // A second duplicate picks the next free slug.
    const { projectId: copy2 } = await asOp.mutation(api.projects.duplicate, {
      projectId,
    });
    expect((await asOp.query(api.projects.get, { projectId: copy2 }))!.slug).toBe(
      "source-copy-2",
    );
  });
});

describe("projects.remove", () => {
  test("cascades all project-owned rows", async () => {
    const { t, asOp, userId } = await operatorSession();
    const { projectId } = await asOp.mutation(api.projects.create, {
      name: "Doomed",
      slug: "doomed",
      template: "public",
    });
    await t.run(async (ctx) => {
      await ctx.db.insert("documents", {
        projectId,
        kind: "prd",
        version: 1,
        content: "x",
        standardTextVersions: {},
        generatedAt: Date.now(),
      });
      await ctx.db.insert("stepProgress", {
        projectId,
        stepIndex: 2,
        completed: false,
        subChecks: [],
      });
      await ctx.db.insert("projectNotes", {
        projectId,
        userId,
        body: "note",
        createdAt: Date.now(),
      });
      await ctx.db.insert("projectLinks", { projectId, updatedAt: Date.now() });
    });

    await asOp.mutation(api.projects.remove, { projectId });

    const leftovers = await t.run(async (ctx) => ({
      project: await ctx.db.get(projectId),
      intake: await ctx.db.query("intake").collect(),
      documents: await ctx.db.query("documents").collect(),
      stepProgress: await ctx.db.query("stepProgress").collect(),
      projectNotes: await ctx.db.query("projectNotes").collect(),
      projectLinks: await ctx.db.query("projectLinks").collect(),
    }));
    expect(leftovers.project).toBeNull();
    expect(leftovers.intake).toHaveLength(0);
    expect(leftovers.documents).toHaveLength(0);
    expect(leftovers.stepProgress).toHaveLength(0);
    expect(leftovers.projectNotes).toHaveLength(0);
    expect(leftovers.projectLinks).toHaveLength(0);
  });
});

describe("projects.list & status", () => {
  test("filters by status via the by_user_status index", async () => {
    const { asOp } = await operatorSession();
    const a = await asOp.mutation(api.projects.create, {
      name: "A",
      slug: "a",
      template: "hub-internal",
    });
    await asOp.mutation(api.projects.create, {
      name: "B",
      slug: "b",
      template: "public",
    });
    await asOp.mutation(api.projects.update, {
      projectId: a.projectId,
      status: "shipped",
    });
    const active = await asOp.query(api.projects.list, { status: "active" });
    expect(active.map((p) => p.slug)).toEqual(["b"]);
    const shipped = await asOp.query(api.projects.list, { status: "shipped" });
    expect(shipped.map((p) => p.slug)).toEqual(["a"]);
    const all = await asOp.query(api.projects.list, {});
    expect(all).toHaveLength(2);
  });
});

describe("intake.upsert", () => {
  test("rejects a slug already used by another project", async () => {
    const { asOp } = await operatorSession();
    await asOp.mutation(api.projects.create, {
      name: "A",
      slug: "a",
      template: "hub-internal",
    });
    const b = await asOp.mutation(api.projects.create, {
      name: "B",
      slug: "b",
      template: "hub-internal",
    });
    const intake = (await asOp.query(api.intake.get, { projectId: b.projectId }))!;
    await expect(
      asOp.mutation(api.intake.upsert, {
        projectId: b.projectId,
        appName: intake.appName,
        slug: "a",
        template: intake.template,
        aiProvider: intake.aiProvider,
        description: "",
        problemAndGoal: "",
        targetUser: "",
        operatorEmail: "op@x.com",
        repoName: "a",
        buildModel: "Fable 5",
        userFlowNarrative: "",
        coreFeatures: [],
        supportingFeatures: [],
        dataTables: [],
        outOfScopeItems: [],
        acceptanceCriteria: [],
        laterVersions: [],
        isDraft: true,
      }),
    ).rejects.toThrow(/already in use/);
  });

  test("rejects malformed repo URLs and accepts valid ones", async () => {
    const { asOp } = await operatorSession();
    const { projectId } = await asOp.mutation(api.projects.create, {
      name: "A",
      slug: "a",
      template: "hub-internal",
    });
    const intake = (await asOp.query(api.intake.get, { projectId }))!;
    const base = {
      projectId,
      appName: intake.appName,
      slug: intake.slug,
      template: intake.template,
      aiProvider: intake.aiProvider,
      description: "",
      problemAndGoal: "",
      targetUser: "",
      operatorEmail: "op@x.com",
      repoName: intake.repoName,
      buildModel: "Fable 5",
      userFlowNarrative: "",
      coreFeatures: [],
      supportingFeatures: [],
      dataTables: [],
      outOfScopeItems: [],
      acceptanceCriteria: [],
      laterVersions: [],
      isDraft: true,
    };
    await expect(
      asOp.mutation(api.intake.upsert, { ...base, repoUrl: "github.com/a/b" }),
    ).rejects.toThrow(/Repo URL/);
    await asOp.mutation(api.intake.upsert, {
      ...base,
      repoUrl: "https://github.com/o/a",
    });
    const project = await asOp.query(api.projects.get, { projectId });
    expect(project?.repoUrl).toBe("https://github.com/o/a");
  });
});

describe("operatorSettings", () => {
  test("get falls back to sensible defaults; upsert persists", async () => {
    const { asOp } = await operatorSession();
    const before = await asOp.query(api.operatorSettings.get, {});
    expect(before.defaultEmail).toBe("op@x.com");
    expect(before.defaultBuildModel).toBe("Fable 5");
    expect(before.defaultTemplate).toBe("hub-internal");

    await asOp.mutation(api.operatorSettings.upsert, {
      defaultEmail: "other@x.com",
      defaultBuildModel: "Opus 5",
      defaultTemplate: "public",
    });
    const after = await asOp.query(api.operatorSettings.get, {});
    expect(after).toEqual({
      defaultEmail: "other@x.com",
      defaultBuildModel: "Opus 5",
      defaultTemplate: "public",
    });
  });
});

describe("projectLinks", () => {
  test("upsert creates then patches; empty strings clear fields", async () => {
    const { asOp } = await operatorSession();
    const { projectId } = await asOp.mutation(api.projects.create, {
      name: "A",
      slug: "a",
      template: "hub-internal",
    });
    await asOp.mutation(api.projectLinks.upsert, {
      projectId,
      vercelUrl: "https://a.vercel.app",
    });
    let links = await asOp.query(api.projectLinks.get, { projectId });
    expect(links?.vercelUrl).toBe("https://a.vercel.app");

    await asOp.mutation(api.projectLinks.upsert, { projectId, vercelUrl: "" });
    links = await asOp.query(api.projectLinks.get, { projectId });
    expect(links?.vercelUrl).toBeUndefined();
  });
});
