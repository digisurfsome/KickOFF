"use client";

// Settings → Standard Text: pick one of the eleven blocks, edit it in a
// monospace textarea, save to bump its version. Editing affects future
// document generations only.
import { useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { toast } from "sonner";
import { api } from "@/convex/_generated/api";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

export function StandardTextSection() {
  const blocks = useQuery(api.standardText.list, {});
  const update = useMutation(api.standardText.update);

  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [draft, setDraft] = useState<string>("");
  const [saving, setSaving] = useState(false);

  if (blocks === undefined) {
    return (
      <div className="space-y-2" data-testid="standard-text-loading">
        <Skeleton className="h-9 w-full" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }

  if (blocks.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        No Standard Text blocks yet. Run{" "}
        <code className="font-mono text-xs">npx convex run standardText:seed</code>{" "}
        once to seed them.
      </p>
    );
  }

  const selected = blocks.find((b) => b.key === selectedKey) ?? null;

  function open(key: string) {
    const block = blocks?.find((b) => b.key === key);
    if (!block) return;
    setSelectedKey(key);
    setDraft(block.content);
  }

  async function save() {
    if (!selected) return;
    setSaving(true);
    try {
      const { version } = await update({ key: selected.key, content: draft });
      toast.success(`Block saved (v${version}).`);
    } catch {
      toast.error("Could not save the block.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex flex-col gap-4 md:flex-row">
      <div
        className="flex shrink-0 flex-row flex-wrap gap-1 md:w-52 md:flex-col"
        role="list"
        aria-label="Standard Text blocks"
      >
        {blocks.map((b) => (
          <button
            key={b.key}
            type="button"
            onClick={() => open(b.key)}
            className={cn(
              "flex min-h-11 items-center justify-between gap-2 rounded-md px-3 py-2 text-left font-mono text-xs transition-colors",
              b.key === selectedKey
                ? "bg-muted font-semibold text-foreground"
                : "text-muted-foreground hover:bg-muted/60 hover:text-foreground",
            )}
          >
            <span className="truncate">{b.key}</span>
            <Badge variant="secondary">v{b.version}</Badge>
          </button>
        ))}
      </div>

      <div className="min-w-0 flex-1">
        {selected ? (
          <Card>
            <CardContent className="space-y-3 p-4">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="standard-text-editor"
                  className="font-mono text-sm font-medium"
                >
                  {selected.key}
                </label>
                <Badge variant="secondary">v{selected.version}</Badge>
              </div>
              <Textarea
                id="standard-text-editor"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                rows={12}
                className="min-h-48 font-mono text-xs"
              />
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs text-muted-foreground">
                  Affects future generations only; stored documents are immutable.
                </p>
                <Button onClick={() => void save()} disabled={saving}>
                  {saving ? "Saving…" : "Save"}
                </Button>
              </div>
            </CardContent>
          </Card>
        ) : (
          <p className="py-4 text-sm text-muted-foreground">
            Select a block to edit its content.
          </p>
        )}
      </div>
    </div>
  );
}
