import { useEffect, useMemo, useState } from "react";
import { createFileRoute, useSearch, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import {
  Loader2,
  Sparkles,
  Copy,
  Check,
  Save,
  PenLine,
  RefreshCw,
  Trash2,
  Image as ImageIcon,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import {
  generateContent,
  updatePostVariants,
  CONTENT_CHANNELS,
  CONTENT_LANGUAGES,
} from "@/lib/studio/content.functions";
import type { ContentVariant } from "@/lib/studio/content.functions";
import { StudioPageHeader } from "@/components/studio/StudioPageHeader";
import { StudioNextStep } from "@/components/studio/StudioNextStep";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";

export const Route = createFileRoute("/studio/content")({
  validateSearch: (
    search: Record<string, unknown>,
  ): {
    topic?: string;
    cta?: string;
    notes?: string;
    destination_url?: string;
    trend_report_id?: string;
  } => ({
    topic: typeof search.topic === "string" ? search.topic : undefined,
    cta: typeof search.cta === "string" ? search.cta : undefined,
    notes: typeof search.notes === "string" ? search.notes : undefined,
    destination_url:
      typeof search.destination_url === "string" ? search.destination_url : undefined,
    trend_report_id:
      typeof search.trend_report_id === "string" ? search.trend_report_id : undefined,
  }),
  component: ContentStudioPage,
});

const CHANNEL_LABEL: Record<string, string> = Object.fromEntries(
  CONTENT_CHANNELS.map((c) => [c.value, c.label]),
);
const LANGUAGE_LABEL: Record<string, string> = Object.fromEntries(
  CONTENT_LANGUAGES.map((l) => [l.value, l.label]),
);

const DEFAULT_CHANNELS = ["linkedin", "instagram", "whatsapp_status"];

interface PostRow {
  id: string;
  title: string;
  status: string;
  variants: ContentVariant[];
  created_at: string;
}

function ContentStudioPage() {
  const search = useSearch({ from: "/studio/content" });
  const gen = useServerFn(generateContent);
  const saveFn = useServerFn(updatePostVariants);

  const [topic, setTopic] = useState(search.topic ?? "");
  const [notes, setNotes] = useState(search.notes ?? "");
  const [cta, setCta] = useState(search.cta ?? "");
  const [destinationUrl, setDestinationUrl] = useState(search.destination_url ?? "");
  const [channels, setChannels] = useState<string[]>(DEFAULT_CHANNELS);
  const [languages, setLanguages] = useState<string[]>(["en", "te"]);
  const [generating, setGenerating] = useState(false);

  const [posts, setPosts] = useState<PostRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [editVariants, setEditVariants] = useState<ContentVariant[]>([]);
  const [editTitle, setEditTitle] = useState("");
  const [saving, setSaving] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("studio_posts")
      .select("id, title, status, variants, created_at")
      .order("created_at", { ascending: false });
    if (error) toast.error(error.message);
    const rows = (data ?? []).map((r) => ({
      ...r,
      variants: (Array.isArray(r.variants) ? r.variants : []) as unknown as ContentVariant[],
    })) as PostRow[];
    setPosts(rows);
    setLoading(false);
  };

  useEffect(() => {
    void load();
  }, []);

  const active = useMemo(() => posts.find((p) => p.id === activeId) ?? null, [posts, activeId]);

  useEffect(() => {
    if (active) {
      setEditVariants(active.variants.map((v) => ({ ...v })));
      setEditTitle(active.title);
    }
  }, [active]);

  const toggleChannel = (value: string) =>
    setChannels((prev) =>
      prev.includes(value) ? prev.filter((c) => c !== value) : [...prev, value],
    );
  const toggleLanguage = (value: string) =>
    setLanguages((prev) =>
      prev.includes(value) ? prev.filter((l) => l !== value) : [...prev, value],
    );

  const onGenerate = async () => {
    if (topic.trim().length < 3) {
      toast.error("Add a topic or brief first.");
      return;
    }
    if (channels.length === 0) {
      toast.error("Pick at least one channel.");
      return;
    }
    if (languages.length === 0) {
      toast.error("Pick at least one language.");
      return;
    }
    setGenerating(true);
    try {
      const post = await gen({
        data: {
          topic: topic.trim(),
          notes: notes.trim(),
          cta: cta.trim(),
          destination_url: destinationUrl.trim(),
          channels: channels as never,
          languages: languages as never,
          trend_report_id: search.trend_report_id,
        },
      });
      toast.success(`${post.variants.length} variants generated and saved as a draft`);
      await load();
      setActiveId(post.id);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setGenerating(false);
    }
  };

  const onSave = async () => {
    if (!active) return;
    setSaving(true);
    try {
      await saveFn({
        data: {
          id: active.id,
          title: editTitle.trim() || active.title,
          variants: editVariants.map((v) => ({
            channel: v.channel,
            language: v.language,
            body: v.body,
            hashtags: v.hashtags ?? [],
          })) as never,
        },
      });
      toast.success("Draft saved");
      await load();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const onDelete = async (id: string) => {
    if (!confirm("Delete this draft post?")) return;
    const { error } = await supabase.from("studio_posts").delete().eq("id", id);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Draft deleted");
    if (activeId === id) setActiveId(null);
    await load();
  };

  const copyVariant = async (key: string, body: string, hashtags: string[]) => {
    const text = hashtags.length ? `${body}\n\n${hashtags.map((h) => `#${h}`).join(" ")}` : body;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey((k) => (k === key ? null : k)), 1500);
    } catch {
      toast.error("Copy failed");
    }
  };

  return (
    <div className="space-y-6">
      <StudioPageHeader
        title="Content Studio"
        description="Generate trust-building, lead-focused content for every channel in English & Telugu — grounded in your Knowledge Base. One low-cost AI run produces all variants and saves them as an editable draft."
      />

      {/* Composer */}
      <Card className="space-y-4 p-4 sm:p-5">
        <div className="space-y-1.5">
          <Label htmlFor="topic">Topic / brief</Label>
          <Input
            id="topic"
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            placeholder="e.g. How MSME traders in Hyderabad can improve working-capital readiness"
            disabled={generating}
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="cta">Preferred CTA (optional)</Label>
            <Input
              id="cta"
              value={cta}
              onChange={(e) => setCta(e.target.value)}
              placeholder="e.g. Book a free consultation"
              disabled={generating}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="dest">Destination URL (optional)</Label>
            <Input
              id="dest"
              value={destinationUrl}
              onChange={(e) => setDestinationUrl(e.target.value)}
              placeholder="/contact"
              disabled={generating}
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="notes">Extra notes (optional)</Label>
          <Textarea
            id="notes"
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Angle, audience, offer details, or anything the AI should emphasise…"
            disabled={generating}
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label className="text-sm">Channels</Label>
            <div className="flex flex-wrap gap-3">
              {CONTENT_CHANNELS.map((c) => (
                <label
                  key={c.value}
                  className="flex cursor-pointer items-center gap-2 text-sm text-muted-foreground"
                >
                  <Checkbox
                    checked={channels.includes(c.value)}
                    onCheckedChange={() => toggleChannel(c.value)}
                    disabled={generating}
                  />
                  {c.label}
                </label>
              ))}
            </div>
          </div>
          <div className="space-y-2">
            <Label className="text-sm">Languages</Label>
            <div className="flex flex-wrap gap-3">
              {CONTENT_LANGUAGES.map((l) => (
                <label
                  key={l.value}
                  className="flex cursor-pointer items-center gap-2 text-sm text-muted-foreground"
                >
                  <Checkbox
                    checked={languages.includes(l.value)}
                    onCheckedChange={() => toggleLanguage(l.value)}
                    disabled={generating}
                  />
                  {l.label}
                </label>
              ))}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between gap-3">
          <p className="text-xs text-muted-foreground">
            {channels.length} channel{channels.length === 1 ? "" : "s"} × {languages.length}{" "}
            language{languages.length === 1 ? "" : "s"} ={" "}
            {channels.length * languages.length} variants in one run.
          </p>
          <Button onClick={() => void onGenerate()} disabled={generating} className="shrink-0">
            {generating ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <Sparkles className="mr-2 h-4 w-4" />
            )}
            {generating ? "Generating…" : "Generate content"}
          </Button>
        </div>
      </Card>

      {loading ? (
        <div className="flex items-center justify-center py-16">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : posts.length === 0 ? (
        <Card className="flex flex-col items-center justify-center gap-2 py-16 text-center">
          <PenLine className="h-8 w-8 text-muted-foreground" />
          <p className="text-sm font-medium">No content yet</p>
          <p className="max-w-sm text-sm text-muted-foreground">
            Generate your first set of channel variants above. They're saved as a draft you can
            edit, copy and (later) send to review.
          </p>
        </Card>
      ) : (
        <div className="grid gap-4 lg:grid-cols-[280px_1fr]">
          {/* Post list */}
          <div className="space-y-2">
            <div className="flex items-center justify-between px-1">
              <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Saved content
              </span>
              <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => void load()}>
                <RefreshCw className="h-3.5 w-3.5" />
              </Button>
            </div>
            {posts.map((p) => (
              <button
                key={p.id}
                onClick={() => setActiveId(p.id)}
                className={`w-full rounded-lg border p-3 text-left transition-colors ${
                  p.id === activeId
                    ? "border-primary bg-primary/5"
                    : "border-border hover:bg-muted/50"
                }`}
              >
                <div className="line-clamp-2 text-sm font-medium">{p.title}</div>
                <div className="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
                  <Badge variant="secondary" className="px-1.5 py-0 text-[10px]">
                    {p.status.replace("_", " ")}
                  </Badge>
                  <span>{p.variants.length} variants</span>
                </div>
              </button>
            ))}
          </div>

          {/* Active post editor */}
          <div className="space-y-3">
            {active ? (
              <>
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <Input
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    className="font-medium"
                  />
                  <div className="flex shrink-0 gap-2">
                    <Button onClick={() => void onSave()} disabled={saving} size="sm">
                      {saving ? (
                        <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                      ) : (
                        <Save className="mr-1.5 h-4 w-4" />
                      )}
                      Save
                    </Button>
                    <Button asChild variant="outline" size="sm">
                      <Link to="/studio/creative" search={{ post_id: active.id }}>
                        <ImageIcon className="mr-1.5 h-4 w-4" />
                        Add creatives
                      </Link>
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-destructive hover:text-destructive"
                      onClick={() => void onDelete(active.id)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>

                <div className="grid gap-3 xl:grid-cols-2">
                  {editVariants.map((v, i) => {
                    const key = `${v.channel}-${v.language}-${i}`;
                    return (
                      <Card key={key} className="flex flex-col gap-2 p-4">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex flex-wrap gap-1.5">
                            <Badge variant="outline">{CHANNEL_LABEL[v.channel] ?? v.channel}</Badge>
                            <Badge variant="secondary">
                              {LANGUAGE_LABEL[v.language] ?? v.language}
                            </Badge>
                          </div>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7"
                            onClick={() => void copyVariant(key, v.body, v.hashtags ?? [])}
                          >
                            {copiedKey === key ? (
                              <Check className="h-3.5 w-3.5 text-primary" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" />
                            )}
                          </Button>
                        </div>
                        <Textarea
                          rows={8}
                          value={v.body}
                          onChange={(e) =>
                            setEditVariants((prev) =>
                              prev.map((p, idx) =>
                                idx === i ? { ...p, body: e.target.value } : p,
                              ),
                            )
                          }
                          className="text-sm"
                        />
                        <Input
                          value={(v.hashtags ?? []).join(" ")}
                          onChange={(e) =>
                            setEditVariants((prev) =>
                              prev.map((p, idx) =>
                                idx === i
                                  ? {
                                      ...p,
                                      hashtags: e.target.value
                                        .split(/[\s,]+/)
                                        .map((h) => h.replace(/^#/, "").trim())
                                        .filter(Boolean),
                                    }
                                  : p,
                              ),
                            )
                          }
                          placeholder="hashtags (space separated)"
                          className="text-xs"
                        />
                      </Card>
                    );
                  })}
                </div>
              </>
            ) : (
              <Card className="flex items-center justify-center py-16 text-sm text-muted-foreground">
                Select a saved post to edit its variants.
              </Card>
            )}
          </div>
        </div>
      )}
      <StudioNextStep
        steps={[
          { to: "/studio/creative", label: "Creative Studio", hint: "Add on-brand visuals to this content" },
          { to: "/studio/review", label: "Review & Approve", hint: "Send it through the approval gate" },
        ]}
      />
    </div>
  );
}
