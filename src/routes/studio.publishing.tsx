import { useCallback, useEffect, useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import {
  Loader2,
  Send,
  CalendarClock,
  CheckCircle2,
  XCircle,
  Copy,
  Download,
  ImageIcon,
  Video,
  Hash,
  Rocket,
  History,
  BarChart3,
  AlertTriangle,
  ExternalLink,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import {
  schedulePost,
  unschedulePost,
  publishPostNow,
  getPlatformConnections,
  retryPublishTarget,
  markManualTargetDone,
} from "@/lib/studio/publishing.functions";
import { StudioPageHeader } from "@/components/studio/StudioPageHeader";
import { StudioNextStep } from "@/components/studio/StudioNextStep";
import { PublishReviewDialog } from "@/components/studio/PublishReviewDialog";
import {
  RecordResultsDialog,
  type RecordResultsMetric,
} from "@/components/studio/RecordResultsDialog";
import { Link } from "@tanstack/react-router";
import { Settings2, Zap, Hand } from "lucide-react";
import { platformMeta, type PlatformConnection } from "@/lib/studio/publishing";
import { creativeFilename } from "@/lib/studio/creative/formats";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

export const Route = createFileRoute("/studio/publishing")({
  component: PublishingPage,
});

const BUCKET = "studio-assets";

interface Variant {
  channel: string;
  language: string;
  body: string;
  hashtags?: string[];
}

interface AssetRow {
  id: string;
  asset_type: string;
  storage_path: string;
  title: string | null;
  original_name: string | null;
  source: string | null;
  creative_type: string | null;
  aspect: string | null;
  mime_type: string | null;
  width: number | null;
  height: number | null;
  metadata: { platform?: string | null } | null;
}

interface PostRow {
  id: string;
  title: string;
  status: string;
  platforms: string[];
  language: string;
  variants: Variant[];
  asset_ids: string[];
  schedule_at: string | null;
  destination_url: string | null;
  campaign_name: string | null;
  format: string | null;
  cta_label: string | null;
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
  utm_content: string | null;
  updated_at: string;
}

const STATUS_VARIANT: Record<string, "default" | "secondary" | "outline" | "destructive"> = {
  approved: "default",
  scheduled: "default",
  published: "secondary",
  partial: "outline",
  failed: "destructive",
};

interface TargetRow {
  id: string;
  post_id: string;
  platform: string;
  mode: string;
  status: string;
  error: string | null;
  platform_post_id: string | null;
  permalink: string | null;
}

function toLocalInputValue(d: Date): string {
  const off = d.getTimezoneOffset();
  return new Date(d.getTime() - off * 60000).toISOString().slice(0, 16);
}

function fmt(iso: string | null): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function PublishingPage() {
  const [rows, setRows] = useState<PostRow[]>([]);
  const [assets, setAssets] = useState<Map<string, AssetRow>>(new Map());
  const [urls, setUrls] = useState<Map<string, string>>(new Map());
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [when, setWhen] = useState<Record<string, string>>({});
  const [metricsByPost, setMetricsByPost] = useState<Map<string, RecordResultsMetric[]>>(new Map());
  const [recordFor, setRecordFor] = useState<PostRow | null>(null);
  const [connections, setConnections] = useState<Record<string, PlatformConnection>>({});
  const [targets, setTargets] = useState<Map<string, TargetRow[]>>(new Map());

  const retryFn = useServerFn(retryPublishTarget);
  const markDoneFn = useServerFn(markManualTargetDone);

  const scheduleFn = useServerFn(schedulePost);
  const unscheduleFn = useServerFn(unschedulePost);
  const publishFn = useServerFn(publishPostNow);
  const connectionsFn = useServerFn(getPlatformConnections);

  const load = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("studio_posts")
      .select(
        "id, title, status, platforms, language, variants, asset_ids, schedule_at, destination_url, campaign_name, format, cta_label, utm_source, utm_medium, utm_campaign, utm_content, updated_at",
      )
      .in("status", ["approved", "scheduled", "published", "partial", "failed"])
      .order("updated_at", { ascending: false });
    if (error) {
      toast.error(error.message);
      setLoading(false);
      return;
    }
    const posts = (data as unknown as PostRow[]) ?? [];
    setRows(posts);

    // Load any results already recorded for these posts (for prefill + status).
    const postIds = posts.map((p) => p.id);
    if (postIds.length > 0) {
      const { data: metricData } = await supabase
        .from("studio_post_metrics")
        .select("post_id, platform, reach, impressions, likes, comments, shares, clicks, leads_count, notes")
        .in("post_id", postIds);
      const byPost = new Map<string, RecordResultsMetric[]>();
      for (const m of (metricData as (RecordResultsMetric & { post_id: string })[]) ?? []) {
        const list = byPost.get(m.post_id) ?? [];
        list.push(m);
        byPost.set(m.post_id, list);
      }
      setMetricsByPost(byPost);
    } else {
      setMetricsByPost(new Map());
    }

    const assetIds = Array.from(new Set(posts.flatMap((p) => p.asset_ids ?? [])));
    if (assetIds.length > 0) {
      const { data: assetData } = await supabase
        .from("studio_assets")
        .select(
          "id, asset_type, storage_path, title, original_name, source, creative_type, aspect, mime_type, width, height, metadata",
        )
        .in("id", assetIds);
      const aRows = (assetData as AssetRow[]) ?? [];
      setAssets(new Map(aRows.map((a) => [a.id, a])));
      const paths = aRows.map((a) => a.storage_path);
      if (paths.length > 0) {
        const { data: signed } = await supabase.storage.from(BUCKET).createSignedUrls(paths, 3600);
        setUrls(
          new Map(
            (signed ?? [])
              .filter((s) => s.path && s.signedUrl)
              .map((s) => [s.path as string, s.signedUrl as string]),
          ),
        );
      }
    } else {
      setAssets(new Map());
      setUrls(new Map());
    }

    // Per-platform publish targets (status, retry/manual handoff).
    if (postIds.length > 0) {
      const { data: targetData } = await supabase
        .from("studio_publish_targets")
        .select("id, post_id, platform, mode, status, error, platform_post_id, permalink")
        .in("post_id", postIds);
      const byPost = new Map<string, TargetRow[]>();
      for (const t of (targetData as unknown as TargetRow[]) ?? []) {
        const list = byPost.get(t.post_id) ?? [];
        list.push(t);
        byPost.set(t.post_id, list);
      }
      setTargets(byPost);
    } else {
      setTargets(new Map());
    }

    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    void (async () => {
      try {
        const list = await connectionsFn();
        setConnections(Object.fromEntries(list.map((c) => [c.key, c])));
      } catch {
        // Non-fatal: routing falls back to manual until connections resolve.
      }
    })();
  }, [connectionsFn]);

  const now = Date.now();
  const approved = useMemo(() => rows.filter((r) => r.status === "approved"), [rows]);
  const scheduled = useMemo(
    () =>
      rows
        .filter((r) => r.status === "scheduled")
        .sort((a, b) => (a.schedule_at ?? "").localeCompare(b.schedule_at ?? "")),
    [rows],
  );
  const actionNeeded = useMemo(() => rows.filter((r) => ["partial", "failed"].includes(r.status)), [rows]);
  const published = useMemo(() => rows.filter((r) => r.status === "published"), [rows]);

  // Final-review dialog state (shared by schedule + publish, both modes).
  const [review, setReview] = useState<{
    post: PostRow;
    intent: "schedule" | "publish";
    scheduleAt: string | null;
  } | null>(null);
  

  const runAction = async (id: string, fn: () => Promise<unknown>, msg: string) => {
    setBusy(id);
    try {
      await fn();
      toast.success(msg);
      await load();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const openSchedule = (p: PostRow) => {
    const value = when[p.id];
    if (!value) {
      toast.error("Pick a date and time first.");
      return;
    }
    setReview({ post: p, intent: "schedule", scheduleAt: new Date(value).toISOString() });
  };

  const openPublish = (p: PostRow) => {
    setReview({ post: p, intent: "publish", scheduleAt: p.schedule_at ?? null });
  };

  const confirmReview = async () => {
    if (!review) return;
    const { post, intent, scheduleAt } = review;
    setBusy(post.id);
    let publishStatus: string | null = null;
    try {
      if (intent === "schedule") {
        await scheduleFn({ data: { id: post.id, scheduleAt: scheduleAt! } });
        toast.success("Scheduled — it'll auto-publish when due.");
      } else {
        const summary = await publishFn({ data: { id: post.id } });
        publishStatus = summary.postStatus;
        const autoOk = summary.targets.filter((t) => t.status === "published").length;
        const failed = summary.targets.filter((t) => t.status === "failed").length;
        const manual = summary.targets.filter((t) => t.mode === "manual").length;
        const parts: string[] = [];
        if (autoOk) parts.push(`${autoOk} auto-published`);
        if (manual) parts.push(`${manual} ready for manual posting`);
        if (failed) parts.push(`${failed} failed`);
        if (failed || summary.postStatus === "partial") toast.error(`Needs attention: ${parts.join(", ")}`);
        else toast.success(parts.length ? parts.join(" · ") : "Publishing complete");
      }
      setReview(null);
      await load();
      // Make recording performance part of the publish flow: Publish → Record Results.
      if (intent === "publish" && publishStatus && !["partial", "failed"].includes(publishStatus)) {
        toast.info("Once it's live, record the results so the Learning Engine can learn from it.");
        setRecordFor({ ...post, status: "published" });
      }

    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(null);
    }
  };


  const copyPackage = async (p: PostRow) => {
    const text = p.variants
      .map((v) => {
        const tags = v.hashtags && v.hashtags.length ? `\n\n${v.hashtags.join(" ")}` : "";
        return `— ${v.channel.replace(/_/g, " ")} (${v.language.toUpperCase()}) —\n${v.body}${tags}`;
      })
      .join("\n\n────────\n\n");
    try {
      await navigator.clipboard.writeText(text);
      toast.success("Copy text copied to clipboard");
    } catch {
      toast.error("Clipboard unavailable in this context");
    }
  };

  const renderPackage = (p: PostRow) => {
    const linked = (p.asset_ids ?? []).map((id) => assets.get(id)).filter(Boolean) as AssetRow[];
    return (
      <div className="space-y-3">
        <div className="grid gap-3 sm:grid-cols-2">
          {p.variants.map((v, i) => (
            <div key={i} className="rounded-lg border border-border bg-muted/30 p-3">
              <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
                <Badge variant="secondary" className="text-[10px]">
                  {v.channel.replace(/_/g, " ")}
                </Badge>
                <Badge variant="outline" className="text-[10px]">
                  {v.language.toUpperCase()}
                </Badge>
              </div>
              <p className="whitespace-pre-wrap text-xs text-foreground/90 line-clamp-[10]">
                {v.body}
              </p>
              {v.hashtags && v.hashtags.length > 0 && (
                <p className="mt-1.5 flex items-center gap-1 text-[10px] text-muted-foreground">
                  <Hash className="h-3 w-3" />
                  {v.hashtags.join(" ")}
                </p>
              )}
            </div>
          ))}
        </div>

        <div>
          <p className="mb-1.5 text-xs font-medium text-muted-foreground">
            Creatives ({linked.length})
          </p>
          {linked.length === 0 ? (
            <p className="text-xs text-muted-foreground">No creatives linked to this package.</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {linked.map((a) => {
                const url = urls.get(a.storage_path);
                return (
                  <a
                    key={a.id}
                    href={url ?? "#"}
                    download={a.original_name ?? a.title ?? undefined}
                    target="_blank"
                    rel="noreferrer"
                    className="group relative h-20 w-20 overflow-hidden rounded-lg border border-border bg-muted"
                    title={`Download ${a.title ?? a.original_name ?? "creative"}`}
                  >
                    {a.asset_type === "video" ? (
                      url ? (
                        <video src={url} className="h-full w-full object-cover" muted />
                      ) : (
                        <div className="flex h-full items-center justify-center">
                          <Video className="h-5 w-5 text-muted-foreground" />
                        </div>
                      )
                    ) : url ? (
                      <img src={url} alt={a.title ?? "creative"} className="h-full w-full object-cover" />
                    ) : (
                      <div className="flex h-full items-center justify-center">
                        <ImageIcon className="h-5 w-5 text-muted-foreground" />
                      </div>
                    )}
                    <span className="absolute inset-0 hidden items-center justify-center bg-foreground/40 group-hover:flex">
                      <Download className="h-4 w-4 text-background" />
                    </span>
                  </a>
                );
              })}
            </div>
          )}
        </div>

        {(() => {
          const tl = targets.get(p.id) ?? [];
          if (tl.length === 0) return null;
          return (
            <div className="rounded-lg border border-border bg-muted/30 p-3">
              <p className="mb-2 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                Publishing targets
              </p>
              <div className="space-y-1.5">
                {tl.map((t) => {
                  const meta = platformMeta(t.platform);
                  const failed = t.status === "failed";
                  const manual = t.mode === "manual" && t.status !== "published";
                  return (
                    <div key={t.platform} className="flex items-center gap-2 text-xs">
                      <Badge
                        variant={
                          failed
                            ? "destructive"
                            : t.status === "published"
                              ? "secondary"
                              : "outline"
                        }
                        className="gap-1 text-[10px]"
                      >
                        {t.mode === "auto" ? <Zap className="h-3 w-3" /> : <Hand className="h-3 w-3" />}
                        {meta.label}
                      </Badge>
                      <span className="text-muted-foreground">{t.status}</span>
                      {t.status === "published" && t.permalink ? (
                        <a
                          href={t.permalink}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-primary hover:underline"
                        >
                          <ExternalLink className="h-3 w-3" />
                          View Live Post
                        </a>
                      ) : null}
                      {t.error ? (
                        <span className="truncate text-destructive">{t.error}</span>
                      ) : null}
                      {failed && t.mode === "auto" && (
                        <Button
                          size="sm"
                          variant="outline"
                          className="ml-auto h-7"
                          disabled={busy === p.id}
                          onClick={async () => {
                            setBusy(p.id);
                            try {
                              await retryFn({ data: { targetId: t.id } });
                              toast.success(`Retried ${meta.label}`);
                              await load();
                            } catch (e) {
                              toast.error((e as Error).message);
                            } finally {
                              setBusy(null);
                            }
                          }}
                        >
                          Retry
                        </Button>
                      )}
                      {manual && (
                        <Button
                          size="sm"
                          variant="ghost"
                          className="ml-auto h-7"
                          disabled={busy === p.id}
                          onClick={async () => {
                            setBusy(p.id);
                            try {
                              await markDoneFn({ data: { targetId: t.id } });
                              toast.success(`Marked ${meta.label} posted`);
                              await load();
                            } catch (e) {
                              toast.error((e as Error).message);
                            } finally {
                              setBusy(null);
                            }
                          }}
                        >
                          Mark posted
                        </Button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })()}

        <div className="flex flex-wrap gap-2 pt-1">
          <Button size="sm" variant="outline" onClick={() => copyPackage(p)}>
            <Copy className="mr-1.5 h-4 w-4" /> Copy text
          </Button>
        </div>
      </div>

    );
  };

  const connList = Object.values(connections);
  const autoCount = connList.filter((c) => c.mode === "auto").length;

  return (
    <div>
      <StudioPageHeader
        title="Publishing"
        description="Your single publishing workspace. Every schedule or publish opens a final review screen, then the engine detects each platform's capability and connected credentials — publishing automatically via official APIs where connected, and preparing a one-click manual handoff everywhere else."
      />

      {connList.length > 0 && (
        <div className="mb-6 flex flex-wrap items-center gap-2 rounded-2xl border border-border bg-card p-3">
          <span className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
            Connections
          </span>
          {connList.map((c) => (
            <Badge
              key={c.key}
              variant={c.mode === "auto" ? "default" : "outline"}
              className="gap-1 text-[10px]"
            >
              {c.mode === "auto" ? (
                <Zap className="h-3 w-3" />
              ) : (
                <Hand className="h-3 w-3" />
              )}
              {c.label}
            </Badge>
          ))}
          <span className="text-[11px] text-muted-foreground">
            {autoCount} automatic · {connList.length - autoCount} manual
          </span>
          <Button asChild size="sm" variant="outline" className="ml-auto">
            <Link to="/studio/settings">
              <Settings2 className="mr-1.5 h-4 w-4" /> Settings
            </Link>
          </Button>
        </div>
      )}




      {loading ? (
        <div className="flex justify-center py-16">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : (
        <div className="space-y-10">
          {/* Scheduled */}
          <section>
            <div className="mb-3 flex items-center gap-2">
              <CalendarClock className="h-4 w-4 text-primary" />
              <h2 className="text-sm font-semibold text-foreground">
                Scheduled ({scheduled.length})
              </h2>
            </div>
            {scheduled.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-border bg-card p-8 text-center">
                <CalendarClock className="mx-auto mb-3 h-7 w-7 text-muted-foreground" />
                <p className="text-sm text-muted-foreground">
                  Nothing scheduled. Approve a package in Review, then schedule it below.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {scheduled.map((p) => {
                  const due = p.schedule_at ? new Date(p.schedule_at).getTime() <= now : false;
                  return (
                    <Card key={p.id} className="p-5 shadow-card">
                      <div className="mb-3 flex flex-wrap items-center gap-2">
                        <Badge variant={due ? "default" : "outline"}>
                          {due ? "Due now" : "Scheduled"}
                        </Badge>
                        <Badge variant="outline">{p.language.toUpperCase()}</Badge>
                        <span className="font-medium text-foreground">{p.title}</span>
                        <span className="text-xs text-muted-foreground">· {fmt(p.schedule_at)}</span>
                      </div>
                      {renderPackage(p)}
                      <div className="mt-4 flex flex-wrap gap-2 border-t border-border pt-4">
                        <Button
                          size="sm"
                          onClick={() => openPublish(p)}
                          disabled={busy === p.id}
                        >
                          {busy === p.id ? (
                            <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                          ) : (
                            <Rocket className="mr-1.5 h-4 w-4" />
                          )}
                          Review &amp; publish
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() =>
                            runAction(p.id, () => unscheduleFn({ data: { id: p.id } }), "Unscheduled")
                          }
                          disabled={busy === p.id}
                        >
                          <XCircle className="mr-1.5 h-4 w-4" /> Unschedule
                        </Button>
                      </div>
                    </Card>
                  );
                })}
              </div>
            )}
          </section>

          {/* Approved — ready to schedule / publish */}
          <section>
            <div className="mb-3 flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-primary" />
              <h2 className="text-sm font-semibold text-foreground">
                Approved &amp; ready ({approved.length})
              </h2>
            </div>
            {approved.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No approved packages waiting. Approve content in Review &amp; Approve first.
              </p>
            ) : (
              <div className="space-y-4">
                {approved.map((p) => (
                  <Card key={p.id} className="p-5 shadow-card">
                    <div className="mb-3 flex flex-wrap items-center gap-2">
                      <Badge variant={STATUS_VARIANT[p.status] ?? "secondary"}>approved</Badge>
                      <Badge variant="outline">{p.language.toUpperCase()}</Badge>
                      <span className="font-medium text-foreground">{p.title}</span>
                    </div>
                    {renderPackage(p)}
                    <div className="mt-4 flex flex-wrap items-end gap-2 border-t border-border pt-4">
                      <div className="flex flex-col gap-1">
                        <label className="text-[11px] font-medium text-muted-foreground">
                          Schedule for
                        </label>
                        <Input
                          type="datetime-local"
                          value={when[p.id] ?? ""}
                          min={toLocalInputValue(new Date())}
                          onChange={(e) => setWhen((w) => ({ ...w, [p.id]: e.target.value }))}
                          className="h-9 w-[15rem] text-sm"
                        />
                      </div>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => openSchedule(p)}
                        disabled={busy === p.id}
                      >
                        {busy === p.id ? (
                          <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                        ) : (
                          <CalendarClock className="mr-1.5 h-4 w-4" />
                        )}
                        Review &amp; schedule
                      </Button>
                      <Button
                        size="sm"
                        onClick={() => openPublish(p)}
                        disabled={busy === p.id}
                      >
                        <Rocket className="mr-1.5 h-4 w-4" /> Review &amp; publish
                      </Button>
                    </div>
                  </Card>
                ))}
              </div>
            )}
          </section>

          {/* Action needed — partial/failed publish attempts */}
          {actionNeeded.length > 0 && (
            <section>
              <div className="mb-3 flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-destructive" />
                <h2 className="text-sm font-semibold text-foreground">
                  Needs attention ({actionNeeded.length})
                </h2>
              </div>
              <div className="space-y-4">
                {actionNeeded.map((p) => (
                  <Card key={p.id} className="p-5 shadow-card">
                    <div className="mb-3 flex flex-wrap items-center gap-2">
                      <Badge variant={STATUS_VARIANT[p.status] ?? "outline"}>{p.status}</Badge>
                      <Badge variant="outline">{p.language.toUpperCase()}</Badge>
                      <span className="font-medium text-foreground">{p.title}</span>
                    </div>
                    {renderPackage(p)}
                    <div className="mt-4 flex flex-wrap gap-2 border-t border-border pt-4">
                      <Button size="sm" onClick={() => openPublish(p)} disabled={busy === p.id}>
                        {busy === p.id ? (
                          <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                        ) : (
                          <Rocket className="mr-1.5 h-4 w-4" />
                        )}
                        Review &amp; retry publish
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => copyPackage(p)}>
                        <Copy className="mr-1.5 h-4 w-4" /> Copy
                      </Button>
                    </div>
                  </Card>
                ))}
              </div>
            </section>
          )}

          {/* Published history */}
          {published.length > 0 && (
            <section>
              <div className="mb-3 flex items-center gap-2">
                <History className="h-4 w-4 text-muted-foreground" />
                <h2 className="text-sm font-semibold text-foreground">
                  Published ({published.length})
                </h2>
              </div>
              <div className="space-y-2">
                {published.slice(0, 20).map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between gap-4 rounded-xl border border-border bg-card px-4 py-3"
                  >
                    <div className="min-w-0">
                      <div className="mb-0.5 flex items-center gap-2">
                        <Badge variant="secondary">published</Badge>
                        <span className="truncate text-sm font-medium text-foreground">
                          {p.title}
                        </span>
                        {(metricsByPost.get(p.id)?.length ?? 0) > 0 && (
                          <Badge variant="outline" className="text-[10px]">
                            results recorded
                          </Badge>
                        )}
                      </div>
                      <p className="truncate text-xs text-muted-foreground">
                        {(p.platforms ?? []).join(", ") || "—"} · {fmt(p.updated_at)}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <Button size="sm" variant="outline" onClick={() => setRecordFor(p)}>
                        <BarChart3 className="mr-1.5 h-4 w-4" /> Record results
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => copyPackage(p)}>
                        <Copy className="mr-1.5 h-4 w-4" /> Copy
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      <PublishReviewDialog
        open={!!review}
        onOpenChange={(v) => !v && setReview(null)}
        intent={review?.intent ?? "publish"}
        scheduleAt={review?.scheduleAt ?? null}
        post={review?.post ?? null}
        assets={assets}
        urls={urls}
        connections={connections}
        busy={!!review && busy === review.post.id}
        onConfirm={confirmReview}
      />

      <RecordResultsDialog
        open={!!recordFor}
        onOpenChange={(v) => !v && setRecordFor(null)}
        post={recordFor}
        existing={recordFor ? metricsByPost.get(recordFor.id) ?? [] : []}
        onSaved={load}
      />
      <StudioNextStep
        steps={[
          { to: "/studio/leads", label: "Leads", hint: "See the enquiries your posts generate" },
          { to: "/studio/learning", label: "Marketing Intelligence", hint: "Record results and learn what works" },
        ]}
      />
    </div>
  );
}
