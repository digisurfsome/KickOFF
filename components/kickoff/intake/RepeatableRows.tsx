"use client";

// Repeatable-row editors for the intake form: {title, detail} feature rows,
// {text} rows, data-table rows, and later-version rows. Each row is a Card
// with inline fields, a delete icon, and an "Add row" button below.
import { PlusIcon, Trash2Icon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type {
  DataTableRow,
  FeatureRow,
  LaterVersionRow,
  TextRow,
} from "@/components/kickoff/lib/intakeImport";

function DeleteRowButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="flex size-11 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
    >
      <Trash2Icon className="size-4" />
    </button>
  );
}

function AddRowButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <Button type="button" variant="outline" size="sm" className="min-h-11" onClick={onClick}>
      <PlusIcon /> {label}
    </Button>
  );
}

export function FeatureRows({
  label,
  rows,
  onChange,
}: {
  label: string;
  rows: FeatureRow[];
  onChange: (rows: FeatureRow[]) => void;
}) {
  return (
    <div className="space-y-2">
      {rows.map((row, i) => (
        <Card key={i} className="py-0">
          <CardContent className="flex items-start gap-2 p-3">
            <div className="min-w-0 flex-1 space-y-2">
              <Input
                aria-label={`${label} ${i + 1} title`}
                placeholder="Title"
                value={row.title}
                onChange={(e) =>
                  onChange(rows.map((r, j) => (j === i ? { ...r, title: e.target.value } : r)))
                }
              />
              <Textarea
                aria-label={`${label} ${i + 1} detail`}
                placeholder="Detail"
                rows={2}
                value={row.detail}
                onChange={(e) =>
                  onChange(rows.map((r, j) => (j === i ? { ...r, detail: e.target.value } : r)))
                }
              />
            </div>
            <DeleteRowButton
              label={`Delete ${label} ${i + 1}`}
              onClick={() => onChange(rows.filter((_, j) => j !== i))}
            />
          </CardContent>
        </Card>
      ))}
      <AddRowButton
        label={`Add ${label}`}
        onClick={() => onChange([...rows, { title: "", detail: "" }])}
      />
    </div>
  );
}

export function TextRows({
  label,
  rows,
  onChange,
}: {
  label: string;
  rows: TextRow[];
  onChange: (rows: TextRow[]) => void;
}) {
  return (
    <div className="space-y-2">
      {rows.map((row, i) => (
        <div key={i} className="flex items-start gap-2">
          <Textarea
            aria-label={`${label} ${i + 1}`}
            rows={2}
            value={row.text}
            onChange={(e) =>
              onChange(rows.map((r, j) => (j === i ? { text: e.target.value } : r)))
            }
          />
          <DeleteRowButton
            label={`Delete ${label} ${i + 1}`}
            onClick={() => onChange(rows.filter((_, j) => j !== i))}
          />
        </div>
      ))}
      <AddRowButton
        label={`Add ${label}`}
        onClick={() => onChange([...rows, { text: "" }])}
      />
    </div>
  );
}

export function DataTableRows({
  rows,
  onChange,
}: {
  rows: DataTableRow[];
  onChange: (rows: DataTableRow[]) => void;
}) {
  return (
    <div className="space-y-2">
      {rows.map((row, i) => (
        <Card key={i} className="py-0">
          <CardContent className="flex items-start gap-2 p-3">
            <div className="min-w-0 flex-1 space-y-2">
              <Input
                aria-label={`Data table ${i + 1} name`}
                placeholder="Table name"
                className="font-mono"
                value={row.tableName}
                onChange={(e) =>
                  onChange(
                    rows.map((r, j) => (j === i ? { ...r, tableName: e.target.value } : r)),
                  )
                }
              />
              <Textarea
                aria-label={`Data table ${i + 1} fields`}
                placeholder="Fields (e.g. name, slug, status, createdAt)"
                rows={2}
                value={row.fields}
                onChange={(e) =>
                  onChange(rows.map((r, j) => (j === i ? { ...r, fields: e.target.value } : r)))
                }
              />
              <Input
                aria-label={`Data table ${i + 1} indexes`}
                placeholder="Indexes (e.g. by_user, by_slug)"
                className="font-mono"
                value={row.indexes}
                onChange={(e) =>
                  onChange(rows.map((r, j) => (j === i ? { ...r, indexes: e.target.value } : r)))
                }
              />
            </div>
            <DeleteRowButton
              label={`Delete data table ${i + 1}`}
              onClick={() => onChange(rows.filter((_, j) => j !== i))}
            />
          </CardContent>
        </Card>
      ))}
      <AddRowButton
        label="Add data table"
        onClick={() => onChange([...rows, { tableName: "", fields: "", indexes: "" }])}
      />
    </div>
  );
}

export function LaterVersionRows({
  rows,
  onChange,
}: {
  rows: LaterVersionRow[];
  onChange: (rows: LaterVersionRow[]) => void;
}) {
  return (
    <div className="space-y-2">
      {rows.map((row, i) => (
        <Card key={i} className="py-0">
          <CardContent className="flex items-start gap-2 p-3">
            <div className="min-w-0 flex-1 space-y-2">
              <div className="flex gap-2">
                <Input
                  aria-label={`Later version ${i + 1} title`}
                  placeholder="Title"
                  value={row.title}
                  onChange={(e) =>
                    onChange(rows.map((r, j) => (j === i ? { ...r, title: e.target.value } : r)))
                  }
                />
                <Select
                  value={row.versionTag}
                  onValueChange={(value) =>
                    onChange(
                      rows.map((r, j) =>
                        j === i ? { ...r, versionTag: value as LaterVersionRow["versionTag"] } : r,
                      ),
                    )
                  }
                >
                  <SelectTrigger
                    aria-label={`Later version ${i + 1} tag`}
                    className="w-24 shrink-0"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="v2">v2</SelectItem>
                    <SelectItem value="v3">v3</SelectItem>
                    <SelectItem value="later">later</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <Textarea
                aria-label={`Later version ${i + 1} detail`}
                placeholder="Detail"
                rows={2}
                value={row.detail}
                onChange={(e) =>
                  onChange(rows.map((r, j) => (j === i ? { ...r, detail: e.target.value } : r)))
                }
              />
            </div>
            <DeleteRowButton
              label={`Delete later version ${i + 1}`}
              onClick={() => onChange(rows.filter((_, j) => j !== i))}
            />
          </CardContent>
        </Card>
      ))}
      <AddRowButton
        label="Add later version"
        onClick={() => onChange([...rows, { title: "", detail: "", versionTag: "v2" }])}
      />
    </div>
  );
}
