import { useEffect, useState } from "react";
import { Loader2, Save } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { FORMAT_OPTIONS } from "@/lib/studio/learning";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export interface RecordResultsPost {
  id: string;
  title: string;
  platforms: string[] | null;
  format?: string | null;
  cta_label?: string | null;
}

export interface RecordResultsMetric {
  platform: string;
  reach: number | null;
  impressions?: number | null;
  likes: number | null;
  comments: number | null;
  shares: number | null;
  clicks: number | null;
  leads_count: number | null;
  notes?: string | null;
}

const PLATFORM_CHOICES = [
  "Facebook",
  "Instagram",
  "LinkedIn",
  "X",
  "WhatsApp",
  "YouTube",
  "Website",
];

const NUMERIC_FIELDS = [
  ["reach", "Reach"],
  ["impressions", "Impressions"],
  ["likes", "Likes"],
  ["comments", "Comments"],
  ["shares", "Shares"],
  ["clicks", "Clicks"],
  ["leads_count", "Enquiries"],
] as const;

type NumericKey = (typeof NUMERIC_FIELDS)[number][0];

const emptyVals = (): Record<NumericKey, string> => ({
  reach: "",
  impressions: "",
  likes: "",
  comments: "",
  shares: "",
  clicks: "",
  leads_count: "",
});

export function RecordResultsDialog({
  open,
  onOpenChange,
  post,
  existing,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  post: RecordResultsPost | null;
  existing: RecordResultsMetric[];
  onSaved: () => void;
}) {
  const [saving, setSaving] = useState(false);
  const [format, setFormat] = useState("");
  const [cta, setCta] = useState("");
  const [platform, setPlatform] = useState(PLATFORM_CHOICES[0]);
  const [notes, setNotes] = useState("");
  const [vals, setVals] = useState<Record<NumericKey, string>>(emptyVals());

  // Reset tags + selected platform when a new post opens.
  useEffect(() => {
    if (!post) return;
    setFormat(post.format ?? "");
    setCta(post.cta_label ?? "");
    setPlatform(post.platforms?.[0] ?? PLATFORM_CHOICES[0]);
  }, [post]);

  // Prefill numbers from existing results for the selected platform.
  useEffect(() => {
    const m = existing.find((x) => x.platform === platform);
    setNotes(m?.notes ?? "");
    setVals({
      reach: m?.reach != null ? String(m.reach) : "",
      impressions: m?.impressions != null ? String(m.impressions) : "",
      likes: m?.likes != null ? String(m.likes) : "",
      comments: m?.comments != null ? String(m.comments) : "",
      shares: m?.shares != null ? String(m.shares) : "",
      clicks: m?.clicks != null ? String(m.clicks) : "",
      leads_count: m?.leads_count != null ? String(m.leads_count) : "",
    });
  }, [platform, existing, open]);

  const toInt = (s: string) => {
    const v = parseInt(s, 10);
    return Number.isFinite(v) && v >= 0 ? v : 0;
  };

  const save = async () => {
    if (!post) return;
    setSaving(true);

    // Persist post-level tags (format + CTA) only if changed.
    if ((format || null) !== (post.format ?? null) || (cta || null) !== (post.cta_label ?? null)) {
      const { error: postErr } = await supabase
        .from("studio_posts")
        .update({ format: format || null, cta_label: cta || null })
        .eq("id", post.id);
      if (postErr) {
        toast.error(postErr.message);
        setSaving(false);
        return;
      }
    }

    const { error } = await supabase.from("studio_post_metrics").upsert(
      {
        post_id: post.id,
        platform,
        reach: toInt(vals.reach),
        impressions: toInt(vals.impressions),
        likes: toInt(vals.likes),
        comments: toInt(vals.comments),
        shares: toInt(vals.shares),
        clicks: toInt(vals.clicks),
        leads_count: toInt(vals.leads_count),
        notes: notes.trim() || null,
        recorded_at: new Date().toISOString(),
      },
      { onConflict: "post_id,platform" },
    );
    setSaving(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success(`Results saved for ${platform}`);
    onOpenChange(false);
    onSaved();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="truncate">Record results</DialogTitle>
          <DialogDescription className="truncate">
            {post?.title ?? ""} — enter the numbers from this platform's native insights. These feed
            the Learning Engine. Saving costs no AI credits.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <Label className="text-xs">Platform</Label>
              <Select value={platform} onValueChange={setPlatform}>
                <SelectTrigger className="mt-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PLATFORM_CHOICES.map((c) => (
                    <SelectItem key={c} value={c}>
                      {c}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs">Format</Label>
              <Select value={format || undefined} onValueChange={setFormat}>
                <SelectTrigger className="mt-1">
                  <SelectValue placeholder="Select format" />
                </SelectTrigger>
                <SelectContent>
                  {FORMAT_OPTIONS.map((f) => (
                    <SelectItem key={f} value={f} className="capitalize">
                      {f}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs">CTA used</Label>
              <Input
                className="mt-1"
                value={cta}
                onChange={(e) => setCta(e.target.value)}
                placeholder='e.g. "WhatsApp us"'
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {NUMERIC_FIELDS.map(([key, label]) => (
              <div key={key}>
                <Label className="text-xs">{label}</Label>
                <Input
                  className="mt-1"
                  type="number"
                  min={0}
                  inputMode="numeric"
                  value={vals[key]}
                  onChange={(e) => setVals((v) => ({ ...v, [key]: e.target.value }))}
                  placeholder="0"
                />
              </div>
            ))}
          </div>

          <div>
            <Label className="text-xs">Notes (optional)</Label>
            <Textarea
              className="mt-1"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="What worked, what didn't, anything worth remembering for next time."
            />
          </div>

          <div className="flex justify-end gap-2">
            <Button variant="ghost" size="sm" onClick={() => onOpenChange(false)} disabled={saving}>
              Cancel
            </Button>
            <Button size="sm" onClick={save} disabled={saving || !post}>
              {saving ? (
                <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
              ) : (
                <Save className="mr-1.5 h-4 w-4" />
              )}
              Save results
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
