// convex/standardText.test.ts
import { convexTest } from "convex-test";
import { expect, test } from "vitest";
import schema from "./schema";
import { api, internal } from "./_generated/api";
import { BLOCK_KEYS, SEED_BLOCKS } from "./lib/seedContent";

const modules = import.meta.glob("./**/*.ts");

async function withOperator(t: ReturnType<typeof convexTest>) {
  const userId = await t.run((ctx) =>
    ctx.db.insert("users", {
      email: "op@x.com",
      role: "operator",
      status: "active",
    }),
  );
  return t.withIdentity({ subject: userId });
}

test("seed inserts all eleven blocks and is idempotent", async () => {
  const t = convexTest(schema, modules);
  const first = await t.mutation(internal.standardText.seed, {});
  expect(first).toEqual({ seeded: 11, skipped: 0 });

  const second = await t.mutation(internal.standardText.seed, {});
  expect(second).toEqual({ seeded: 0, skipped: 11 });

  const asOp = await withOperator(t);
  const rows = await asOp.query(api.standardText.list, {});
  expect(rows.map((r) => r.key)).toEqual(BLOCK_KEYS);
  expect(rows.every((r) => r.version === 1)).toBe(true);
});

test("buildContext seed opens with the hard-override preamble naming every forbidden drift", () => {
  const preamble = SEED_BLOCKS.buildContext.slice(0, 900);
  expect(preamble.startsWith("HARD OVERRIDES")).toBe(true);
  for (const needle of [
    "create-next-app",
    "@openrouter/ai-sdk-provider",
    "OPENROUTER_API_KEY",
    "@anthropic-ai/sdk",
    "NEVER scaffold",
    "ALREADY EXISTS",
  ]) {
    expect(preamble).toContain(needle);
  }
  // The "ai" package ban is named too.
  expect(SEED_BLOCKS.buildContext).toContain("NO AI SDK");
});

test("templateRepo seeds to martincrumlish/aic26codebase", () => {
  expect(SEED_BLOCKS.templateRepo).toBe("martincrumlish/aic26codebase");
});

test("update increments version and only affects the targeted block", async () => {
  const t = convexTest(schema, modules);
  await t.mutation(internal.standardText.seed, {});
  const asOp = await withOperator(t);

  const r1 = await asOp.mutation(api.standardText.update, {
    key: "conventions",
    content: "New conventions.",
  });
  expect(r1.version).toBe(2);
  const r2 = await asOp.mutation(api.standardText.update, {
    key: "conventions",
    content: "Newer conventions.",
  });
  expect(r2.version).toBe(3);

  const conv = await asOp.query(api.standardText.get, { key: "conventions" });
  expect(conv?.content).toBe("Newer conventions.");
  expect(conv?.version).toBe(3);
  const other = await asOp.query(api.standardText.get, { key: "buildContext" });
  expect(other?.version).toBe(1);
});

test("update on an unknown key throws", async () => {
  const t = convexTest(schema, modules);
  await t.mutation(internal.standardText.seed, {});
  const asOp = await withOperator(t);
  await expect(
    asOp.mutation(api.standardText.update, { key: "nope", content: "x" }),
  ).rejects.toThrow(/Unknown Standard Text block/);
});

test("list/get/update reject non-operators and signed-out callers", async () => {
  const t = convexTest(schema, modules);
  await t.mutation(internal.standardText.seed, {});

  await expect(t.query(api.standardText.list, {})).rejects.toThrow(/Not signed in/);

  const creatorId = await t.run((ctx) =>
    ctx.db.insert("users", { email: "c@x.com", role: "creator", status: "active" }),
  );
  const asCreator = t.withIdentity({ subject: creatorId });
  await expect(asCreator.query(api.standardText.list, {})).rejects.toThrow(
    /Operator role required/,
  );
  await expect(
    asCreator.mutation(api.standardText.update, { key: "conventions", content: "x" }),
  ).rejects.toThrow(/Operator role required/);
});
