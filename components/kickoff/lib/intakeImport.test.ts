// components/kickoff/lib/intakeImport.test.ts
import { describe, expect, test } from "vitest";
import { parseIntakeImport, EMPTY_INTAKE, type IntakeFormValues } from "./intakeImport";

describe("parseIntakeImport", () => {
  test("rejects invalid JSON with a clear error", () => {
    const r = parseIntakeImport("{not json", EMPTY_INTAKE);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toMatch(/not valid JSON/i);
  });

  test("rejects non-object payloads", () => {
    const r = parseIntakeImport("[1,2]", EMPTY_INTAKE);
    expect(r.ok).toBe(false);
  });

  test("fills empty fields and reports them as filled", () => {
    const r = parseIntakeImport(
      JSON.stringify({ appName: "Kickoff", slug: "kickoff" }),
      EMPTY_INTAKE,
    );
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.values.appName).toBe("Kickoff");
    expect(r.summary).toEqual([
      { field: "appName", status: "filled" },
      { field: "slug", status: "filled" },
    ]);
  });

  test("reports conflicts when the form already has data", () => {
    const current: IntakeFormValues = { ...EMPTY_INTAKE, appName: "Existing" };
    const r = parseIntakeImport(JSON.stringify({ appName: "New" }), current);
    if (!r.ok) throw new Error("expected ok");
    expect(r.summary).toEqual([{ field: "appName", status: "conflict" }]);
    expect(r.values.appName).toBe("New");
  });

  test("reports blank values as skipped", () => {
    const r = parseIntakeImport(JSON.stringify({ description: "" }), EMPTY_INTAKE);
    if (!r.ok) throw new Error("expected ok");
    expect(r.summary).toEqual([{ field: "description", status: "skipped" }]);
    expect(r.values.description).toBeUndefined();
  });

  test("validates row arrays and surfaces invalid shapes instead of dropping them", () => {
    const r = parseIntakeImport(
      JSON.stringify({
        coreFeatures: [{ title: "A", detail: "d" }],
        laterVersions: [{ title: "L", detail: "d", versionTag: "v9" }],
        mysteryField: 1,
      }),
      EMPTY_INTAKE,
    );
    if (!r.ok) throw new Error("expected ok");
    expect(r.values.coreFeatures).toEqual([{ title: "A", detail: "d" }]);
    expect(r.invalid).toEqual([
      { field: "laterVersions", reason: expect.stringContaining("versionTag") },
    ]);
    expect(r.unknownKeys).toEqual(["mysteryField"]);
  });

  test("accepts plain string arrays for out-of-scope and acceptance rows", () => {
    const r = parseIntakeImport(
      JSON.stringify({ outOfScopeItems: ["No AI", "No billing"] }),
      EMPTY_INTAKE,
    );
    if (!r.ok) throw new Error("expected ok");
    expect(r.values.outOfScopeItems).toEqual([{ text: "No AI" }, { text: "No billing" }]);
  });

  test("template only accepts the two known values", () => {
    const bad = parseIntakeImport(JSON.stringify({ template: "internal" }), EMPTY_INTAKE);
    if (!bad.ok) throw new Error("expected ok");
    expect(bad.invalid[0]?.field).toBe("template");
    const good = parseIntakeImport(JSON.stringify({ template: "public" }), EMPTY_INTAKE);
    if (!good.ok) throw new Error("expected ok");
    expect(good.values.template).toBe("public");
  });
});
