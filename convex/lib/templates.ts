// convex/lib/templates.ts — deterministic document templates.
// Pure functions: intake data + Standard Text blocks in, markdown out.
// No side effects, no AI, fully unit-tested.

export type IntakeData = {
  appName: string;
  slug: string;
  repoUrl?: string;
  template: "hub-internal" | "public";
  aiProvider: string;
  description: string;
  problemAndGoal: string;
  targetUser: string;
  operatorEmail: string;
  repoName: string;
  buildModel: string;
  userFlowNarrative: string;
  coreFeatures: { title: string; detail: string }[];
  supportingFeatures: { title: string; detail: string }[];
  dataTables: { tableName: string; fields: string; indexes: string }[];
  outOfScopeItems: { text: string }[];
  acceptanceCriteria: { text: string }[];
  laterVersions: { title: string; detail: string; versionTag: "v2" | "v3" | "later" }[];
};

export type StandardTextMap = Record<string, { content: string; version: number }>;

export type GeneratedDoc = {
  content: string;
  /** Block key → version used at generation time. */
  standardTextVersions: Record<string, number>;
};

function block(map: StandardTextMap, key: string): string {
  return map[key]?.content ?? "";
}

function usedVersions(map: StandardTextMap, keys: string[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const key of keys) {
    if (map[key]) out[key] = map[key].version;
  }
  return out;
}

function sentence(text: string): string {
  const t = text.trim();
  if (!t) return "";
  return /[.!?]$/.test(t) ? t : `${t}.`;
}

function templateLabel(template: IntakeData["template"]): string {
  return template === "hub-internal" ? "Hub-Internal" : "Public";
}

function fillPlaceholders(tpl: string, vars: Record<string, string>): string {
  return tpl.replace(/\{\{(\w+)\}\}/g, (_, key: string) => vars[key] ?? `{{${key}}}`);
}

// ── Description ──────────────────────────────────────────────────────────────

export function generateDescription(
  intake: IntakeData,
  st: StandardTextMap,
): GeneratedDoc {
  const first = sentence(`${intake.appName} — ${intake.description || "a new app"}`);
  const second = sentence(
    intake.problemAndGoal.split(/(?<=[.!?])\s+/)[0] ||
      `Built for ${intake.targetUser || "the operator"}`,
  );
  return {
    content: `${first} ${second}`,
    standardTextVersions: usedVersions(st, []),
  };
}

// ── Feature List (doc-05, eleven sections) ───────────────────────────────────

function featureLines(rows: { title: string; detail: string }[]): string {
  if (rows.length === 0) return "_None._";
  return rows
    .map((r) => `- **${r.title.trim() || "Untitled"}** — ${r.detail.trim()}`)
    .join("\n");
}

function textLines(rows: { text: string }[]): string {
  if (rows.length === 0) return "_None._";
  return rows.map((r) => `- ${r.text.trim()}`).join("\n");
}

function laterVersionLines(
  rows: IntakeData["laterVersions"],
): string {
  if (rows.length === 0) return "_None planned._";
  return rows
    .map((r) => `- **${r.title.trim() || "Untitled"}** (${r.versionTag}) — ${r.detail.trim()}`)
    .join("\n");
}

export function generateFeatureList(
  intake: IntakeData,
  st: StandardTextMap,
): GeneratedDoc {
  const dataTableLines =
    intake.dataTables.length === 0
      ? "_None._"
      : intake.dataTables
          .map(
            (t) =>
              `- \`${t.tableName.trim() || "table"}\` — fields: ${t.fields.trim() || "—"}; indexes: ${t.indexes.trim() || "—"}`,
          )
          .join("\n");

  const content = `# Feature List — ${intake.appName} (doc-05)

## 1. App overview

${sentence(`${intake.appName} — ${intake.description || "a new app"}`)}

- Template: ${templateLabel(intake.template)}
- AI provider: ${intake.aiProvider || "none"}
- Slug / repo name: \`${intake.slug}\`
- Build model: ${intake.buildModel}

## 2. Problem and goal

${intake.problemAndGoal.trim() || "_Not specified._"}

## 3. Target user

${intake.targetUser.trim() || "_Not specified._"}

## 4. Core features

${featureLines(intake.coreFeatures)}

## 5. Supporting features

${featureLines(intake.supportingFeatures)}

## 6. Data tables

${dataTableLines}

## 7. User flow narrative

${intake.userFlowNarrative.trim() || "_Not specified._"}

## 8. Out of scope (v1)

${textLines(intake.outOfScopeItems)}

## 9. Out of scope for v1 — planned

${laterVersionLines(intake.laterVersions)}

## 10. Acceptance criteria

${textLines(intake.acceptanceCriteria)}

## 11. Build context and conventions

${block(st, "buildContext")}

### Conventions

${block(st, "conventions")}
`;
  return {
    content,
    standardTextVersions: usedVersions(st, ["buildContext", "conventions"]),
  };
}

// ── PRD Context Addendum (doc-06) ────────────────────────────────────────────

