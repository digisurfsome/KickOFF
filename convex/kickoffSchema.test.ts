// convex/kickoffSchema.test.ts — Kickoff table validators + indexes.
import { convexTest } from "convex-test";
import { expect, test } from "vitest";
import schema from "./schema";

const modules = import.meta.glob("./**/*.ts");

test("kickoff tables accept valid rows and their indexes resolve", async () => {
  const t = convexTest(schema, modules);

  const ids = await t.run(async (ctx) => {
    const userId = await ctx.db.insert("users", {
      email: "op@x.com",
      role: "operator",
      status: "active",
      createdVia: "seed",
      createdAt: Date.now(),
    });
    const projectId = await ctx.db.insert("projects", {
      userId,
      name: "Kickoff",
      slug: "kickoff",
      template: "hub-internal",
      aiProvider: "none",
      status: "active",
      currentStep: 0,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    });
    const intakeId = await ctx.db.insert("intake", {
      projectId,
      appName: "Kickoff",
      slug: "kickoff",
      template: "hub-internal",
      aiProvider: "none",
      description: "A PRD maker.",
      problemAndGoal: "Turn intake into docs.",
      targetUser: "Operator only.",
      operatorEmail: "op@x.com",
      repoName: "kickoff",
      buildModel: "Fable 5",
      userFlowNarrative: "Fill form, generate docs.",
      coreFeatures: [{ title: "Intake", detail: "Multi-screen form" }],
      supportingFeatures: [],
      dataTables: [{ tableName: "projects", fields: "name", indexes: "by_user" }],
      outOfScopeItems: [{ text: "No AI in v1" }],
      acceptanceCriteria: [{ text: "tsc passes" }],
      laterVersions: [{ title: "AI assist", detail: "Via adapter", versionTag: "v2" }],
      isDraft: true,
      updatedAt: Date.now(),
    });
    const docId = await ctx.db.insert("documents", {
      projectId,
      kind: "featureList",
      version: 1,
      content: "# Feature List",
      standardTextVersions: { buildContext: 1, conventions: 1 },
      generatedAt: Date.now(),
    });
    const stId = await ctx.db.insert("standardText", {
      key: "buildContext",
      content: "…",
      version: 1,
      updatedAt: Date.now(),
    });
    const stepId = await ctx.db.insert("stepProgress", {
      projectId,
      stepIndex: 0,
      completed: false,
      subChecks: [{ label: "Repo created", checked: false }],
    });
    const tokenId = await ctx.db.insert("githubTokens", {
      userId,
      tokenEncrypted: "ghp_secret",
      login: "digisurfsome",
      last4: "cret",
      verifiedAt: Date.now(),
    });
    await ctx.db.insert("projectNotes", {
      projectId,
      userId,
      body: "First note",
      createdAt: Date.now(),
    });
    await ctx.db.insert("projectLinks", { projectId, updatedAt: Date.now() });
    await ctx.db.insert("operatorSettings", {
      userId,
      defaultEmail: "op@x.com",
      defaultBuildModel: "Fable 5",
      defaultTemplate: "hub-internal",
    });
    return { userId, projectId, intakeId, docId, stId, stepId, tokenId };
  });

  const bySlug = await t.run((ctx) =>
    ctx.db.query("projects").withIndex("by_slug", (q) => q.eq("slug", "kickoff")).unique(),
  );
  expect(bySlug?._id).toBe(ids.projectId);

  const byUserStatus = await t.run((ctx) =>
    ctx.db
      .query("projects")
      .withIndex("by_user_status", (q) =>
        q.eq("userId", ids.userId).eq("status", "active"),
      )
      .collect(),
  );
  expect(byUserStatus).toHaveLength(1);

  const intakeRow = await t.run((ctx) =>
    ctx.db.query("intake").withIndex("by_project", (q) => q.eq("projectId", ids.projectId)).unique(),
  );
  expect(intakeRow?._id).toBe(ids.intakeId);

  const docRow = await t.run((ctx) =>
    ctx.db
      .query("documents")
      .withIndex("by_project_kind", (q) =>
        q.eq("projectId", ids.projectId).eq("kind", "featureList"),
      )
      .unique(),
  );
  expect(docRow?._id).toBe(ids.docId);
  expect(docRow?.standardTextVersions.buildContext).toBe(1);

  const stRow = await t.run((ctx) =>
    ctx.db.query("standardText").withIndex("by_key", (q) => q.eq("key", "buildContext")).unique(),
  );
  expect(stRow?._id).toBe(ids.stId);

  const stepRow = await t.run((ctx) =>
    ctx.db
      .query("stepProgress")
      .withIndex("by_project_step", (q) =>
        q.eq("projectId", ids.projectId).eq("stepIndex", 0),
      )
      .unique(),
  );
  expect(stepRow?._id).toBe(ids.stepId);

  const ghRow = await t.run((ctx) =>
    ctx.db.query("githubTokens").withIndex("by_user", (q) => q.eq("userId", ids.userId)).unique(),
  );
  expect(ghRow?._id).toBe(ids.tokenId);
});

