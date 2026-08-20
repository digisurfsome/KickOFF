"use client";

// Notes tab: timestamped log entries, newest first, add from phone, inline
// delete confirmation (no dialog).
import { useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { toast } from "sonner";
import { PlusIcon, Trash2Icon } from "lucide-react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { relativeTime } from "@/components/kickoff/lib/relativeTime";

export function NotesTab({ projectId }: { projectId: Id<"projects"> }) {
  const notes = useQuery(api.projectNotes.list, { projectId });
  const addNote = useMutation(api.projectNotes.add);
  const removeNote = useMutation(api.projectNotes.remove);

  const [draft, setDraft] = useState("");
  const [adding, setAdding] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState<Id<"projectNotes"> | null>(null);

  async function handleAdd() {
    if (draft.trim() === "") return;
    setAdding(true);
    try {
      await addNote({ projectId, body: draft });
      setDraft("");
    } catch {
      toast.error("Could not add the note.");
    } finally {
      setAdding(false);
    }
  }

  async function handleDelete(noteId: Id<"projectNotes">) {
    try {
      await removeNote({ noteId });
      setConfirmingDelete(null);
    } catch {
      toast.error("Could not delete the note.");
    }
  }

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <Textarea
          aria-label="Add a note"
          value={draft}
          rows={3}
          placeholder="Add a note…"
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) void handleAdd();
          }}
        />
        <Button
          onClick={() => void handleAdd()}
          disabled={adding || draft.trim() === ""}
          className="min-h-11"
        >
          <PlusIcon /> Add note
        </Button>
      </div>

      {notes === undefined ? (
        <div className="space-y-2" data-testid="notes-loading">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-16 w-full" />
          ))}
        </div>
      ) : notes.length === 0 ? (
        <p className="py-8 text-center text-sm text-muted-foreground">
          No notes yet. Add context, decisions, or links here.
        </p>
      ) : (
        <div className="space-y-2">
          {notes.map((note) => (
            <Card key={note._id} className="py-0">
              <CardContent className="flex items-start justify-between gap-2 p-3">
                <div className="min-w-0 flex-1">
                  <p className="text-sm whitespace-pre-wrap">{note.body}</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {relativeTime(note.createdAt)}
                  </p>
                </div>
                {confirmingDelete === note._id ? (
                  <span className="flex shrink-0 items-center gap-2 text-xs">
                    Delete this note?
                    <Button
                      variant="destructive"
                      size="sm"
                      className="min-h-9"
                      onClick={() => void handleDelete(note._id)}
                    >
                      Delete
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      className="min-h-9"
                      onClick={() => setConfirmingDelete(null)}
                    >
                      Cancel
                    </Button>
                  </span>
                ) : (
                  <button
                    type="button"
                    aria-label="Delete note"
                    onClick={() => setConfirmingDelete(note._id)}
                    className="flex size-11 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                  >
                    <Trash2Icon className="size-4" />
                  </button>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
