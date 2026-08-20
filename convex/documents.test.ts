// convex/documents.test.ts
import { convexTest } from "convex-test";
import { describe, expect, test } from "vitest";
import schema from "./schema";
import { api, internal } from "./_generated/api";

const modules = import.meta.glob("./**/*.ts");

async function setup() {
  const t = convexTest(schema, modules);
  const userId = await t.run((ctx) =>
    ctx.db.insert("users", { email: "op@x.com", role: "operator", status: "active" }),
  );
  const asOp = t.withIdentity({ subject: userId });
  await t.mutation(internal.standardText.seed, {});
  const { projectId } = await asOp.mutation(api.projects.create, {
    name: "Hub",
    slug: "hub",
    template: "hub-internal",
  });
  return { t, asOp, projectId };
}

describe("documents.generateAll", () => {
  test("writes all five kinds at version 1 with standard text versions recorded", async () => {
    const { asOp, projectId } = await setup();
    await asOp.mutation(api.documents.generateAll, { projectId });
    const docs = await asOp.query(api.documents.list, { projectId });
    expect(docs.map((d) => d.kind)).toEqual([
      "description",
      "featureList",
      "prdAddendum",
      "dispatch",
      "prdChecklist",
    ]);
    expect(docs.every((d) => d.version === 1)).toBe(true);
    const featureList = docs.find((d) => d.kind === "featureList")!;
    expect(featureList.standardTextVersions).toEqual({
      buildContext: 1,
      conventions: 1,
    });
  });

  test("dispatch renders the placeholder without a repo URL", async () => {
    const { asOp, projectId } = await setup();
    await asOp.mutation(api.documents.generateAll, { projectId });
    const dispatch = await asOp.query(api.documents.get, { projectId, kind: "dispatch" });
    expect(dispatch?.content).toMatch(/Save a GitHub repo URL/);
  });
});

describe("documents.regenerate", () => {
  test("increments the version and records the new block versions; old rows untouched", async () => {
    const { t, asOp, projectId } = await setup();
    await asOp.mutation(api.documents.generateAll, { projectId });

    await asOp.mutation(api.standardText.update, {
      key: "conventions",
      content: "Updated conventions text.",
    });
    await asOp.mutation(api.documents.regenerate, { projectId, kind: "featureList" });

    const latest = await asOp.query(api.documents.get, {
      projectId,
      kind: "featureList",
    });
    expect(latest?.version).toBe(2);
    expect(latest?.content).toContain("Updated conventions text.");
    expect(latest?.standardTextVersions.conventions).toBe(2);

    // The v1 row still exists with the old content.
    const all = await t.run((ctx) =>
      ctx.db
        .query("documents")
        .withIndex("by_project_kind", (q) =>
          q.eq("projectId", projectId).eq("kind", "featureList"),
        )
        .collect(),
    );
    expect(all).toHaveLength(2);
    const v1 = all.find((d) => d.version === 1)!;
    expect(v1.content).not.toContain("Updated conventions text.");
    expect(v1.standardTextVersions.conventions).toBe(1);
  });
});

describe("documents.savePrd", () => {
  test("stores versioned prd documents", async () => {
    const { asOp, projectId } = await setup();
    const r1 = await asOp.mutation(api.documents.savePrd, {
      projectId,
      content: "# PRD v1",
    });
    expect(r1.version).toBe(1);
    const r2 = await asOp.mutation(api.documents.savePrd, {
      projectId,
      content: "# PRD v2",
    });
    expect(r2.version).toBe(2);
    const latest = await asOp.query(api.documents.get, { projectId, kind: "prd" });
    expect(latest?.content).toBe("# PRD v2");
  });

  test("rejects empty pastes", async () => {
    const { asOp, projectId } = await setup();
    await expect(
      asOp.mutation(api.documents.savePrd, { projectId, content: "  " }),
    ).rejects.toThrow(/Paste the PRD/);
  });
});

describe("access control", () => {
  test("all documents functions reject signed-out callers", async () => {
    const { t, projectId } = await setup();
    await expect(t.mutation(api.documents.generateAll, { projectId })).rejects.toThrow(
      /Not signed in/,
    );
    await expect(t.query(api.documents.list, { projectId })).rejects.toThrow(
      /Not signed in/,
    );
    await expect(
      t.mutation(api.documents.savePrd, { projectId, content: "x" }),
    ).rejects.toThrow(/Not signed in/);
  });
});
