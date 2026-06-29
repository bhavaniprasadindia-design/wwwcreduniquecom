import { useMemo, useState } from "react";
import {
  Copy,
  Download,
  ExternalLink,
  Hash,
  ImageIcon,
  Video,
  Link2,
  Tag,
  CalendarClock,
  Megaphone,
  Send,
  Rocket,
  Loader2,
  CheckCircle2,
  Zap,
  Hand,
} from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  PLATFORMS,
  platformMeta,
  canDirectPublish,
  pendingDirectPlatforms,
  buildTrackedUrl,
  utmEntries,
  type PublishMode,
} from "@/lib/studio/publishing";

export interface ReviewVariant {
  channel: string;
  language: string;
  body: string;
  hashtags?: string[];
}

export interface ReviewAsset {
  id: string;
  asset_type: string;
  storage_path: string;
  title: string | null;
  original_name: string | null;
}

export interface ReviewPost {
  id: string;
  title: string;
  platforms: string[];
  language: string;
  variants: ReviewVariant[];
  asset_ids: string[];
  campaign_name: string | null;
  destination_url: string | null;
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
  utm_content: string | null;
}

function Field({
  icon: Icon,
  label,
  children,
}: {
  icon: typeof Tag;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-lg border border-border bg-muted/30 p-3">
      <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
        <Icon className="h-3.5 w-3.5" />
        {label}
      </div>
      {children}
    </div>
  );
}

