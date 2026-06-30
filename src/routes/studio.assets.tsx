import { useEffect, useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import {
  Plus,
  Pencil,
  Trash2,
  Loader2,
  Star,
  Landmark,
  Factory,
  Users,
  MapPin,
  Languages,
  Gift,
  Megaphone,
  Boxes,
  type LucideIcon,
} from "lucide-react";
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
import { cn } from "@/lib/utils";
import {
  ASSET_CATEGORIES,
  groupAssets,
  type AssetCategory,
  type StudioAsset,
} from "@/lib/studio/assets";

export const Route = createFileRoute("/studio/assets")({
  component: AssetsPage,
});

const CATEGORY_ICONS: Record<string, LucideIcon> = {
  Landmark,
  Factory,
  Users,
  MapPin,
  Languages,
  Gift,
  Megaphone,
};

interface AssetDraft {
  id: string;
  category: AssetCategory;
  name: string;
  emoji: string;
  description: string;
  is_active: boolean;
  is_favorite: boolean;
}

const EMPTY: AssetDraft = {
  id: "",
  category: "loan",
  name: "",
  emoji: "",
  description: "",
  is_active: true,
  is_favorite: false,
};

const SELECT =
  "id, category, name, emoji, description, meta, sort_order, is_active, is_favorite";

function AssetsPage() {
  const [assets, setAssets] = useState<StudioAsset[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [draft, setDraft] = useState<AssetDraft>({ ...EMPTY });

  const load = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("studio_assets_library")
      .select(SELECT)
      .order("category", { ascending: true })
      .order("sort_order", { ascending: true });
    if (error) toast.error(error.message);
    setAssets((data as StudioAsset[]) ?? []);
    setLoading(false);
  };

  useEffect(() => {
    void load();
  }, []);

  const grouped = useMemo(() => groupAssets(assets), [assets]);

  const openNew = (category: AssetCategory) => {
    setDraft({ ...EMPTY, category });
    setOpen(true);
  };
  const openEdit = (a: StudioAsset) => {
    setDraft({
      id: a.id,
      category: a.category,
      name: a.name,
      emoji: a.emoji ?? "",
      description: a.description ?? "",
      is_active: a.is_active,
      is_favorite: a.is_favorite,
    });
    setOpen(true);
  };

  const save = async () => {
    if (!draft.name.trim()) {
      toast.error("Name is required");
      return;
    }
    setSaving(true);
    const payload = {
      category: draft.category,
      name: draft.name.trim(),
      emoji: draft.emoji.trim() || null,
      description: draft.description.trim() || null,
      is_active: draft.is_active,
      is_favorite: draft.is_favorite,
    };
    const { error } = draft.id
      ? await supabase.from("studio_assets_library").update(payload).eq("id", draft.id)
      : await supabase.from("studio_assets_library").insert(payload);
    setSaving(false);
    if (error) {
      toast.error(
        error.message.includes("duplicate") || error.code === "23505"
          ? "That asset already exists in this category."
          : error.message,
      );
      return;
    }
    toast.success(draft.id ? "Asset updated" : "Asset added");
    setOpen(false);
    void load();
  };

  const toggleFavorite = async (a: StudioAsset) => {
    // optimistic
    setAssets((prev) =>
      prev.map((x) => (x.id === a.id ? { ...x, is_favorite: !x.is_favorite } : x)),
    );
    const { error } = await supabase
      .from("studio_assets_library")
      .update({ is_favorite: !a.is_favorite })
      .eq("id", a.id);
    if (error) {
      toast.error(error.message);
      void load();
    }
  };

  const remove = async (a: StudioAsset) => {
    if (!confirm(`Delete “${a.name}”? Modules will no longer reference it.`)) return;
    const { error } = await supabase.from("studio_assets_library").delete().eq("id", a.id);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Asset deleted");
    void load();
  };

  return (
    <div>
      <StudioPageHeader
        title="Business Assets"
        description="The single source of truth for your business building blocks. Research, Campaign Builder, Creative Studio and Publishing all reference these. Add a new loan product or city once here, and every module picks it up automatically."
      />

      {loading ? (
        <div className="flex justify-center py-16">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : (
        <div className="space-y-5">
          {ASSET_CATEGORIES.map((cat) => {
            const Icon = CATEGORY_ICONS[cat.icon] ?? Boxes;
            const items = grouped[cat.value] ?? [];
            return (
              <section
                key={cat.value}
                className="rounded-2xl border border-border bg-card p-5 shadow-card"
              >
                <div className="mb-3 flex items-start justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-secondary text-foreground">
                      <Icon className="h-5 w-5" />
                    </span>
                    <div>
                      <div className="flex items-center gap-2">
                        <h2 className="font-semibold text-foreground">{cat.label}</h2>
                        <Badge variant="secondary">{items.length}</Badge>
                      </div>
                      <p className="text-sm text-muted-foreground">{cat.helper}</p>
                    </div>
                  </div>
                  <Button variant="outline" size="sm" onClick={() => openNew(cat.value)}>
                    <Plus className="mr-1 h-4 w-4" /> Add
                  </Button>
                </div>

                {items.length === 0 ? (
                  <p className="rounded-lg border border-dashed border-border px-4 py-6 text-center text-sm text-muted-foreground">
                    No {cat.label.toLowerCase()} yet.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {items.map((a) => (
                      <div
                        key={a.id}
                        className={cn(
                          "group flex items-center gap-1.5 rounded-full border bg-background py-1 pl-3 pr-1 text-sm",
                          a.is_active ? "border-border" : "border-dashed opacity-60",
                        )}
                        title={a.description ?? undefined}
                      >
                        <button
                          type="button"
                          onClick={() => toggleFavorite(a)}
                          aria-label={a.is_favorite ? "Unfavorite" : "Favorite"}
                          className="text-muted-foreground hover:text-[var(--gold)]"
                        >
                          <Star
                            className={cn(
                              "h-3.5 w-3.5",
                              a.is_favorite && "fill-[var(--gold)] text-[var(--gold)]",
                            )}
                          />
                        </button>
                        {a.emoji && <span aria-hidden>{a.emoji}</span>}
                        <span className="font-medium text-foreground">{a.name}</span>
                        {!a.is_active && (
                          <span className="text-[10px] uppercase text-muted-foreground">
                            off
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => openEdit(a)}
                          className="ml-0.5 rounded-full p-1 text-muted-foreground hover:bg-secondary hover:text-foreground"
                          aria-label="Edit"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => remove(a)}
                          className="rounded-full p-1 text-muted-foreground hover:bg-secondary hover:text-destructive"
                          aria-label="Delete"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{draft.id ? "Edit asset" : "Add asset"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label>Category</Label>
              <Select
                value={draft.category}
                onValueChange={(v) =>
                  setDraft((d) => ({ ...d, category: v as AssetCategory }))
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ASSET_CATEGORIES.map((c) => (
                    <SelectItem key={c.value} value={c.value}>
                      {c.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-[80px_1fr] gap-3">
              <div className="space-y-1.5">
                <Label>Icon</Label>
                <Input
                  value={draft.emoji}
                  onChange={(e) => setDraft((d) => ({ ...d, emoji: e.target.value }))}
                  placeholder="🏢"
                  maxLength={4}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Name</Label>
                <Input
                  value={draft.name}
                  onChange={(e) => setDraft((d) => ({ ...d, name: e.target.value }))}
                  placeholder="e.g. Business Loan"
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Description (optional)</Label>
              <Textarea
                rows={3}
                value={draft.description}
                onChange={(e) =>
                  setDraft((d) => ({ ...d, description: e.target.value }))
                }
                placeholder="Extra context modules can use when referencing this asset…"
              />
            </div>
            <div className="flex flex-wrap gap-4">
              <label className="flex items-center gap-2 text-sm text-muted-foreground">
                <input
                  type="checkbox"
                  checked={draft.is_active}
                  onChange={(e) =>
                    setDraft((d) => ({ ...d, is_active: e.target.checked }))
                  }
                />
                Active (available to modules)
              </label>
              <label className="flex items-center gap-2 text-sm text-muted-foreground">
                <input
                  type="checkbox"
                  checked={draft.is_favorite}
                  onChange={(e) =>
                    setDraft((d) => ({ ...d, is_favorite: e.target.checked }))
                  }
                />
                Favorite (pinned first)
              </label>
            </div>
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
