// components/kickoff/lib/intakeImport.ts
// Pure JSON-import logic for the intake form: parse a pasted block, validate
// field-by-field, and report filled / skipped / conflict per field so the
// operator can confirm before anything is overwritten. No data is silently
// dropped: unknown keys and invalid values are reported.

export type FeatureRow = { title: string; detail: string };
export type TextRow = { text: string };
export type DataTableRow = { tableName: string; fields: string; indexes: string };
export type LaterVersionRow = {
  title: string;
  detail: string;
  versionTag: "v2" | "v3" | "later";
};

export type IntakeFormValues = {
  appName: string;
  slug: string;
  repoUrl: string;
  template: "hub-internal" | "public";
  aiProvider: string;
  description: string;
  problemAndGoal: string;
  targetUser: string;
  operatorEmail: string;
  repoName: string;
  buildModel: string;
  userFlowNarrative: string;
  coreFeatures: FeatureRow[];
  supportingFeatures: FeatureRow[];
  dataTables: DataTableRow[];
  outOfScopeItems: TextRow[];
  acceptanceCriteria: TextRow[];
  laterVersions: LaterVersionRow[];
};

export type ImportFieldStatus = "filled" | "skipped" | "conflict";

export type ImportSummaryEntry = {
  field: keyof IntakeFormValues;
  status: ImportFieldStatus;
};

export type ImportResult =
  | {
      ok: true;
      values: Partial<IntakeFormValues>;
      summary: ImportSummaryEntry[];
      unknownKeys: string[];
      invalid: { field: string; reason: string }[];
    }
  | { ok: false; error: string };

const STRING_FIELDS = [
  "appName",
  "slug",
  "repoUrl",
  "aiProvider",
  "description",
  "problemAndGoal",
  "targetUser",
  "operatorEmail",
  "repoName",
  "buildModel",
  "userFlowNarrative",
] as const;

function isFeatureRow(x: unknown): x is FeatureRow {
  return (
    typeof x === "object" &&
    x !== null &&
    typeof (x as FeatureRow).title === "string" &&
    typeof (x as FeatureRow).detail === "string"
  );
}
function isTextRow(x: unknown): x is TextRow {
  return typeof x === "object" && x !== null && typeof (x as TextRow).text === "string";
}
function isDataTableRow(x: unknown): x is DataTableRow {
  const r = x as DataTableRow;
  return (
    typeof x === "object" &&
    x !== null &&
    typeof r.tableName === "string" &&
    typeof r.fields === "string" &&
    typeof r.indexes === "string"
  );
}
function isLaterVersionRow(x: unknown): x is LaterVersionRow {
  const r = x as LaterVersionRow;
  return (
    typeof x === "object" &&
    x !== null &&
    typeof r.title === "string" &&
    typeof r.detail === "string" &&
    (r.versionTag === "v2" || r.versionTag === "v3" || r.versionTag === "later")
  );
}

function currentIsFilled(field: keyof IntakeFormValues, current: IntakeFormValues): boolean {
  const val = current[field];
  if (typeof val === "string") return val.trim() !== "";
  if (Array.isArray(val)) return val.length > 0;
  return false;
}

/**
 * Parse pasted intake JSON against the current form values.
 * - "filled": value imported into an empty field
 * - "conflict": valid value present but the form already has data (will
 *   overwrite only after the operator confirms)
 * - "skipped": key present in JSON but blank/empty
 */
export function parseIntakeImport(
  json: string,
  current: IntakeFormValues,
): ImportResult {
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch {
    return { ok: false, error: "That is not valid JSON." };
  }
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    return { ok: false, error: "Expected a JSON object of intake fields." };
  }
  const obj = raw as Record<string, unknown>;

  const values: Partial<IntakeFormValues> = {};
  const summary: ImportSummaryEntry[] = [];
  const unknownKeys: string[] = [];
  const invalid: { field: string; reason: string }[] = [];

  const record = (field: keyof IntakeFormValues, filled: boolean) => {
    if (!filled) {
      summary.push({ field, status: "skipped" });
    } else {
      summary.push({
        field,
        status: currentIsFilled(field, current) ? "conflict" : "filled",
      });
    }
  };

  for (const [key, value] of Object.entries(obj)) {
    if ((STRING_FIELDS as readonly string[]).includes(key)) {
      const field = key as (typeof STRING_FIELDS)[number];
      if (typeof value !== "string") {
        invalid.push({ field: key, reason: "expected a string" });
        continue;
      }
      if (value.trim() === "") {
        record(field, false);
        continue;
      }
      values[field] = value;
      record(field, true);
    } else if (key === "template") {
      if (value === "hub-internal" || value === "public") {
        values.template = value;
        record("template", true);
      } else if (value === "" || value === null) {
        record("template", false);
      } else {
        invalid.push({ field: key, reason: 'expected "hub-internal" or "public"' });
      }
    } else if (key === "coreFeatures" || key === "supportingFeatures") {
      if (Array.isArray(value) && value.every(isFeatureRow)) {
        if (value.length === 0) record(key, false);
        else {
          values[key] = value;
          record(key, true);
        }
      } else {
        invalid.push({ field: key, reason: "expected [{title, detail}]" });
      }
    } else if (key === "dataTables") {
      if (Array.isArray(value) && value.every(isDataTableRow)) {
        if (value.length === 0) record(key, false);
        else {
          values.dataTables = value;
          record(key, true);
        }
      } else {
        invalid.push({ field: key, reason: "expected [{tableName, fields, indexes}]" });
      }
    } else if (key === "outOfScopeItems" || key === "acceptanceCriteria") {
      if (Array.isArray(value) && value.every(isTextRow)) {
        if (value.length === 0) record(key, false);
        else {
          values[key] = value;
          record(key, true);
        }
      } else if (Array.isArray(value) && value.every((x) => typeof x === "string")) {
        // Accept plain string arrays too — no silent drops.
        const rows = (value as string[]).map((text) => ({ text }));
        if (rows.length === 0) record(key, false);
        else {
          values[key] = rows;
          record(key, true);
        }
      } else {
        invalid.push({ field: key, reason: "expected [{text}] or [string]" });
      }
    } else if (key === "laterVersions") {
      if (Array.isArray(value) && value.every(isLaterVersionRow)) {
        if (value.length === 0) record(key, false);
        else {
          values.laterVersions = value;
          record(key, true);
        }
      } else {
        invalid.push({
          field: key,
          reason: 'expected [{title, detail, versionTag: "v2"|"v3"|"later"}]',
        });
      }
    } else if (key === "isDraft" || key === "projectId" || key === "updatedAt") {
      // Metadata from an exported intake — ignored by design, not data loss.
      continue;
    } else {
      unknownKeys.push(key);
    }
  }

  return { ok: true, values, summary, unknownKeys, invalid };
}

export const EMPTY_INTAKE: IntakeFormValues = {
  appName: "",
  slug: "",
  repoUrl: "",
  template: "hub-internal",
  aiProvider: "",
  description: "",
  problemAndGoal: "",
  targetUser: "",
  operatorEmail: "",
  repoName: "",
  buildModel: "",
  userFlowNarrative: "",
  coreFeatures: [],
  supportingFeatures: [],
  dataTables: [],
  outOfScopeItems: [],
  acceptanceCriteria: [],
  laterVersions: [],
};
