// convex/lib/templates.test.ts — unit tests for the pure template functions.
import { describe, expect, test } from "vitest";
import {
  DISPATCH_PLACEHOLDER,
  generateDescription,
  generateDispatch,
  generateFeatureList,
  generatePrdAddendum,
  generatePrdChecklist,
  parseDisallowList,
  type IntakeData,
  type StandardTextMap,
} from "./templates";
import { SEED_BLOCKS } from "./seedContent";

const st: StandardTextMap = Object.fromEntries(
  Object.entries(SEED_BLOCKS).map(([key, content]) => [key, { content, version: 1 }]),
);

const intake: IntakeData = {
  appName: "Hub",
  slug: "hub",
  repoUrl: "https://github.com/o/hub",
  template: "hub-internal",
  aiProvider: "subscription-worker",
  description: "a private operator dashboard for a family of personal apps",
  problemAndGoal: "One screen for all apps. Stop juggling bookmarks.",
  targetUser: "Operator only.",
  operatorEmail: "op@x.com",
  repoName: "hub",
  buildModel: "Fable 5",
  userFlowNarrative: "Open dashboard, tap an app card.",
  coreFeatures: [{ title: "App cards", detail: "Grid of cards with status dots" }],
  supportingFeatures: [{ title: "Ping AI", detail: "Round-trip test card" }],
  dataTables: [{ tableName: "apps", fields: "name, slug, url", indexes: "by_slug" }],
  outOfScopeItems: [{ text: "No payments in-app" }],
  acceptanceCriteria: [{ text: "tsc and tests pass" }],
  laterVersions: [{ title: "Job retry", detail: "Re-queue failed jobs", versionTag: "v2" }],
};

describe("generateDescription", () => {
  test("produces exactly two sentences", () => {
    const { content } = generateDescription(intake, st);
    expect(content).toBe(
      "Hub — a private operator dashboard for a family of personal apps. One screen for all apps.",
    );
  });
});

describe("generateFeatureList (doc-05)", () => {
  const { content, standardTextVersions } = generateFeatureList(intake, st);

  test("contains all eleven numbered sections", () => {
    for (let i = 1; i <= 11; i++) {
      expect(content).toMatch(new RegExp(`^## ${i}\\. `, "m"));
    }
  });

  test("pulls buildContext and conventions from the standard text store", () => {
    expect(content).toContain("HARD OVERRIDES");
    expect(content).toContain("TDD. Write the failing test first");
    expect(standardTextVersions).toEqual({ buildContext: 1, conventions: 1 });
  });

  test("renders later versions under Out of scope for v1 — planned", () => {
    expect(content).toMatch(/## 9\. Out of scope for v1 — planned\n\n- \*\*Job retry\*\* \(v2\)/);
  });

  test("renders intake rows", () => {
    expect(content).toContain("**App cards** — Grid of cards with status dots");
    expect(content).toContain("`apps` — fields: name, slug, url; indexes: by_slug");
    expect(content).toContain("- No payments in-app");
    expect(content).toContain("- tsc and tests pass");
  });
});

describe("generatePrdAddendum (doc-06)", () => {
  const { content, standardTextVersions } = generatePrdAddendum(intake, st);

  test("pins template, provider, slug and includes the touch list", () => {
    expect(content).toContain("Template: Hub-Internal");
    expect(content).toContain("AI provider: subscription-worker");
    expect(content).toContain("Slug: `hub`");
    expect(content).toContain("Allowed paths for new app code");
    expect(standardTextVersions).toEqual({ touchList: 1 });
  });

  test("includes out-of-scope, acceptance criteria, and planned items", () => {
    expect(content).toContain("- No payments in-app");
    expect(content).toContain("- tsc and tests pass");
    expect(content).toMatch(/## Out of scope for v1 — planned\n\n- \*\*Job retry\*\*/);
  });
});

describe("generateDispatch (doc-07)", () => {
  test("renders the placeholder when repoUrl is absent", () => {
    const { content } = generateDispatch({ ...intake, repoUrl: undefined }, st);
    expect(content).toBe(DISPATCH_PLACEHOLDER);
  });

  test("fills repo, email, model, env commands, and superpowers instruction", () => {
    const { content, standardTextVersions } = generateDispatch(intake, st);
    expect(content).toContain("https://github.com/o/hub");
    expect(content).toContain("Repo name: hub");
    expect(content).toContain("Operator email: op@x.com");
    expect(content).toContain("Build model: Fable 5");
    expect(content).toContain("npx convex env set OPERATOR_EMAIL op@x.com");
    expect(content).toContain("Using the appropriate Superpowers skills");
    expect(content).toContain("model Fable 5");
    expect(standardTextVersions).toEqual({
      dispatchTemplate: 1,
      envHubInternal: 1,
      superpowersInstruction: 1,
    });
    // No unresolved placeholders remain.
    expect(content).not.toMatch(/\{\{\w+\}\}/);
  });

  test("public template uses the envPublic block", () => {
    const { content, standardTextVersions } = generateDispatch(
      { ...intake, template: "public" },
      st,
    );
    expect(standardTextVersions.envPublic).toBe(1);
    expect(content).toContain("PROVISION_WEBHOOK_SECRET");
    expect(content).not.toContain("OPENROUTER_API_KEY");
  });
});

describe("generatePrdChecklist (doc-00 step 5)", () => {
  const { content, standardTextVersions } = generatePrdChecklist(intake, st);

  test("is a checkable list with AC markers and disallowed references", () => {
    expect(content).toContain("- [ ] AC present verbatim: tsc and tests pass");
    expect(content).toContain("`create-next-app`");
    expect(content).toContain("`OPENROUTER_API_KEY`");
    expect(standardTextVersions).toEqual({ prdDisallowList: 1 });
  });
});

describe("parseDisallowList", () => {
  test("parses literal | message lines with warn: prefix and comments", () => {
    const entries = parseDisallowList(
      "# comment\nfoo | Foo is bad\nwarn:bar | Check bar\nbare-literal\n",
    );
    expect(entries).toEqual([
      { literal: "foo", message: "Foo is bad", warn: false },
      { literal: "bar", message: "Check bar", warn: true },
      { literal: "bare-literal", message: "bare-literal", warn: false },
    ]);
  });

  test("parses the seeded block without losing entries", () => {
    const entries = parseDisallowList(SEED_BLOCKS.prdDisallowList);
    expect(entries.map((e) => e.literal)).toEqual([
      "@openrouter/ai-sdk-provider",
      "openrouter.ai",
      'from "ai"',
      "from 'ai'",
      "@anthropic-ai/sdk",
      "create-next-app",
      "OPENROUTER_API_KEY",
      "AES-GCM",
      "getUserIdentity(",
    ]);
    expect(entries.at(-1)?.warn).toBe(true);
  });
});
