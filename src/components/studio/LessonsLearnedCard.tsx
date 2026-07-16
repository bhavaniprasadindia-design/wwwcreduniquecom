import { useCallback, useEffect, useState } from "react";
import { Loader2, Plus, Trash2, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";

/**
 * Operator-editable "lessons learned" rules. The list is stored in
 * `studio_lessons_learned` (admin-only RLS) and every active rule is
 * automatically appended to every future generation prompt (Content Studio,
 * Trend Research, Art Director, Creative copy) via the shared
 * `lessonsPromptBlock()` helper in `memory.server.ts` — the exact same
 * injection pattern as the existing "recently used — avoid repeating"
 * memory block.
 *
 * All reads/writes go through the browser Supabase client; RLS restricts
 * every operation to admins, so no server function is needed.
 */
interface Lesson {
  id: string;
  rule_text: string;
  active: boolean;
  created_at: string;
}

export function LessonsLearnedCard() {
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [draft, setDraft] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("studio_lessons_learned")
      .select("id, rule_text, active, created_at")
      .order("created_at", { ascending: false });
    if (error) toast.error(error.message);
    else setLessons(data ?? []);
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const onAdd = async () => {
    const text = draft.trim();
    if (!text) return;
    if (text.length > 500) {
      toast.error("Keep each rule under 500 characters.");
      return;
    }
    setSaving(true);
    const { error } = await supabase
      .from("studio_lessons_learned")
      .insert({ rule_text: text, active: true });
    setSaving(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    setDraft("");
    toast.success("Rule added — future generations will follow it.");
    void load();
  };

  const onToggle = async (row: Lesson) => {
    const next = !row.active;
    setLessons((prev) => prev.map((r) => (r.id === row.id ? { ...r, active: next } : r)));
    const { error } = await supabase
      .from("studio_lessons_learned")
      .update({ active: next })
      .eq("id", row.id);
    if (error) {
      toast.error(error.message);
      void load();
    }
  };

  const onDelete = async (row: Lesson) => {
    if (!confirm("Delete this rule?")) return;
    const { error } = await supabase.from("studio_lessons_learned").delete().eq("id", row.id);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Rule deleted");
    void load();
  };

  const activeCount = lessons.filter((r) => r.active).length;

  return (
    <Card className="space-y-4 p-4 sm:p-5">
      <div className="flex items-start gap-2">
        <Sparkles className="mt-0.5 h-4 w-4 text-primary" />
        <div className="flex-1">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold">Feedback & lessons learned</h2>
            <Badge variant="outline" className="text-[11px]">
              {activeCount} active
            </Badge>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            Short plain-language rules the AI must follow on every future
            generation — Content Studio, Trend Research, the Art Director and
            creative copy all read this list automatically. E.g. “No location
            names in headlines or captions.” Toggle off to pause a rule without
            deleting it.
          </p>
        </div>
      </div>

      <div className="space-y-2">
        <Textarea
          rows={2}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder='e.g. "Never mention city names in headlines or captions."'
          disabled={saving}
        />
        <div className="flex justify-end">
          <Button size="sm" onClick={() => void onAdd()} disabled={saving || !draft.trim()}>
            {saving ? (
              <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />
            ) : (
              <Plus className="mr-2 h-3.5 w-3.5" />
            )}
            Add rule
          </Button>
        </div>
      </div>

      <div className="space-y-2">
        {loading ? (
          <div className="flex items-center justify-center py-6">
            <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
          </div>
        ) : lessons.length === 0 ? (
          <p className="rounded-md border border-dashed border-border bg-muted/30 p-3 text-center text-xs text-muted-foreground">
            No rules yet. Add one above.
          </p>
        ) : (
          lessons.map((row) => (
            <div
              key={row.id}
              className="flex items-start gap-3 rounded-md border border-border bg-background p-3"
            >
              <Switch checked={row.active} onCheckedChange={() => void onToggle(row)} />
              <p
                className={
                  row.active
                    ? "flex-1 text-sm text-foreground"
                    : "flex-1 text-sm text-muted-foreground line-through"
                }
              >
                {row.rule_text}
              </p>
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7"
                onClick={() => void onDelete(row)}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </div>
          ))
        )}
      </div>
    </Card>
  );
}