test("intake rejects an invalid later-version tag", async () => {
  const t = convexTest(schema, modules);
  await expect(
    t.run(async (ctx) => {
      const userId = await ctx.db.insert("users", { email: "op@x.com" });
      const projectId = await ctx.db.insert("projects", {
        userId,
        name: "X",
        slug: "x",
        template: "hub-internal",
        aiProvider: "none",
        status: "active",
        currentStep: 0,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      });
      await ctx.db.insert("intake", {
        projectId,
        appName: "X",
        slug: "x",
        template: "hub-internal",
        aiProvider: "none",
        description: "",
        problemAndGoal: "",
        targetUser: "",
        operatorEmail: "",
        repoName: "x",
        buildModel: "Fable 5",
        userFlowNarrative: "",
        coreFeatures: [],
        supportingFeatures: [],
        dataTables: [],
        outOfScopeItems: [],
        acceptanceCriteria: [],
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        laterVersions: [{ title: "t", detail: "d", versionTag: "v9" as any }],
        isDraft: true,
        updatedAt: Date.now(),
      });
    }),
  ).rejects.toThrow();
});

test("deleteUserAccount cascades kickoff tables", async () => {
  const t = convexTest(schema, modules);
  const { operatorId, creatorId } = await t.run(async (ctx) => {
    const operatorId = await ctx.db.insert("users", {
      email: "op@x.com",
      role: "operator",
      status: "active",
    });
    const creatorId = await ctx.db.insert("users", {
      email: "c@x.com",
      role: "creator",
      status: "active",
    });
    const projectId = await ctx.db.insert("projects", {
      userId: creatorId,
      name: "Doomed",
      slug: "doomed",
      template: "public",
      aiProvider: "none",
      status: "active",
      currentStep: 2,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    });
    await ctx.db.insert("intake", {
      projectId,
      appName: "Doomed",
      slug: "doomed",
      template: "public",
      aiProvider: "none",
      description: "",
      problemAndGoal: "",
      targetUser: "",
      operatorEmail: "",
      repoName: "doomed",
      buildModel: "Fable 5",
      userFlowNarrative: "",
      coreFeatures: [],
      supportingFeatures: [],
      dataTables: [],
      outOfScopeItems: [],
      acceptanceCriteria: [],
      laterVersions: [],
      isDraft: false,
      updatedAt: Date.now(),
    });
    await ctx.db.insert("documents", {
      projectId,
      kind: "description",
      version: 1,
      content: "x",
      standardTextVersions: {},
      generatedAt: Date.now(),
    });
    await ctx.db.insert("stepProgress", {
      projectId,
      stepIndex: 1,
      completed: false,
      subChecks: [],
    });
    await ctx.db.insert("projectNotes", {
      projectId,
      userId: creatorId,
      body: "n",
      createdAt: Date.now(),
    });
    await ctx.db.insert("projectLinks", { projectId, updatedAt: Date.now() });
    await ctx.db.insert("githubTokens", {
      userId: creatorId,
      tokenEncrypted: "ghp_x",
      login: "x",
      last4: "hp_x",
      verifiedAt: Date.now(),
    });
    await ctx.db.insert("operatorSettings", { userId: creatorId });
    return { operatorId, creatorId };
  });

  const asOperator = t.withIdentity({ subject: operatorId });
  const { api } = await import("./_generated/api");
  await asOperator.mutation(api.operator.deleteUserAccount, { userId: creatorId });

  const leftovers = await t.run(async (ctx) => ({
    projects: await ctx.db.query("projects").collect(),
    intake: await ctx.db.query("intake").collect(),
    documents: await ctx.db.query("documents").collect(),
    stepProgress: await ctx.db.query("stepProgress").collect(),
    projectNotes: await ctx.db.query("projectNotes").collect(),
    projectLinks: await ctx.db.query("projectLinks").collect(),
    githubTokens: await ctx.db.query("githubTokens").collect(),
    operatorSettings: await ctx.db.query("operatorSettings").collect(),
  }));
  for (const rows of Object.values(leftovers)) expect(rows).toHaveLength(0);
});
