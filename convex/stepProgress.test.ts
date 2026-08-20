// convex/stepProgress.test.ts
import { convexTest } from "convex-test";
import { describe, expect, test } from "vitest";
import schema from "./schema";
import { api, internal } from "./_generated/api";
import { computeCurrentStep, isStepLocked } from "./lib/steps";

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

describe("lock logic (pure)", () => {
  test("steps 1-5 are never locked", () => {
    const ctx = { repoUrlSaved: false, step0Done: false, step6Done: false };
    for (const i of [0, 1, 2, 3, 4, 5]) {
      expect(isStepLocked(i, ctx)).toBe(false);
    }
  });
  test("step 6 needs repo URL AND step 0", () => {
    expect(isStepLocked(6, { repoUrlSaved: false, step0Done: false, step6Done: false })).toBe(true);
    expect(isStepLocked(6, { repoUrlSaved: true, step0Done: false, step6Done: false })).toBe(true);
    expect(isStepLocked(6, { repoUrlSaved: false, step0Done: true, step6Done: false })).toBe(true);
    expect(isStepLocked(6, { repoUrlSaved: true, step0Done: true, step6Done: false })).toBe(false);
  });
  test("step 7 needs step 6", () => {
    expect(isStepLocked(7, { repoUrlSaved: true, step0Done: true, step6Done: false })).toBe(true);
    expect(isStepLocked(7, { repoUrlSaved: true, step0Done: true, step6Done: true })).toBe(false);
  });
  test("computeCurrentStep returns the lowest incomplete step", () => {
    expect(computeCurrentStep([true, true, false, true, false, false, false, false])).toBe(2);
    expect(computeCurrentStep(Array(8).fill(true))).toBe(7);
    expect(computeCurrentStep(Array(8).fill(false))).toBe(0);
  });
});

describe("stepProgress.list", () => {
  test("returns all eight steps with defaults; step 1 skipped-complete when vetting off", async () => {
    const { asOp, projectId } = await setup();
    const steps = await asOp.query(api.stepProgress.list, { projectId });
    expect(steps).toHaveLength(8);
    expect(steps.map((s) => s.stepIndex)).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
    expect(steps[0].subChecks.map((s) => s.label)).toEqual(["Repo created", "URL saved"]);
    expect(steps[1].completed).toBe(true); // vetting off = skipped
    expect(steps[6].locked).toBe(true);
    expect(steps[7].locked).toBe(true);
  });
});

describe("auto-advance", () => {
  test("ticking the last sub-check completes the step and advances currentStep", async () => {
    const { asOp, projectId } = await setup();
    const r1 = await asOp.mutation(api.stepProgress.tickSubCheck, {
      projectId,
      stepIndex: 0,
      label: "Repo created",
      checked: true,
    });
    expect(r1.stepCompleted).toBe(false);
    const r2 = await asOp.mutation(api.stepProgress.tickSubCheck, {
      projectId,
      stepIndex: 0,
      label: "URL saved",
      checked: true,
    });
    expect(r2.stepCompleted).toBe(true);
    // Step 1 is vetting-off (auto-complete), so the next incomplete step is 2.
    expect(r2.currentStep).toBe(2);
    const project = await asOp.query(api.projects.get, { projectId });
    expect(project?.currentStep).toBe(2);
    const steps = await asOp.query(api.stepProgress.list, { projectId });
    expect(steps[0].completed).toBe(true);
    expect(steps[0].completedAt).not.toBeNull();
  });

  test("completion checkbox on steps without sub-checks advances too", async () => {
    const { asOp, projectId } = await setup();
    const r = await asOp.mutation(api.stepProgress.setCompleted, {
      projectId,
      stepIndex: 2,
      completed: true,
    });
    expect(r.currentStep).toBe(0); // step 0 still open
    const steps = await asOp.query(api.stepProgress.list, { projectId });
    expect(steps[2].completed).toBe(true);
  });
});

