// convex/lib/steps.ts — the eight pipeline steps: titles, instructions,
// default sub-checks, doc copy buttons, and the pure lock logic.

export type StepDef = {
  index: number;
  title: string;
  instructions: string;
  /** Document kinds whose Copy buttons render inline on this step. */
  copyDocs: ("description" | "featureList" | "prdAddendum" | "dispatch" | "prdChecklist")[];
  /** Default sub-checks materialised when the step row is first written. */
  defaultSubChecks: string[];
};

export const STEP_DEFS: StepDef[] = [
  {
    index: 0,
    title: "Create the GitHub repo",
    instructions:
      "Create the app's repo from the boilerplate template. One tap below does it via the GitHub API, or use the manual fallback and paste the URL.",
    copyDocs: [],
    defaultSubChecks: ["Repo created", "URL saved"],
  },
  {
    index: 1,
    title: "Vet the idea",
    instructions:
      "Optional: pressure-test the idea before writing any documents. Leave the toggle off to skip vetting.",
    copyDocs: [],
    defaultSubChecks: [], // "Vetting reviewed" appears when the toggle is on.
  },
  {
    index: 2,
    title: "Fill the intake and generate documents",
    instructions:
      "Complete the intake form, then tap Generate on the Documents tab. Copy the description and feature list when asked for them.",
    copyDocs: ["description", "featureList"],
    defaultSubChecks: [],
  },
  {
    index: 3,
    title: "Create the PRD",
    instructions:
      "Paste the feature list and the PRD Context Addendum into the AI Coder Tools PRD maker and run it.",
    copyDocs: ["prdAddendum"],
    defaultSubChecks: [],
  },
  {
    index: 4,
    title: "Paste the PRD back",
    instructions:
      "Paste the returned PRD into the Paste PRD field on the Documents tab so it is stored and auto-checked.",
    copyDocs: [],
    defaultSubChecks: [],
  },
  {
    index: 5,
    title: "PRD check",
    instructions:
      "Work through the PRD checklist and the auto-check results before dispatching.",
    copyDocs: ["prdChecklist"],
    defaultSubChecks: [
      "Verbatim AC markers present",
      "No disallowed package references",
      "New code confined to the touch list",
      "PRD auto-check reviewed",
    ],
  },
  {
    index: 6,
    title: "Dispatch the build",
    instructions:
      "Copy the dispatch instructions and run them in Claude Code on the build machine.",
    copyDocs: ["dispatch"],
    defaultSubChecks: [],
  },
  {
    index: 7,
    title: "Ship",
    instructions:
      "Deploy, activate, and register the app.",
    copyDocs: [],
    defaultSubChecks: [
      "Pushed to GitHub",
      "Vercel deployment live",
      "Convex prod deployed",
      "Operator activated",
      "Added to the hub",
    ],
  },
];

export const VETTING_SUB_CHECK = "Vetting reviewed";

export type LockContext = {
  repoUrlSaved: boolean;
  step0Done: boolean;
  step6Done: boolean;
};

/** Steps 1–5 are always unlocked; 6 needs a repo URL + step 0; 7 needs 6. */
export function isStepLocked(stepIndex: number, ctx: LockContext): boolean {
  if (stepIndex === 6) return !(ctx.repoUrlSaved && ctx.step0Done);
  if (stepIndex === 7) return !ctx.step6Done;
  return false;
}

export function lockMessage(stepIndex: number): string {
  if (stepIndex === 6) return "Complete step 0 and save a repo URL to unlock.";
  if (stepIndex === 7) return "Complete step 6 (dispatch) to unlock.";
  return "";
}

/** The project's current step: the lowest incomplete step (7 when all done). */
export function computeCurrentStep(completed: boolean[]): number {
  for (let i = 0; i < 8; i++) {
    if (!completed[i]) return i;
  }
  return 7;
}
