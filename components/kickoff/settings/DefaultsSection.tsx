"use client";

// Settings → Defaults: operator email, build model, and template used to
// pre-fill new intakes.
import { useEffect, useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { toast } from "sonner";
import { api } from "@/convex/_generated/api";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export function DefaultsSection() {
  const defaults = useQuery(api.operatorSettings.get, {});
  const upsert = useMutation(api.operatorSettings.upsert);

  const [email, setEmail] = useState("");
  const [model, setModel] = useState("");
  const [template, setTemplate] = useState<"hub-internal" | "public">("hub-internal");
  const [hydrated, setHydrated] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (defaults && !hydrated) {
      setEmail(defaults.defaultEmail ?? "");
      setModel(defaults.defaultBuildModel ?? "Fable 5");
      setTemplate(defaults.defaultTemplate ?? "hub-internal");
      setHydrated(true);
    }
  }, [defaults, hydrated]);

  if (defaults === undefined || !hydrated) {
    return <Skeleton className="h-48 w-full" data-testid="defaults-loading" />;
  }

  async function save() {
    setSaving(true);
    try {
      await upsert({
        defaultEmail: email,
        defaultBuildModel: model,
        defaultTemplate: template,
      });
      toast.success("Defaults saved.");
    } catch {
      toast.error("Could not save defaults.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card>
      <CardContent className="space-y-4 p-4">
        <div className="space-y-2">
          <Label htmlFor="default-email">Default operator email</Label>
          <Input
            id="default-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="default-model">Default build model</Label>
          <Input
            id="default-model"
            value={model}
            onChange={(e) => setModel(e.target.value)}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="default-template">Default template</Label>
          <Select
            value={template}
            onValueChange={(v) => setTemplate(v as "hub-internal" | "public")}
          >
            <SelectTrigger id="default-template">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="hub-internal">Hub-Internal</SelectItem>
              <SelectItem value="public">Public</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <Button onClick={() => void save()} disabled={saving} className="min-h-11">
          {saving ? "Saving…" : "Save defaults"}
        </Button>
      </CardContent>
    </Card>
  );
}
