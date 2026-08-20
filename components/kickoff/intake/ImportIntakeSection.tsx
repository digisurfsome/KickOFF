"use client";

// Collapsible "Import intake" JSON paste section, shared by /projects/new and
// the intake form. Parses, shows a per-field summary sheet, and only applies
// values after the operator confirms.
import { useState } from "react";
import { ChevronDownIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import {
  Sheet,
  SheetContent,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  parseIntakeImport,
  type ImportSummaryEntry,
  type IntakeFormValues,
} from "@/components/kickoff/lib/intakeImport";
import { cn } from "@/lib/utils";

const STATUS_LABEL: Record<ImportSummaryEntry["status"], string> = {
  filled: "filled",
  skipped: "skipped (blank in JSON)",
  conflict: "conflict — will overwrite",
};

export function ImportIntakeSection({
  current,
  onApply,
}: {
  current: IntakeFormValues;
  onApply: (values: Partial<IntakeFormValues>) => void;
}) {
  const [open, setOpen] = useState(false);
  const [json, setJson] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<{
    values: Partial<IntakeFormValues>;
    summary: ImportSummaryEntry[];
    unknownKeys: string[];
    invalid: { field: string; reason: string }[];
  } | null>(null);

  function handleImport() {
    setError(null);
    const result = parseIntakeImport(json, current);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    if (result.summary.length === 0 && result.invalid.length === 0) {
      setError("No known intake fields found in that JSON.");
      return;
    }
    setPending(result);
  }

  function confirm() {
    if (!pending) return;
    onApply(pending.values);
    setPending(null);
    setJson("");
    setOpen(false);
  }

  return (
    <div className="rounded-lg border">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex min-h-11 w-full items-center justify-between gap-2 px-4 py-3 text-sm font-medium"
      >
        Import intake
        <ChevronDownIcon
          className={cn("size-4 transition-transform", open && "rotate-180")}
        />
      </button>
      {open && (
        <div className="space-y-3 border-t px-4 py-3">
          <label htmlFor="import-intake-json" className="text-sm text-muted-foreground">
            Paste an intake JSON block to fill matching fields.
          </label>
          <Textarea
            id="import-intake-json"
            value={json}
            onChange={(e) => setJson(e.target.value)}
            rows={6}
            placeholder='{"appName": "…", "slug": "…", …}'
            className="font-mono text-xs"
          />
          {error && (
            <Alert variant="destructive">
              <AlertTitle>Import failed</AlertTitle>
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
          <Button onClick={handleImport} disabled={json.trim() === ""}>
            Import
          </Button>
        </div>
      )}

      <Sheet open={pending !== null} onOpenChange={(o) => !o && setPending(null)}>
        <SheetContent
          side="bottom"
          className="inset-x-0 inset-y-auto bottom-0 max-h-[80vh] gap-3 overflow-y-auto rounded-t-lg border-t"
        >
          <SheetHeader>
            <SheetTitle>Import summary</SheetTitle>
          </SheetHeader>
          <div className="space-y-2 px-4 pb-2">
            {pending?.summary.map((entry) => (
              <div
                key={entry.field}
                className="flex items-center justify-between gap-2 text-sm"
              >
                <span className="font-mono text-xs">{entry.field}</span>
                <Badge
                  variant={
                    entry.status === "conflict"
                      ? "destructive"
                      : entry.status === "filled"
                        ? "secondary"
                        : "outline"
                  }
                >
                  {STATUS_LABEL[entry.status]}
                </Badge>
              </div>
            ))}
            {pending && pending.invalid.length > 0 && (
              <Alert variant="destructive">
                <AlertTitle>Invalid fields (not imported)</AlertTitle>
                <AlertDescription>
                  {pending.invalid.map((i) => (
                    <p key={i.field}>
                      <span className="font-mono text-xs">{i.field}</span>: {i.reason}
                    </p>
                  ))}
                </AlertDescription>
              </Alert>
            )}
            {pending && pending.unknownKeys.length > 0 && (
              <p className="text-xs text-muted-foreground">
                Ignored unknown keys: {pending.unknownKeys.join(", ")}
              </p>
            )}
          </div>
          <SheetFooter>
            <Button variant="outline" onClick={() => setPending(null)}>
              Cancel
            </Button>
            <Button onClick={confirm}>Apply import</Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>
    </div>
  );
}
