import { useEffect, useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import {
  Loader2,
  Brain,
  TrendingUp,
  Megaphone,
  LayoutGrid,
  Clock,
  Trophy,
  Save,
  Info,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { StudioPageHeader } from "@/components/studio/StudioPageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  buildInsights,
  FORMAT_OPTIONS,
  type GroupStat,
  type LearningMetric,
  type LearningPost,
  type TimeStat,
} from "@/lib/studio/learning";

export const Route = createFileRoute("/studio/learning")({
  component: LearningPage,
});

const MEASURABLE_STATUSES = ["approved", "scheduled", "published", "manual"];

const fmtInt = (v: number) => v.toLocaleString();
const fmtPct = (v: number) => `${(v * 100).toFixed(v >= 0.1 ? 1 : 2)}%`;

function LearningPage() {
  const [posts, setPosts] = useState<LearningPost[]>([]);
  const [metrics, setMetrics] = useState<LearningMetric[]>([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    const [postsRes, metricsRes] = await Promise.all([
      supabase
        .from("studio_posts")
        .select(
          "id, title, theme, format, cta_label, platforms, language, schedule_at, status, campaign_name",
        )
        .order("updated_at", { ascending: false }),
      supabase
        .from("studio_post_metrics")
        .select(
          "post_id, platform, reach, impressions, likes, comments, shares, clicks, leads_count, notes, recorded_at",
        ),
    ]);
    if (postsRes.error) toast.error(postsRes.error.message);
    if (metricsRes.error) toast.error(metricsRes.error.message);
    setPosts((postsRes.data as LearningPost[]) ?? []);
    setMetrics((metricsRes.data as LearningMetric[]) ?? []);
    setLoading(false);
  };

  useEffect(() => {
    void load();
  }, []);

  const insights = useMemo(() => buildInsights(posts, metrics), [posts, metrics]);

  const measurablePosts = useMemo(
    () => posts.filter((p) => MEASURABLE_STATUSES.includes(p.status)),
    [posts],
  );

  return (
    <div>
      <StudioPageHeader
        title="Marketing Intelligence"
        description="Learn from CredUnique's own results — which topics, platforms, CTAs, formats and posting times generate the most enquiries. Record results once a post is live, and the engine ranks what works."
      />

      {loading ? (
        <div className="flex justify-center py-16">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : (
        <Tabs defaultValue="insights">
          <TabsList className="mb-6">
            <TabsTrigger value="insights">
              <Brain className="mr-1.5 h-4 w-4" /> Insights
            </TabsTrigger>
            <TabsTrigger value="record">
              <Save className="mr-1.5 h-4 w-4" /> Record results
            </TabsTrigger>
          </TabsList>

          <TabsContent value="insights">
            <InsightsView insights={insights} />
          </TabsContent>

          <TabsContent value="record">
            <RecordView posts={measurablePosts} metrics={metrics} onSaved={load} />
          </TabsContent>
        </Tabs>
      )}
    </div>
  );
}

/* ----------------------------- Insights view ----------------------------- */

function InsightsView({ insights }: { insights: ReturnType<typeof buildInsights> }) {
  const { totals } = insights;

  if (totals.measuredPosts === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-border bg-card p-10 text-center">
        <Brain className="mx-auto mb-3 h-8 w-8 text-muted-foreground" />
        <p className="mx-auto max-w-md text-sm text-muted-foreground">
          No results recorded yet. Once a post is live, open the{" "}
          <span className="font-medium text-foreground">Record results</span> tab and enter its
          reach, engagement and enquiries. The engine then ranks your best topics, platforms,
          CTAs, formats and posting times — no AI credits used.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Totals */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <Stat label="Posts measured" value={fmtInt(totals.measuredPosts)} />
        <Stat label="Total reach" value={fmtInt(totals.reach)} />
        <Stat label="Engagement" value={fmtInt(totals.engagement)} />
        <Stat label="Clicks" value={fmtInt(totals.clicks)} />
        <Stat label="Enquiries" value={fmtInt(totals.leads)} highlight />
        <Stat label="Eng. rate" value={fmtPct(totals.engagementRate)} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <RankCard
          icon={TrendingUp}
          title="Top topics by enquiries"
          subtitle="Which themes generate the most leads"
          rows={insights.byTopic.slice(0, 6)}
          metric="leads"
          secondary="engagement"
        />
        <RankCard
          icon={Megaphone}
          title="Best platforms"
          subtitle="Lead conversion = enquiries ÷ reach"
          rows={insights.byPlatform}
          metric="leads"
          secondary="conversion"
        />
        <RankCard
          icon={LayoutGrid}
          title="Best content formats"
          subtitle="Carousel vs reel vs article and more"
          rows={insights.byFormat}
          metric="leads"
          secondary="engagementRate"
          emptyHint="Tag each post's format on the Record results tab to unlock this."
        />
        <RankCard
          icon={Megaphone}
          title="Best CTAs"
          subtitle="Which call-to-action drives enquiries"
          rows={insights.byCta}
          metric="leads"
          secondary="engagementRate"
          emptyHint="Add a CTA label on the Record results tab to unlock this."
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <TimeCard
          title="Best posting day"
          subtitle="Engagement by weekday"
          rows={insights.byWeekday}
        />
        <TimeCard
          title="Best posting time"
          subtitle="Engagement by time of day"
          rows={insights.byHourBucket}
        />
      </div>

      {/* Top posts */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Trophy className="h-4 w-4 text-[var(--gold)]" /> Top performing posts
          </CardTitle>
          <CardDescription>Ranked by enquiries, then engagement.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          {insights.topPosts.map((p, i) => (
            <div
              key={p.id}
              className="flex items-center justify-between gap-3 rounded-lg border border-border bg-background px-3 py-2"
            >
              <div className="flex min-w-0 items-center gap-3">
                <span className="w-5 shrink-0 text-sm font-semibold text-muted-foreground">
                  {i + 1}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-foreground">{p.title}</p>
                  <p className="text-xs text-muted-foreground">
                    {p.platforms.length ? p.platforms.join(", ") : "—"}
                  </p>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-4 text-right">
                <Metric label="Enquiries" value={fmtInt(p.leads)} strong />
                <Metric label="Eng." value={fmtInt(p.engagement)} />
                <Metric label="Reach" value={fmtInt(p.reach)} />
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}

function Stat({
  label,
  value,
  highlight,
}: {
  label: string;
  value: string;
  highlight?: boolean;
}) {
  return (
    <div className="rounded-xl border border-border bg-card p-3 shadow-card">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p
        className={`mt-0.5 text-lg font-semibold ${
          highlight ? "text-[var(--gold)]" : "text-foreground"
        }`}
      >
        {value}
      </p>
    </div>
  );
}

function Metric({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div>
      <p className="text-[10px] uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className={`text-sm ${strong ? "font-semibold text-foreground" : "text-foreground"}`}>
        {value}
      </p>
    </div>
  );
}

function RankCard({
  icon: Icon,
  title,
  subtitle,
  rows,
  metric,
  secondary,
  emptyHint,
}: {
  icon: typeof TrendingUp;
  title: string;
  subtitle: string;
  rows: GroupStat[];
  metric: "leads" | "engagement";
  secondary: "engagement" | "conversion" | "engagementRate";
  emptyHint?: string;
}) {
  const max = Math.max(1, ...rows.map((r) => r[metric]));
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Icon className="h-4 w-4 text-primary" /> {title}
        </CardTitle>
        <CardDescription>{subtitle}</CardDescription>
      </CardHeader>
      <CardContent>
        {rows.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {emptyHint ?? "Not enough data yet."}
          </p>
        ) : (
          <div className="space-y-3">
            {rows.map((r) => {
              const secondaryLabel =
                secondary === "conversion"
                  ? `${fmtPct(r.leadConversion)} conv.`
                  : secondary === "engagementRate"
                    ? `${fmtPct(r.engagementRate)} eng.`
                    : `${fmtInt(r.engagement)} eng.`;
              return (
                <div key={r.key}>
                  <div className="mb-1 flex items-center justify-between gap-2 text-sm">
                    <span className="truncate font-medium capitalize text-foreground">
                      {r.key}
                    </span>
                    <span className="shrink-0 text-muted-foreground">
                      <span className="font-semibold text-foreground">{fmtInt(r[metric])}</span>{" "}
                      {metric === "leads" ? "enquiries" : "eng."} · {secondaryLabel}
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-primary"
                      style={{ width: `${Math.max(4, (r[metric] / max) * 100)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function TimeCard({
  title,
  subtitle,
  rows,
}: {
  title: string;
  subtitle: string;
  rows: TimeStat[];
}) {
  const max = Math.max(1, ...rows.map((r) => r.engagement));
  const best = rows.reduce<TimeStat | null>(
    (acc, r) => (!acc || r.engagement > acc.engagement ? r : acc),
    null,
  );
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Clock className="h-4 w-4 text-primary" /> {title}
        </CardTitle>
        <CardDescription>
          {subtitle}
          {best ? (
            <>
              {" "}
              · Best: <span className="font-medium text-foreground">{best.key}</span>
            </>
          ) : null}
        </CardDescription>
      </CardHeader>
      <CardContent>
        {rows.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Schedule posts with a date/time to unlock timing insights.
          </p>
        ) : (
          <div className="space-y-3">
            {rows.map((r) => (
              <div key={r.key}>
                <div className="mb-1 flex items-center justify-between gap-2 text-sm">
                  <span className="truncate font-medium text-foreground">{r.key}</span>
                  <span className="shrink-0 text-muted-foreground">
                    <span className="font-semibold text-foreground">{fmtInt(r.engagement)}</span>{" "}
                    eng. · {fmtInt(r.leads)} enq.
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full bg-[var(--gold)]"
                    style={{ width: `${Math.max(4, (r.engagement / max) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

/* ----------------------------- Record view ------------------------------- */

const PLATFORM_CHOICES = ["Facebook", "Instagram", "LinkedIn", "X", "WhatsApp", "YouTube", "Website"];

function RecordView({
  posts,
  metrics,
  onSaved,
}: {
  posts: LearningPost[];
  metrics: LearningMetric[];
  onSaved: () => void;
}) {
  if (posts.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-border bg-card p-10 text-center">
        <Info className="mx-auto mb-3 h-8 w-8 text-muted-foreground" />
        <p className="mx-auto max-w-md text-sm text-muted-foreground">
          No live posts to measure yet. Approve, schedule or publish a post, then come back to
          record its results.
        </p>
      </div>
    );
  }
  return (
    <div className="space-y-4">
      <div className="flex items-start gap-2 rounded-lg border border-border bg-muted/40 p-3 text-xs text-muted-foreground">
        <Info className="mt-0.5 h-4 w-4 shrink-0" />
        <p>
          Enter the numbers from each platform's native insights after a post goes live. Tag the
          format and CTA so the engine can compare what works. Saving costs no AI credits.
        </p>
      </div>
      {posts.map((p) => (
        <RecordRow
          key={p.id}
          post={p}
          existing={metrics.filter((m) => m.post_id === p.id)}
          onSaved={onSaved}
        />
      ))}
    </div>
  );
}

function RecordRow({
  post,
  existing,
  onSaved,
}: {
  post: LearningPost;
  existing: LearningMetric[];
  onSaved: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [format, setFormat] = useState(post.format ?? "");
  const [cta, setCta] = useState(post.cta_label ?? "");
  const [platform, setPlatform] = useState(
    post.platforms?.[0] ?? PLATFORM_CHOICES[0],
  );

  const prefill = existing.find((m) => m.platform === platform);
  const [vals, setVals] = useState({
    reach: "",
    likes: "",
    comments: "",
    shares: "",
    clicks: "",
    leads_count: "",
  });

  // Sync prefill when platform changes / dialog opens.
  useEffect(() => {
    const m = existing.find((x) => x.platform === platform);
    setVals({
      reach: m?.reach != null ? String(m.reach) : "",
      likes: m?.likes != null ? String(m.likes) : "",
      comments: m?.comments != null ? String(m.comments) : "",
      shares: m?.shares != null ? String(m.shares) : "",
      clicks: m?.clicks != null ? String(m.clicks) : "",
      leads_count: m?.leads_count != null ? String(m.leads_count) : "",
    });
  }, [platform, existing]);

  const toInt = (s: string) => {
    const v = parseInt(s, 10);
    return Number.isFinite(v) && v >= 0 ? v : 0;
  };

  const save = async () => {
    setSaving(true);
    // Persist post-level tags (format + CTA) if changed.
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
        likes: toInt(vals.likes),
        comments: toInt(vals.comments),
        shares: toInt(vals.shares),
        clicks: toInt(vals.clicks),
        leads_count: toInt(vals.leads_count),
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
    setOpen(false);
    onSaved();
  };

  const totalLeads = existing.reduce((s, m) => s + (m.leads_count ?? 0), 0);

  return (
    <div className="rounded-xl border border-border bg-card p-4 shadow-card">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="mb-1 flex flex-wrap items-center gap-2">
            <Badge variant="outline">{post.status.replace("_", " ")}</Badge>
            {post.format && <Badge variant="secondary" className="capitalize">{post.format}</Badge>}
            <span className="truncate font-medium text-foreground">{post.title}</span>
          </div>
          <p className="text-xs text-muted-foreground">
            {existing.length
              ? `${existing.length} platform${existing.length > 1 ? "s" : ""} measured · ${totalLeads} enquiries`
              : "No results recorded yet"}
          </p>
        </div>
        <Button variant={open ? "secondary" : "outline"} size="sm" onClick={() => setOpen((o) => !o)}>
          {open ? "Close" : "Record results"}
        </Button>
      </div>

      {open && (
        <div className="mt-4 space-y-4 border-t border-border pt-4">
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

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {(
              [
                ["reach", "Reach"],
                ["likes", "Likes"],
                ["comments", "Comments"],
                ["shares", "Shares"],
                ["clicks", "Clicks"],
                ["leads_count", "Enquiries"],
              ] as const
            ).map(([key, label]) => (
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

          <div className="flex justify-end">
            <Button size="sm" onClick={save} disabled={saving}>
              {saving ? (
                <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
              ) : (
                <Save className="mr-1.5 h-4 w-4" />
              )}
              Save results
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
