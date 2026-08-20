// convex/projectNotes.test.ts
import { convexTest } from "convex-test";
import { expect, test } from "vitest";
import schema from "./schema";
import { api } from "./_generated/api";

const modules = import.meta.glob("./**/*.ts");

async function setup() {
  const t = convexTest(schema, modules);
  const userId = await t.run((ctx) =>
    ctx.db.insert("users", { email: "op@x.com", role: "operator", status: "active" }),
  );
  const asOp = t.withIdentity({ subject: userId });
  const { projectId } = await asOp.mutation(api.projects.create, {
    name: "App",
    slug: "app",
    template: "hub-internal",
  });
  return { t, asOp, projectId };
}

test("add + list returns notes newest first", async () => {
  const { asOp, projectId } = await setup();
  await asOp.mutation(api.projectNotes.add, { projectId, body: "first" });
  await new Promise((r) => setTimeout(r, 2));
  await asOp.mutation(api.projectNotes.add, { projectId, body: "second" });
  const notes = await asOp.query(api.projectNotes.list, { projectId });
  expect(notes.map((n) => n.body)).toEqual(["second", "first"]);
});

test("empty notes are rejected; remove deletes", async () => {
  const { asOp, projectId } = await setup();
  await expect(
    asOp.mutation(api.projectNotes.add, { projectId, body: "  " }),
  ).rejects.toThrow(/Write a note/);
  const noteId = await asOp.mutation(api.projectNotes.add, { projectId, body: "x" });
  await asOp.mutation(api.projectNotes.remove, { noteId });
  const notes = await asOp.query(api.projectNotes.list, { projectId });
  expect(notes).toHaveLength(0);
});

test("notes functions reject signed-out callers", async () => {
  const { t, projectId } = await setup();
  await expect(t.query(api.projectNotes.list, { projectId })).rejects.toThrow(
    /Not signed in/,
  );
  await expect(
    t.mutation(api.projectNotes.add, { projectId, body: "x" }),
  ).rejects.toThrow(/Not signed in/);
});
