/**
 * Koshalaya — the reuse vault.
 *
 * Two permanent sections, no archive and no "restore" anywhere:
 *
 *  1. Repurpose shelf — BARE photos only (the AI photograph before any branding
 *     was composited). Filled automatically at generation time and whenever
 *     Darpana bumps an image out of its 10 live slots. Manual delete only.
 *  2. Scheduled / Pending — branded creatives whose real publish outcome is not
 *     confirmed yet. Once Blotato confirms "published" the image FILE is deleted
 *     by reconciliation (the row, the public URL and the audit log all survive);
 *     failures keep their file so they can be retried.
 */
import { useEffect, useMemo, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import {
  AlertTriangle,
  Clock,
  Download,
  ExternalLink,
  ImageOff,
  Loader2,
  RefreshCw,
  Repeat,
  Rocket,
  Sparkles,
  Globe,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { PLATFORM_OUTPUTS } from "@/lib/studio/creative/formats";
import { PLATFORM_ACCOUNTS } from "@/lib/studio/creative/handles";
import { LP_OFFERS } from "@/lib/lp/offers";
import {
  cleanupLegacyArchive,
  deleteSourcePhoto,
  deleteSourcePhotos,
  listSourcePhotos,
  repurposeSourcePhoto,
  useSourcePhotoAsIs,
} from "@/lib/studio/repurpose.functions";
import type { SourcePhotoDto } from "@/lib/studio/repurpose.server";
import { getPendingPublishAssets } from "@/lib/studio/publishers/reconcile.functions";
import type { PendingPublishItemDto } from "@/lib/studio/publishers/reconcile.functions";

const SOCIAL_TARGETS = Object.keys(PLATFORM_OUTPUTS).filter((k) => k !== "website_hero");

const ORIGIN_LABEL: Record<string, string> = {
  creative: "From a generated creative",
  gallery_evicted: "Bumped out of Darpana",
  gallery_evicted_upload: "Bumped out of Darpana (upload)",
  archive_cleanup: "Recovered from the old archive",
};

function fmtDate(value: string | null): string {
  if (!value) return "—";
  const d = new Date(value);
  return Number.isFinite(d.getTime()) ? d.toLocaleString() : "—";
}

/**
 * Every website destination a bare photo can be dropped into, read from the
 * real sources of truth: the home-page rotation (Darpana / studio_website_gallery)
 * and every landing page defined in LP_OFFERS.
 */
const LANDING_DESTINATIONS: Array<{
  kind: "home_page" | "landing_page";
  key: string;
  label: string;
  href: string;
}> = [
  { kind: "home_page", key: "home", label: "Home page (Darpana rotation)", href: "/" },
  ...Object.values(LP_OFFERS).map((offer) => ({
    kind: "landing_page" as const,
    key: offer.slug,
    label: `${offer.eyebrow} landing page`,
    href: `/lp/${offer.slug}`,
  })),
];

/** Formats Blotato can publish automatically (mirrors the publisher's mapping). */
const AUTO_PUBLISH_FORMATS = new Set([
  "instagram_post",
  "instagram_story",
  "facebook_post",
  "linkedin_post",
  "x_post",
  "youtube_thumbnail",
  "pinterest_pin",
]);

/** Aspect tolerance used when deciding whether a photo fits a platform frame. */
const ASPECT_TOLERANCE = 0.1;

function ratioNote(format: string): string {
  const out = PLATFORM_OUTPUTS[format];
  if (!out) return "";
  const r = out.w / out.h;
  if (Math.abs(r - 1) < 0.05) return "needs 1:1";
  if (Math.abs(r - 9 / 16) < 0.08) return "needs 9:16";
  if (Math.abs(r - 16 / 9) < 0.12) return "needs 16:9";
  if (Math.abs(r - 4 / 5) < 0.08) return "needs 4:5";
  return `needs ${out.w}x${out.h}`;
}

/** Does a photo's real pixel ratio fit this platform's frame? */
function fitsFormat(format: string, dims: { w: number; h: number } | undefined): boolean {
  const out = PLATFORM_OUTPUTS[format];
  if (!out || !dims) return false;
  const want = out.w / out.h;
  const have = dims.w / dims.h;
  return Math.abs(have - want) / want <= ASPECT_TOLERANCE;
}

interface DirectExtra {
  account_key?: string | null;
  platform?: string | null;
  caption?: string | null;
  caption_key?: string | null;
  destination_kind?: "home_page" | "landing_page" | null;
  destination_key?: string | null;
}

interface Props {
  /** Called after a repurpose run so the parent can reload its asset list. */
  onAssetsChanged?: () => void;
  /** Whether Blotato is connected (drives the direct Publish action). */
  blotatoConfigured?: boolean;
  /**
   * Publish an approved asset through the SAME Blotato path Paripalana uses.
   * The parent owns Blotato account resolution and the audit trail.
   */
  onDirectPublish?: (args: {
    assetId: string;
    accountKey: string;
    scheduledAt: string | null;
  }) => Promise<void>;
  /** Add an asset to the home-page rotation (Darpana, 10-slot cap + eviction). */
  onPlaceInGallery?: (assetId: string) => Promise<void>;
  /** Set an asset as the hero image of a landing page slug. */
  onPlaceAsLandingHero?: (assetId: string, slug: string) => Promise<void>;
  /** Called when the user presses "Check status now" on Scheduled / Pending. */
  onCheckStatus?: () => void;
  /** Whether a status check is currently running. */
  statusBusy?: boolean;
}

export function KoshalayaPanel({
  onAssetsChanged,
  onCheckStatus,
  statusBusy,
  blotatoConfigured,
  onDirectPublish,
  onPlaceInGallery,
  onPlaceAsLandingHero,
}: Props) {
  const listPhotosFn = useServerFn(listSourcePhotos);
  const deletePhotoFn = useServerFn(deleteSourcePhoto);
  const deletePhotosFn = useServerFn(deleteSourcePhotos);
  const repurposeFn = useServerFn(repurposeSourcePhoto);
  const useAsIsFn = useServerFn(useSourcePhotoAsIs);
  const pendingFn = useServerFn(getPendingPublishAssets);
  const cleanupFn = useServerFn(cleanupLegacyArchive);

  const [photos, setPhotos] = useState<SourcePhotoDto[]>([]);
  const [pending, setPending] = useState<PendingPublishItemDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<SourcePhotoDto | null>(null);
  const [cleanupBusy, setCleanupBusy] = useState(false);

  // Bulk management state
  const [selected, setSelected] = useState<string[]>([]);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [confirmBulkDelete, setConfirmBulkDelete] = useState<"selected" | "all" | null>(null);

  /** Real pixel dimensions per photo, measured from the loaded thumbnail. */
  const [dims, setDims] = useState<Record<string, { w: number; h: number }>>({});
  const [publishTarget, setPublishTarget] = useState<SourcePhotoDto | null>(null);
  const [publishAccountKey, setPublishAccountKey] = useState<string>("");
  const [publishCaption, setPublishCaption] = useState("");
  const [publishWhen, setPublishWhen] = useState("");
  const [publishRunning, setPublishRunning] = useState(false);

  // Repurpose dialog state
  const [target, setTarget] = useState<SourcePhotoDto | null>(null);
  const [brief, setBrief] = useState("");
  const [headline, setHeadline] = useState("");
  const [platforms, setPlatforms] = useState<string[]>(["instagram_post"]);
  const [asHero, setAsHero] = useState(false);
  const [suggestCopy, setSuggestCopy] = useState(true);
  const [running, setRunning] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const [p, q] = await Promise.all([listPhotosFn(), pendingFn()]);
      setPhotos(p);
      setPending(q);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const stuckCount = useMemo(() => pending.filter((p) => p.stuck).length, [pending]);

  const openRepurpose = (photo: SourcePhotoDto) => {
    setTarget(photo);
    setBrief("");
    setHeadline("");
    setPlatforms(["instagram_post"]);
    setAsHero(false);
    setSuggestCopy(true);
  };

  const togglePlatform = (key: string) =>
    setPlatforms((prev) =>
      prev.includes(key) ? prev.filter((p) => p !== key) : [...prev, key],
    );

  const onDelete = async () => {
    if (!confirmDelete) return;
    setBusyId(confirmDelete.id);
    try {
      await deletePhotoFn({ data: { id: confirmDelete.id } });
      setPhotos((prev) => prev.filter((p) => p.id !== confirmDelete.id));
      setSelected((prev) => prev.filter((x) => x !== confirmDelete.id));
      toast.success("Photo deleted from the Repurpose shelf.");
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusyId(null);
      setConfirmDelete(null);
    }
  };

  /* ---------------- Selection helpers ---------------- */

  const allSelected = photos.length > 0 && selected.length === photos.length;
  const someSelected = selected.length > 0 && !allSelected;

  const toggleOne = (id: string) =>
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  const selectAll = () => setSelected(photos.map((p) => p.id));
  const clearSelection = () => setSelected([]);

  const fileNameFor = (photo: SourcePhotoDto) => {
    const ext = photo.storage_path.split(".").pop() || "png";
    const base = (photo.title || photo.id)
      .replace(/[^a-z0-9]+/gi, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60);
    return `${base || photo.id}.${ext}`;
  };

  /** Fresh signed URLs — the listed ones expire, so re-list before downloading. */
  const freshPhotos = async (ids: string[]): Promise<SourcePhotoDto[]> => {
    const rows = await listPhotosFn();
    const wanted = new Set(ids);
    return rows.filter((r) => wanted.has(r.id));
  };

  const triggerDownload = (blob: Blob, filename: string) => {
    const href = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = href;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(href);
  };

  const downloadOne = async (photo: SourcePhotoDto) => {
    setBusyId(photo.id);
    try {
      const [fresh] = await freshPhotos([photo.id]);
      const url = fresh?.url ?? photo.url;
      if (!url) throw new Error("This photo has no downloadable file.");
      const res = await fetch(url);
      if (!res.ok) throw new Error("Download failed.");
      triggerDownload(await res.blob(), fileNameFor(fresh ?? photo));
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusyId(null);
    }
  };

  const downloadMany = async (ids: string[], label: string) => {
    if (!ids.length) return;
    setBulkBusy(true);
    const t = toast.loading(`Preparing ${ids.length} photo${ids.length === 1 ? "" : "s"}…`);
    try {
      const rows = await freshPhotos(ids);
      const { default: JSZip } = await import("jszip");
      const zip = new JSZip();
      let done = 0;
      let skipped = 0;
      for (const photo of rows) {
        if (!photo.url) {
          skipped += 1;
          continue;
        }
        const res = await fetch(photo.url);
        if (!res.ok) {
          skipped += 1;
          continue;
        }
        zip.file(fileNameFor(photo), await res.blob());
        done += 1;
        toast.loading(`Zipping ${done} of ${rows.length}…`, { id: t });
      }
      if (!done) throw new Error("No photos could be downloaded.");
      const blob = await zip.generateAsync({ type: "blob" });
      triggerDownload(blob, `koshalaya-${label}-${new Date().toISOString().slice(0, 10)}.zip`);
      toast.success(
        `${done} photo${done === 1 ? "" : "s"} downloaded${skipped ? ` — ${skipped} skipped` : ""}.`,
        { id: t },
      );
    } catch (e) {
      toast.error((e as Error).message, { id: t });
    } finally {
      setBulkBusy(false);
    }
  };

  const onBulkDelete = async () => {
    const ids = confirmBulkDelete === "all" ? photos.map((p) => p.id) : selected;
    if (!ids.length) return;
    setBulkBusy(true);
    const t = toast.loading(`Deleting ${ids.length} photo${ids.length === 1 ? "" : "s"}…`);
    try {
      const res = await deletePhotosFn({ data: { ids } });
      toast.success(
        `${res.deleted.length} photo${res.deleted.length === 1 ? "" : "s"} deleted permanently${
          res.failed.length ? ` — ${res.failed.length} failed` : ""
        }.`,
        { id: t },
      );
      clearSelection();
      await load();
      onAssetsChanged?.();
    } catch (e) {
      toast.error((e as Error).message, { id: t });
    } finally {
      setBulkBusy(false);
      setConfirmBulkDelete(null);
    }
  };


  /* ---------------- Use as-is / direct placement / direct publish ---------------- */

  /** Register the bare photo as an approved creative — no AI, no branding. */
  const makeDirectAsset = async (photo: SourcePhotoDto, extra: DirectExtra) => {
    const d = dims[photo.id];
    return useAsIsFn({
      data: {
        id: photo.id,
        width: d?.w ?? null,
        height: d?.h ?? null,
        ...extra,
      },
    });
  };

  const onUseAsIs = async (photo: SourcePhotoDto) => {
    setBusyId(photo.id);
    const t = toast.loading("Adding this photo to the library exactly as it is…");
    try {
      await makeDirectAsset(photo, {});
      toast.success("Added to the library as-is — no AI, no branding, ready to use.", { id: t });
      onAssetsChanged?.();
    } catch (e) {
      toast.error((e as Error).message, { id: t });
    } finally {
      setBusyId(null);
    }
  };

  const onSendToPage = async (
    photo: SourcePhotoDto,
    dest: (typeof LANDING_DESTINATIONS)[number],
  ) => {
    setBusyId(photo.id);
    const t = toast.loading(`Placing this photo on ${dest.label}…`);
    try {
      const created = await makeDirectAsset(photo, {
        destination_kind: dest.kind,
        destination_key: dest.kind === "landing_page" ? dest.key : null,
      });
      if (dest.kind === "home_page") {
        if (!onPlaceInGallery) throw new Error("Home-page placement is unavailable here.");
        await onPlaceInGallery(created.asset_id);
      } else {
        if (!onPlaceAsLandingHero) throw new Error("Landing-page placement is unavailable here.");
        await onPlaceAsLandingHero(created.asset_id, dest.key);
      }
      toast.success(`Live on ${dest.label}.`, {
        id: t,
        duration: 10000,
        action: {
          label: "Open page",
          onClick: () => window.open(dest.href, "_blank", "noopener"),
        },
      });
      onAssetsChanged?.();
    } catch (e) {
      toast.error((e as Error).message, { id: t });
    } finally {
      setBusyId(null);
    }
  };

  const openPublish = (photo: SourcePhotoDto) => {
    setPublishTarget(photo);
    setPublishAccountKey("");
    setPublishCaption("");
    setPublishWhen("");
  };

  const onPublishDirect = async () => {
    if (!publishTarget || !publishAccountKey) return;
    const account = PLATFORM_ACCOUNTS.find((a) => a.key === publishAccountKey);
    if (!account) return;
    if (publishCaption.trim().length < 3) {
      toast.error("Write the caption this post should go out with.");
      return;
    }
    const scheduledAt = publishWhen ? new Date(publishWhen).toISOString() : null;
    if (publishWhen && (!Number.isFinite(new Date(publishWhen).getTime()) || new Date(publishWhen).getTime() <= Date.now())) {
      toast.error("Pick a schedule time in the future.");
      return;
    }
    setPublishRunning(true);
    const t = toast.loading(scheduledAt ? "Scheduling this photo…" : "Publishing this photo…");
    try {
      const created = await makeDirectAsset(publishTarget, {
        account_key: account.key,
        platform: account.format,
        caption_key: account.hashtagKey,
        caption: publishCaption.trim(),
      });
      if (!onDirectPublish) throw new Error("Publishing is unavailable here.");
      await onDirectPublish({ assetId: created.asset_id, accountKey: account.key, scheduledAt });
      toast.success(scheduledAt ? "Scheduled." : "Published.", { id: t });
      setPublishTarget(null);
      await load();
      onAssetsChanged?.();
    } catch (e) {
      toast.error((e as Error).message, { id: t });
    } finally {
      setPublishRunning(false);
    }
  };

  const onRun = async () => {
    if (!target) return;
    const chosen = asHero ? [...new Set([...platforms, "website_hero"])] : platforms;
    if (!chosen.length) {
      toast.error("Pick at least one destination.");
      return;
    }
    if (brief.trim().length < 3) {
      toast.error("Write a short brief for the new copy.");
      return;
    }
    setRunning(true);
    const t = toast.loading("Repurposing — no new AI photo, only new copy and branding…");
    try {
      const res = await repurposeFn({
        data: {
          source_photo_path: target.storage_path,
          platforms: chosen,
          brief: brief.trim(),
          creative_type: "social_image",
          headline: suggestCopy ? undefined : headline.trim() || undefined,
          destination_kind: asHero ? "home_page" : null,
        },
      });
      toast.success(
        `${res.created} creative${res.created === 1 ? "" : "s"} created — Director ${
          res.director_pass ? `approved (${res.director_score})` : `held (${res.director_score})`
        }.${res.failed.length ? ` ${res.failed.length} size(s) failed.` : ""}`,
        { id: t },
      );
      setTarget(null);
      await load();
      onAssetsChanged?.();
    } catch (e) {
      toast.error((e as Error).message, { id: t });
    } finally {
      setRunning(false);
    }
  };

  const onCleanup = async () => {
    setCleanupBusy(true);
    const t = toast.loading("Cleaning up the old archive…");
    try {
      const res = await cleanupFn();
      toast.success(
        `Cleanup done — ${res.scanned} archived creative(s) scanned, ${res.photosShelved} photo(s) moved to the shelf, ${res.creativesDeleted} branded creative(s) deleted.`,
        { id: t, duration: 12000 },
      );
      await load();
      onAssetsChanged?.();
    } catch (e) {
      toast.error((e as Error).message, { id: t });
    } finally {
      setCleanupBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* ---------------- Repurpose shelf ---------------- */}
      <Card className="p-4 sm:p-5">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <Repeat className="h-4 w-4 text-primary" />
          <h3 className="text-sm font-semibold text-foreground">Repurpose shelf</h3>
          <span className="text-xs text-muted-foreground">
            {photos.length} bare photo{photos.length === 1 ? "" : "s"} ready to reuse
          </span>
          <Button
            variant="ghost"
            size="sm"
            className="ml-auto h-9 gap-1 text-xs sm:h-7"
            onClick={() => void load()}
            disabled={loading}
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
        </div>

        {/* Select-all + bulk / whole-shelf actions */}
        {photos.length > 0 && (
          <div className="mb-3 flex flex-wrap items-center gap-2 rounded-lg border border-border bg-muted/40 p-2">
            <label className="flex min-h-[44px] cursor-pointer items-center gap-2 px-1 text-xs text-foreground sm:min-h-0">
              <Checkbox
                className="h-5 w-5"
                checked={allSelected ? true : someSelected ? "indeterminate" : false}
                onCheckedChange={(v) => (v ? selectAll() : clearSelection())}
                aria-label="Select all photos"
              />
              Select all
            </label>
            {selected.length > 0 ? (
              <>
                <span className="text-xs font-medium text-foreground">
                  {selected.length} selected
                </span>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-9 gap-1 text-xs sm:h-7"
                  onClick={clearSelection}
                  disabled={bulkBusy}
                >
                  <X className="h-3.5 w-3.5" />
                  Clear selection
                </Button>
                <div className="ml-auto flex flex-wrap items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-9 gap-1 text-xs sm:h-7"
                    disabled={bulkBusy}
                    onClick={() => void downloadMany(selected, "selected")}
                  >
                    {bulkBusy ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Download className="h-3.5 w-3.5" />
                    )}
                    Download selected
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-9 gap-1 border-destructive/40 text-xs text-destructive hover:bg-destructive/10 hover:text-destructive sm:h-7"
                    disabled={bulkBusy}
                    onClick={() => setConfirmBulkDelete("selected")}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete selected
                  </Button>
                </div>
              </>
            ) : (
              <div className="ml-auto flex flex-wrap items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  className="h-9 gap-1 text-xs sm:h-7"
                  disabled={bulkBusy}
                  onClick={() => void downloadMany(photos.map((p) => p.id), "all")}
                >
                  {bulkBusy ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Download className="h-3.5 w-3.5" />
                  )}
                  Download all
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="h-9 gap-1 border-destructive/40 text-xs text-destructive hover:bg-destructive/10 hover:text-destructive sm:h-7"
                  disabled={bulkBusy}
                  onClick={() => setConfirmBulkDelete("all")}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete all
                </Button>
              </div>
            )}
          </div>
        )}
        <p className="mb-3 text-xs text-muted-foreground">
          These are the AI photographs <span className="font-medium">before</span> any branding,
          headline or CTA was added. Repurposing one writes brand-new copy and re-brands it for the
          destinations you pick — with <span className="font-medium">no new AI image cost</span>.
        </p>

        {loading && photos.length === 0 ? (
          <p className="text-sm text-muted-foreground">Loading…</p>
        ) : photos.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            The shelf is empty. Every new generation adds its bare photo here automatically.
          </p>
        ) : (
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
            {photos.map((photo) => (
              <li
                key={photo.id}
                className={`overflow-hidden rounded-lg border bg-muted ${
                  selected.includes(photo.id) ? "border-primary ring-2 ring-primary/40" : "border-border"
                }`}
              >
                <div className="relative aspect-square w-full overflow-hidden bg-muted">
                  <label
                    className="absolute left-1 top-1 z-10 grid h-11 w-11 cursor-pointer place-items-center rounded-md bg-background/80 backdrop-blur"
                    aria-label="Select photo"
                  >
                    <Checkbox
                      className="h-5 w-5"
                      checked={selected.includes(photo.id)}
                      onCheckedChange={() => toggleOne(photo.id)}
                    />
                  </label>
                  {photo.url ? (
                    <img
                      src={photo.url}
                      alt={photo.title ?? "Source photo"}
                      loading="lazy"
                      decoding="async"
                      className="h-full w-full object-cover"
                      onLoad={(e) => {
                        const el = e.currentTarget;
                        if (!el.naturalWidth || !el.naturalHeight) return;
                        setDims((prev) =>
                          prev[photo.id]
                            ? prev
                            : { ...prev, [photo.id]: { w: el.naturalWidth, h: el.naturalHeight } },
                        );
                      }}
                    />
                  ) : (
                    <div className="grid h-full w-full place-items-center text-muted-foreground">
                      <ImageOff className="h-5 w-5" />
                    </div>
                  )}
                </div>
                <div className="space-y-1 border-t border-border bg-background/90 px-2 py-2">
                  <p className="truncate text-[10px] text-muted-foreground" title={photo.title ?? ""}>
                    {photo.title ?? "Source photo"}
                  </p>
                  <p className="text-[10px] text-muted-foreground">{fmtDate(photo.created_at)}</p>
                  <p className="text-[10px] text-muted-foreground">
                    Repurposed {photo.repurpose_count} time
                    {photo.repurpose_count === 1 ? "" : "s"}
                  </p>
                  <p className="truncate text-[10px] text-muted-foreground">
                    {ORIGIN_LABEL[photo.origin] ?? photo.origin}
                  </p>
                  <div className="flex flex-wrap items-center gap-1 pt-1">
                    <Button
                      size="sm"
                      className="h-9 flex-1 px-2 text-[10px] sm:h-7"
                      onClick={() => openRepurpose(photo)}
                    >
                      <Repeat className="mr-1 h-3 w-3" />
                      Repurpose
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-9 flex-1 px-2 text-[10px] sm:h-7"
                      disabled={busyId === photo.id}
                      onClick={() => void onUseAsIs(photo)}
                      title="Add this bare photo to the library exactly as it is"
                    >
                      <Sparkles className="mr-1 h-3 w-3" />
                      Use as-is
                    </Button>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-9 flex-1 px-2 text-[10px] sm:h-7"
                          disabled={busyId === photo.id}
                        >
                          <Globe className="mr-1 h-3 w-3" />
                          Send to page
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="start" className="max-h-80 w-64 overflow-auto">
                        <DropdownMenuLabel className="text-xs">Website destinations</DropdownMenuLabel>
                        {LANDING_DESTINATIONS.map((dest) => (
                          <DropdownMenuItem
                            key={`${dest.kind}:${dest.key}`}
                            className="min-h-[44px] text-xs"
                            onSelect={() => void onSendToPage(photo, dest)}
                          >
                            {dest.label}
                          </DropdownMenuItem>
                        ))}
                      </DropdownMenuContent>
                    </DropdownMenu>
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-9 flex-1 px-2 text-[10px] sm:h-7"
                      disabled={busyId === photo.id || !blotatoConfigured}
                      onClick={() => openPublish(photo)}
                      title={
                        blotatoConfigured
                          ? "Publish or schedule this bare photo"
                          : "Connect Blotato in Settings to publish"
                      }
                    >
                      <Rocket className="mr-1 h-3 w-3" />
                      Publish
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-9 w-9 text-muted-foreground sm:h-6 sm:w-6"
                      disabled={busyId === photo.id}
                      onClick={() => void downloadOne(photo)}
                      title="Download this photo"
                      aria-label="Download photo"
                    >
                      {busyId === photo.id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Download className="h-3.5 w-3.5" />
                      )}
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-9 w-9 text-muted-foreground hover:bg-destructive/10 hover:text-destructive sm:h-6 sm:w-6"
                      disabled={busyId === photo.id}
                      onClick={() => setConfirmDelete(photo)}
                      title="Delete this photo permanently"
                      aria-label="Delete photo"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {/* ---------------- Scheduled / Pending ---------------- */}
      <Card id="koshalaya-scheduled-pending" className="p-4 sm:p-5">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <Clock className="h-4 w-4 text-primary" />
          <h3 className="text-sm font-semibold text-foreground">Scheduled / Pending</h3>
          <span className="text-xs text-muted-foreground">
            {pending.length} awaiting a confirmed outcome
          </span>
          {stuckCount > 0 && (
            <span className="inline-flex items-center gap-1 rounded bg-destructive/10 px-2 py-0.5 text-[10px] font-medium text-destructive">
              <AlertTriangle className="h-3 w-3" />
              {stuckCount} need attention
            </span>
          )}
          {onCheckStatus && (
            <Button
              variant="ghost"
              size="sm"
              className="ml-auto h-7 gap-1 text-xs"
              onClick={() => void onCheckStatus()}
              disabled={statusBusy || loading}
            >
              <RefreshCw className={`h-3.5 w-3.5 ${statusBusy ? "animate-spin" : ""}`} />
              Check status now
            </Button>
          )}
        </div>
        <p className="mb-3 text-xs text-muted-foreground">
          Branded creatives that have been submitted or scheduled but whose real outcome is not
          confirmed yet. Once publication is confirmed the image file is removed to save space — the
          post, its public link and the full audit trail stay. Failures keep their file so you can
          retry them.
        </p>

        {pending.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Nothing pending — every submission has a confirmed outcome.
          </p>
        ) : (
          <ul className="space-y-2">
            {pending.map((item) => (
              <li
                key={`${item.logId}:${item.submissionId}`}
                className={`flex items-center gap-3 rounded-lg border p-2 ${
                  item.stuck ? "border-destructive/40 bg-destructive/5" : "border-border"
                }`}
              >
                <div className="h-12 w-12 shrink-0 overflow-hidden rounded bg-muted">
                  {item.url ? (
                    <img
                      src={item.url}
                      alt={item.assetTitle ?? "creative"}
                      loading="lazy"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div
                      className="grid h-full w-full place-items-center text-muted-foreground"
                      title={item.fileDeleted ? "File removed after publish" : "No preview"}
                    >
                      <ImageOff className="h-4 w-4" />
                    </div>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-medium text-foreground">
                    {item.assetTitle ?? item.submissionId}
                  </p>
                  <p className="text-[10px] text-muted-foreground">
                    {item.platform ?? "unknown platform"} ·{" "}
                    {item.action === "blotato_schedule" ? "scheduled" : "submitted"}{" "}
                    {fmtDate(item.scheduledAt ?? item.submittedAt)} · last checked{" "}
                    {fmtDate(item.lastCheckedAt)}
                  </p>
                  {item.publishStatus === "failed" && (
                    <p className="truncate text-[10px] text-destructive">
                      Failed: {item.publishError ?? "see publishing logs"}
                    </p>
                  )}
                  {item.fileDeleted && (
                    <p className="text-[10px] text-muted-foreground">File removed after publish</p>
                  )}
                </div>
                <div className="shrink-0 text-right">
                  <span
                    className={`inline-block rounded px-2 py-0.5 text-[10px] font-medium ${
                      item.stuck
                        ? "bg-destructive/10 text-destructive"
                        : "bg-muted text-muted-foreground"
                    }`}
                  >
                    {item.hoursUnconfirmed}h unconfirmed
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {/* ---------------- One-time archive cleanup ---------------- */}
      <Card className="p-4 sm:p-5">
        <h3 className="mb-1 text-sm font-semibold text-foreground">Old archive cleanup</h3>
        <p className="mb-3 text-xs text-muted-foreground">
          Koshalaya used to be an archive. Running this moves every archived creative&rsquo;s bare
          photo onto the Repurpose shelf and permanently deletes the branded leftovers. There is no
          restore — run it once you are happy with the shelf above.
        </p>
        <Button
          variant="outline"
          size="sm"
          className="h-7 gap-1 border-destructive/40 text-xs text-destructive hover:bg-destructive/10 hover:text-destructive"
          disabled={cleanupBusy}
          onClick={() => void onCleanup()}
        >
          {cleanupBusy ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Trash2 className="h-3.5 w-3.5" />
          )}
          Run one-time cleanup
        </Button>
      </Card>

      {/* ---------------- Direct publish dialog ---------------- */}
      <Dialog
        open={!!publishTarget}
        onOpenChange={(v) => !v && !publishRunning && setPublishTarget(null)}
      >
        <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Publish this photo as it is</DialogTitle>
            <DialogDescription>
              The bare photo goes out untouched through the same publisher Paripalana uses, so the
              audit trail, status reconciliation and Scheduled / Pending all keep working. Only the
              platforms this photo&rsquo;s real shape fits are selectable.
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-4 sm:grid-cols-[140px_1fr]">
            <div className="overflow-hidden rounded-lg border border-border bg-muted">
              {publishTarget?.url ? (
                <img src={publishTarget.url} alt="Photo" className="h-full w-full object-cover" />
              ) : (
                <div className="grid aspect-square place-items-center text-muted-foreground">
                  <ImageOff className="h-5 w-5" />
                </div>
              )}
            </div>
            <div className="space-y-3">
              <div className="space-y-1">
                <Label className="text-xs">Where should it go?</Label>
                <div className="flex flex-wrap gap-1.5">
                  {PLATFORM_ACCOUNTS.map((acct) => {
                    const d = publishTarget ? dims[publishTarget.id] : undefined;
                    const autoOk = AUTO_PUBLISH_FORMATS.has(acct.format);
                    const manualOnly = acct.key === "facebook_personal";
                    const fits = fitsFormat(acct.format, d);
                    const disabled = !autoOk || manualOnly || !fits;
                    const on = publishAccountKey === acct.key;
                    const why = !autoOk
                      ? "manual only"
                      : manualOnly
                        ? "manual only (Meta restriction)"
                        : !d
                          ? "size unknown"
                          : ratioNote(acct.format);
                    return (
                      <button
                        key={acct.key}
                        type="button"
                        disabled={disabled}
                        onClick={() => setPublishAccountKey(acct.key)}
                        title={disabled ? why : `${acct.platform} · ${acct.accountLabel}`}
                        className={`min-h-[44px] rounded border px-2 py-1 text-[11px] transition-colors sm:min-h-0 ${
                          on
                            ? "border-primary bg-primary text-primary-foreground"
                            : disabled
                              ? "cursor-not-allowed border-border bg-muted/40 text-muted-foreground opacity-50"
                              : "border-border bg-background text-foreground hover:bg-muted/50"
                        }`}
                      >
                        {acct.platform} · {acct.accountLabel}
                        {disabled && <span className="ml-1 text-[9px]">({why})</span>}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div className="space-y-1">
                <Label htmlFor="koshalaya-caption" className="text-xs">
                  Caption
                </Label>
                <Textarea
                  id="koshalaya-caption"
                  rows={4}
                  value={publishCaption}
                  onChange={(e) => setPublishCaption(e.target.value)}
                  placeholder="The exact words this post should go out with."
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="koshalaya-when" className="text-xs">
                  Schedule for later (leave empty to publish now)
                </Label>
                <Input
                  id="koshalaya-when"
                  type="datetime-local"
                  className="h-11 sm:h-9"
                  value={publishWhen}
                  onChange={(e) => setPublishWhen(e.target.value)}
                />
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button
              variant="ghost"
              className="min-h-[44px] sm:min-h-0"
              disabled={publishRunning}
              onClick={() => setPublishTarget(null)}
            >
              Cancel
            </Button>
            <Button
              className="min-h-[44px] gap-1 sm:min-h-0"
              disabled={publishRunning || !publishAccountKey}
              onClick={() => void onPublishDirect()}
            >
              {publishRunning ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Rocket className="h-4 w-4" />
              )}
              {publishWhen ? "Schedule" : "Publish now"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ---------------- Repurpose dialog ---------------- */}
      <Dialog open={!!target} onOpenChange={(v) => !v && !running && setTarget(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Repurpose this photo</DialogTitle>
            <DialogDescription>
              The photo is reused exactly as it is. New copy and branding are generated, and the
              master goes through the full Creative Director review before it reaches the library.
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-4 sm:grid-cols-[140px_1fr]">
            <div className="overflow-hidden rounded-lg border border-border bg-muted">
              {target?.url ? (
                <img src={target.url} alt="Source photo" className="h-full w-full object-cover" />
              ) : (
                <div className="grid aspect-square place-items-center text-muted-foreground">
                  <ImageOff className="h-5 w-5" />
                </div>
              )}
            </div>
            <div className="space-y-3">
              <div className="space-y-1">
                <Label htmlFor="repurpose-brief" className="text-xs">
                  New brief
                </Label>
                <Textarea
                  id="repurpose-brief"
                  rows={3}
                  value={brief}
                  onChange={(e) => setBrief(e.target.value)}
                  placeholder="What should this creative say now? e.g. Working capital for Hyderabad traders ahead of the festive season."
                />
              </div>
              <label className="flex cursor-pointer items-center gap-2 text-xs text-foreground">
                <Checkbox
                  checked={suggestCopy}
                  onCheckedChange={(v) => setSuggestCopy(v === true)}
                />
                Suggest the on-image copy for me
              </label>
              {!suggestCopy && (
                <div className="space-y-1">
                  <Label htmlFor="repurpose-headline" className="text-xs">
                    Headline
                  </Label>
                  <Input
                    id="repurpose-headline"
                    value={headline}
                    onChange={(e) => setHeadline(e.target.value)}
                    placeholder="Your headline"
                  />
                </div>
              )}
              <div className="space-y-1">
                <Label className="text-xs">Destinations</Label>
                <div className="flex flex-wrap gap-1.5">
                  {SOCIAL_TARGETS.map((key) => {
                    const on = platforms.includes(key);
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => togglePlatform(key)}
                        className={`rounded border px-2 py-1 text-[11px] transition-colors ${
                          on
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-border bg-background text-foreground hover:bg-muted/50"
                        }`}
                      >
                        {key.replace(/_/g, " ")}
                      </button>
                    );
                  })}
                </div>
                <label className="mt-2 flex cursor-pointer items-center gap-2 text-xs text-foreground">
                  <Checkbox checked={asHero} onCheckedChange={(v) => setAsHero(v === true)} />
                  Also render a website hero (1920×1080)
                </label>
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setTarget(null)} disabled={running}>
              Cancel
            </Button>
            <Button onClick={() => void onRun()} disabled={running}>
              {running ? (
                <>
                  <Loader2 className="mr-1 h-4 w-4 animate-spin" />
                  Repurposing…
                </>
              ) : (
                <>
                  <Repeat className="mr-1 h-4 w-4" />
                  Repurpose
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!confirmDelete} onOpenChange={(v) => !v && setConfirmDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this photo permanently?</AlertDialogTitle>
            <AlertDialogDescription>
              The photo file and its shelf entry are removed for good. It cannot be restored or
              repurposed afterwards.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={!!busyId}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                void onDelete();
              }}
              disabled={!!busyId}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog
        open={!!confirmBulkDelete}
        onOpenChange={(v) => !v && !bulkBusy && setConfirmBulkDelete(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              Delete{" "}
              {confirmBulkDelete === "all" ? photos.length : selected.length} photo
              {(confirmBulkDelete === "all" ? photos.length : selected.length) === 1
                ? ""
                : "s"}{" "}
              permanently?
            </AlertDialogTitle>
            <AlertDialogDescription>
              Every selected photo file and its shelf entry are removed for good. There is no
              restore and they cannot be repurposed afterwards.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={bulkBusy}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                void onBulkDelete();
              }}
              disabled={bulkBusy}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
