// components/kickoff/lib/prdCheck.ts — the mechanical PRD auto-check.
// Pure and synchronous: PRD text + intake ACs + the (data-driven)
// prdDisallowList entries in, pass/fail/warn items out. No AI.

import { parseDisallowList } from "@/convex/lib/templates";

export type PrdCheckStatus = "pass" | "fail" | "warn";

export type PrdCheckItem = {
  id: string;
  label: string;
  status: PrdCheckStatus;
  detail?: string;
};

/** Paths new app code is allowed to live in. */
const ALLOWED_PATH_PREFIXES = [
  "app/(app)/",
  "components/",
  "convex/",
  "app/api/projects/[id]/export/route.ts",
  "app/manifest.ts",
  "public/",
  "middleware", // route matcher additions are additive-allowed
];

/** Files the PRD must never direct edits to. */
const DO_NOT_TOUCH = [
  "authGate.ts",
  "access.ts",
  "auth.ts",
  "email.ts",
  "ai.ts",
  "provisioning.ts",
  "provisionHttp.ts",
  "seed.ts",
];

/** Path-ish tokens in the PRD text (app/, convex/, components/, lib/, pages/, src/). */
function extractPaths(prd: string): string[] {
  const matches = prd.match(/(?:app|convex|components|lib|pages|src)\/[\w\-./()[\]]+/g);
  return [...new Set(matches ?? [])];
}

export function runPrdCheck(
  prd: string,
  options: {
    acceptanceCriteria: string[];
    disallowListBlock: string;
  },
): PrdCheckItem[] {
  const items: PrdCheckItem[] = [];

  // 1. Verbatim AC markers.
  const acs = options.acceptanceCriteria.map((a) => a.trim()).filter(Boolean);
  if (acs.length === 0) {
    items.push({
      id: "ac-none",
      label: "No acceptance criteria in the intake to verify",
      status: "warn",
      detail: "Add acceptance criteria to the intake so the PRD can be checked against them.",
    });
  } else {
    for (const [i, ac] of acs.entries()) {
      const present = prd.includes(ac);
      items.push({
        id: `ac-${i}`,
        label: present ? `AC present verbatim: ${ac}` : `AC missing: ${ac}`,
        status: present ? "pass" : "fail",
        detail: present
          ? undefined
          : "This acceptance criterion does not appear verbatim in the PRD.",
      });
    }
  }

  // 2. Disallowed references (data-driven from the prdDisallowList block).
  const entries = parseDisallowList(options.disallowListBlock);
  if (entries.length === 0) {
    items.push({
      id: "disallow-none",
      label: "prdDisallowList block is empty",
      status: "warn",
      detail: "Edit the prdDisallowList Standard Text block in Settings.",
    });
  }
  for (const [i, entry] of entries.entries()) {
    const found = prd.includes(entry.literal);
    if (!found) {
      items.push({
        id: `disallow-${i}`,
        label: `No reference to ${entry.literal}`,
        status: "pass",
      });
    } else {
      items.push({
        id: `disallow-${i}`,
        label: `Found ${entry.literal}`,
        status: entry.warn ? "warn" : "fail",
        detail: entry.message,
      });
    }
  }

  // 3. Touch-list paths.
  const paths = extractPaths(prd);
  const doNotTouchHits = paths.filter((p) =>
    DO_NOT_TOUCH.some((f) => p.endsWith(`/${f}`) || p === `convex/${f}`),
  );
  // schema.ts and operator.ts allow additive edits; dashboard replacement is expected.
  const additiveAllowed = ["convex/schema.ts", "convex/operator.ts"];
  const outside = paths.filter(
    (p) =>
      !ALLOWED_PATH_PREFIXES.some((prefix) => p.startsWith(prefix)) &&
      !additiveAllowed.includes(p) &&
      !doNotTouchHits.includes(p),
  );
  if (doNotTouchHits.length > 0) {
    items.push({
      id: "touch-do-not-touch",
      label: `PRD references do-not-touch files: ${doNotTouchHits.join(", ")}`,
      status: "fail",
      detail: "These boilerplate files must not be edited. Extend via new files only.",
    });
  } else {
    items.push({
      id: "touch-do-not-touch",
      label: "No do-not-touch files referenced",
      status: "pass",
    });
  }
  if (outside.length > 0) {
    items.push({
      id: "touch-outside",
      label: `Paths outside the touch list: ${outside.join(", ")}`,
      status: "warn",
      detail:
        "New code belongs under app/(app)/**, components/**, convex/**, plus the single export route. Verify these are read-only references.",
    });
  } else {
    items.push({
      id: "touch-outside",
      label: "All referenced paths are on the touch list",
      status: "pass",
    });
  }

  return items;
}

export function summariseCheck(items: PrdCheckItem[]): {
  fails: number;
  warns: number;
  passes: number;
} {
  return {
    fails: items.filter((i) => i.status === "fail").length,
    warns: items.filter((i) => i.status === "warn").length,
    passes: items.filter((i) => i.status === "pass").length,
  };
}
