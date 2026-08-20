// components/kickoff/lib/exportBundle.test.ts
import { describe, expect, test } from "vitest";
import JSZip from "jszip";
import { buildCopyAll, buildExportEntries } from "./exportBundle";

const docs = [
  { kind: "description", version: 1, content: "Two sentences." },
  { kind: "featureList", version: 2, content: "# Feature List" },
  { kind: "prd", version: 3, content: "# The PRD" },
];

describe("buildExportEntries", () => {
  test("one .md per document plus intake.json without row metadata", () => {
    const entries = buildExportEntries(docs, {
      _id: "row1",
      _creationTime: 123,
      projectId: "p1",
      appName: "App",
      slug: "app",
    });
    expect(entries.map((e) => e.name)).toEqual([
      "description-v1.md",
      "featureList-v2.md",
      "prd-v3.md",
      "intake.json",
    ]);
    const intakeJson = JSON.parse(entries.at(-1)!.content);
    expect(intakeJson).toEqual({ appName: "App", slug: "app" });
  });

  test("omits intake.json when there is no intake row", () => {
    const entries = buildExportEntries(docs, null);
    expect(entries.map((e) => e.name)).not.toContain("intake.json");
  });

  test("entries zip and unzip losslessly", async () => {
    const zip = new JSZip();
    for (const e of buildExportEntries(docs, { appName: "App" })) {
      zip.file(e.name, e.content);
    }
    const bytes = await zip.generateAsync({ type: "uint8array" });
    const reopened = await JSZip.loadAsync(bytes);
    expect(Object.keys(reopened.files).sort()).toEqual([
      "description-v1.md",
      "featureList-v2.md",
      "intake.json",
      "prd-v3.md",
    ]);
    expect(await reopened.file("featureList-v2.md")!.async("string")).toBe(
      "# Feature List",
    );
  });
});

describe("buildCopyAll", () => {
  test("concatenates all documents with headings", () => {
    const out = buildCopyAll("My App", docs);
    expect(out).toContain("# My App — pipeline documents");
    expect(out).toContain("## Description (v1)");
    expect(out).toContain("## Feature List (doc-05) (v2)");
    expect(out).toContain("## PRD (v3)");
    expect(out).toContain("# The PRD");
  });
});