export function PublishReviewDialog({
  open,
  onOpenChange,
  intent,
  scheduleAt,
  post,
  assets,
  urls,
  mode,
  onModeChange,
  busy,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  intent: "schedule" | "publish";
  scheduleAt: string | null;
  post: ReviewPost | null;
  assets: Map<string, ReviewAsset>;
  urls: Map<string, string>;
  mode: PublishMode;
  onModeChange: (m: PublishMode) => void;
  busy: boolean;
  onConfirm: () => void;
}) {
  const [copied, setCopied] = useState(false);

  const linked = useMemo(
    () =>
      (post?.asset_ids ?? [])
        .map((id) => assets.get(id))
        .filter(Boolean) as ReviewAsset[],
    [post, assets],
  );
  const images = linked.filter((a) => a.asset_type !== "video");
  const videos = linked.filter((a) => a.asset_type === "video");

  if (!post) return null;

  const trackedUrl = buildTrackedUrl(post);
  const utms = utmEntries(post);
  const directReady = canDirectPublish(post.platforms);
  const pending = pendingDirectPlatforms(post.platforms);

  const fullText = post.variants
    .map((v) => {
      const tags = v.hashtags && v.hashtags.length ? `\n\n${v.hashtags.join(" ")}` : "";
      return `— ${platformMeta(v.channel).label} (${v.language.toUpperCase()}) —\n${v.body}${tags}`;
    })
    .join("\n\n────────\n\n");

  const copyAll = async () => {
    try {
      await navigator.clipboard.writeText(fullText);
      setCopied(true);
      toast.success("All content copied");
      setTimeout(() => setCopied(false), 1500);
    } catch {
      toast.error("Clipboard unavailable in this context");
    }
  };

  const downloadAsset = (a: ReviewAsset) => {
    const url = urls.get(a.storage_path);
    if (!url) {
      toast.error("Asset still loading — try again in a moment.");
      return;
    }
    const link = document.createElement("a");
    link.href = url;
    link.download = a.original_name ?? a.title ?? "creative";
    link.target = "_blank";
    link.rel = "noreferrer";
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  const openPlatform = (key: string) => {
    const meta = platformMeta(key);
    // Prefill text via share intent when supported (e.g. X), else open composer.
    const primary =
      post.variants.find((v) => v.channel === key) ?? post.variants[0];
    const href =
      meta.intent && primary
        ? meta.intent(
            (primary.body +
              (primary.hashtags?.length ? `\n\n${primary.hashtags.join(" ")}` : "")
            ).slice(0, 280),
            trackedUrl ?? undefined,
          )
        : meta.openUrl;
    window.open(href, "_blank", "noopener,noreferrer");
  };

  const confirmLabel =
    intent === "schedule"
      ? "Confirm & schedule"
      : mode === "direct"
        ? "Confirm & publish via APIs"
        : "Confirm & mark published";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            {intent === "schedule" ? (
              <CalendarClock className="h-5 w-5 text-primary" />
            ) : (
              <Rocket className="h-5 w-5 text-primary" />
            )}
            Final review — {post.title}
          </DialogTitle>
          <DialogDescription>
            Confirm everything below before {intent === "schedule" ? "scheduling" : "publishing"}.
            This is your last checkpoint.
          </DialogDescription>
        </DialogHeader>

        {/* Publish mode toggle (shared workflow for both modes) */}
        <div className="rounded-xl border border-border bg-card p-3">
          <p className="mb-2 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
            Publishing mode
          </p>
          <div className="grid gap-2 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => onModeChange("manual")}
              className={`flex items-start gap-2 rounded-lg border p-3 text-left transition ${
                mode === "manual"
                  ? "border-primary bg-primary/5 ring-1 ring-primary"
                  : "border-border hover:bg-muted/40"
              }`}
            >
              <Hand className="mt-0.5 h-4 w-4 text-primary" />
              <span>
                <span className="block text-sm font-medium text-foreground">Manual</span>
                <span className="block text-xs text-muted-foreground">
                  Copy text, download creatives & videos, one-click open each platform.
                </span>
              </span>
            </button>
            <button
              type="button"
              onClick={() => directReady && onModeChange("direct")}
              disabled={!directReady}
              className={`flex items-start gap-2 rounded-lg border p-3 text-left transition disabled:cursor-not-allowed disabled:opacity-60 ${
                mode === "direct"
                  ? "border-primary bg-primary/5 ring-1 ring-primary"
                  : "border-border hover:bg-muted/40"
              }`}
            >
              <Zap className="mt-0.5 h-4 w-4 text-primary" />
              <span>
                <span className="block text-sm font-medium text-foreground">
                  Direct publish
                </span>
                <span className="block text-xs text-muted-foreground">
                  {directReady
                    ? "Publish automatically via official platform APIs."
                    : "Future — connect Meta, LinkedIn, X & YouTube APIs to enable."}
                </span>
              </span>
            </button>
          </div>
          {mode === "direct" && !directReady && (
            <p className="mt-2 text-xs text-destructive">
              Not connected: {pending.map((p) => platformMeta(p).label).join(", ")}
            </p>
          )}
        </div>

        {/* Meta fields grid */}
        <div className="grid gap-3 sm:grid-cols-2">
          <Field icon={Send} label="Selected platforms">
            {post.platforms.length ? (
              <div className="flex flex-wrap gap-1.5">
                {post.platforms.map((p) => (
                  <Badge key={p} variant="secondary" className="text-[10px]">
                    {platformMeta(p).label}
                  </Badge>
                ))}
              </div>
            ) : (
              <span className="text-xs text-muted-foreground">—</span>
            )}
          </Field>

          <Field icon={CalendarClock} label="Scheduled time">
            <span className="text-sm text-foreground">
              {intent === "schedule" && scheduleAt
                ? new Date(scheduleAt).toLocaleString(undefined, {
                    dateStyle: "medium",
                    timeStyle: "short",
                  })
                : "Publish now"}
            </span>
          </Field>

          <Field icon={Megaphone} label="Campaign name">
            <span className="text-sm text-foreground">{post.campaign_name || "—"}</span>
          </Field>

          <Field icon={Link2} label="Destination URL">
            {trackedUrl ? (
              <a
                href={trackedUrl}
                target="_blank"
                rel="noreferrer"
                className="block break-all text-xs text-primary underline-offset-2 hover:underline"
              >
                {trackedUrl}
              </a>
            ) : (
              <span className="text-xs text-muted-foreground">—</span>
            )}
          </Field>
        </div>

        {/* UTM parameters */}
        <Field icon={Tag} label="UTM parameters">
          {utms.length ? (
            <div className="flex flex-wrap gap-1.5">
              {utms.map((u) => (
                <Badge key={u.label} variant="outline" className="text-[10px]">
                  {u.label}={u.value}
                </Badge>
              ))}
            </div>
          ) : (
            <span className="text-xs text-muted-foreground">No UTM tags set</span>
          )}
        </Field>

        {/* Content */}
        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <span className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
              Content ({post.variants.length})
            </span>
            <Button size="sm" variant="ghost" onClick={copyAll}>
              {copied ? (
                <CheckCircle2 className="mr-1.5 h-4 w-4 text-primary" />
              ) : (
                <Copy className="mr-1.5 h-4 w-4" />
              )}
              Copy text
            </Button>
          </div>
          <div className="grid max-h-64 gap-2 overflow-y-auto sm:grid-cols-2">
            {post.variants.map((v, i) => (
              <div key={i} className="rounded-lg border border-border bg-muted/30 p-3">
                <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
                  <Badge variant="secondary" className="text-[10px]">
                    {platformMeta(v.channel).label}
                  </Badge>
                  <Badge variant="outline" className="text-[10px]">
                    {v.language.toUpperCase()}
                  </Badge>
                </div>
                <p className="whitespace-pre-wrap text-xs text-foreground/90 line-clamp-[12]">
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
        </div>

        {/* Creative preview */}
        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <span className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
              Creative preview ({images.length})
            </span>
            {images.length > 0 && (
              <Button size="sm" variant="ghost" onClick={() => images.forEach(downloadAsset)}>
                <Download className="mr-1.5 h-4 w-4" /> Download creatives
              </Button>
            )}
          </div>
          {images.length === 0 ? (
            <p className="text-xs text-muted-foreground">No images linked.</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {images.map((a) => {
                const url = urls.get(a.storage_path);
                return (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => downloadAsset(a)}
                    className="group relative h-24 w-24 overflow-hidden rounded-lg border border-border bg-muted"
                    title={`Download ${a.title ?? a.original_name ?? "creative"}`}
                  >
                    {url ? (
                      <img src={url} alt={a.title ?? "creative"} className="h-full w-full object-cover" />
                    ) : (
                      <div className="flex h-full items-center justify-center">
                        <ImageIcon className="h-5 w-5 text-muted-foreground" />
                      </div>
                    )}
                    <span className="absolute inset-0 hidden items-center justify-center bg-foreground/40 group-hover:flex">
                      <Download className="h-4 w-4 text-background" />
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Video preview */}
        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <span className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
              Video preview ({videos.length})
            </span>
            {videos.length > 0 && (
              <Button size="sm" variant="ghost" onClick={() => videos.forEach(downloadAsset)}>
                <Download className="mr-1.5 h-4 w-4" /> Download videos
              </Button>
            )}
          </div>
          {videos.length === 0 ? (
            <p className="text-xs text-muted-foreground">No videos linked.</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {videos.map((a) => {
                const url = urls.get(a.storage_path);
                return (
                  <div
                    key={a.id}
                    className="relative h-32 w-48 overflow-hidden rounded-lg border border-border bg-muted"
                  >
                    {url ? (
                      <video src={url} className="h-full w-full object-cover" controls muted />
                    ) : (
                      <div className="flex h-full items-center justify-center">
                        <Video className="h-5 w-5 text-muted-foreground" />
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => downloadAsset(a)}
                      className="absolute bottom-1 right-1 rounded-md bg-foreground/70 p-1 text-background"
                      title="Download video"
                    >
                      <Download className="h-3.5 w-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Manual-mode one-click platform handoff */}
        {mode === "manual" && post.platforms.length > 0 && (
          <div className="rounded-xl border border-border bg-card p-3">
            <p className="mb-2 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
              Quick post — open platform
            </p>
            <div className="flex flex-wrap gap-2">
              {post.platforms.map((p) => (
                <Button
                  key={p}
                  size="sm"
                  variant="outline"
                  onClick={() => openPlatform(p)}
                >
                  <ExternalLink className="mr-1.5 h-4 w-4" /> Open {platformMeta(p).label}
                </Button>
              ))}
            </div>
            <p className="mt-2 text-[11px] text-muted-foreground">
              {PLATFORMS.x && post.platforms.includes("x")
                ? "X opens with your text pre-filled. Other platforms open their composer — paste the copied text and attach the downloaded creatives."
                : "Opens each platform's composer — paste the copied text and attach the downloaded creatives."}
            </p>
          </div>
        )}

        {/* Confirm */}
        <div className="flex flex-wrap justify-end gap-2 border-t border-border pt-4">
          <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={busy}>
            Cancel
          </Button>
          <Button onClick={onConfirm} disabled={busy || (mode === "direct" && !directReady)}>
            {busy ? (
              <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
            ) : intent === "schedule" ? (
              <CalendarClock className="mr-1.5 h-4 w-4" />
            ) : (
              <Rocket className="mr-1.5 h-4 w-4" />
            )}
            {confirmLabel}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