describe("locks enforced server-side", () => {
  test("step 6 cannot be completed without repo URL + step 0", async () => {
    const { asOp, projectId } = await setup();
    await expect(
      asOp.mutation(api.stepProgress.setCompleted, {
        projectId,
        stepIndex: 6,
        completed: true,
      }),
    ).rejects.toThrow(/locked/i);
  });

  test("step 6 unlocks after repo URL + step 0; step 7 after step 6", async () => {
    const { asOp, projectId } = await setup();
    await asOp.mutation(api.projects.update, {
      projectId,
      repoUrl: "https://github.com/o/app",
    });
    await asOp.mutation(api.stepProgress.tickSubCheck, {
      projectId,
      stepIndex: 0,
      label: "Repo created",
      checked: true,
    });
    await asOp.mutation(api.stepProgress.tickSubCheck, {
      projectId,
      stepIndex: 0,
      label: "URL saved",
      checked: true,
    });
    // Step 7 still locked until 6 is done.
    await expect(
      asOp.mutation(api.stepProgress.setCompleted, {
        projectId,
        stepIndex: 7,
        completed: true,
      }),
    ).rejects.toThrow(/locked/i);
    await asOp.mutation(api.stepProgress.setCompleted, {
      projectId,
      stepIndex: 6,
      completed: true,
    });
    const steps = await asOp.query(api.stepProgress.list, { projectId });
    expect(steps[7].locked).toBe(false);
  });
});

describe("vet toggle", () => {
  test("enabling vetting reopens step 1 with a Vetting reviewed sub-check", async () => {
    const { asOp, projectId } = await setup();
    await asOp.mutation(api.stepProgress.setVetEnabled, { projectId, enabled: true });
    let steps = await asOp.query(api.stepProgress.list, { projectId });
    expect(steps[1].completed).toBe(false);
    expect(steps[1].subChecks.map((s) => s.label)).toContain("Vetting reviewed");

    const r = await asOp.mutation(api.stepProgress.tickSubCheck, {
      projectId,
      stepIndex: 1,
      label: "Vetting reviewed",
      checked: true,
    });
    expect(r.stepCompleted).toBe(true);

    await asOp.mutation(api.stepProgress.setVetEnabled, { projectId, enabled: false });
    steps = await asOp.query(api.stepProgress.list, { projectId });
    expect(steps[1].completed).toBe(true); // skipped again
    expect(steps[1].vetEnabled).toBe(false);
  });
});

describe("notes and persistence", () => {
  test("setNote persists per step and clears on empty", async () => {
    const { asOp, projectId } = await setup();
    await asOp.mutation(api.stepProgress.setNote, {
      projectId,
      stepIndex: 3,
      note: "Waiting on PRD maker.",
    });
    let steps = await asOp.query(api.stepProgress.list, { projectId });
    expect(steps[3].note).toBe("Waiting on PRD maker.");
    await asOp.mutation(api.stepProgress.setNote, { projectId, stepIndex: 3, note: " " });
    steps = await asOp.query(api.stepProgress.list, { projectId });
    expect(steps[3].note).toBeNull();
  });
});

describe("recordRepoCreated (internal, used by the GitHub action)", () => {
  test("saves the URL everywhere and ticks step 0", async () => {
    const { t, asOp, projectId } = await setup();
    await t.mutation(internal.stepProgress.recordRepoCreated, {
      projectId,
      repoUrl: "https://github.com/o/app",
    });
    const project = await asOp.query(api.projects.get, { projectId });
    expect(project?.repoUrl).toBe("https://github.com/o/app");
    const intake = await asOp.query(api.intake.get, { projectId });
    expect(intake?.repoUrl).toBe("https://github.com/o/app");
    const steps = await asOp.query(api.stepProgress.list, { projectId });
    expect(steps[0].completed).toBe(true);
    expect(steps[0].subChecks.every((s) => s.checked)).toBe(true);
    expect(steps[6].locked).toBe(false);
  });
});
