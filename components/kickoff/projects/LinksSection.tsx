"use client";

// Project links: five URL chips + an "Edit links" sheet.
import { useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { toast } from "sonner";
import { ExternalLinkIcon, PencilIcon } from "lucide-react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Sheet,
  SheetContent,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";

const LINK_FIELDS = [
  { key: "repoUrl", label: "Repo" },
  { key: "vercelUrl", label: "Vercel" },
  { key: "convexDashboardUrl", label: "Convex" },
  { key: "liveUrl", label: "Live" },
  { key: "hubCardUrl", label: "Hub card" },
] as const;

type LinkKey = (typeof LINK_FIELDS)[number]["key"];

export function LinksSection({ projectId }: { projectId: Id<"projects"> }) {
  const links = useQuery(api.projectLinks.get, { projectId });
  const project = useQuery(api.projects.get, { projectId });
  const upsert = useMutation(api.projectLinks.upsert);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<Record<LinkKey, string>>({
    repoUrl: "",
    vercelUrl: "",
    convexDashboardUrl: "",
    liveUrl: "",
    hubCardUrl: "",
  });

  // Repo chip falls back to the project's repoUrl.
  const effective: Record<LinkKey, string | undefined> = {
    repoUrl: links?.repoUrl ?? project?.repoUrl,
    vercelUrl: links?.vercelUrl,
    convexDashboardUrl: links?.convexDashboardUrl,
    liveUrl: links?.liveUrl,
    hubCardUrl: links?.hubCardUrl,
  };

  function openEditor() {
    setDraft({
      repoUrl: effective.repoUrl ?? "",
      vercelUrl: effective.vercelUrl ?? "",
      convexDashboardUrl: effective.convexDashboardUrl ?? "",
      liveUrl: effective.liveUrl ?? "",
      hubCardUrl: effective.hubCardUrl ?? "",
    });
    setEditing(true);
  }

  async function saveLinks() {
    try {
      await upsert({ projectId, ...draft });
      toast.success("Links saved.");
      setEditing(false);
    } catch {
      toast.error("Could not save links.");
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {LINK_FIELDS.map(({ key, label }) => {
        const url = effective[key];
        return url ? (
          <a
            key={key}
            href={url}
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-9 items-center gap-1 rounded-full border px-3 py-1 text-xs font-medium hover:bg-muted"
          >
            {label} <ExternalLinkIcon className="size-3" />
          </a>
        ) : (
          <button
            key={key}
            type="button"
            onClick={openEditor}
            className="inline-flex min-h-9 items-center rounded-full border border-dashed px-3 py-1 text-xs text-muted-foreground hover:bg-muted"
          >
            {label}: Add
          </button>
        );
      })}
      <Button variant="ghost" size="sm" onClick={openEditor} className="min-h-9">
        <PencilIcon className="size-3.5" /> Edit links
      </Button>

      <Sheet open={editing} onOpenChange={setEditing}>
        <SheetContent
          side="bottom"
          className="inset-x-0 inset-y-auto bottom-0 max-h-[85vh] gap-4 overflow-y-auto rounded-t-lg border-t"
        >
          <SheetHeader>
            <SheetTitle>Edit links</SheetTitle>
          </SheetHeader>
          <div className="space-y-3 px-1">
            {LINK_FIELDS.map(({ key, label }) => (
              <div key={key} className="space-y-1.5">
                <Label htmlFor={`link-${key}`}>{label} URL</Label>
                <Input
                  id={`link-${key}`}
                  value={draft[key]}
                  placeholder="https://…"
                  onChange={(e) => setDraft((d) => ({ ...d, [key]: e.target.value }))}
                />
              </div>
            ))}
          </div>
          <SheetFooter>
            <Button variant="outline" onClick={() => setEditing(false)}>
              Cancel
            </Button>
            <Button onClick={() => void saveLinks()}>Save links</Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>
    </div>
  );
}