export function generatePrdAddendum(
  intake: IntakeData,
  st: StandardTextMap,
): GeneratedDoc {
  const content = `# PRD Context Addendum — ${intake.appName} (doc-06)

Append this block to the PRD before the build. It pins the platform decisions
the generator must respect.

- Template: ${templateLabel(intake.template)}
- AI provider: ${intake.aiProvider || "none"}
- Slug: \`${intake.slug}\`
- Repo name: \`${intake.repoName}\`
- Build model: ${intake.buildModel}
- Operator email: ${intake.operatorEmail || "_not set_"}

## Touch list

${block(st, "touchList")}

## Out of scope (v1)

${textLines(intake.outOfScopeItems)}

## Out of scope for v1 — planned

${laterVersionLines(intake.laterVersions)}

## Acceptance criteria

${textLines(intake.acceptanceCriteria)}
`;
  return {
    content,
    standardTextVersions: usedVersions(st, ["touchList"]),
  };
}

// ── Dispatch Instructions (doc-07) ───────────────────────────────────────────

export const DISPATCH_PLACEHOLDER =
  "Save a GitHub repo URL on this project to generate the dispatch instructions.";

export function generateDispatch(
  intake: IntakeData,
  st: StandardTextMap,
): GeneratedDoc {
  if (!intake.repoUrl) {
    return {
      content: DISPATCH_PLACEHOLDER,
      standardTextVersions: usedVersions(st, []),
    };
  }

  const envKey = intake.template === "hub-internal" ? "envHubInternal" : "envPublic";
  const domain = `${intake.slug}.vercel.app`;
  const vars = {
    appName: intake.appName,
    repoUrl: intake.repoUrl,
    repoName: intake.repoName,
    operatorEmail: intake.operatorEmail,
    buildModel: intake.buildModel,
    template: templateLabel(intake.template),
    domain,
  };
  const envCommands = fillPlaceholders(block(st, envKey), vars);
  const superpowersInstruction = fillPlaceholders(
    block(st, "superpowersInstruction"),
    vars,
  );
  const content = fillPlaceholders(block(st, "dispatchTemplate"), {
    ...vars,
    envCommands,
    superpowersInstruction,
  });
  return {
    content,
    standardTextVersions: usedVersions(st, [
      "dispatchTemplate",
      envKey,
      "superpowersInstruction",
    ]),
  };
}

// ── PRD checklist (doc-00 Step-5 format) ─────────────────────────────────────

/** Parse the prdDisallowList block: `[warn:]literal | message` per line. */
export function parseDisallowList(
  content: string,
): { literal: string; message: string; warn: boolean }[] {
  return content
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !l.startsWith("#"))
    .map((line) => {
      const warn = line.startsWith("warn:");
      const body = warn ? line.slice(5) : line;
      const sep = body.indexOf(" | ");
      if (sep === -1) return { literal: body.trim(), message: body.trim(), warn };
      return {
        literal: body.slice(0, sep).trim(),
        message: body.slice(sep + 3).trim(),
        warn,
      };
    })
    .filter((e) => e.literal.length > 0);
}

export function generatePrdChecklist(
  intake: IntakeData,
  st: StandardTextMap,
): GeneratedDoc {
  const disallow = parseDisallowList(block(st, "prdDisallowList"));
  const acItems = intake.acceptanceCriteria
    .filter((a) => a.text.trim())
    .map((a) => `- [ ] AC present verbatim: ${a.text.trim()}`)
    .join("\n");
  const disallowItems = disallow
    .map((d) => `- [ ] No ${d.warn ? "unreviewed " : ""}reference to \`${d.literal}\` (${d.message})`)
    .join("\n");

  const content = `# PRD check — ${intake.appName} (doc-00, step 5)

Work through every item before dispatching the build.

## Structure

- [ ] PRD names the app "${intake.appName}" and slug \`${intake.slug}\`
- [ ] Template pinned: ${templateLabel(intake.template)} (AI provider: ${intake.aiProvider || "none"})
- [ ] "Repo already exists" language present — never scaffold, never create-next-app
- [ ] New code confined to the touch list (app/(app)/**, components/**, convex/**, plus the single export route)
- [ ] Build order milestones end with typecheck + tests

## Acceptance criteria markers

${acItems || "- [ ] Intake has no acceptance criteria yet — add them before the PRD check"}

## Disallowed references

${disallowItems || "- [ ] prdDisallowList block is empty — reseed or edit it in Settings"}
`;
  return {
    content,
    standardTextVersions: usedVersions(st, ["prdDisallowList"]),
  };
}

// ── All five ─────────────────────────────────────────────────────────────────

export const GENERATED_KINDS = [
  "description",
  "featureList",
  "prdAddendum",
  "dispatch",
  "prdChecklist",
] as const;

export type GeneratedKind = (typeof GENERATED_KINDS)[number];

export const TEMPLATES: Record<
  GeneratedKind,
  (intake: IntakeData, st: StandardTextMap) => GeneratedDoc
> = {
  description: generateDescription,
  featureList: generateFeatureList,
  prdAddendum: generatePrdAddendum,
  dispatch: generateDispatch,
  prdChecklist: generatePrdChecklist,
};
