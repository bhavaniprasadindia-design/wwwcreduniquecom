import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Plus, Pencil, Trash2, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { StudioPageHeader } from "@/components/studio/StudioPageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export const Route = createFileRoute("/studio/knowledge")({
  component: KnowledgeBasePage,
});

interface KbEntry {
  id: string;
  entry_type: string;
  title: string;
  content: string;
  is_active: boolean;
}

const ENTRY_TYPES: { value: string; label: string }[] = [
  { value: "services", label: "Service / Offer" },
  { value: "brand_voice", label: "Brand Voice & Tone" },
  { value: "compliance", label: "Compliance / Do & Don't" },
  { value: "faq", label: "FAQ" },
  { value: "destination_url", label: "Destination URL" },
  { value: "top_post", label: "Top Past Post" },
];

const typeLabel = (v: string) => ENTRY_TYPES.find((t) => t.value === v)?.label ?? v;

const EMPTY = { id: "", entry_type: "services", title: "", content: "", is_active: true };

function KnowledgeBasePage() {
  const [entries, setEntries] = useState<KbEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [draft, setDraft] = useState<KbEntry>({ ...EMPTY });

  const load = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("studio_knowledge_base")
      .select("id, entry_type, title, content, is_active")
      .order("entry_type", { ascending: true })
      .order("updated_at", { ascending: false });
    if (error) toast.error(error.message);
    setEntries((data as KbEntry[]) ?? []);
    setLoading(false);
  };

  useEffect(() => {
    void load();
  }, []);

  const openNew = () => {
    setDraft({ ...EMPTY });
    setOpen(true);
  };
  const openEdit = (e: KbEntry) => {
    setDraft({ ...e });
    setOpen(true);
  };

  const save = async () => {
    if (!draft.title.trim()) {
      toast.error("Title is required");
      return;
    }
    setSaving(true);
    const payload = {
      entry_type: draft.entry_type,
      title: draft.title.trim(),
      content: draft.content,
      is_active: draft.is_active,
    };
    const { error } = draft.id
      ? await supabase.from("studio_knowledge_base").update(payload).eq("id", draft.id)
      : await supabase.from("studio_knowledge_base").insert(payload);
    setSaving(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success(draft.id ? "Entry updated" : "Entry added");
    setOpen(false);
    void load();
  };

  const remove = async (id: string) => {
    if (!confirm("Delete this entry?")) return;
    const { error } = await supabase.from("studio_knowledge_base").delete().eq("id", id);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Entry deleted");
    void load();
  };

  return (
    <div>
      <StudioPageHeader
        title="Knowledge Base"
        description="Services, brand voice, compliance rules, FAQs, destination URLs and top past posts. Every AI generation is grounded in these so output sounds like CredUnique — not generic AI."
        action={
          <Button onClick={openNew}>
            <Plus className="mr-1.5 h-4 w-4" /> Add entry
          </Button>
        }
      />

      {loading ? (
        <div className="flex justify-center py-16">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : entries.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-card p-10 text-center text-sm text-muted-foreground">
          No entries yet. Add your services, brand voice and compliance rules to ground AI content.
        </div>
      ) : (
        <div className="space-y-3">
          {entries.map((e) => (
            <div
              key={e.id}
              className="flex items-start justify-between gap-4 rounded-xl border border-border bg-card p-4 shadow-card"
            >
              <div className="min-w-0">
                <div className="mb-1 flex flex-wrap items-center gap-2">
                  <Badge variant="secondary">{typeLabel(e.entry_type)}</Badge>
                  {!e.is_active && <Badge variant="outline">inactive</Badge>}
                  <span className="font-medium text-foreground">{e.title}</span>
                </div>
                <p className="line-clamp-2 text-sm text-muted-foreground">{e.content}</p>
              </div>
              <div className="flex shrink-0 gap-1">
                <Button variant="ghost" size="icon" onClick={() => openEdit(e)}>
                  <Pencil className="h-4 w-4" />
                </Button>
                <Button variant="ghost" size="icon" onClick={() => remove(e.id)}>
                  <Trash2 className="h-4 w-4 text-destructive" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{draft.id ? "Edit entry" : "Add entry"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label>Type</Label>
              <Select
                value={draft.entry_type}
                onValueChange={(v) => setDraft((d) => ({ ...d, entry_type: v }))}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ENTRY_TYPES.map((t) => (
                    <SelectItem key={t.value} value={t.value}>
                      {t.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Title</Label>
              <Input
                value={draft.title}
                onChange={(e) => setDraft((d) => ({ ...d, title: e.target.value }))}
                placeholder="e.g. Business Loan guidance"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Content</Label>
              <Textarea
                rows={6}
                value={draft.content}
                onChange={(e) => setDraft((d) => ({ ...d, content: e.target.value }))}
                placeholder="Describe the offer, rule, tone guidance, FAQ answer or URL…"
              />
            </div>
            <label className="flex items-center gap-2 text-sm text-muted-foreground">
              <input
                type="checkbox"
                checked={draft.is_active}
                onChange={(e) => setDraft((d) => ({ ...d, is_active: e.target.checked }))}
              />
              Active (used to ground AI content)
            </label>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button onClick={save} disabled={saving}>
              {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
