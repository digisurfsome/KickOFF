// components/kickoff/lib/prdCheck.test.ts — fixture PRDs through the checker.
import { describe, expect, test } from "vitest";
import { runPrdCheck, summariseCheck } from "./prdCheck";
import { SEED_BLOCKS } from "@/convex/lib/seedContent";

const DISALLOW = SEED_BLOCKS.prdDisallowList;

const CLEAN_PRD = `# My App

The repo already exists. New code only under app/(app)/dashboard/page.tsx,
components/kickoff/Widget.tsx, and convex/widgets.ts. Additive edits to
convex/schema.ts.

Acceptance: tsc passes with zero errors.
Acceptance: every function calls requireOperator.
`;

describe("runPrdCheck — acceptance criteria markers", () => {
  test("verbatim ACs pass; missing ACs fail with a red item", () => {
    const items = runPrdCheck(CLEAN_PRD, {
      acceptanceCriteria: [
        "tsc passes with zero errors.",
        "the app ships a PWA manifest",
      ],
      disallowListBlock: DISALLOW,
    });
    const acItems = items.filter((i) => i.id.startsWith("ac-"));
    expect(acItems[0].status).toBe("pass");
    expect(acItems[1].status).toBe("fail");
    expect(acItems[1].label).toContain("AC missing");
  });

  test("no ACs at all is a warning", () => {
    const items = runPrdCheck(CLEAN_PRD, {
      acceptanceCriteria: [],
      disallowListBlock: DISALLOW,
    });
    expect(items.find((i) => i.id === "ac-none")?.status).toBe("warn");
  });
});

describe("runPrdCheck — disallowed references (data-driven)", () => {
  test("a PRD containing OPENROUTER_API_KEY fails with a red item naming the match", () => {
    const items = runPrdCheck(`${CLEAN_PRD}\nSet OPENROUTER_API_KEY in env.`, {
      acceptanceCriteria: [],
      disallowListBlock: DISALLOW,
    });
    const hit = items.find((i) => i.label.includes("OPENROUTER_API_KEY"));
    expect(hit?.status).toBe("fail");
  });

  test("a PRD containing create-next-app fails", () => {
    const items = runPrdCheck(`${CLEAN_PRD}\nRun npx create-next-app first.`, {
      acceptanceCriteria: [],
      disallowListBlock: DISALLOW,
    });
    const hit = items.find((i) => i.label.includes("create-next-app"));
    expect(hit?.status).toBe("fail");
  });

  test("warn-prefixed entries surface as warnings, not failures", () => {
    const items = runPrdCheck(`${CLEAN_PRD}\nUses ctx.auth.getUserIdentity() directly.`, {
      acceptanceCriteria: [],
      disallowListBlock: DISALLOW,
    });
    const hit = items.find((i) => i.label.includes("getUserIdentity("));
    expect(hit?.status).toBe("warn");
  });

  test("adding an entry in Settings changes the next check with no code change", () => {
    const withExtra = `${DISALLOW}\nsome-banned-lib | Newly banned`;
    const clean = runPrdCheck(CLEAN_PRD, {
      acceptanceCriteria: [],
      disallowListBlock: withExtra,
    });
    expect(clean.find((i) => i.label.includes("some-banned-lib"))?.status).toBe("pass");
    const dirty = runPrdCheck(`${CLEAN_PRD}\nimport some-banned-lib`, {
      acceptanceCriteria: [],
      disallowListBlock: withExtra,
    });
    const hit = dirty.find((i) => i.label === "Found some-banned-lib");
    expect(hit?.status).toBe("fail");
    expect(hit?.detail).toBe("Newly banned");
  });

  test("a clean PRD passes every disallow entry", () => {
    const items = runPrdCheck(CLEAN_PRD, {
      acceptanceCriteria: [],
      disallowListBlock: DISALLOW,
    });
    const disallowItems = items.filter((i) => i.id.startsWith("disallow-"));
    expect(disallowItems.length).toBeGreaterThan(5);
    expect(disallowItems.every((i) => i.status === "pass")).toBe(true);
  });
});

describe("runPrdCheck — touch-list paths", () => {
  test("references to do-not-touch files fail", () => {
    const items = runPrdCheck(`${CLEAN_PRD}\nEdit convex/authGate.ts to allow signup.`, {
      acceptanceCriteria: [],
      disallowListBlock: DISALLOW,
    });
    const hit = items.find((i) => i.id === "touch-do-not-touch");
    expect(hit?.status).toBe("fail");
    expect(hit?.label).toContain("authGate.ts");
  });

  test("paths outside the touch list warn", () => {
    const items = runPrdCheck(`${CLEAN_PRD}\nAdd lib/newHelper.ts for utils.`, {
      acceptanceCriteria: [],
      disallowListBlock: DISALLOW,
    });
    const hit = items.find((i) => i.id === "touch-outside");
    expect(hit?.status).toBe("warn");
    expect(hit?.label).toContain("lib/newHelper.ts");
  });

  test("a clean PRD passes both touch-list checks", () => {
    const items = runPrdCheck(CLEAN_PRD, {
      acceptanceCriteria: [],
      disallowListBlock: DISALLOW,
    });
    expect(items.find((i) => i.id === "touch-do-not-touch")?.status).toBe("pass");
    expect(items.find((i) => i.id === "touch-outside")?.status).toBe("pass");
  });
});

describe("summariseCheck", () => {
  test("counts by status", () => {
    const items = runPrdCheck(CLEAN_PRD, {
      acceptanceCriteria: ["tsc passes with zero errors."],
      disallowListBlock: DISALLOW,
    });
    const summary = summariseCheck(items);
    expect(summary.fails).toBe(0);
    expect(summary.passes).toBeGreaterThan(5);
  });
});
