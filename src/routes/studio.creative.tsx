import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createFileRoute, useSearch, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import {
  Loader2,
  Sparkles,
  Upload,
  Download,
  RefreshCw,
  Replace as ReplaceIcon,
  Trash2,
  Image as ImageIcon,
  Film,
  
  FolderDown,
  Wand2,
  ChevronDown,
  ChevronRight,
  Maximize2,
  CalendarDays,
  PackageOpen,
  ThumbsUp,
  ThumbsDown,
  Send,
  CalendarClock,
  ImagePlus,
  UploadCloud,
  Images,
  History as HistoryIcon,
  Plus,
  X as XIcon,
} from "lucide-react";
import JSZip from "jszip";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import {
  generateCreative,
  recordUploadedAsset,
  setAssetPost,
  deleteCreativeAsset,
  setAssetReviewStatus,
  setAssetReviewStatusBulk,
  manuallyApproveHeldAsset,
  getVariantProgress,
  retryPlatformVariants,

  CREATIVE_TYPES,
  CREATIVE_ASPECTS,
  type CreativeAsset,
} from "@/lib/studio/creative.functions";
import { getBlotatoStatus, publishAssetToBlotato, listBlotatoAccountsFn } from "@/lib/studio/publishers/blotato.functions";
import {
  getPublishReconcileStatus,
  runPublishReconcile,
  type StuckSubmissionDto,
} from "@/lib/studio/publishers/reconcile.functions";
import { getBrandProfile } from "@/lib/studio/brand.functions";
import {
  listCustomTopics as listCustomTopicsFn,
  addCustomTopic as addCustomTopicFn,
  deleteCustomTopic as deleteCustomTopicFn,
  type CustomTopic,
} from "@/lib/studio/custom-topics.functions";
import { listPlatformConnections } from "@/lib/studio/connections.functions";
import type { WizardPlatform } from "@/lib/studio/connections/platforms";
import { PublishingPackagePanel } from "@/components/studio/PublishingPackagePanel";
import {
  BUSINESS_OBJECTIVES,
  DEFAULT_OBJECTIVE,
} from "@/lib/studio/creative/objectives";
import {
  LOAN_TOPICS,
  LOAN_TOPIC_GROUP_LABEL,
  CREATIVE_TEMPLATES,
  PLATFORM_FORMATS,
  type LoanTopicGroup,
} from "@/lib/studio/brand";
import {
  DIRECTOR_STATUS,
  FAILURE_CATEGORY_LABEL,
  isLibraryReady,
  needsAttention,
} from "@/lib/studio/creative/report";
import { creativeFilename, PLATFORM_OUTPUTS, captionFor, AD_CAMPAIGN_PRESETS, AD_CAMPAIGN_CAROUSEL_COUNT, adPresetLabelFromKey, adPresetNetworkFromKey, adPresetFormatFromKey } from "@/lib/studio/creative/formats";
import {
  PLATFORM_ACCOUNTS,
  csvHandle,
  rawHandle,
  HANDLE_NOT_SET,
  type PlatformAccount,
} from "@/lib/studio/creative/handles";
import { planCampaign, type CampaignPlan } from "@/lib/studio/creative/brief.functions";
import {
  directCampaignBriefs,
  type VisualBrief,
} from "@/lib/studio/creative/art-director.functions";
import { CREATIVE_CONCEPTS, CONCEPT_FAMILIES, conceptMedium, conceptByValue } from "@/lib/studio/creative/concepts";
import {
  ANGLE_OPTIONS,
  VOICE_OPTIONS,
  PERSONA_OPTIONS,
  OCCASION_OPTIONS,
  messageOptionLabel,
} from "@/lib/studio/creative/message-direction";
import { generateHeroCopyBatchFn } from "@/lib/studio/creative/copy.functions";
import { getTopicSuggestions, type TopicSuggestions } from "@/lib/studio/suggestions.functions";
import { buildBriefFromInputs } from "@/lib/studio/brief-builder.functions";
import { ShieldCheck, ImageOff, Layers, AlertTriangle, Zap, MapPin, Archive as ArchiveIcon, Share2 } from "lucide-react";
import { StudioPageHeader } from "@/components/studio/StudioPageHeader";
import { StudioGlanceBar } from "@/components/studio/StudioGlanceBar";
import { KoshalayaPanel } from "@/components/studio/KoshalayaPanel";
import {
  addToWebsiteGallery,
  findCampaignAssetOrphan,
  GALLERY_SLOTS,
} from "@/lib/studio/gallery.functions";

import {
  getStudioGlanceCounts,
  type StudioGlanceCounts,
} from "@/lib/studio/glance.functions";
import { LP_OFFERS } from "@/lib/lp/offers";
import { setLandingHeroImage } from "@/lib/studio/landing-hero.functions";
import {
  logAssetActivity,
  logAssetActivityBulk,
  getAssetActivity,
  getLatestActivityBulk,
  type AssetActivityEntry,
} from "@/lib/studio/activity-log.functions";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

import { DirectorApprovalPanel } from "@/components/studio/DirectorApprovalPanel";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { buildBatchXlsx } from "@/lib/studio/creative/xlsx";
import {
  readPostedDates,
  buildMonthlyActivityCalendar,
} from "@/lib/studio/creative/calendar-xlsx";
import type { BrandProfile } from "@/lib/studio/brand";

export const Route = createFileRoute("/studio/creative")({
  validateSearch: (search: Record<string, unknown>): { post_id?: string } => ({
    post_id: typeof search.post_id === "string" ? search.post_id : undefined,
  }),
  component: CreativeStudioPage,
});

const BUCKET = "studio-assets";

/**
 * Safely extract a human-readable message from any rejection shape (Error
 * instance, string, plain object with a message-like field, etc.) so no toast
 * in Creative Studio can ever surface a bare "undefined". Falls back to a
 * clear generic message.
 */
function errorMessage(err: unknown, fallback = "Generation failed — see console for details"): string {
  if (!err) return fallback;
  if (err instanceof Error) return err.message || fallback;
  if (typeof err === "string") return err || fallback;
  if (typeof err === "object") {
    const rec = err as Record<string, unknown>;
    const candidates = [rec.message, rec.error, rec.detail, rec.description, rec.reason, rec.statusText];
    for (const c of candidates) {
      if (typeof c === "string" && c.trim()) return c;
    }
    try {
      const s = JSON.stringify(err);
      if (s && s !== "{}") return s.slice(0, 300);
    } catch {
      /* ignore */
    }
  }
  return fallback;
}

// Fix — memory-limit crash in campaign generation. Cloudflare Workers give each
// isolate ~128 MB; running multiple generateCreative calls concurrently blows
// past that ceiling and kills whole waves with a 502. Keep generation strictly
// sequential (concurrency = 1) until memory isolation improves.
const GENERATION_CONCURRENCY = 1;

import { CREATIVE_GENERATION_PAUSED, GENERATION_PAUSED_NOTE } from "@/lib/studio/feature-flags";

/** Toast shown when a generation action is attempted while paused. */
const generationPausedToast = () =>
  toast.info(`${GENERATION_PAUSED_NOTE} — new image generation is temporarily disabled.`);

// Interim isolate-recovery mitigation (pre encode-once refactor): a warm
// isolate's heap does not fully reclaim between sequential requests, so a
// heavy request can leave the next one starting near the 128 MB ceiling.
// A short pause between batch items gives the isolate time to GC/recycle,
// and one automatic retry rescues jobs killed by a transient 502 /
// "Failed to fetch" (the browser-side symptom of an isolate dying
// mid-response) once a fresh isolate is serving the retry.
const INTER_JOB_PAUSE_MS = 4000;
const AUTO_RETRY_DELAY_MS = 8000;
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
/** True when the failure looks like an isolate crash (502) rather than a real generation error. */
const isTransientIsolateFailure = (e: unknown) => {
  const msg = errorMessage(e).toLowerCase();
  return (
    msg.includes("failed to fetch") ||
    msg.includes("internal server error") ||
    msg.includes("502") ||
    msg.includes("memory limit")
  );
};

const TYPE_LABEL: Record<string, string> = Object.fromEntries(
  CREATIVE_TYPES.map((c) => [c.value, c.label]),
);
const DEFAULT_ASPECT = (type: string) =>
  CREATIVE_TYPES.find((c) => c.value === type)?.defaultAspect ?? "square";

// Maps each batch creative format to the connectable Studio platform that can
// publish it. `null` = no auto-publish channel (manual posting only).
const FORMAT_TO_PLATFORM: Record<string, WizardPlatform | null> = {
  instagram_post: "instagram",
  instagram_story: "instagram",
  facebook_post: "facebook",
  linkedin_post: "linkedin",
  youtube_thumbnail: "youtube",
  x_post: null,
  whatsapp_square: null,
  whatsapp_vertical: null,
  whatsapp_status: null,
};

const FORMAT_TO_BLOTATO_PLATFORM: Record<string, string | null> = {
  instagram_post: "instagram",
  instagram_story: "instagram",
  facebook_post: "facebook",
  linkedin_post: "linkedin",
  x_post: "twitter",
  youtube_thumbnail: "youtube",
  pinterest_pin: "pinterest",
  whatsapp_square: null,
  whatsapp_vertical: null,
  whatsapp_status: null,
  website_hero: null,
};

const AUTO_PUBLISH_BLOTATO_PLATFORMS = new Set([
  "facebook",
  "instagram",
  "linkedin",
  "twitter",
]);

type PlatformConnState = "connected" | "disconnected" | "manual";

const IMAGE_EXT = ["jpg", "jpeg", "png", "webp"];
const VIDEO_EXT = ["mp4", "mov"];
const ACCEPT = ".jpg,.jpeg,.png,.webp,.mp4,.mov,image/jpeg,image/png,image/webp,video/mp4,video/quicktime";
const MAX_UPLOAD_BYTES = 50 * 1024 * 1024; // 50 MB

interface PostOption {
  id: string;
  title: string;
  trend_report_id: string | null;
}
interface AssetWithUrl extends CreativeAsset {
  url: string | null;
}

type BlotatoAccountLite = {
  id: string;
  platform: string;
  fullname: string | null;
  username: string | null;
  /** Facebook Pages / LinkedIn Company Pages hanging off this account. */
  pages?: { id: string; name: string | null }[];
};


interface PublishReviewItem {
  asset: AssetWithUrl;
  platform: string | null;
  account: BlotatoAccountLite | null;
  error: string | null;
}

function fileExt(name: string) {
  return name.split(".").pop()?.toLowerCase() ?? "";
}
function prettyBytes(n: number | null) {
  if (!n) return "";
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

// Friendly platform labels used for on-screen chips and ZIP folder file names.
const PLATFORM_NICE: Record<string, string> = {
  instagram_post: "Instagram Feed",
  instagram_story: "Instagram Story",
  facebook_post: "Facebook Post",
  linkedin_post: "LinkedIn Post",
  youtube_thumbnail: "YouTube Thumbnail",
  x_post: "X Post",
  whatsapp_square: "WhatsApp Square",
  whatsapp_vertical: "WhatsApp Vertical",
  whatsapp_status: "WhatsApp Status",
  pinterest_pin: "Pinterest Pin",
};
function platformNice(v: string | null | undefined): string {
  return v && PLATFORM_NICE[v] ? PLATFORM_NICE[v] : v ? v : "Creative";
}

/** lower_snake slug for filenames. */
function fileSlug(raw: string): string {
  return (raw || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/**
 * Strip the `_v1`, `_v2`, … variation suffix added when a user requests
 * multiple variations per format. Downstream lookups must resolve against
 * the base PLATFORM_ACCOUNTS key or Facebook Personal (and other) guards
 * silently fall through and route to the wrong account.
 */
function baseAccountKey(key: string | null | undefined): string | null {
  if (!key) return null;
  return key.replace(/_v\d+$/, "");
}

/** The account this asset was generated for (account-centric batch), if any. */
function accountForAsset(asset: AssetWithUrl): PlatformAccount | undefined {
  const key = baseAccountKey(asset.metadata?.account_key);
  if (!key) return undefined;
  return PLATFORM_ACCOUNTS.find((a) => a.key === key);
}

/**
 * Build the generateCreative payload for REGENERATING an existing asset.
 *
 * A regenerate must only swap the photo — the row is updated in place, so every
 * other field (batch, concept, account/platform, destination, content toggles)
 * has to be forwarded from the existing asset's metadata. Omitting them made
 * generateCreative fall back to `null`, which dropped regenerated images into
 * "Ungrouped" and wiped their platform/account labels.
 */
function regeneratePayload(asset: AssetWithUrl) {
  const meta = asset.metadata ?? {};
  const conceptLabel = meta.concept ?? undefined;
  // metadata.concept stores the human label; recover the concept *value* when
  // it maps to a known concept so art direction stays identical.
  const conceptValue = conceptLabel
    ? CREATIVE_CONCEPTS.find(
        (c) =>
          c.value === conceptLabel ||
          c.label.toLowerCase() === conceptLabel.toLowerCase(),
      )?.value
    : undefined;
  const platform = intendedFormatForAsset(asset) ?? undefined;
  const include = meta.include ?? undefined;
  return {
    creative_type: asset.creative_type as never,
    prompt: asset.prompt as string,
    aspect: (asset.aspect ?? "square") as never,
    replace_asset_id: asset.id,
    ...(meta.campaign_group ? { campaign_group: meta.campaign_group } : {}),
    ...(meta.campaign_name ? { campaign_name: meta.campaign_name } : {}),
    ...(conceptValue ? { concept: conceptValue } : {}),
    ...(conceptLabel ? { concept_label: conceptLabel } : {}),
    ...(meta.account_key ? { account_key: meta.account_key } : {}),
    ...(meta.account_label ? { account_label: meta.account_label } : {}),
    ...(meta.network ? { network: meta.network } : {}),
    ...(platform ? { platform, platforms: [platform] as never } : {}),
    ...(meta.destination_kind ? { destination_kind: meta.destination_kind } : {}),
    ...(meta.destination_key ? { destination_key: meta.destination_key } : {}),
    ...(include
      ? {
          include_headline: include.headline,
          include_cta: include.cta,
          include_address: include.address,
        }
      : {}),
  };
}

function intendedFormatForAsset(asset: AssetWithUrl): string | null {
  const acct = accountForAsset(asset);
  if (acct?.format) return acct.format;
  const raw = asset.metadata?.platform;
  return typeof raw === "string" && raw.trim() ? raw.trim() : null;
}

function intendedBlotatoPlatform(asset: AssetWithUrl): string | null {
  const format = intendedFormatForAsset(asset);
  return format ? (FORMAT_TO_BLOTATO_PLATFORM[format] ?? null) : null;
}

function blotatoPlatformNice(platform: string | null | undefined): string {
  if (!platform) return "Manual";
  const labels: Record<string, string> = {
    facebook: "Facebook",
    instagram: "Instagram",
    linkedin: "LinkedIn",
    twitter: "X",
    youtube: "YouTube",
    pinterest: "Pinterest",
    threads: "Threads",
    bluesky: "Bluesky",
  };
  return labels[platform] ?? platform;
}

/**
 * Fixed, unambiguous display labels for our configured accounts. Blotato's
 * raw `fullname`/`username` (e.g. "bhavaniprasadindia") looks like a personal
 * handle even for connected Business Pages, which is confusing in publish
 * confirmations. We map the resolved PlatformAccount.key → friendly label.
 */
const ACCOUNT_DISPLAY_LABEL: Record<string, string> = {
  facebook_personal: "Facebook Personal",
  facebook_business: "Facebook Business (CredUnique Page)",
  instagram_personal: "Instagram Personal",
  instagram_business: "Instagram Business (CredUnique)",
  linkedin_personal: "LinkedIn Personal",
  linkedin_business: "LinkedIn Company (CredUnique)",
  x_personal: "X Personal",
  x_business: "X Business (CredUnique)",
  youtube_personal: "YouTube Personal",
  youtube_business: "YouTube Channel (CredUnique)",
};

/** Best-match PLATFORM_ACCOUNTS entry for a raw Blotato account. */
function matchPlatformAccount(account: BlotatoAccountLite): PlatformAccount | undefined {
  const platform = account.platform?.toLowerCase() ?? "";
  const candidates = PLATFORM_ACCOUNTS.filter((a) => {
    const prefix = a.key.replace(/_(business|personal)$/, "");
    // "twitter" (Blotato) ↔ "x_*" (our keys)
    return prefix === platform || (platform === "twitter" && prefix === "x");
  });
  if (candidates.length === 0) return undefined;
  let best: { acct: PlatformAccount; score: number } | null = null;
  for (const acct of candidates) {
    const score = accountMatchScore(acct, account);
    if (!best || score > best.score) best = { acct, score };
  }
  return best && best.score > 0 ? best.acct : undefined;
}

function blotatoAccountLabel(account: BlotatoAccountLite): string {
  const matched = matchPlatformAccount(account);
  if (matched && ACCOUNT_DISPLAY_LABEL[matched.key]) {
    return ACCOUNT_DISPLAY_LABEL[matched.key];
  }
  return account.fullname || account.username || account.id;
}

function accountMatchScore(intended: PlatformAccount | undefined, account: BlotatoAccountLite): number {
  if (!intended) return 0;
  const haystack = `${account.fullname ?? ""} ${account.username ?? ""}`.toLowerCase();
  const defaultHandle = intended.defaultValue.toLowerCase();
  const strongTokens = new Set<string>();
  const weakTokens = new Set<string>();
  for (const token of defaultHandle.split(/[^a-z0-9]+/).filter((t) => t.length >= 4)) strongTokens.add(token);
  if (intended.accountType === "Business") {
    strongTokens.add("credunique");
    weakTokens.add("company");
    weakTokens.add("business");
    weakTokens.add("page");
  } else {
    strongTokens.add("bhavani");
    strongTokens.add("prasad");
    weakTokens.add("personal");
  }
  let score = 0;
  for (const token of strongTokens) if (haystack.includes(token)) score += 10;
  for (const token of weakTokens) if (haystack.includes(token)) score += 2;
  return score;
}

function resolvePublishDestination(asset: AssetWithUrl, accounts: BlotatoAccountLite[]): PublishReviewItem {
  const format = intendedFormatForAsset(asset);
  const platform = intendedBlotatoPlatform(asset);
  if (!platform) {
    return {
      asset,
      platform: null,
      account: null,
      error: `${platformNice(format)} is manual-only and has no automatic publish destination.`,
    };
  }
  // Facebook Personal profiles cannot be posted to by any third-party API
  // (Meta platform restriction). Route to Excel/manual only — never to the
  // Facebook Page, which would duplicate the Page-intended creative.
  const intendedAccountEarly = accountForAsset(asset);
  if (intendedAccountEarly?.key === "facebook_personal") {
    return {
      asset,
      platform: "facebook",
      account: null,
      error: "Facebook Personal is manual-only (Meta restriction). Use the Excel batch export to post this to your personal profile.",
    };
  }
  if (!AUTO_PUBLISH_BLOTATO_PLATFORMS.has(platform)) {
    return {
      asset,
      platform,
      account: null,
      error: `${blotatoPlatformNice(platform)} publishing needs extra platform fields and is not enabled here yet.`,
    };
  }
  const matches = accounts.filter((a) => a.platform.toLowerCase() === platform);
  if (matches.length === 0) {
    return {
      asset,
      platform,
      account: null,
      error: `No connected ${blotatoPlatformNice(platform)} account is available.`,
    };
  }
  if (matches.length === 1) return { asset, platform, account: matches[0], error: null };

  const intendedAccount = accountForAsset(asset);
  const scored = matches
    .map((account) => ({ account, score: accountMatchScore(intendedAccount, account) }))
    .sort((a, b) => b.score - a.score);
  if (scored[0]?.score && scored[0].score > (scored[1]?.score ?? 0)) {
    return { asset, platform, account: scored[0].account, error: null };
  }
  return {
    asset,
    platform,
    account: null,
    error: `Multiple ${blotatoPlatformNice(platform)} accounts are connected, but the intended account could not be inferred safely.`,
  };
}

/**
 * Phase 3 — destination-aware creative label shown on cards.
 *   1. Platform account   → account's network name ("Facebook", "LinkedIn", …)
 *   2. Home Page          → "Home Page"
 *   3. Landing Page       → "<Product> Landing Page" (from LP_OFFERS.eyebrow)
 *   4. Fallback           → the generic creative_type label (legacy / manual uploads)
 */
function destinationLabel(asset: AssetWithUrl, fallback: string): string {
  // Ad-preset assets (Meta Ads Manager / LinkedIn Campaign Manager uploads)
  // must NEVER show an organic-account label like "Instagram Post" — they are
  // manual-upload paid-ad renders. Detect via the synthetic `ad_<preset>_…`
  // account_key and surface the ad platform + format instead.
  const adLabel = adPresetLabelFromKey(asset.metadata?.account_key);
  if (adLabel) return adLabel;
  const acct = accountForAsset(asset);
  if (acct) return ACCOUNT_DISPLAY_LABEL[acct.key] || acct.accountLabel || acct.platform;
  const kind = asset.metadata?.destination_kind;
  if (kind === "home_page") return "Home Page";
  if (kind === "landing_page") {
    const slug = asset.metadata?.destination_key;
    const lp = slug ? LP_OFFERS[slug] : undefined;
    if (lp) {
      const name = lp.eyebrow.split("·")[0].trim();
      return `${name} Landing Page`;
    }
    return "Landing Page";
  }
  // Prefer any platform hint on the asset metadata over the generic
  // "Image" / "Video" fallback so every card carries a real destination
  // name (e.g. "Instagram Post") instead of an unlabelled "Image".
  const platformHint = platformNice(asset.metadata?.platform);
  if (platformHint && platformHint !== "Creative") return platformHint;
  return fallback;
}

/**
 * Account-centric image filename following the batch convention:
 *   {YYYYMMDD}_{network}_{accountSlug}_{conceptSlug}_{WxH}.png
 * e.g. `20260706_whatsapp_status_diwali-loan-offer_1080x1920.png`.
 * Falls back to the generic creativeFilename when the asset has no account.
 */
function accountImageFilename(asset: AssetWithUrl, iso?: string | null): string {
  const acct = accountForAsset(asset);
  if (!acct) return creativeFilename(asset);
  const d = iso ? new Date(iso) : asset.created_at ? new Date(asset.created_at) : new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  const date = `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`;
  const network = fileSlug(acct.platform);
  const accountSlug = fileSlug(acct.accountLabel);
  const concept = fileSlug(asset.metadata?.concept || "creative");
  const size = asset.width && asset.height ? `${asset.width}x${asset.height}` : "";
  return [date, network, accountSlug, concept, size].filter(Boolean).join("_") + ".png";
}

/**
 * Live credit-estimate constants for the per-account readout. Derived from real
 * AI Gateway costs: photo concepts route to gpt-image-2 (cheap), while
 * illustration / abstract concepts route to gemini-3.1-flash-lite-image
 * (Nano Banana 2 Lite — ~$0.0336 per 1K image, roughly 4x cheaper than the old
 * gemini-3-pro-image at ~$0.134). Each figure includes the account's supporting
 * text calls (brief + package). Labelled "est." in the UI because the Art
 * Director can occasionally re-route a medium at generation time.
 */
const CREDIT_PER_PHOTO = 0.06;
const CREDIT_PER_GEMINI = 0.15;

function routeForMedium(medium: "photo" | "illustration" | "abstract"): {
  label: string;
  credits: number;
  isPremium: boolean;
} {
  const isPremium = medium !== "photo";
  return {
    label: isPremium ? "Gemini" : "Standard",
    credits: isPremium ? CREDIT_PER_GEMINI : CREDIT_PER_PHOTO,
    isPremium,
  };
}


/**
 * Family-spread concept assignment for the account-centric batch: one distinct
 * concept per account. Spreads picks across concept families (No-Repeat Rule);
 * only repeats a family once the diverse pool is exhausted. `seed` is the
 * preferred concept pool (e.g. the AI plan's concepts) tried first.
 */
function assignConceptsToAccounts(
  count: number,
  seed: { value: string; label: string }[],
): { value: string; label: string }[] {
  // Ordered, family-spread master pool: round-robin across families so
  // consecutive picks come from different families.
  const byFamily = new Map<string, { value: string; label: string }[]>();
  for (const c of CREATIVE_CONCEPTS) {
    const arr = byFamily.get(c.family) ?? [];
    arr.push({ value: c.value, label: c.label });
    byFamily.set(c.family, arr);
  }
  const spread: { value: string; label: string }[] = [];
  const families = [...byFamily.values()];
  let idx = 0;
  while (spread.length < CREATIVE_CONCEPTS.length) {
    let advanced = false;
    for (const fam of families) {
      if (fam[idx]) {
        spread.push(fam[idx]);
        advanced = true;
      }
    }
    if (!advanced) break;
    idx++;
  }
  // Preferred seed first (deduped), then the family-spread remainder.
  const seen = new Set<string>();
  const ordered: { value: string; label: string }[] = [];
  const push = (c: { value: string; label: string }) => {
    if (c && c.value && !seen.has(c.value)) {
      seen.add(c.value);
      ordered.push(c);
    }
  };
  for (const c of seed) push(c);
  for (const c of spread) push(c);
  // Assign, allowing wrap-around repeats only when count exceeds the pool.
  const out: { value: string; label: string }[] = [];
  for (let i = 0; i < count; i++) {
    out.push(ordered[i % Math.max(ordered.length, 1)] ?? { value: "premium_corporate", label: "Premium Corporate" });
  }
  return out;
}


/** Nice file name for a creative inside a campaign ZIP folder. */
function zipFileName(asset: AssetWithUrl): string {
  const ext = creativeFilename(asset).split(".").pop() || "png";
  const platform = platformNice(asset.metadata?.platform);
  const size = asset.width && asset.height ? ` ${asset.width}x${asset.height}` : "";
  return `${platform}${size}.${ext}`;
}

/** PascalCase a label for filenames, e.g. "Premium Corporate" → "PremiumCorporate". */
function pascalCase(raw: string): string {
  const parts = (raw || "")
    .replace(/[^a-zA-Z0-9]+/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1));
  return parts.join("") || "Campaign";
}

/** Batch date/time stamp parts from an ISO date (local time). */
function stampParts(iso: string | undefined | null): { day: string; time: string; time12: string } {
  const d = iso ? new Date(iso) : new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  let hours = d.getHours();
  const ampm = hours >= 12 ? "PM" : "AM";
  hours = hours % 12;
  if (hours === 0) hours = 12;
  return {
    day: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`,
    time: `${pad(d.getHours())}${pad(d.getMinutes())}`,
    time12: `${pad(hours)}${pad(d.getMinutes())}${ampm}`,
  };
}

/** Human-friendly batch label shown on cards, e.g. "3 Jul 2026, 6:30 PM". */
function batchLabel(iso: string | undefined | null): string {
  const d = iso ? new Date(iso) : new Date();
  return d.toLocaleString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

/** One-line description for a concept in the SUMMARY (title, else the brief). */
function conceptDescription(rows: AssetWithUrl[]): string {
  const pkg = rows.find((r) => r.metadata?.publishing_package)?.metadata?.publishing_package;
  const line = (pkg?.title || rows[0]?.prompt || "").replace(/\s+/g, " ").trim();
  return line.length > 120 ? `${line.slice(0, 120)}…` : line || "On-brand creative concept";
}

/** Root-level SUMMARY.md for a batch. Ready-to-paste content lives in the one Excel file. */
function buildSummaryMd(
  name: string,
  iso: string | undefined | null,
  concepts: Map<string, AssetWithUrl[]>,
  xlsxName: string,
): string {
  const d = iso ? new Date(iso) : new Date();
  const conceptList = [...concepts.entries()];
  const lines = [
    `# ${name}`,
    ``,
    `**Generated:** ${d.toLocaleString()}`,
    ``,
    `## Concepts (${conceptList.length})`,
    ``,
    ...conceptList.map(
      ([conceptName, rows]) => `- **${conceptName}** — ${conceptDescription(rows)}`,
    ),
    ``,
    `## How to post`,
    ``,
    `Open **\`${xlsxName}\`** at the root of this pack — it's the single posting guide for the whole batch. Each row is one concept + platform + account, with ready-to-paste text (already tailored per platform) and the image filename to attach. Filter or sort by the **Concept** column, and mark the **Posted** column as you go — that's your only checklist.`,
    ``,
    `Brand: CredUnique — Strategic Loan Guidance, Business Banking & Financial Advisory.`,
  ];
  return lines.join("\n");
}

/**
 * Human-review badge — visually distinct from the Director's AI score badge.
 * Director = automated quality gate; ReviewBadge = explicit human sign-off.
 * Uses colored pill styling (emerald / amber / slate) so at a glance the two
 * concepts never get confused with the Director's outline-style score chip.
 */
function ReviewBadge({ status }: { status: "pending" | "approved" | "rejected" }) {
  if (status === "approved") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-emerald-800">
        <ThumbsUp className="h-3 w-3" />
        Approved
      </span>
    );
  }
  if (status === "rejected") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-800">
        <ThumbsDown className="h-3 w-3" />
        Rejected
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-700">
      Pending review
    </span>
  );
}

/**
 * Publish-status badge — third distinct badge on the card:
 *  - Director score badge → outline pill with numeric score (AI quality gate)
 *  - ReviewBadge → soft emerald/amber/slate pill (human sign-off)
 *  - PublishBadge → solid-tone pill with a Send/Clock/Check/AlertTriangle icon
 *    on darker blue/indigo/green/red backgrounds. Different color families,
 *    different iconography, different fill weight — cannot be confused at a
 *    glance with the other two.
 */
function PublishBadge({
  status,
  scheduledAt,
  publishedAt,
  error,
  checkedAt,
  publicUrl,
}: {
  status: string | null | undefined;
  scheduledAt?: string | null;
  publishedAt?: string | null;
  error?: string | null;
  /** Last time this status was confirmed against Blotato (reconciliation). */
  checkedAt?: string | null;
  /** Real live post URL reported by Blotato. */
  publicUrl?: string | null;
}) {
  const s = status ?? "not_connected";
  const fmtWhen = (iso: string | null | undefined) => {
    if (!iso) return null;
    const d = new Date(iso);
    if (!Number.isFinite(d.getTime())) return null;
    // e.g. "17 Jul, 11:48 AM"
    return d.toLocaleString(undefined, {
      day: "2-digit",
      month: "short",
      hour: "numeric",
      minute: "2-digit",
    });
  };
  if (s === "published") {
    // Reconciled truth: `publishedAt` is Blotato's REAL post time once the
    // reconciliation job has confirmed it.
    const when = fmtWhen(publishedAt);
    const confirmed = fmtWhen(checkedAt);
    const badge = (
      <span
        className="inline-flex items-center gap-1 rounded-full bg-blue-600 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white"
        title={
          [
            publishedAt ? `Published ${new Date(publishedAt).toLocaleString()}` : null,
            confirmed ? `Confirmed with Blotato ${confirmed}` : "Not yet confirmed with Blotato",
            publicUrl ? publicUrl : null,
          ]
            .filter(Boolean)
            .join("\n") || undefined
        }
      >
        <Send className="h-3 w-3" />
        <span>Published{when ? ` · ${when}` : ""}</span>
      </span>
    );
    return publicUrl ? (
      <a href={publicUrl} target="_blank" rel="noreferrer" className="inline-flex">
        {badge}
      </a>
    ) : (
      badge
    );
  }
  if (s === "scheduled") {
    const when = fmtWhen(scheduledAt);
    const checked = fmtWhen(checkedAt);
    return (
      <span
        className="inline-flex items-center gap-1 rounded-full bg-indigo-600 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white"
        title={
          [
            scheduledAt ? `Scheduled for ${new Date(scheduledAt).toLocaleString()}` : null,
            checked ? `Last checked with Blotato ${checked}` : "Not yet checked with Blotato",
          ]
            .filter(Boolean)
            .join("\n") || undefined
        }
      >
        <CalendarClock className="h-3 w-3" />
        <span>
          Scheduled{when ? ` · ${when}` : ""}
          {checked ? ` · checked ${checked}` : ""}
        </span>
      </span>
    );
  }
  if (s === "failed") {
    const checked = fmtWhen(checkedAt);
    return (
      <span
        className="inline-flex max-w-[220px] items-center gap-1 truncate rounded-full bg-red-600 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white"
        title={
          [error ? `Publish failed: ${error}` : "Publish failed", checked ? `Confirmed ${checked}` : null]
            .filter(Boolean)
            .join("\n")
        }
      >
        <AlertTriangle className="h-3 w-3 shrink-0" />
        <span className="truncate">{error ? `Failed: ${error}` : "Publish failed"}</span>
      </span>
    );
  }

  if (s === "ready") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-sky-700 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white">
        <Send className="h-3 w-3" /> Ready
      </span>
    );
  }
  return (
    <span
      className="inline-flex items-center gap-1 rounded-full bg-slate-500 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white"
      title="This creative has not been sent to Blotato yet."
    >
      Not published
    </span>
  );
}





/**
 * "On-image content" switch — With Content (headline + CTA + address baked in)
 * vs Without Content (clean photo + logo only). Extracted so every generation
 * flow (campaign accounts, Vistara ad sizes, …) offers the same control instead
 * of it living in one panel only.
 */
function OnImageContentToggle({
  withContent,
  onChange,
  disabled,
}: {
  withContent: boolean;
  onChange: (withContent: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <div className="space-y-2 rounded-lg border border-border bg-muted/20 p-3">
      <div className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
        On-image content
      </div>
      <p className="text-xs text-muted-foreground">
        One switch replaces the three individual toggles. Underlying headline /
        CTA / address flags still thread into every render.
      </p>
      <div className="flex gap-2 pt-1">
        <button
          type="button"
          disabled={disabled}
          onClick={() => onChange(true)}
          className={`flex-1 rounded-md border px-3 py-1.5 text-xs font-medium transition-colors ${
            withContent
              ? "border-primary bg-primary text-primary-foreground"
              : "border-border bg-background text-muted-foreground hover:border-primary/50"
          } disabled:opacity-50`}
        >
          With Content
          <span className="ml-1 text-[10px] opacity-70">(headline + CTA + address)</span>
        </button>
        <button
          type="button"
          disabled={disabled}
          onClick={() => onChange(false)}
          className={`flex-1 rounded-md border px-3 py-1.5 text-xs font-medium transition-colors ${
            !withContent
              ? "border-primary bg-primary text-primary-foreground"
              : "border-border bg-background text-muted-foreground hover:border-primary/50"
          } disabled:opacity-50`}
        >
          Without Content
          <span className="ml-1 text-[10px] opacity-70">(clean photo + logo only)</span>
        </button>
      </div>
    </div>
  );
}

/**
 * "Same image across all platforms" switch. ON = one AI photo, re-rendered into
 * every selected platform size (identical visual). OFF = today's behavior, a
 * unique AI photo per platform/account.
 */
function SameImageToggle({
  value,
  onChange,
  disabled,
}: {
  value: boolean;
  onChange: (v: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <div className="space-y-2 rounded-lg border border-border bg-muted/20 p-3">
      <div className="flex items-center justify-between gap-3">
        <div className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
          Same image across all platforms
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={value}
          disabled={disabled}
          onClick={() => onChange(!value)}
          className={`relative h-5 w-9 shrink-0 rounded-full transition-colors disabled:opacity-50 ${
            value ? "bg-primary" : "bg-muted-foreground/30"
          }`}
        >
          <span
            className={`absolute top-0.5 h-4 w-4 rounded-full bg-background transition-all ${
              value ? "left-[1.125rem]" : "left-0.5"
            }`}
          />
        </button>
      </div>
      <p className="text-xs text-muted-foreground">
        {value
          ? "ON — one AI image is generated and rendered into every selected platform size (identical visual, 1 image credit). Website destinations still get their own clean render."
          : "OFF — a unique AI image is generated per selected platform/account (today's behavior)."}
      </p>
    </div>
  );
}

/**
 * Optional live web-search grounding. OFF by default so there is no extra cost
 * unless the operator explicitly asks for it on a given run.
 */
function GroundedAngleToggle({
  value,
  onChange,
  disabled,
}: {
  value: boolean;
  onChange: (v: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <div className="space-y-2 rounded-lg border border-border bg-muted/20 p-3">
      <div className="flex items-center justify-between gap-3">
        <div className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
          Ground angle in live web search
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={value}
          disabled={disabled}
          onClick={() => onChange(!value)}
          className={`relative h-5 w-9 shrink-0 rounded-full transition-colors disabled:opacity-50 ${
            value ? "bg-primary" : "bg-muted-foreground/30"
          }`}
        >
          <span
            className={`absolute top-0.5 h-4 w-4 rounded-full bg-background transition-all ${
              value ? "left-[1.125rem]" : "left-0.5"
            }`}
          />
        </button>
      </div>
      <p className="text-xs text-muted-foreground">
        {value
          ? "ON — one extra grounded search call anchors the campaign angle to what's happening right now (festivals, current events, RBI / banking updates)."
          : "OFF (default) — no web search, no extra cost. Turn on when the creative should ride a current event or festival."}
      </p>
    </div>
  );
}

/** Per-job status in a batch run, so the operator sees each item, not a count. */
export type BatchJobStatus = "pending" | "running" | "done" | "failed" | "held" | "skipped";
export interface BatchJobState {
  label: string;
  status: BatchJobStatus;
  /** epoch ms when this job started running (drives the stage label). */
  startedAt?: number;
  note?: string;
}

/** Rough stage timeline (ms) for a single creative. */
const STAGE_TIMELINE: { until: number; label: string }[] = [
  { until: 30_000, label: "Generating photo" },
  { until: 45_000, label: "Checking quality" },
  { until: 70_000, label: "Adding logo and text" },
];
/** Beyond this we stop pretending to know the stage (Director retries vary). */
const STAGE_UNKNOWN_AFTER = 70_000;

function stageForElapsed(ms: number): string {
  if (ms > STAGE_UNKNOWN_AFTER) return "Still working — quality retry in progress";
  return STAGE_TIMELINE.find((s) => ms < s.until)?.label ?? "Adding logo and text";
}

const JOB_DOT: Record<BatchJobStatus, string> = {
  pending: "bg-muted-foreground/30",
  running: "bg-primary animate-pulse",
  done: "bg-emerald-500",
  held: "bg-amber-500",
  failed: "bg-destructive",
  skipped: "bg-muted-foreground/50",
};

/**
 * Live batch panel: percentage ring + current stage + "Creative N of M" +
 * a per-item list showing every job's own status as it lands.
 */
function BatchProgressPanel({ jobs }: { jobs: BatchJobState[] }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const total = jobs.length;
  const finished = jobs.filter((j) => j.status !== "pending" && j.status !== "running").length;
  const running = jobs.filter((j) => j.status === "running");
  // Partial credit for in-flight jobs so the ring never sits frozen.
  const inFlight = running.reduce((acc, j) => {
    const elapsed = j.startedAt ? now - j.startedAt : 0;
    return acc + Math.min(0.9, elapsed / STAGE_UNKNOWN_AFTER);
  }, 0);
  const pct = total === 0 ? 0 : Math.min(99, Math.round(((finished + inFlight) / total) * 100));
  const shownPct = finished === total ? 100 : pct;
  const position = Math.min(total, finished + Math.max(running.length, finished === total ? 0 : 1));
  const oldestRunning = running
    .map((j) => j.startedAt ?? now)
    .sort((a, b) => a - b)[0];
  const stage = running.length ? stageForElapsed(now - (oldestRunning ?? now)) : "Finishing up";

  const R = 26;
  const CIRC = 2 * Math.PI * R;

  return (
    <div className="space-y-3 rounded-lg border border-border bg-muted/30 p-4">
      <div className="flex items-center gap-4">
        <svg width="64" height="64" viewBox="0 0 64 64" className="shrink-0 -rotate-90">
          <circle cx="32" cy="32" r={R} className="stroke-muted-foreground/20" strokeWidth="6" fill="none" />
          <circle
            cx="32"
            cy="32"
            r={R}
            className="stroke-primary transition-all duration-700"
            strokeWidth="6"
            fill="none"
            strokeLinecap="round"
            strokeDasharray={CIRC}
            strokeDashoffset={CIRC * (1 - shownPct / 100)}
          />
          <text
            x="32"
            y="32"
            textAnchor="middle"
            dominantBaseline="central"
            className="rotate-90 fill-foreground text-[13px] font-semibold"
            transform="rotate(90 32 32)"
          >
            {shownPct}%
          </text>
        </svg>
        <div className="min-w-0 space-y-0.5">
          <p className="text-sm font-medium text-foreground">{stage}…</p>
          <p className="text-xs text-muted-foreground">
            Creative {position} of {total} · {finished} finished
          </p>
          <p className="text-[11px] text-muted-foreground">
            Each creative usually takes 40–90 seconds; a quality retry can add a minute.
          </p>
        </div>
      </div>

      <ul className="space-y-1">
        {jobs.map((j, i) => (
          <li key={`${j.label}-${i}`} className="flex items-center gap-2 text-xs">
            <span className={`h-2 w-2 shrink-0 rounded-full ${JOB_DOT[j.status]}`} />
            <span className="min-w-0 flex-1 truncate text-foreground">{j.label}</span>
            <span className="shrink-0 text-muted-foreground">
              {j.status === "running"
                ? stageForElapsed(now - (j.startedAt ?? now))
                : j.status === "done"
                  ? "Done"
                  : j.status === "held"
                    ? "Held for review"
                    : j.status === "failed"
                      ? (j.note ?? "Failed")
                      : j.status === "skipped"
                        ? "Skipped"
                        : "Queued"}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}



function CreativeStudioPage() {



  const search = useSearch({ from: "/studio/creative" });
  const genFn = useServerFn(generateCreative);
  const progressFn = useServerFn(getVariantProgress);
  const retryVariantsFn = useServerFn(retryPlatformVariants);

  const brandFn = useServerFn(getBrandProfile);
  const recordFn = useServerFn(recordUploadedAsset);
  const linkFn = useServerFn(setAssetPost);
  const deleteFn = useServerFn(deleteCreativeAsset);
  const addGalleryFn = useServerFn(addToWebsiteGallery);
  const findOrphanFn = useServerFn(findCampaignAssetOrphan);
  const reviewFn = useServerFn(setAssetReviewStatus);
  const reviewBulkFn = useServerFn(setAssetReviewStatusBulk);
  const manualApproveFn = useServerFn(manuallyApproveHeldAsset);
  const blotatoStatusFn = useServerFn(getBlotatoStatus);
  const publishFn = useServerFn(publishAssetToBlotato);
  const reconcileStatusFn = useServerFn(getPublishReconcileStatus);
  // Status glance bar — one shared server fn for held / failed / upcoming-24h.
  const glanceFn = useServerFn(getStudioGlanceCounts);
  const [glance, setGlance] = useState<StudioGlanceCounts | null>(null);
  useEffect(() => {
    void (async () => {
      try {
        setGlance(await glanceFn({}));
      } catch {
        /* notice layer only — never block the page */
      }
    })();
  }, [glanceFn]);
  const reconcileRunFn = useServerFn(runPublishReconcile);
  // Publish reconciliation state — pending/stuck submissions whose real
  // outcome hasn't been confirmed with Blotato yet.
  const [reconcileInfo, setReconcileInfo] = useState<Awaited<
    ReturnType<typeof getPublishReconcileStatus>
  > | null>(null);
  const [reconcileBusy, setReconcileBusy] = useState(false);
  const loadReconcileInfo = useCallback(async () => {
    try {
      setReconcileInfo(await reconcileStatusFn({}));
    } catch {
      /* non-critical panel — never block the library */
    }
  }, [reconcileStatusFn]);
  useEffect(() => {
    void loadReconcileInfo();
  }, [loadReconcileInfo]);
  const runReconcileNow = async () => {
    setReconcileBusy(true);
    const t = toast.loading("Checking real publish outcomes with Blotato…");
    try {
      const summary = await reconcileRunFn({ data: {} });
      toast.success(
        `Checked ${summary.checked}: ${summary.published} published, ${summary.failed} failed, ${summary.stillPending} still queued.`,
        { id: t },
      );
      await Promise.all([loadReconcileInfo(), loadAssets()]);
    } catch (e) {
      toast.error(errorMessage(e, "Status check failed"), { id: t });
    } finally {
      setReconcileBusy(false);
    }
  };

  const connFn = useServerFn(listPlatformConnections);
  const planFn = useServerFn(planCampaign);
  const briefFn = useServerFn(directCampaignBriefs);
  const copyBatchFn = useServerFn(generateHeroCopyBatchFn);
  const suggestionsFn = useServerFn(getTopicSuggestions);
  const buildBriefFn = useServerFn(buildBriefFromInputs);

  // "Create prompt" quick-input dialog state. User provides a few fields; AI
  // expands them into a full brief that then feeds the existing Analyze step.
  const [createPromptOpen, setCreatePromptOpen] = useState(false);
  const [createPromptLoading, setCreatePromptLoading] = useState(false);
  const [cpProduct, setCpProduct] = useState("");
  const [cpAngle, setCpAngle] = useState("");
  const [cpAudience, setCpAudience] = useState("");
  const [cpNotes, setCpNotes] = useState("");
  const [vaniExpandOpen, setVaniExpandOpen] = useState(false);
  const [vaniEmphasis, setVaniEmphasis] = useState("");

  // Custom user-added topic chips, grouped per loan product. Persisted in the
  // database (studio_custom_topics) so they are shared across all team members
  // and survive across devices/browsers.
  const [customTopicRows, setCustomTopicRows] = useState<CustomTopic[]>([]);
  const [selectedCustomTopicId, setSelectedCustomTopicId] = useState<string | null>(null);
  const customTopics = useMemo(() => {
    const grouped: Record<string, { id: string; topic: string }[]> = {};
    for (const row of customTopicRows) {
      (grouped[row.product_line] ??= []).push({ id: row.id, topic: row.topic });
    }
    return grouped;
  }, [customTopicRows]);
  useEffect(() => {
    let cancelled = false;
    listCustomTopicsFn()
      .then((rows) => {
        if (!cancelled) setCustomTopicRows(rows);
      })
      .catch(() => {
        // silent — chips just stay empty until refresh
      });
    return () => {
      cancelled = false;
    };
  }, []);
  const [addTopicOpen, setAddTopicOpen] = useState(false);
  const [newCustomTopic, setNewCustomTopic] = useState("");

  // Creative-Director campaign flow: natural-language brief → editable AI plan
  // → multi-concept campaign generation.
  const [brief, setBrief] = useState("");
  const [refImage, setRefImage] = useState<{ dataUrl: string; name: string } | null>(null);
  const refImageInputRef = useRef<HTMLInputElement | null>(null);
  // Suggested-topic chips (product-grouped, refreshed on demand only). Cached
  // in localStorage so a page reload doesn't spend another AI call, and so the
  // chips are visible immediately on return. The user always clicks "Refresh"
  // to regenerate; nothing runs automatically on mount or on a timer.
  const SUGGESTIONS_LS_KEY = "studio.creative.topicSuggestions.v1";
  const [suggestions, setSuggestions] = useState<TopicSuggestions | null>(() => {
    if (typeof window === "undefined") return null;
    try {
      const raw = window.localStorage.getItem(SUGGESTIONS_LS_KEY);
      return raw ? (JSON.parse(raw) as TopicSuggestions) : null;
    } catch {
      return null;
    }
  });
  const [suggestionsProduct, setSuggestionsProduct] = useState<string>(LOAN_TOPICS[0].value);
  const [suggestionsProductQuery, setSuggestionsProductQuery] = useState("");
  useEffect(() => {
    setSelectedCustomTopicId(null);
  }, [suggestionsProduct]);
  const [suggestionsLoading, setSuggestionsLoading] = useState(false);
  const refreshSuggestions = async () => {
    setSuggestionsLoading(true);
    try {
      const res = await suggestionsFn();
      setSuggestions(res);
      try {
        window.localStorage.setItem(SUGGESTIONS_LS_KEY, JSON.stringify(res));
      } catch {
        // localStorage full or unavailable — ignore, in-memory state still works.
      }
      toast.success("Suggestions refreshed");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to refresh suggestions");
    } finally {
      setSuggestionsLoading(false);
    }
  };
  const [planning, setPlanning] = useState(false);
  const [plan, setPlan] = useState<CampaignPlan | null>(null);
  const [campaignRunning, setCampaignRunning] = useState(false);
  const [campaignProgress, setCampaignProgress] = useState<{ done: number; total: number } | null>(null);
  const [campaignStage, setCampaignStage] = useState<string | null>(null);
  /** Per-item live status for the running batch (Fix 2 / Fix 5). */
  const [campaignJobs, setCampaignJobs] = useState<BatchJobState[]>([]);

  // Accounts skipped by the credit-guardrail halt, kept so the operator can retry
  // just those without redoing the brief. Cleared at the start of every run.
  const [skippedAccounts, setSkippedAccounts] = useState<PlatformAccount[]>([]);
  // Phase-C5: Advanced (manual) single-creative block removed.
  // Account-centric batch. Default-checked = the 8 accounts the owner ships to
  // by default. Every other account in PLATFORM_ACCOUNTS starts UNCHECKED and
  // must be turned on deliberately.
  const [selectedAccounts, setSelectedAccounts] = useState<Set<string>>(
    () =>
      new Set([
        "facebook_personal",
        "facebook_business",
        "instagram_personal",
        "instagram_business",
        "linkedin_personal",
        "linkedin_business",
        "x_personal",
        "whatsapp_status",
      ]),
  );
  // "Ad Campaign Sizes" — Meta + LinkedIn paid placements. Independent of the
  // main accounts section: this section starts collapsed with every checkbox
  // off, and its own Generate button runs even when zero accounts are checked
  // above (and vice versa).
  const [adSizesOpen, setAdSizesOpen] = useState(false);
  const [publishTargetsOpen, setPublishTargetsOpen] = useState(false);
  const [adSizesSelected, setAdSizesSelected] = useState<Set<string>>(() => new Set());
  // Editable Meta carousel card count (Meta allows 2–10 cards per carousel).
  const [carouselCount, setCarouselCount] = useState<number>(AD_CAMPAIGN_CAROUSEL_COUNT);
  const carouselCards = Math.max(2, Math.min(10, carouselCount || 3));

  const [posts, setPosts] = useState<PostOption[]>([]);
  const [activePostId, setActivePostId] = useState<string>(search.post_id ?? "");
  const [onlyThisPackage, setOnlyThisPackage] = useState(false);
  // When the open working package traces back to a Trend Research report, we
  // seed the Creative Brief from it (only if empty) and show a "grounded" badge.
  const [groundedReport, setGroundedReport] = useState<{ title: string } | null>(null);
  const seededPostRef = useRef<string | null>(null);

  const [assets, setAssets] = useState<AssetWithUrl[]>([]);
  const [loading, setLoading] = useState(true);

  // Multi-select: pick specific creatives, then download or delete just those.
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkBusy, setBulkBusy] = useState(false);
  // Phase 5 — Website Gallery. Set of asset IDs currently featured in the
  // public homepage gallery. Loaded on mount and updated after add/remove.
  const [galleryIds, setGalleryIds] = useState<Set<string>>(new Set());
  const [galleryBusyId, setGalleryBusyId] = useState<string | null>(null);
  // Phase 7 — Website Gallery management block.
  const [galleryBlockOpen, setGalleryBlockOpen] = useState(false);
  const [gallerySelected, setGallerySelected] = useState<Set<string>>(new Set());
  const [galleryConfirmOpen, setGalleryConfirmOpen] = useState(false);
  const [galleryDeleteBusy, setGalleryDeleteBusy] = useState(false);

  const [creativeType, setCreativeType] = useState<string>(CREATIVE_TYPES[0].value);
  const [aspect, setAspect] = useState<string>(DEFAULT_ASPECT(CREATIVE_TYPES[0].value));
  const [loanTopic, setLoanTopic] = useState<string>(LOAN_TOPICS[0].value);
  const [objective, setObjective] = useState<string>(DEFAULT_OBJECTIVE);
  const [template, setTemplate] = useState<string>("auto");
  const [platform, setPlatform] = useState<string>("none");
  const [prompt, setPrompt] = useState("");
  // Phase-4 content toggles. Each defaults ON = today's normal behavior.
  // Applies to both the single Generate flow AND the account-centric campaign
  // batch flow (threaded into every genFn call below).
  const [includeHeadline, setIncludeHeadline] = useState(true);
  const [includeCTA, setIncludeCTA] = useState(true);
  const [includeAddress, setIncludeAddress] = useState(true);
  // "Same image across all platforms". OFF (default) = today's behavior: one
  // unique AI photo per selected social account/platform. ON = ONE AI photo is
  // generated and re-rendered (cover-fit) into every selected platform's size,
  // so the visual content is identical everywhere. Website destinations always
  // keep their own dedicated clean render so per-destination naming survives.
  const [sameImageAcrossPlatforms, setSameImageAcrossPlatforms] = useState(false);
  /** Fix 8 — optional live web-search grounding, OFF by default (cost). */
  const [groundedAngle, setGroundedAngle] = useState(false);

  // Phase 1 redesign — top-level collapsible blocks. Generation starts open
  // (entry point), Managing + Library start collapsed.
  const [genBlockOpen, setGenBlockOpen] = useState(true);
  const [manageBlockOpen, setManageBlockOpen] = useState(true);
  const [libraryBlockOpen, setLibraryBlockOpen] = useState(true);
  const [activeTab, setActiveTab] = useState<"udbhava" | "paripalana" | "darpana" | "kosha">("udbhava");
  // Media Library multi-select (independent of the main library's `selectedIds`
  // so restoring archived cards doesn't collide with the top-level toolbar).
  const [archivedSelectedIds, setArchivedSelectedIds] = useState<Set<string>>(new Set());
  const [archivedBulkBusy, setArchivedBulkBusy] = useState(false);
  // Phase 4 — Managing block is split into two sub-blocks: With Content
  // (headline/CTA/address baked in) and Without Content (clean photo + logo).
  // Both default open so the working area is fully visible when the parent
  // block expands; users can collapse either one to focus on the other.
  const [withBlockOpen, setWithBlockOpen] = useState(true);
  const [withoutBlockOpen, setWithoutBlockOpen] = useState(true);
  // Phase 2 — number of distinct AI photo concepts per batch (1–10, default 1).
  // Wired into runCampaign via the existing multi-concept generation logic.
  const [numImages, setNumImages] = useState<number>(1);
  // Auto-fill "Number of images" as a smart default: track whether the user
  // has manually edited the field. Once true, stop auto-adjusting from
  // account / ad-size selection changes so we don't fight their manual value.
  const [numImagesTouched, setNumImagesTouched] = useState<boolean>(false);
  // Tracks the campaign_group id of the most-recent runCampaign so the UI can
  // scope a "This run" results section, separate from older gallery items.
  const [lastRunGroup, setLastRunGroup] = useState<string | null>(null);
  // Phase 2 — Concept Picker starts COLLAPSED by default.
  const [conceptPickerOpen, setConceptPickerOpen] = useState<boolean>(false);
  // Phase 2 — website destinations added to the Destinations list. These
  // are UI-only for this phase; wiring into generation ships later.
  const [homePageSelected, setHomePageSelected] = useState<boolean>(false);
  const [selectedLandingPages, setSelectedLandingPages] = useState<Set<string>>(
    () => new Set(),
  );
  const [generating, setGenerating] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [logoReady, setLogoReady] = useState<boolean | null>(null);
  const [brandProfile, setBrandProfile] = useState<BrandProfile | null>(null);
  // Single unified batch accordion per library section ("with:approved" etc.):
  // exactly one batch is expanded at a time (newest by default).
  const [libBatchOpen, setLibBatchOpen] = useState<Record<string, string | null>>({});


  // Library filters (bulk ops act on the filtered set): campaign + date.
  const [campaignFilter, setCampaignFilter] = useState<string>("all");
  const [dateFilter, setDateFilter] = useState<string>("all");
  // Per-card activity log — expanded state + cached entries keyed by asset id.
  const [historyOpen, setHistoryOpen] = useState<Set<string>>(new Set());
  const [historyByAsset, setHistoryByAsset] = useState<
    Record<string, AssetActivityEntry[] | "loading">
  >({});
  // Latest single activity entry per asset, prefetched in bulk on load so each
  // card renders an always-visible "Last: …" line (mobile-friendly — no
  // hover/tap needed for the newest state).
  const [latestByAsset, setLatestByAsset] = useState<Record<string, AssetActivityEntry>>({});
  // Which card's activity popover is open. Tap-based so it works on touch
  // devices (HoverCard did not).
  const [activityPopoverFor, setActivityPopoverFor] = useState<string | null>(null);
  const logActivityFn = useServerFn(logAssetActivity);
  const logActivityBulkFn = useServerFn(logAssetActivityBulk);
  const getActivityFn = useServerFn(getAssetActivity);
  const getLatestActivityBulkFn = useServerFn(getLatestActivityBulk);

  const logActivity = (asset_id: string, action: string, details?: Record<string, unknown>) => {
    // Fire-and-forget; a logging failure must never block user actions.
    void logActivityFn({ data: { asset_id, action, details } }).catch(() => {});
    // Invalidate cached history for the affected card so the next open refetches.
    setHistoryByAsset((prev) => {
      if (!(asset_id in prev)) return prev;
      const next = { ...prev };
      delete next[asset_id];
      return next;
    });
  };
  const logActivityBulk = (asset_ids: string[], action: string, details?: Record<string, unknown>) => {
    if (!asset_ids.length) return;
    void logActivityBulkFn({ data: { asset_ids, action, details } }).catch(() => {});
    setHistoryByAsset((prev) => {
      const next = { ...prev };
      let changed = false;
      for (const id of asset_ids) {
        if (id in next) { delete next[id]; changed = true; }
      }
      return changed ? next : prev;
    });
  };
  const toggleHistory = (asset_id: string) => {
    setHistoryOpen((prev) => {
      const next = new Set(prev);
      if (next.has(asset_id)) { next.delete(asset_id); return next; }
      next.add(asset_id);
      // Lazy-load entries the first time History is opened for this card.
      if (!(asset_id in historyByAsset)) {
        setHistoryByAsset((h) => ({ ...h, [asset_id]: "loading" }));
        void getActivityFn({ data: { asset_id } })
          .then((rows) => setHistoryByAsset((h) => ({ ...h, [asset_id]: rows })))
          .catch(() => setHistoryByAsset((h) => ({ ...h, [asset_id]: [] })));
      }
      return next;
    });
  };
  // Lazy-load activity for the hover glance popover WITHOUT toggling the
  // full History panel. Safe to call repeatedly — cached by asset id.
  const prefetchHistory = (asset_id: string) => {
    if (asset_id in historyByAsset) return;
    setHistoryByAsset((h) => ({ ...h, [asset_id]: "loading" }));
    void getActivityFn({ data: { asset_id } })
      .then((rows) => setHistoryByAsset((h) => ({ ...h, [asset_id]: rows })))
      .catch(() => setHistoryByAsset((h) => ({ ...h, [asset_id]: [] })));
  };

  // Multi-platform batch generation: one design concept, rendered at each
  // selected platform's correct size.
  const [batchPlatforms, setBatchPlatforms] = useState<string[]>([]);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [batchProgress, setBatchProgress] = useState<{ done: number; total: number } | null>(null);
  // Partial-run recovery: platform variants that failed during the last run, plus
  // the master they belong to, so they can be re-rendered from the SAME approved
  // source photo (no new AI image, no new credits).
  const [failedVariants, setFailedVariants] = useState<{
    masterId: string;
    platforms: string[];
  } | null>(null);
  const [retryingVariants, setRetryingVariants] = useState(false);


  // Which Studio platforms are connected — drives auto pre-selection & status dots.
  const [connectedPlatforms, setConnectedPlatforms] = useState<Set<WizardPlatform>>(new Set());
  const preselectedRef = useRef(false);

  const uploadInputRef = useRef<HTMLInputElement>(null);
  const replaceInputRef = useRef<HTMLInputElement>(null);
  const replaceTarget = useRef<AssetWithUrl | null>(null);
  const calendarInputRef = useRef<HTMLInputElement>(null);
  const [calendarBusy, setCalendarBusy] = useState(false);

  const onTypeChange = (value: string) => {
    setCreativeType(value);
    setAspect(DEFAULT_ASPECT(value));
  };

  const loadPosts = async () => {
    const { data } = await supabase
      .from("studio_posts")
      .select("id, title, trend_report_id")
      .order("created_at", { ascending: false });
    setPosts((data ?? []) as PostOption[]);
  };

  const signAssets = async (rows: CreativeAsset[]): Promise<AssetWithUrl[]> => {
    if (rows.length === 0) return [];
    const paths = rows.map((r) => r.storage_path);
    const { data } = await supabase.storage.from(BUCKET).createSignedUrls(paths, 3600);
    const map = new Map((data ?? []).map((d) => [d.path, d.signedUrl]));
    return rows.map((r) => ({ ...r, url: map.get(r.storage_path) ?? null }));
  };

  const loadAssets = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("studio_assets")
      .select(
        // Status fields (review_status, publish_status, scheduled_at,
        // published_at, publish_error) are REQUIRED — without them the
        // Publish/Approved badges revert to "pending"/"Not published"
        // after every refetch, and bulk Publish silently disables because
        // every row is no longer "approved". Root cause of the 2026-07-18
        // "publish succeeded but card says Not Published" bug.
        "id, asset_type, creative_type, source, storage_path, mime_type, width, height, size_bytes, aspect, prompt, title, original_name, post_id, created_at, director_score, director_pass, director_status, director_report, director_reviewed_at, review_status, publish_status, scheduled_at, published_at, publish_error, publish_checked_at, publish_public_url, metadata",
      )
      .order("created_at", { ascending: false });
    if (error) toast.error(error.message);
    const signed = await signAssets((data ?? []) as unknown as CreativeAsset[]);
    setAssets(signed);
    setLoading(false);
    // Prefetch latest activity per asset so every card can render an
    // always-visible "Last: …" line without waiting for a tap/hover.
    const ids = signed.map((a) => a.id);
    if (ids.length) {
      void getLatestActivityBulkFn({ data: { asset_ids: ids } })
        .then((map) => setLatestByAsset(map))
        .catch(() => {});
    }
  };

  const loadGallery = async () => {
    const { data, error } = await supabase
      .from("studio_website_gallery")
      .select("asset_id");
    if (error) return;
    setGalleryIds(new Set((data ?? []).map((r) => r.asset_id as string)));
  };

  // Phase 5 — a creative is eligible for the Website Gallery only when:
  //   • review_status === "approved" (human sign-off), AND
  //   • metadata.include exists (Phase-4+ generation) with headline/CTA/
  //     address ALL explicitly false (a genuinely clean, text-free image).
  // Legacy assets missing `include` are treated as With Content and are NOT
  // eligible — deterministic, no false positives.
  const isGalleryEligible = (a: AssetWithUrl): boolean => {
    if (a.review_status !== "approved") return false;
    const inc = a.metadata?.include;
    if (!inc) return false;
    return inc.headline === false && inc.cta === false && inc.address === false;
  };

  // Darpana is capped at GALLERY_SLOTS (10) live slots. The cap and the eviction
  // (oldest entry out, its BARE photo onto the Repurpose shelf) are enforced
  // server-side in `addToWebsiteGallery`, so it holds no matter what the UI does.
  const onAddToGallery = async (asset: AssetWithUrl) => {
    if (galleryIds.has(asset.id)) return;
    setGalleryBusyId(asset.id);
    try {
      const res = await addGalleryFn({ data: { asset_id: asset.id } });
      await loadGallery();
      toast.success(
        res.evicted
          ? `Added to Darpana (${res.liveCount}/${res.slots}). The oldest image was bumped out — its bare photo is now on the Repurpose shelf.`
          : `Added to Darpana — now in the Home Page rotation (${res.liveCount}/${res.slots}).`,
      );
      logActivity(asset.id, "website_gallery_added", { count: res.liveCount });
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setGalleryBusyId(null);
    }
  };

  // Phase 7 — remove selected images from the Website Gallery ONLY.
  // Deletes rows in `studio_website_gallery`; underlying `studio_assets`
  // rows are untouched, so the creatives remain in the Asset Library.
  const onDeleteSelectedFromGallery = async () => {
    const ids = Array.from(gallerySelected);
    if (!ids.length) return;
    setGalleryDeleteBusy(true);
    try {
      const { error } = await supabase
        .from("studio_website_gallery")
        .delete()
        .in("asset_id", ids);
      if (error) throw error;
      setGallerySelected(new Set());
      setGalleryConfirmOpen(false);
      await loadGallery();
      toast.success(
        ids.length === 1
          ? "Removed from Website Gallery"
          : `Removed ${ids.length} images from Website Gallery`,
      );
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setGalleryDeleteBusy(false);
    }
  };
  // Phase 8 — set a "clean" creative as the top hero image for a specific
  // landing page (`/lp/<slug>`). Exactly one image per slug — upsert
  // replaces whatever was previously there. Never deletes the source asset.
  const setLandingHeroFn = useServerFn(setLandingHeroImage);
  const [landingHeroBusyKey, setLandingHeroBusyKey] = useState<string | null>(null);
  const onSetAsLandingHero = async (asset: AssetWithUrl, slug: string) => {
    const key = `${asset.id}:${slug}`;
    setLandingHeroBusyKey(key);
    try {
      await setLandingHeroFn({ data: { slug, assetId: asset.id } });
      const offer = LP_OFFERS[slug];
      const label = offer?.eyebrow ?? `/lp/${slug}`;
      toast.success(`Set as live hero image for ${label}`);
      logActivity(asset.id, "landing_hero_set", { slug, label });
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setLandingHeroBusyKey(null);
    }
  };

  /* ---------------- Koshalaya direct actions (bare photos) ------------------
   * A bare photo used as-is already has an approved `studio_assets` row by the
   * time these run (created by `useSourcePhotoAsIs`), so each one simply reuses
   * the EXISTING pipeline: Darpana's capped gallery, the landing-hero upsert,
   * and the very same Blotato publisher + audit log Paripalana uses. */
  const placeAssetInGallery = async (assetId: string) => {
    const res = await addGalleryFn({ data: { asset_id: assetId } });
    await loadGallery();
    logActivity(assetId, "website_gallery_added", { count: res.liveCount });
  };

  const placeAssetAsLandingHero = async (assetId: string, slug: string) => {
    await setLandingHeroFn({ data: { slug, assetId } });
    logActivity(assetId, "landing_hero_set", { slug, label: LP_OFFERS[slug]?.eyebrow ?? slug });
  };

  const publishDirectAsset = async ({
    assetId,
    accountKey,
    scheduledAt,
  }: {
    assetId: string;
    accountKey: string;
    scheduledAt: string | null;
  }) => {
    if (!blotatoConfigured) throw new Error("Blotato is not connected yet.");
    // Resolve the destination with the same rules the library cards use, so the
    // account matching, Facebook-Personal guard and safety checks are identical.
    const pseudo = {
      id: assetId,
      review_status: "approved",
      metadata: {
        account_key: accountKey,
        platform: PLATFORM_ACCOUNTS.find((a) => a.key === accountKey)?.format ?? null,
      },
    } as unknown as AssetWithUrl;
    const destination = resolvePublishDestination(pseudo, blotatoAccounts);
    if (destination.error || !destination.account) {
      throw new Error(destination.error ?? "No connected account matches this platform.");
    }
    await publishFn({
      data: {
        asset_id: assetId,
        scheduled_at: scheduledAt,
        target_account_ids: [destination.account.id],
        language: "en",
        acknowledge_unconfirmed: false,
      },
    });
    logActivity(assetId, scheduledAt ? "publish_scheduled" : "published", {
      target_account_ids: [destination.account.id],
      scheduled_at: scheduledAt,
    });
    await loadAssets();
  };

  // Soft-archive: metadata-only flag; underlying storage row is preserved.
  const [assetActionBusyId, setAssetActionBusyId] = useState<string | null>(null);
  const patchAssetMetadata = async (
    asset: AssetWithUrl,
    patch: Record<string, unknown>,
    successMsg: string,
  ) => {
    setAssetActionBusyId(asset.id);
    try {
      const nextMeta = { ...(asset.metadata ?? {}), ...patch };
      const { error } = await supabase
        .from("studio_assets")
        .update({ metadata: nextMeta as never })
        .eq("id", asset.id);
      if (error) throw error;
      toast.success(successMsg);
      await loadAssets();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setAssetActionBusyId(null);
    }
  };
  const onArchive = (asset: AssetWithUrl) => {
    logActivity(asset.id, "archived");
    return patchAssetMetadata(asset, { archived: true }, "Archived — moved to Media Library");
  };
  const onUnarchive = (asset: AssetWithUrl) => {
    logActivity(asset.id, "restored");
    return patchAssetMetadata(asset, { archived: false }, "Restored to Asset Library");
  };

  const toggleArchivedSelect = (id: string) =>
    setArchivedSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const bulkRestoreArchived = async (rows: AssetWithUrl[]) => {
    if (rows.length === 0) {
      toast.error("Select at least one archived creative first.");
      return;
    }
    setArchivedBulkBusy(true);
    const t = toast.loading(`Restoring ${rows.length} creative(s)…`);
    let ok = 0;
    try {
      for (const asset of rows) {
        try {
          const nextMeta = { ...(asset.metadata ?? {}), archived: false };
          const { error } = await supabase
            .from("studio_assets")
            .update({ metadata: nextMeta as never })
            .eq("id", asset.id);
          if (!error) ok += 1;
        } catch { /* keep going */ }
      }
      logActivityBulk(rows.map((a) => a.id), "restored");
      toast.success(`Restored ${ok} creative${ok === 1 ? "" : "s"}`, { id: t });
      setArchivedSelectedIds(new Set());
      await loadAssets();
    } catch {
      toast.error("Bulk restore failed", { id: t });
    } finally {
      setArchivedBulkBusy(false);
    }
  };

  // Permanently delete archived creatives. Mirrors `deleteSelected` in the main
  // Asset Library (same `deleteCreativeAsset` server fn, same confirm + partial
  // failure handling) so archived assets are no longer a delete dead-end.
  const bulkDeleteArchived = async (rows: AssetWithUrl[]) => {
    if (rows.length === 0) {
      toast.error("Select at least one archived creative first.");
      return;
    }
    if (
      !confirm(
        `Permanently delete ${rows.length} archived creative(s)? This cannot be undone.`,
      )
    )
      return;
    setArchivedBulkBusy(true);
    const t = toast.loading(`Deleting ${rows.length} creative(s)…`);
    let ok = 0;
    try {
      for (const asset of rows) {
        try {
          await deleteFn({ data: { asset_id: asset.id } });
          ok += 1;
        } catch { /* keep going; report at the end */ }
      }
      toast.success(`Deleted ${ok} creative${ok === 1 ? "" : "s"}`, { id: t });
      setArchivedSelectedIds(new Set());
      await loadAssets();
    } catch {
      toast.error("Bulk delete failed", { id: t });
    } finally {
      setArchivedBulkBusy(false);
    }
  };



  useEffect(() => {
    void loadPosts();
    void loadAssets();
    void loadGallery();
    void (async () => {
      try {
        const b = await brandFn();
        setBrandProfile(b);
        setLogoReady(Boolean(b.logo_path || b.logo_white_path));
      } catch {
        setLogoReady(false);
      }
    })();
    void (async () => {
      try {
        const list = await connFn();
        const connected = new Set<WizardPlatform>(
          list.filter((c) => c.connected).map((c) => c.platform),
        );
        setConnectedPlatforms(connected);
        // Auto pre-select the formats whose platform is connected (once per open).
        // Manual-only formats (e.g. WhatsApp Status) are pre-selected too since
        // they're posted by hand and need no account link.
        if (!preselectedRef.current) {
          preselectedRef.current = true;
          const preselect = PLATFORM_FORMATS.filter((f) => {
            const p = FORMAT_TO_PLATFORM[f.value];
            return p === null || connected.has(p);
          }).map((f) => f.value);
          setBatchPlatforms(preselect);
        }
      } catch {
        /* connections are best-effort; leave selection empty on failure */
      }
    })();
  }, []);

  // Ground the Creative Brief in the Trend Report behind the open package.
  // Reads the package's trend_report_id back, fetches the report, and seeds
  // the brief ONLY when the box is empty — user typing is never overwritten.
  useEffect(() => {
    if (!activePostId) {
      setGroundedReport(null);
      return;
    }
    const post = posts.find((p) => p.id === activePostId);
    if (!post || !post.trend_report_id) {
      setGroundedReport(null);
      return;
    }
    let cancelled = false;
    void (async () => {
      const { data, error } = await supabase
        .from("studio_trend_reports")
        .select("title, report")
        .eq("id", post.trend_report_id!)
        .maybeSingle();
      if (cancelled || error || !data) {
        if (!cancelled) setGroundedReport(null);
        return;
      }
      setGroundedReport({ title: data.title });
      // Seed only once per package, and only when the brief is still empty.
      if (seededPostRef.current === activePostId) return;
      seededPostRef.current = activePostId;
      const rep = (data.report ?? {}) as unknown as {
        summary?: string;
        target_audience?: string[];
        seo_keywords?: string[];
        cta_recommendations?: string[];
      };
      const audience = (rep.target_audience ?? []).slice(0, 2).join("; ");
      const keyMessage =
        (rep.summary ?? "").split(/(?<=[.!?])\s/)[0]?.slice(0, 200) ?? "";
      const seoKeywords = (rep.seo_keywords ?? []).slice(0, 5).join(", ");
      const cta = (rep.cta_recommendations ?? [])[0] ?? "";
      const seeded = [
        `Objective: ${post.title}`,
        audience ? `Audience: ${audience}` : "",
        keyMessage ? `Key message: ${keyMessage}` : "",
        "Tone: Advisory-first, trustworthy, plain-spoken",
        seoKeywords ? `SEO keywords: ${seoKeywords}` : "",
        cta ? `CTA: ${cta}` : "",
      ]
        .filter(Boolean)
        .join("\n");
      // Non-destructive: only fill when empty (guarded again inside setState).
      setBrief((prev) => (prev.trim() === "" ? seeded : prev));
    })();
    return () => {
      cancelled = true;
    };
  }, [activePostId, posts]);



  const platformState = (formatValue: string): PlatformConnState => {
    const p = FORMAT_TO_PLATFORM[formatValue];
    if (p === null || p === undefined) return "manual";
    return connectedPlatforms.has(p) ? "connected" : "disconnected";
  };

  const selectedDisconnected = useMemo(
    () => batchPlatforms.filter((v) => platformState(v) === "disconnected"),
    [batchPlatforms, connectedPlatforms],
  );
  const selectedReady = useMemo(
    () => batchPlatforms.filter((v) => platformState(v) === "connected"),
    [batchPlatforms, connectedPlatforms],
  );
  const selectedManual = useMemo(
    () => batchPlatforms.filter((v) => platformState(v) === "manual"),
    [batchPlatforms, connectedPlatforms],
  );
  const formatLabel = (v: string) =>
    PLATFORM_FORMATS.find((p) => p.value === v)?.label ?? v;

  // Phase-C6: archived assets are hidden from the main library and surfaced
  // in the Media Library block below. `metadata.archived === true` is a
  // client-side soft-hide flag — the underlying storage/asset is preserved.
  const isArchived = (a: AssetWithUrl): boolean =>
    (a.metadata as { archived?: boolean } | null | undefined)?.archived === true;
  const archivedAssets = useMemo(
    () => assets.filter((a) => isArchived(a)),
    [assets],
  );
  const visibleAssets = useMemo(
    () => {
      const activeOnly = assets.filter((a) => !isArchived(a));
      return onlyThisPackage && activePostId
        ? activeOnly.filter((a) => a.post_id === activePostId)
        : activeOnly;
    },
    [assets, onlyThisPackage, activePostId],
  );

  // The Library shows only genuinely Director-approved creatives. Anything the
  // Director held (failed its gate) OR could not review waits in a separate
  // "Needs attention" strip so nothing un-approved silently ships.
  const approvedAssets = useMemo(
    () => visibleAssets.filter((a) => isLibraryReady(a.director_status)),
    [visibleAssets],
  );
  const heldAssets = useMemo(
    () => visibleAssets.filter((a) => needsAttention(a.director_status)),
    [visibleAssets],
  );

  // Group approved creatives by the batch they were rendered from (one AI photo
  // → many platform variants) so each campaign pack can be zipped in one click.
  const variantGroups = useMemo(() => {
    const map = new Map<string, AssetWithUrl[]>();
    for (const a of approvedAssets) {
      const gid = a.metadata?.variant_group;
      if (!gid) continue;
      const arr = map.get(gid) ?? [];
      arr.push(a);
      map.set(gid, arr);
    }
    // Only surface a "set" button when the group actually has multiple variants.
    return [...map.entries()].filter(([, rows]) => rows.length > 1);
  }, [approvedAssets]);

  // Campaign grouping: campaign_group → concept name → its platform variants.
  const campaignGroups = useMemo(() => {
    const map = new Map<
      string,
      { name: string; created_at: string; concepts: Map<string, AssetWithUrl[]> }
    >();
    for (const a of approvedAssets) {
      const cg = a.metadata?.campaign_group;
      if (!cg) continue;
      let entry = map.get(cg);
      if (!entry) {
        entry = {
          name: a.metadata?.campaign_name || "Campaign",
          created_at: a.created_at,
          concepts: new Map(),
        };
        map.set(cg, entry);
      }
      // Track the most recent asset time as the batch timestamp.
      if (a.created_at > entry.created_at) entry.created_at = a.created_at;
      const conceptName = a.metadata?.concept || "Concept";
      const arr = entry.concepts.get(conceptName) ?? [];
      arr.push(a);
      entry.concepts.set(conceptName, arr);
    }
    // Most recent batch first — newest work is what the daily poster wants.
    return [...map.entries()].sort((a, b) =>
      b[1].created_at.localeCompare(a[1].created_at),
    );
  }, [approvedAssets]);

  // "This run" scope: assets from the just-created campaign_group only.
  const thisRunAssets = useMemo(
    () =>
      lastRunGroup
        ? approvedAssets.filter((a) => a.metadata?.campaign_group === lastRunGroup)
        : [],
    [lastRunGroup, approvedAssets],
  );

  // When a new run finishes, open that batch in every library accordion so the
  // fresh creatives are visible immediately (single unified accordion now).
  useEffect(() => {
    if (!lastRunGroup) return;
    setLibBatchOpen((prev) => ({
      ...prev,
      "with:approved": lastRunGroup,
      "without:approved": lastRunGroup,
    }));
  }, [lastRunGroup]);



  // Archive every asset in one batch (metadata-only patch — fully reversible
  // from Koshalaya, where the batch lands intact and can also be deleted).
  const archiveBatch = async (
    batchName: string,
    rows: AssetWithUrl[],
  ) => {
    if (rows.length === 0) return;
    if (
      !confirm(
        `Archive all ${rows.length} creative(s) in "${batchName}"? They move to Koshalaya and can be restored anytime.`,
      )
    )
      return;
    setBulkBusy(true);
    const t = toast.loading(`Archiving ${rows.length} creative(s)…`);
    let ok = 0;
    try {
      for (const asset of rows) {
        try {
          const nextMeta = { ...(asset.metadata ?? {}), archived: true };
          const { error } = await supabase
            .from("studio_assets")
            .update({ metadata: nextMeta as never })
            .eq("id", asset.id);
          if (!error) ok += 1;
        } catch {
          /* keep going */
        }
      }
      logActivityBulk(
        rows.map((a) => a.id),
        "archived",
        { via: "batch", batch: batchName },
      );
      toast.success(`Archived ${ok} creative${ok === 1 ? "" : "s"}`, { id: t });
      clearSelection();
      await loadAssets();
    } catch {
      toast.error("Archive batch failed", { id: t });
    } finally {
      setBulkBusy(false);
    }
  };



  // Distinct campaign names + batch dates for the Library filter bar.
  const campaignNames = useMemo(
    () => [...new Set(campaignGroups.map(([, e]) => e.name))],
    [campaignGroups],
  );
  const batchDates = useMemo(
    () =>
      [...new Set(approvedAssets.map((a) => stampParts(a.created_at).day))].sort((a, b) =>
        b.localeCompare(a),
      ),
    [approvedAssets],
  );
  const filtersActive = campaignFilter !== "all" || dateFilter !== "all";
  const filteredApproved = useMemo(
    () =>
      approvedAssets.filter((a) => {
        if (campaignFilter !== "all" && (a.metadata?.campaign_name || "") !== campaignFilter)
          return false;
        if (dateFilter !== "all" && stampParts(a.created_at).day !== dateFilter) return false;
        return true;
      }),
    [approvedAssets, campaignFilter, dateFilter],
  );

  // Phase 4 — split assets by whether ANY on-image content block was included
  // at render time. Rule: `include` metadata missing (legacy) OR at least one
  // of headline/CTA/address is true → "With Content". All three explicitly
  // false → "Without Content" (clean photo + logo only, e.g. Home Page /
  // Landing Page destination renders).
  const assetHasContent = (a: CreativeAsset): boolean => {
    const inc = a.metadata?.include;
    if (!inc) return true;
    return Boolean(inc.headline || inc.cta || inc.address);
  };
  const withApproved = useMemo(
    () => filteredApproved.filter(assetHasContent),
    [filteredApproved],
  );
  const withoutApproved = useMemo(
    () => filteredApproved.filter((a) => !assetHasContent(a)),
    [filteredApproved],
  );
  const withHeld = useMemo(() => heldAssets.filter(assetHasContent), [heldAssets]);
  const withoutHeld = useMemo(
    () => heldAssets.filter((a) => !assetHasContent(a)),
    [heldAssets],
  );

  // Variant groups that are NOT part of a campaign (manual batch runs), so the
  // two download sections never show the same pack twice.
  const orphanVariantGroups = useMemo(
    () => variantGroups.filter(([, rows]) => !rows[0].metadata?.campaign_group),
    [variantGroups],
  );






  const postTitle = (id: string | null) =>
    id ? (posts.find((p) => p.id === id)?.title ?? "Linked post") : null;

  const onGenerate = async () => {
    if (CREATIVE_GENERATION_PAUSED) { generationPausedToast(); return; }
    if (prompt.trim().length < 3) {
      toast.error("Describe the creative you want.");
      return;
    }
    setGenerating(true);
    try {
      const asset = await genFn({
        data: {
          creative_type: creativeType as never,
          prompt: prompt.trim(),
          aspect: aspect as never,
          loan_topic: loanTopic,
          objective,
          template,
          platform: platform === "none" ? undefined : platform,
          post_id: activePostId || undefined,
          include_headline: includeHeadline,
          grounded_angle: groundedAngle,
          include_cta: includeCTA,
          include_address: includeAddress,
        },
      });
      if (asset.director_status === DIRECTOR_STATUS.APPROVED) {
        toast.success(`Director approved (${asset.director_score ?? "—"}/100)`);
      } else if (asset.director_status === DIRECTOR_STATUS.REVIEW_UNAVAILABLE) {
        toast.warning(
          "Generated, but the Director review could not run — held for manual review.",
        );
      } else {
        toast.warning("Generated, but the Director held it — see Needs attention.");
      }
      setPrompt("");
      await loadAssets();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setGenerating(false);
    }
  };

  const togglePlatform = (value: string) => {
    setBatchPlatforms((prev) =>
      prev.includes(value) ? prev.filter((p) => p !== value) : [...prev, value],
    );
  };

  const runBatch = async () => {
    if (CREATIVE_GENERATION_PAUSED) { setConfirmOpen(false); generationPausedToast(); return; }
    setConfirmOpen(false);
    if (prompt.trim().length < 3) {
      toast.error("Describe the creative you want.");
      return;
    }
    if (batchPlatforms.length === 0) return;
    setGenerating(true);
    setFailedVariants(null);
    setBatchProgress({ done: 0, total: batchPlatforms.length });
    // Variants render sequentially on the server (memory safety). We pass the
    // group id up-front and poll it so the operator sees real progress instead
    // of a frozen spinner.
    const variantGroup = crypto.randomUUID();
    const poll = window.setInterval(() => {
      void progressFn({ data: { variant_group: variantGroup } })
        .then((p) => {
          setBatchProgress({
            done: Math.min(p.done, batchPlatforms.length),
            total: batchPlatforms.length,
          });
        })
        .catch(() => {
          /* progress is best-effort — never break a running generation */
        });
    }, 4000);
    try {
      // ONE AI image → every selected platform variant is rendered from it for
      // zero extra AI cost. The first platform is the master (drives review).
      const master = await genFn({
        data: {
          creative_type: creativeType as never,
          prompt: prompt.trim(),
          aspect: aspect as never,
          loan_topic: loanTopic,
          objective,
          template,
          platform: batchPlatforms[0],
          platforms: batchPlatforms as never,
          variant_group: variantGroup,
          post_id: activePostId || undefined,
          include_headline: includeHeadline,
          grounded_angle: groundedAngle,
          include_cta: includeCTA,
          include_address: includeAddress,
        },
      });
      const failed = master.failed_platforms ?? [];
      const made = batchPlatforms.length - failed.length;
      setBatchProgress({ done: made, total: batchPlatforms.length });
      if (failed.length) {
        setFailedVariants({ masterId: master.id, platforms: failed });
        toast.warning(
          `${made} of ${batchPlatforms.length} generated — ${failed.length} failed (${failed.map(formatLabel).join(", ")}). Use Retry above.`,
        );
      } else if (master.director_status === DIRECTOR_STATUS.APPROVED) {
        toast.success(
          `Generated ${batchPlatforms.length} platform creative${batchPlatforms.length === 1 ? "" : "s"} — Director approved (${master.director_score ?? "—"}/100)`,
        );
      } else if (master.director_status === DIRECTOR_STATUS.REVIEW_UNAVAILABLE) {
        toast.warning("Generated, but the Director review could not run — held for manual review.");
      } else {
        toast.warning("Generated, but the Director held it — see Needs attention.");
      }
      if (!failed.length) setPrompt("");
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      window.clearInterval(poll);
      setBatchProgress(null);
      setGenerating(false);
      await loadAssets();
    }
  };

  /** Re-render only the platforms that failed, from the approved source photo. */
  const retryFailedVariants = async () => {
    if (CREATIVE_GENERATION_PAUSED) { generationPausedToast(); return; }
    if (!failedVariants) return;
    setRetryingVariants(true);
    try {
      const res = await retryVariantsFn({
        data: { master_asset_id: failedVariants.masterId, platforms: failedVariants.platforms },
      });
      if (res.failed.length) {
        setFailedVariants({ masterId: failedVariants.masterId, platforms: res.failed });
        toast.warning(
          `Retried — ${res.created} added, ${res.failed.length} still failing (${res.failed.map(formatLabel).join(", ")}).`,
        );
      } else {
        setFailedVariants(null);
        toast.success(`All missing platforms generated (${res.created}).`);
      }
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setRetryingVariants(false);
      await loadAssets();
    }
  };


  // --- Creative-Director campaign flow ---------------------------------------

  const onAnalyze = async () => {
    if (CREATIVE_GENERATION_PAUSED) { generationPausedToast(); return; }
    if (brief.trim().length < 3) {
      toast.error("Describe the campaign you want to create.");
      return;
    }
    setPlanning(true);
    try {
      const p = await planFn({ data: { brief: brief.trim(), referenceImage: refImage?.dataUrl } });
      setPlan(p);
      toast.success("Campaign plan ready — edit anything, then generate.");
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setPlanning(false);
    }
  };

  const updatePlan = (patch: Partial<CampaignPlan>) =>
    setPlan((prev) => (prev ? { ...prev, ...patch } : prev));

  const togglePlanConcept = (value: string, label: string) =>
    setPlan((prev) => {
      if (!prev) return prev;
      const has = prev.concepts.some((c) => c.value === value);
      const concepts = has
        ? prev.concepts.filter((c) => c.value !== value)
        : [...prev.concepts, { value, label }];
      return { ...prev, concepts };
    });

  // Shared render for the concept picker — used both inline (compact) and in
  // the full-screen "Expand" gallery. `large` bumps chip size for the modal.
  const renderConceptFamilies = (large: boolean) => (
    <div className={large ? "space-y-4" : "space-y-3"}>
      {Object.entries(CONCEPT_FAMILIES).map(([fam, famLabel]) => {
        const items = CREATIVE_CONCEPTS.filter((c) => c.family === fam);
        if (items.length === 0) return null;
        return (
          <div key={fam} className="space-y-1.5">
            <div className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
              {famLabel}
            </div>
            <div className="flex flex-wrap gap-2">
              {items.map((c) => {
                const active = plan?.concepts.some((pc) => pc.value === c.value) ?? false;
                const medium = conceptMedium(c);
                const premium = medium === "illustration" || medium === "abstract";
                const number = CREATIVE_CONCEPTS.findIndex((x) => x.value === c.value) + 1;
                return (
                  <button
                    key={c.value}
                    type="button"
                    onClick={() => togglePlanConcept(c.value, c.label)}
                    disabled={campaignRunning}
                    className={`inline-flex items-center gap-1.5 rounded-full border font-semibold transition-colors ${
                      large ? "px-3.5 py-2 text-sm" : "px-3 py-1.5 text-xs"
                    } ${
                      active
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-background text-foreground hover:border-primary/50"
                    } disabled:opacity-50`}
                  >
                    <span className="tabular-nums opacity-70">{number}.</span>
                    {c.label}
                    <span
                      className={`ml-1 inline-flex items-center rounded-full border px-1.5 py-0 text-[10px] font-medium ${
                        premium
                          ? "border-transparent bg-gold text-gold-foreground"
                          : active
                            ? "border-transparent bg-primary-foreground/20 text-primary-foreground"
                            : "border-transparent bg-secondary text-secondary-foreground"
                      }`}
                    >
                      {medium === "photo"
                        ? "Photo"
                        : medium === "illustration"
                          ? "Illustration"
                          : "Abstract"}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );

  const togglePlanPlatform = (value: string) =>
    setPlan((prev) => {
      if (!prev) return prev;
      const has = prev.platforms.includes(value);
      const platforms = has
        ? prev.platforms.filter((p) => p !== value)
        : [...prev.platforms, value];
      return { ...prev, platforms };
    });

  // --- Account-centric selection (the 13 accounts) ---------------------------
  const toggleAccount = (key: string) =>
    setSelectedAccounts((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  const setAllAccounts = (on: boolean) =>
    setSelectedAccounts(on ? new Set(PLATFORM_ACCOUNTS.map((a) => a.key)) : new Set());

  /** Accounts grouped by network for the checkbox UI. */
  const accountsByNetwork = useMemo(() => {
    const map = new Map<string, PlatformAccount[]>();
    for (const a of PLATFORM_ACCOUNTS) {
      const arr = map.get(a.platform) ?? [];
      arr.push(a);
      map.set(a.platform, arr);
    }
    return [...map.entries()];
  }, []);

  // "Variations per format": each checked social account is cloned N times
  // (…_v1, _v2, …) so the batch loop generates N distinct images per format.
  // Each clone gets its own concept via assignConceptsToAccounts.
  const checkedAccountList = useMemo(() => {
    const base = PLATFORM_ACCOUNTS.filter((a) => selectedAccounts.has(a.key));
    const variations = Math.max(1, Math.min(10, numImages || 1));
    if (variations === 1) return base;
    const out: PlatformAccount[] = [];
    for (const acct of base) {
      for (let i = 0; i < variations; i++) {
        out.push({
          ...acct,
          key: `${acct.key}_v${i + 1}`,
          accountLabel: `${acct.accountLabel} #${i + 1}`,
          variant: `${acct.variant ?? acct.accountLabel} #${i + 1}`,
        });
      }
    }
    return out;
  }, [selectedAccounts, numImages]);


  // "Variations per format" defaults to 1 and stays at whatever the user
  // last typed. It is intentionally NOT auto-derived from the number of
  // selected platforms/accounts or the plan's concept count — auto-updates
  // caused surprise credit spend.
  const suggestedNumImages = 1;


  /**
   * Phase 2/3 — synthetic "website destination" accounts (Home Page + checked
   * Landing Pages). Rendered at 1920×1080 via the `website_hero` PLATFORM_OUTPUTS
   * entry. Each carries destination_kind/_key so Phase 3's naming lights up.
   */
  const destinationAccountList = useMemo<PlatformAccount[]>(() => {
    const base: PlatformAccount[] = [];
    if (homePageSelected) {
      base.push({
        key: "website_home_page",
        platform: "Website",
        accountType: "Business",
        accountLabel: "Home Page",
        variant: "Home Page",
        format: "website_hero",
        defaultValue: "",
        hashtagKey: "website_hero",
        imagePref: ["website_hero"],
        destinationKind: "home_page",
      });
    }
    for (const slug of selectedLandingPages) {
      const lp = LP_OFFERS[slug];
      if (!lp) continue;
      base.push({
        key: `website_lp_${slug}`,
        platform: "Website",
        accountType: "Business",
        accountLabel: `${lp.eyebrow} Landing Page`,
        variant: `${lp.eyebrow} Landing Page`,
        format: "website_hero",
        defaultValue: "",
        hashtagKey: "website_hero",
        imagePref: ["website_hero"],
        destinationKind: "landing_page",
        destinationKey: slug,
      });
    }
    // Phase-C1 fix — "Number of images" is honoured PER destination.
    // Regular social accounts already correspond 1:1 to a real posting
    // slot, so they aren't expanded. Destinations, in contrast, are a
    // single URL and the user picking "9 images" means "9 hero
    // renditions for that URL". Each expanded clone gets a unique key
    // (…_v1, _v2, …) so the batch loop iterates over them all and
    // downstream credit estimate + progress counters stay accurate.
    const perDestination = Math.max(1, Math.min(10, numImages || 1));
    if (perDestination === 1) return base;
    const out: PlatformAccount[] = [];
    for (const acct of base) {
      for (let i = 0; i < perDestination; i++) {
        out.push({
          ...acct,
          key: `${acct.key}_v${i + 1}`,
          accountLabel: `${acct.accountLabel} #${i + 1}`,
          variant: `${acct.variant ?? acct.accountLabel} #${i + 1}`,
        });
      }
    }
    return out;
  }, [homePageSelected, selectedLandingPages, numImages]);

  /** Full generation batch = checked social accounts + checked destinations. */
  const combinedGenList = useMemo(
    () => [...checkedAccountList, ...destinationAccountList],
    [checkedAccountList, destinationAccountList],
  );

  /** Read-only preview: which concept each entry in the batch will use. */
  const accountConceptPreview = useMemo(() => {
    const assigned = assignConceptsToAccounts(
      combinedGenList.length,
      plan?.concepts ?? [],
    );
    return combinedGenList.map((a, i) => ({ account: a, concept: assigned[i] }));
  }, [combinedGenList, plan?.concepts]);

  /**
   * Per-account credit estimate, keyed by account.key. Only checked accounts
   * (which have an assigned concept) get an entry, so the readout matches
   * exactly what will generate.
   */
  const accountCreditMap = useMemo(() => {
    const map = new Map<
      string,
      { credits: number; isPremium: boolean; routeLabel: string }
    >();
    for (const { account, concept } of accountConceptPreview) {
      const medium = conceptMedium(conceptByValue(concept.value));
      const route = routeForMedium(medium);
      map.set(account.key, {
        credits: route.credits,
        isPremium: route.isPremium,
        routeLabel: route.label,
      });
    }
    return map;
  }, [accountConceptPreview]);

  /** Running batch total for the footer readout. */
  const batchCreditEstimate = useMemo(() => {
    let total = 0;
    let premiumCount = 0;
    let premiumCredits = 0;
    for (const v of accountCreditMap.values()) {
      total += v.credits;
      if (v.isPremium) {
        premiumCount++;
        premiumCredits += v.credits;
      }
    }
    return { total, premiumCount, premiumCredits };
  }, [accountCreditMap]);


  const conceptMediumSummary = useMemo(() => {
    const counts = { photo: 0, illustration: 0, abstract: 0 };
    for (const pc of plan?.concepts ?? []) {
      const medium = conceptMedium(conceptByValue(pc.value));
      counts[medium]++;
    }
    const parts = [];
    if (counts.photo > 0) parts.push(`${counts.photo} Photo`);
    const premiumCount = counts.illustration + counts.abstract;
    if (premiumCount > 0) parts.push(`${premiumCount} Illustration/Abstract`);
    return parts.length ? parts.join(" + ") : "0 selected";
  }, [plan?.concepts]);

  const campaignConceptBrief = (p: CampaignPlan): string =>
    [
      brief.trim(),
      p.marketingAngle,
      p.audience ? `Audience: ${p.audience}` : "",
      p.tone ? `Tone: ${p.tone}` : "",
      p.visualDirection ? `Visual direction: ${p.visualDirection}` : "",
      p.colourMood ? `Colour mood: ${p.colourMood}` : "",
      p.angle ? `Angle: ${messageOptionLabel(ANGLE_OPTIONS, p.angle)}` : "",
      p.voice ? `Voice/Stance: ${messageOptionLabel(VOICE_OPTIONS, p.voice)}` : "",
      p.persona ? `Persona: ${messageOptionLabel(PERSONA_OPTIONS, p.persona)}` : "",
      p.occasion && p.occasion !== "none"
        ? `Occasion tie-in: ${messageOptionLabel(OCCASION_OPTIONS, p.occasion)}`
        : "",
    ]
      .filter(Boolean)
      .join(". ")
      .slice(0, 800);

  const runCampaign = async (accountsOverride?: PlatformAccount[]) => {
    if (CREATIVE_GENERATION_PAUSED) { generationPausedToast(); return; }
    if (!plan) return;
    const checkedAccounts =
      accountsOverride && accountsOverride.length > 0
        ? accountsOverride
        : combinedGenList;
    if (checkedAccounts.length === 0) {
      toast.error("Pick at least one account or destination to generate for.");
      return;
    }
    const campaignGroup =
      typeof crypto !== "undefined" && crypto.randomUUID
        ? crypto.randomUUID()
        : `${Date.now()}`;
    setLastRunGroup(campaignGroup);
    setSkippedAccounts([]);
    setCampaignRunning(true);
    setCampaignProgress({ done: 0, total: checkedAccounts.length });
    setCampaignStage("Assigning concepts & writing art-direction briefs…");
    const conceptBrief = campaignConceptBrief(plan);

    // Account-centric: assign one concept per checked account, spread across
    // the plan's concept families so clones of the same format get different
    // concepts. `numImages` is no longer a cap — it lives on the slot list.
    const rawAssigned = assignConceptsToAccounts(checkedAccounts.length, plan.concepts ?? []);
    const assigned = rawAssigned;
    const distinctConcepts = [...new Map(assigned.map((c) => [c.value, c])).values()];

    // Art Director stage: write a divergence-checked shot brief per distinct
    // concept and resolve model routing BEFORE any image is generated. Runs
    // silently; on failure we fall back to the concept's authored direction.
    let briefByConcept = new Map<string, VisualBrief>();
    try {
      const briefs = await briefFn({
        data: {
          brief: conceptBrief,
          objective: plan.objective,
          concepts: distinctConcepts.map((c) => ({ value: c.value, label: c.label })),
        },
      });
      briefByConcept = new Map(briefs.map((b) => [b.concept, b]));
    } catch {
      // Non-fatal — generation proceeds with the concept's authored direction.
    }

    // Copy stage: write ALL on-image headlines in ONE call so each is forced to
    // diverge from its siblings (no near-duplicate "Fuel Your Scale With…"
    // repeats when concepts share the same brief/objective). Keyed by account
    // index. On failure each creative silently falls back to its own copy call.
    const copyByIndex = new Map<number, { eyebrow?: string; headline: string; support: string; cta: string }>();
    try {
      const copies = await copyBatchFn({
        data: {
          brief: conceptBrief,
          objective: plan.objective,
          audience: plan.audience || undefined,
          items: checkedAccounts.map((acct, i) => ({
            key: String(i),
            platform: acct.format,
            conceptMood: conceptByValue(assigned[i].value)?.mood,
          })),
        },
      });
      for (const c of copies) {
        const idx = Number(c.key);
        if (Number.isInteger(idx)) {
          copyByIndex.set(idx, {
            headline: c.headline,
            support: c.subline,
            cta: c.cta,
          });
        }
      }
    } catch {
      // Non-fatal — each creative writes its own copy independently as before.
    }

    // Generate ONE account: its own concept → its own unique photo + headline,
    // rendered at exactly that account's format/pixel-size (single image).
    const generateForAccount = (i: number) => {
      const acct = checkedAccounts[i];
      const c = assigned[i];
      // No-Repeat Rule: tell the engine the OTHER concepts in this batch so each
      // creative is art-directed to look nothing like its siblings.
      const siblings = [
        ...new Set(assigned.filter((_, idx) => idx !== i).map((pc) => pc.label)),
      ];
      const vb = briefByConcept.get(c.value);
      return genFn({
        data: {
          creative_type: "social_image" as never,
          prompt: conceptBrief,
          aspect: "square" as never,
          objective: plan.objective,
          platform: acct.format,
          platforms: [acct.format] as never,
          concept: c.value,
          concept_label: c.label,
          sibling_concepts: siblings,
          campaign_group: campaignGroup,
          campaign_name: plan.campaignName,
          account_key: acct.key,
          account_label: acct.variant ?? acct.accountLabel,
          network: acct.platform,
          post_id: activePostId || undefined,
          // Phase-C2 fix — destinations are hero images on public pages where
          // the site's HTML supplies its own headline/CTA/address. The image
          // must ALWAYS be clean (photo + logo only) regardless of the
          // With/Without Content toggle state, so the toggle's choice never
          // reaches destination renders. For social platform posts the
          // user's toggle is honoured as before.
          include_headline: acct.destinationKind ? false : includeHeadline,
          grounded_angle: groundedAngle,
          include_cta: acct.destinationKind ? false : includeCTA,
          include_address: acct.destinationKind ? false : includeAddress,
          // Phase 2/3 — destination tagging for synthetic website accounts.
          destination_kind: acct.destinationKind,
          destination_key: acct.destinationKey,
          // Batch-diverged copy (guaranteed distinct headlines across siblings).
          hero_copy: copyByIndex.get(i),
          visual_brief: vb
            ? {
                subject: vb.subject,
                setting: vb.setting,
                composition: vb.composition,
                camera: vb.camera,
                lighting: vb.lighting,
                palette: vb.palette,
                medium: vb.medium,
                archetype: vb.archetype,
                model: vb.model,
              }
            : undefined,
        },
      });
    };

    /**
     * "Same image across all platforms": ONE AI photo for the whole set of
     * social accounts, re-rendered (cover-fit) into every distinct platform
     * format server-side. Director review, copy, hashtags/SEO and per-platform
     * sizing all behave exactly as they do today — only the image generation
     * step runs once instead of per platform.
     */
    const generateSharedImage = (indices: number[]) => {
      const master = checkedAccounts[indices[0]];
      const c = assigned[indices[0]];
      const vb = briefByConcept.get(c.value);
      // Distinct formats only — several accounts often share one render size.
      const formats = [...new Set(indices.map((i) => checkedAccounts[i].format))].slice(0, 10);
      const variantAccounts = formats.map((f) => {
        const acct = checkedAccounts[indices.find((i) => checkedAccounts[i].format === f)!];
        return {
          platform: f,
          account_key: acct.key,
          account_label: acct.variant ?? acct.accountLabel,
          network: acct.platform,
        };
      });
      return genFn({
        data: {
          creative_type: "social_image" as never,
          prompt: conceptBrief,
          aspect: "square" as never,
          objective: plan.objective,
          platform: formats[0],
          platforms: formats as never,
          concept: c.value,
          concept_label: c.label,
          campaign_group: campaignGroup,
          campaign_name: plan.campaignName,
          account_key: master.key,
          account_label: master.variant ?? master.accountLabel,
          network: master.platform,
          variant_accounts: variantAccounts,
          post_id: activePostId || undefined,
          include_headline: includeHeadline,
          grounded_angle: groundedAngle,
          include_cta: includeCTA,
          include_address: includeAddress,
          hero_copy: copyByIndex.get(indices[0]),
          visual_brief: vb
            ? {
                subject: vb.subject,
                setting: vb.setting,
                composition: vb.composition,
                camera: vb.camera,
                lighting: vb.lighting,
                palette: vb.palette,
                medium: vb.medium,
                archetype: vb.archetype,
                model: vb.model,
              }
            : undefined,
        },
      });
    };

    // Build the run plan as a list of jobs. Default = one job per account
    // (unique image each). With the shared-image toggle ON, all social accounts
    // collapse into ONE job; website destinations always keep their own
    // dedicated clean render so per-destination naming survives.
    type GenJob = {
      accounts: typeof checkedAccounts;
      run: () => Promise<Awaited<ReturnType<typeof generateForAccount>>>;
    };
    const jobs: GenJob[] = [];
    const socialIndices = checkedAccounts
      .map((a, i) => ({ a, i }))
      .filter((x) => !x.a.destinationKind)
      .map((x) => x.i);
    const destinationIndices = checkedAccounts
      .map((a, i) => ({ a, i }))
      .filter((x) => x.a.destinationKind)
      .map((x) => x.i);

    if (sameImageAcrossPlatforms && socialIndices.length > 1) {
      jobs.push({
        accounts: socialIndices.map((i) => checkedAccounts[i]),
        run: () => generateSharedImage(socialIndices),
      });
      for (const i of destinationIndices) {
        jobs.push({ accounts: [checkedAccounts[i]], run: () => generateForAccount(i) });
      }
    } else {
      for (let i = 0; i < checkedAccounts.length; i++) {
        jobs.push({ accounts: [checkedAccounts[i]], run: () => generateForAccount(i) });
      }
    }

    setCampaignProgress({ done: 0, total: jobs.length });

    // Fix 2 / Fix 5 — per-item live status, seeded before the first wave runs.
    const jobLabel = (j: GenJob) =>
      j.accounts.length > 1
        ? `Shared image → ${j.accounts.map((a) => a.platform).join(", ")}`
        : `${j.accounts[0].platform} ${j.accounts[0].accountLabel ?? j.accounts[0].variant ?? ""}`.trim();
    const jobLabels = jobs.map(jobLabel);
    setCampaignJobs(jobLabels.map((label) => ({ label, status: "pending" as BatchJobStatus })));
    const setJob = (i: number, patch: Partial<BatchJobState>) =>
      setCampaignJobs((prev) => prev.map((j, idx) => (idx === i ? { ...j, ...patch } : j)));

    // Fix 9 — real batch timing, logged instead of estimated.
    const batchStartedAt = Date.now();

    let ok = 0;
    let done = 0;
    // Credit guardrail: tally holds per failure category across the run. If a
    // single category reaches HALT_AFTER_SAME holds, stop launching further
    // waves — the same check keeps failing, so more generations just burn credits.
    const CONCURRENCY = GENERATION_CONCURRENCY;
    const HALT_AFTER_SAME = 3;
    const holdsByCategory = new Map<string, number>();
    let haltedCategory: string | null = null;
    // Which accounts still haven't been generated when the loop exits. Kept in
    // sync as each wave completes so the halt/skip toast can name them —
    // previously the loop broke on halt and those accounts silently vanished
    // from the batch with no image and no visible reason. Confusable with a
    // silent drop (see 7-selected/6-generated bug report).
    let remainingAfterLoop: typeof checkedAccounts = [...checkedAccounts];

    for (let start = 0; start < jobs.length; start += CONCURRENCY) {
      // Pause between sequential jobs so the warm isolate's heap can reclaim
      // before the next heavy generation starts (see mitigation note above).
      if (start > 0) await sleep(INTER_JOB_PAUSE_MS);
      const wave = [];
      for (let i = start; i < Math.min(start + CONCURRENCY, jobs.length); i++) {
        wave.push(i);
      }
      setCampaignStage(
        `Generating & reviewing ${start + 1}–${start + wave.length} of ${jobs.length} render job${jobs.length === 1 ? "" : "s"}…`,
      );
      const results = await Promise.allSettled(
        wave.map(async (i) => {
          setJob(i, { status: "running", startedAt: Date.now() });
          try {
            let asset: Awaited<ReturnType<GenJob["run"]>>;
            try {
              asset = await jobs[i].run();
            } catch (firstErr) {
              // Auto-retry once when the failure looks like an isolate crash
              // (502 / "Failed to fetch"): wait for a fresh isolate, then retry.
              if (!isTransientIsolateFailure(firstErr)) throw firstErr;
              // Orphan recovery first: the isolate may have died AFTER the
              // creative was already generated and saved (while sending the
              // response). If a matching asset exists for this run's
              // campaign_group + account_key, adopt it — no regeneration,
              // no extra credit spent.
              setJob(i, { status: "running", note: "Checking for a saved creative…" });
              try {
                const orphan = await findOrphanFn({
                  data: {
                    campaign_group: campaignGroup,
                    account_key: jobs[i].accounts[0].key,
                    created_after: new Date(batchStartedAt).toISOString(),
                  },
                });
                if (orphan) {
                  asset = orphan as unknown as Awaited<ReturnType<GenJob["run"]>>;
                  done += 1;
                  setCampaignProgress({ done, total: jobs.length });
                  setJob(i, {
                    status: orphan.director_status === "held" ? "held" : "done",
                    note: "Recovered — already saved",
                  });
                  void loadAssets();
                  return asset;
                }
              } catch {
                // Lookup failed — fall through to the normal retry path.
              }
              setJob(i, { status: "running", note: "Retrying…" });
              await sleep(AUTO_RETRY_DELAY_MS);
              asset = await jobs[i].run();
            }
            done += 1;
            setCampaignProgress({ done, total: jobs.length });
            setJob(i, {
              status: asset.director_status === "held" ? "held" : "done",
            });
            // Fix 6 — reveal this creative in the library right away instead of
            // waiting for the whole batch.
            void loadAssets();
            return asset;
          } catch (e) {
            setJob(i, { status: "failed", note: errorMessage(e).slice(0, 60) });
            throw e;
          }
        }),
      );
      for (let w = 0; w < results.length; w++) {
        const r = results[w];
        const acct = jobs[wave[w]].accounts[0];
        if (r.status === "rejected") {
          // Be honest about the isolate crash class instead of showing a raw
          // 502 / "Failed to fetch" that looks like nothing happened.
          toast.error(
            isTransientIsolateFailure(r.reason)
              ? `${acct.platform} ${acct.accountLabel}: generation failed — the server ran out of memory. Please retry one at a time.`
              : `${acct.platform} ${acct.accountLabel}: ${errorMessage(r.reason)}`,
          );
          continue;
        }
        const asset = r.value;
        const held = asset.director_status === "held";
        const cat = held ? asset.director_report?.failure_category || "other" : null;
        if (cat) {
          holdsByCategory.set(cat, (holdsByCategory.get(cat) ?? 0) + 1);
          if ((holdsByCategory.get(cat) ?? 0) >= HALT_AFTER_SAME) haltedCategory = cat;
        } else {
          ok += jobs[wave[w]].accounts.length;
        }
      }
      remainingAfterLoop = jobs.slice(start + wave.length).flatMap((j) => j.accounts);
      if (haltedCategory) {
        // Everything not yet run is explicitly marked, never silently dropped.
        setCampaignJobs((prev) =>
          prev.map((j) => (j.status === "pending" ? { ...j, status: "skipped" as BatchJobStatus } : j)),
        );
        break;
      }
    }

    // Fix 9 — batch duration log (start / end / count) for real before-after data.
    const batchEndedAt = Date.now();
    const batchSeconds = Math.round((batchEndedAt - batchStartedAt) / 100) / 10;
    console.info(
      `[vaikunta:batch] jobs=${jobs.length} creatives=${checkedAccounts.length} ok=${ok} ` +
        `start=${new Date(batchStartedAt).toISOString()} end=${new Date(batchEndedAt).toISOString()} ` +
        `duration=${batchSeconds}s avg=${jobs.length ? (batchSeconds / jobs.length).toFixed(1) : 0}s/job`,
    );

    setCampaignRunning(false);
    setCampaignProgress(null);
    setCampaignStage(null);
    setCampaignJobs([]);

    if (haltedCategory) {
      const label = FAILURE_CATEGORY_LABEL[haltedCategory] ?? haltedCategory;
      const skippedNames = remainingAfterLoop
        .map((a) => `${a.platform} ${a.accountLabel}`)
        .join(", ");
      const skippedNote = remainingAfterLoop.length
        ? ` Skipped ${remainingAfterLoop.length} account(s) to save credits: ${skippedNames}. Re-run those individually once the check is passing.`
        : "";
      toast.error(
        `Halted: ${HALT_AFTER_SAME} creatives failed the same check (${label}).${skippedNote}`,
        { duration: 14000 },
      );
      setSkippedAccounts(remainingAfterLoop);
    }

    if (ok > 0) {
      toast.success(
        `Generated ${ok} account creative${ok === 1 ? "" : "s"} — see the library below.`,
      );
      setActiveTab("paripalana");
    }
    await loadAssets();
  };

  // Build synthetic PlatformAccount entries for the "Ad Campaign Sizes" section.
  // Each preset maps to an existing PLATFORM_OUTPUTS render target — no new
  // render targets, so the image pipeline is untouched. Carousel presets expand
  // into AD_CAMPAIGN_CAROUSEL_COUNT distinct entries so each carousel slot gets
  // its own unique concept + image.
  const buildAdSizeAccounts = (): PlatformAccount[] => {
    const out: PlatformAccount[] = [];
    const variations = Math.max(1, Math.min(10, numImages || 1));
    for (const preset of AD_CAMPAIGN_PRESETS) {
      if (!adSizesSelected.has(preset.id)) continue;
      const count = preset.carousel ? carouselCards : 1;
      const netLabel = preset.group === "meta" ? "Meta Ad" : "LinkedIn Ad";
      for (let i = 0; i < count; i++) {
        const suffix = preset.carousel ? `_${i + 1}` : "";
        const slotLabel = preset.carousel
          ? `${preset.label} ${i + 1}/${count}`
          : `${preset.label} ${preset.width}×${preset.height}`;
        for (let v = 0; v < variations; v++) {
          const vSuffix = variations > 1 ? `_v${v + 1}` : "";
          const vLabel = variations > 1 ? `${slotLabel} #${v + 1}` : slotLabel;
          out.push({
            key: `ad_${preset.id}${suffix}${vSuffix}`,
            platform: netLabel,
            accountType: "Business",
            accountLabel: vLabel,
            variant: vLabel,
            format: preset.underlyingFormat,
            defaultValue: "",
            hashtagKey: preset.underlyingFormat,
            imagePref: [preset.underlyingFormat],
          });
        }
      }
    }
    return out;
  };

  const runAdSizes = async () => {
    if (!plan) {
      toast.error("Plan a campaign first — then choose ad sizes to generate.");
      return;
    }
    const accts = buildAdSizeAccounts();
    if (accts.length === 0) {
      toast.error("Pick at least one ad size to generate.");
      return;
    }
    if (adSizesSelected.has("meta_carousel")) {
      const proceed = window.confirm(
        `Carousel = ${carouselCards} DISTINCT AI images (not one image repeated). ` +
          `That's ~${carouselCards}× a normal Meta placement. Continue?`,
      );
      if (!proceed) return;
    }
    await runCampaign(accts);
  };


  const uploadToBucket = async (file: File) => {
    const ext = fileExt(file.name);
    const isImage = IMAGE_EXT.includes(ext);
    const isVideo = VIDEO_EXT.includes(ext);
    if (!isImage && !isVideo) {
      throw new Error(`Unsupported file type: .${ext}. Use JPG, PNG, WebP, MP4 or MOV.`);
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      throw new Error("File is too large (max 50 MB).");
    }
    const { data: userData } = await supabase.auth.getUser();
    const uid = userData.user?.id ?? "anon";
    const path = `uploads/${uid}/${crypto.randomUUID()}.${ext}`;
    const { error } = await supabase.storage.from(BUCKET).upload(path, file, {
      contentType: file.type || (isVideo ? "video/mp4" : "image/png"),
      upsert: false,
    });
    if (error) throw new Error(error.message);
    return { path, isVideo, contentType: file.type };
  };

  const onUploadFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploading(true);
    try {
      for (const file of Array.from(files)) {
        const { path, isVideo, contentType } = await uploadToBucket(file);
        await recordFn({
          data: {
            storage_path: path,
            mime_type: contentType || (isVideo ? "video/mp4" : "image/png"),
            original_name: file.name,
            size_bytes: file.size,
            asset_type: isVideo ? "video" : "image",
            post_id: activePostId || undefined,
          },
        });
      }
      toast.success(`${files.length} asset${files.length === 1 ? "" : "s"} uploaded`);
      await loadAssets();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setUploading(false);
      if (uploadInputRef.current) uploadInputRef.current.value = "";
    }
  };

  const onReplaceFile = async (file: File) => {
    const target = replaceTarget.current;
    if (!target) return;
    setBusyId(target.id);
    try {
      const { path, isVideo, contentType } = await uploadToBucket(file);
      await recordFn({
        data: {
          storage_path: path,
          mime_type: contentType || (isVideo ? "video/mp4" : "image/png"),
          original_name: file.name,
          size_bytes: file.size,
          asset_type: isVideo ? "video" : "image",
          replace_asset_id: target.id,
        },
      });
      toast.success("Asset replaced");
      await loadAssets();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusyId(null);
      replaceTarget.current = null;
      if (replaceInputRef.current) replaceInputRef.current.value = "";
    }
  };

  const onRegenerate = async (asset: AssetWithUrl) => {
    if (CREATIVE_GENERATION_PAUSED) { generationPausedToast(); return; }
    if (!asset.creative_type || !asset.prompt) {
      toast.error("This asset has no AI brief to regenerate from.");
      return;
    }
    setBusyId(asset.id);
    try {
      await genFn({ data: regeneratePayload(asset) });
      toast.success("Creative regenerated");
      await loadAssets();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusyId(null);
    }
  };

  const onDelete = async (asset: AssetWithUrl) => {
    if (!confirm("Delete this asset permanently?")) return;
    setBusyId(asset.id);
    try {
      await deleteFn({ data: { asset_id: asset.id } });
      toast.success("Asset deleted");
      await loadAssets();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusyId(null);
    }
  };

  const onChangeLink = async (asset: AssetWithUrl, value: string) => {
    setBusyId(asset.id);
    try {
      await linkFn({ data: { asset_id: asset.id, post_id: value || null } });
      await loadAssets();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusyId(null);
    }
  };

  const onDownload = async (asset: AssetWithUrl) => {
    if (!asset.url) return;
    try {
      const res = await fetch(asset.url);
      const blob = await res.blob();
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = creativeFilename(asset);
      a.click();
      URL.revokeObjectURL(a.href);
    } catch {
      toast.error("Download failed");
    }
  };

  /**
   * Native share sheet (Web Share API) — lets the owner send a creative
   * straight to WhatsApp / WhatsApp Status from a phone without downloading
   * it first. Download stays untouched and always available.
   */
  const onShare = async (asset: AssetWithUrl) => {
    if (!asset.url) return;
    const nav = navigator as Navigator & { canShare?: (data: ShareData) => boolean };
    try {
      const res = await fetch(asset.url);
      const blob = await res.blob();
      const file = new File([blob], creativeFilename(asset), {
        type: blob.type || (asset.asset_type === "video" ? "video/mp4" : "image/png"),
      });
      const title = asset.title ?? "CredUnique creative";
      if (nav.share && nav.canShare?.({ files: [file] })) {
        await nav.share({ files: [file], title });
        return;
      }
      if (nav.share) {
        await nav.share({ title, url: asset.url });
        return;
      }
      await navigator.clipboard.writeText(asset.url);
      toast.success("Sharing isn't supported on this device — image link copied instead.");
    } catch (e) {
      if ((e as Error)?.name === "AbortError") return;
      toast.error("Share failed");
    }
  };

  /** Mobile: which card is expanded into the full detail overlay. */
  const [expandedCardId, setExpandedCardId] = useState<string | null>(null);



  // Bundle a set of creatives into ONE zip with clear per-platform filenames.
  const [zipping, setZipping] = useState(false);
  const downloadZip = async (rows: AssetWithUrl[], zipName: string) => {
    const withUrl = rows.filter((r) => r.url);
    if (withUrl.length === 0) {
      toast.error("Nothing to download yet.");
      return;
    }
    setZipping(true);
    const t = toast.loading(`Preparing ${withUrl.length} file${withUrl.length === 1 ? "" : "s"}…`);
    try {
      const zip = new JSZip();
      const used = new Map<string, number>();
      let added = 0;
      for (const asset of withUrl) {
        try {
          const res = await fetch(asset.url!);
          if (!res.ok) continue;
          const blob = await res.blob();
          // Guard against duplicate names inside the archive.
          let name = creativeFilename(asset);
          if (used.has(name)) {
            const n = used.get(name)! + 1;
            used.set(name, n);
            const dot = name.lastIndexOf(".");
            name = dot > 0 ? `${name.slice(0, dot)}_${n}${name.slice(dot)}` : `${name}_${n}`;
          } else {
            used.set(name, 1);
          }
          zip.file(name, blob);
          added += 1;
        } catch {
          /* skip one bad file, keep the rest */
        }
      }
      if (added === 0) {
        toast.error("Could not fetch any files.", { id: t });
        return;
      }
      const out = await zip.generateAsync({ type: "blob" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(out);
      a.download = zipName.endsWith(".zip") ? zipName : `${zipName}.zip`;
      a.click();
      URL.revokeObjectURL(a.href);
      toast.success(`Downloaded ${added} file${added === 1 ? "" : "s"} as a zip`, { id: t });
    } catch {
      toast.error("Zip download failed", { id: t });
    } finally {
      setZipping(false);
    }
  };

  // Monthly posting-ACTIVITY calendar (retrospective log — NOT a plan).
  // The operator uploads one or more filled-in Posting Guide .xlsx files; we
  // read the manually-typed "Date Posted" values and render a calendar grid for
  // the current month showing how many things were actually posted per date.
  const onBuildMonthlyCalendar = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setCalendarBusy(true);
    const t = toast.loading("Reading posting dates…");
    try {
      const dates = await readPostedDates(Array.from(files));
      const { blob, totalPosts, activeDays } = await buildMonthlyActivityCalendar(dates);
      const now = new Date();
      const monthTag = now.toLocaleString("en-IN", { month: "short", year: "numeric" }).replace(/\s/g, "");
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `PostingActivity_${monthTag}.xlsx`;
      a.click();
      URL.revokeObjectURL(a.href);
      if (totalPosts === 0) {
        toast.info("No posting dates found for this month in those files.", { id: t });
      } else {
        toast.success(`Calendar ready — ${totalPosts} post${totalPosts === 1 ? "" : "s"} across ${activeDays} day${activeDays === 1 ? "" : "s"}.`, { id: t });
      }
    } catch {
      toast.error("Couldn't read those files. Upload the filled-in Posting Guide .xlsx.", { id: t });
    } finally {
      setCalendarBusy(false);
      if (calendarInputRef.current) calendarInputRef.current.value = "";
    }
  };

  // Campaign ZIP (account-centric): ONE organized package —
  //   /images        one unique image per generated account (pixel-sized names)
  //   PostingGuide.xlsx   interactive posting guide, one row per account
  //   BatchSummary.txt    plain-text overview
  // Filenames carry the batch date so nothing gets confused across days.
  const downloadCampaignZip = async (
    name: string,
    concepts: Map<string, AssetWithUrl[]>,
    iso?: string,
  ) => {
    setZipping(true);
    const t = toast.loading(`Preparing "${name}" package…`);
    try {
      const { day, time12 } = stampParts(iso);
      const batchFileName = `CredUnique_${pascalCase(name)}_${day}_${time12}`;
      const social = brandProfile?.social_links ?? {};
      const normalizeToUrl = (raw: string): string => {
        const v = (raw ?? "").trim();
        if (!v) return "";
        return /^https?:\/\//i.test(v) ? v : `https://${v.replace(/^\/+/, "")}`;
      };

      // Flatten every generated creative in this batch, most-recent first, and
      // sort into PLATFORM_ACCOUNTS order so the package reads top-to-bottom.
      const allRows: AssetWithUrl[] = [...concepts.values()].flat();
      allRows.sort((a, b) => {
        const ia = PLATFORM_ACCOUNTS.findIndex((x) => x.key === baseAccountKey(a.metadata?.account_key));
        const ib = PLATFORM_ACCOUNTS.findIndex((x) => x.key === baseAccountKey(b.metadata?.account_key));
        return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
      });

      const zip = new JSZip();
      const root = zip.folder(batchFileName) ?? zip;
      const images = root.folder("images") ?? root;
      let added = 0;
      const used = new Map<string, number>();
      const xlsxRows: Parameters<typeof buildBatchXlsx>[0]["rows"] = [];

      for (const asset of allRows) {
        if (!asset.url) continue;
        const acct = accountForAsset(asset);
        const pkg = asset.metadata?.publishing_package;
        const captionKey = acct?.hashtagKey ?? asset.metadata?.platform ?? "";
        let fname = accountImageFilename(asset, iso);
        if (used.has(fname)) {
          const n = used.get(fname)! + 1;
          used.set(fname, n);
          const dot = fname.lastIndexOf(".");
          fname = dot > 0 ? `${fname.slice(0, dot)}_${n}${fname.slice(dot)}` : `${fname}_${n}`;
        } else {
          used.set(fname, 1);
        }
        try {
          const res = await fetch(asset.url);
          if (!res.ok) continue;
          const blob = await res.blob();
          images.file(fname, blob);
          added += 1;
        } catch {
          continue; // skip one bad file, keep the rest
        }

        const hashtags = (pkg?.hashtags?.[captionKey] ?? []).join(" ");
        const captionTe =
          (pkg as { captions_te?: Record<string, string> } | undefined)?.captions_te?.[captionKey] ?? "";
        const adKey = asset.metadata?.account_key ?? null;
        const adNet = adPresetNetworkFromKey(adKey);
        const adFmt = adPresetFormatFromKey(adKey);
        xlsxRows.push({
          network: adNet ?? acct?.platform ?? platformNice(asset.metadata?.platform),
          account: adFmt ?? (acct && ACCOUNT_DISPLAY_LABEL[acct.key]) ?? acct?.accountLabel ?? "—",
          handleText: acct ? csvHandle(social, acct) : "",
          handleUrl: acct ? normalizeToUrl(rawHandle(social, acct)) : "",
          concept: asset.metadata?.concept || "Concept",
          headline: asset.metadata?.copy?.headline || pkg?.title || "",
          caption: captionFor(pkg, captionKey),
          captionTe,
          hashtags,
          imageFilename: fname,
          status: asset.publish_status ?? "pending",
          scheduledAt: asset.scheduled_at ?? null,
        });
      }

      if (added === 0) {
        toast.error("Nothing to download yet.", { id: t });
        return;
      }

      const xlsxName = "PostingGuide.xlsx";
      const xlsxBlob = await buildBatchXlsx({
        rows: xlsxRows,
        generatedOn: iso ? new Date(iso) : new Date(),
        campaignName: name,
        googleBusinessProfileUrl: normalizeToUrl(social.google_business_profile),
      });
      root.file(xlsxName, xlsxBlob);

      // Plain-text batch summary.
      const summaryLines = [
        `${name}`,
        `Generated: ${(iso ? new Date(iso) : new Date()).toLocaleString()}`,
        `Total creatives: ${xlsxRows.length}`,
        ``,
        `Accounts in this pack:`,
        ...xlsxRows.map(
          (r, i) =>
            `${i + 1}. ${r.network} ${r.account} — "${r.headline}" — ${r.concept} — images/${r.imageFilename}`,
        ),
        ``,
        `How to post: open PostingGuide.xlsx. Each row is one account with a ready-to-paste caption + hashtags and the image filename to attach from /images. Set the Status dropdown and dates as you go.`,
        ``,
        `Brand: CredUnique — Strategic Loan Guidance, Business Banking & Financial Advisory.`,
      ];
      root.file("BatchSummary.txt", summaryLines.join("\n"));

      const out = await zip.generateAsync({ type: "blob" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(out);
      a.download = `${batchFileName}.zip`;
      a.click();
      URL.revokeObjectURL(a.href);
      toast.success(`Downloaded "${name}" package (${added} images)`, { id: t });
    } catch {
      toast.error("Campaign download failed", { id: t });
    } finally {
      setZipping(false);
    }
  };


  // ---- Multi-select ("select and download / delete") ------------------------
  const toggleSelect = (id: string) =>
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const selectedAssets = useMemo(
    () => filteredApproved.filter((a) => selectedIds.has(a.id)),
    [filteredApproved, selectedIds],
  );
  const allApprovedSelected =
    filteredApproved.length > 0 && selectedAssets.length === filteredApproved.length;

  const toggleSelectAll = () =>
    setSelectedIds(
      allApprovedSelected ? new Set() : new Set(filteredApproved.map((a) => a.id)),
    );

  const clearSelection = () => setSelectedIds(new Set());

  const downloadSelected = async () => {
    if (selectedAssets.length === 0) {
      toast.error("Select at least one creative first.");
      return;
    }
    await downloadZip(selectedAssets, "credunique_selected_creatives");
  };

  const deleteSelected = async () => {
    if (selectedAssets.length === 0) {
      toast.error("Select at least one creative first.");
      return;
    }
    if (!confirm(`Delete ${selectedAssets.length} selected creative(s) permanently?`)) return;
    setBulkBusy(true);
    const t = toast.loading(`Deleting ${selectedAssets.length} creative(s)…`);
    let ok = 0;
    try {
      for (const asset of selectedAssets) {
        try {
          await deleteFn({ data: { asset_id: asset.id } });
          ok += 1;
        } catch {
          /* keep going; report at the end */
        }
      }
      toast.success(`Deleted ${ok} creative${ok === 1 ? "" : "s"}`, { id: t });
      clearSelection();
      await loadAssets();
    } catch {
      toast.error("Bulk delete failed", { id: t });
    } finally {
      setBulkBusy(false);
    }
  };

  // ---- Bulk actions for the "Needs attention" (held/unreviewed) section ------
  // Held creatives are a separate pool from the Library, so they get their own
  // select-all + bulk download/delete. Selections share the same `selectedIds`
  // set (asset ids are unique), and each bar filters to its own pool, so the two
  // sections never act on each other's items.
  const selectedHeldAssets = useMemo(
    () => heldAssets.filter((a) => selectedIds.has(a.id)),
    [heldAssets, selectedIds],
  );
  const allHeldSelected =
    heldAssets.length > 0 && selectedHeldAssets.length === heldAssets.length;

  const toggleSelectAllHeld = () =>
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allHeldSelected) {
        for (const a of heldAssets) next.delete(a.id);
      } else {
        for (const a of heldAssets) next.add(a.id);
      }
      return next;
    });

  const downloadSelectedHeld = async () => {
    if (selectedHeldAssets.length === 0) {
      toast.error("Select at least one creative first.");
      return;
    }
    await downloadZip(selectedHeldAssets, "credunique_held_creatives");
  };

  const deleteSelectedHeld = async () => {
    if (selectedHeldAssets.length === 0) {
      toast.error("Select at least one creative first.");
      return;
    }
    if (
      !confirm(
        `Permanently delete ${selectedHeldAssets.length} held creative(s)? This cannot be undone.`,
      )
    )
      return;
    setBulkBusy(true);
    const t = toast.loading(`Deleting ${selectedHeldAssets.length} creative(s)…`);
    let ok = 0;
    try {
      for (const asset of selectedHeldAssets) {
        try {
          await deleteFn({ data: { asset_id: asset.id } });
          ok += 1;
        } catch {
          /* keep going; report at the end */
        }
      }
      toast.success(`Deleted ${ok} creative${ok === 1 ? "" : "s"}`, { id: t });
      clearSelection();
      await loadAssets();
    } catch {
      toast.error("Bulk delete failed", { id: t });
    } finally {
      setBulkBusy(false);
    }
  };

  const [regeneratingHeld, setRegeneratingHeld] = useState(false);

  const regenerateSelectedHeld = async () => {
    if (selectedHeldAssets.length === 0) {
      toast.error("Select at least one creative first.");
      return;
    }
    setRegeneratingHeld(true);
    setBulkBusy(true);
    const t = toast.loading(
      `Regenerating ${selectedHeldAssets.length} creative(s)…`,
    );
    let ok = 0;
    let fail = 0;
    try {
      const CONCURRENCY = GENERATION_CONCURRENCY;
      for (let i = 0; i < selectedHeldAssets.length; i += CONCURRENCY) {
        const batch = selectedHeldAssets.slice(i, i + CONCURRENCY);
        const results = await Promise.allSettled(
          batch.map((asset) => {
            if (!asset.creative_type || !asset.prompt) {
              return Promise.reject(
                new Error("Missing AI brief on asset; skipped."),
              );
            }
            return genFn({ data: regeneratePayload(asset) });
          }),
        );
        for (const r of results) {
          if (r.status === "fulfilled") ok += 1;
          else fail += 1;
        }
      }
      if (fail === 0) {
        toast.success(`Regenerated ${ok} creative${ok === 1 ? "" : "s"}`, {
          id: t,
        });
      } else {
        toast.error(
          `Regenerated ${ok}, failed ${fail} of ${selectedHeldAssets.length}`,
          { id: t },
        );
      }
      clearSelection();
      await loadAssets();
    } catch (e) {
      toast.error(errorMessage(e), { id: t });
    } finally {
      setBulkBusy(false);
      setRegeneratingHeld(false);
    }
  };


  // ---- Human review sign-off (per-card + bulk) ------------------------------
  // Separate from the Director's AI quality gate: even a Director-approved
  // creative needs an explicit human "approved" here before it counts as
  // signed-off. Two-state UX (approve / reject), no "request changes".
  const onReview = async (
    asset: AssetWithUrl,
    status: "approved" | "rejected",
  ) => {
    // Optimistic — snap the badge immediately so a bulk day of clicking feels instant.
    setAssets((prev) =>
      prev.map((a) => (a.id === asset.id ? { ...a, review_status: status } : a)),
    );
    try {
      await reviewFn({ data: { asset_id: asset.id, status } });
    } catch (e) {
      toast.error(errorMessage(e));
      await loadAssets(); // reconcile on failure
    }
  };

  // ---- Manual approve (override the Director's "held"/unreviewable verdict).
  // Requires a typed justification — logged into metadata.manual_approval so
  // manually-approved creatives stay distinguishable from AI-approved ones.
  const [manualApproveAsset, setManualApproveAsset] = useState<AssetWithUrl | null>(null);
  const [manualApproveReason, setManualApproveReason] = useState("");
  const [manualApproveBusy, setManualApproveBusy] = useState(false);
  const openManualApprove = (asset: AssetWithUrl) => {
    setManualApproveAsset(asset);
    setManualApproveReason("");
  };
  const submitManualApprove = async () => {
    if (!manualApproveAsset) return;
    const reason = manualApproveReason.trim();
    if (reason.length < 8) {
      toast.error("Please type a short reason (at least 8 characters).");
      return;
    }
    setManualApproveBusy(true);
    try {
      await manualApproveFn({ data: { asset_id: manualApproveAsset.id, reason } });
      toast.success("Approved manually — moved into the Library.");
      setManualApproveAsset(null);
      setManualApproveReason("");
      await loadAssets();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setManualApproveBusy(false);
    }
  };



  const runBulkReview = async (
    rows: AssetWithUrl[],
    status: "approved" | "rejected",
    verb: string,
  ) => {
    if (rows.length === 0) {
      toast.error("Nothing to review — the filtered set is empty.");
      return;
    }
    setBulkBusy(true);
    const t = toast.loading(`${verb} ${rows.length} creative(s)…`);
    try {
      const ids = rows.map((r) => r.id);
      // Chunk to stay under the server-side 500-id cap.
      const CHUNK = 400;
      for (let i = 0; i < ids.length; i += CHUNK) {
        await reviewBulkFn({
          data: { asset_ids: ids.slice(i, i + CHUNK), status },
        });
      }
      toast.success(`${verb}d ${rows.length} creative(s)`, { id: t });
      // NOTE: intentionally DO NOT clear the selection here. The common flow
      // is "Approve Selected" → "Publish Selected" against the same items.
      // Clearing after approve caused Publish Selected to silently no-op
      // (nothing selected → nothing published). Users can clear manually.
      await loadAssets();

    } catch (e) {
      toast.error(errorMessage(e), { id: t });
    } finally {
      setBulkBusy(false);
    }
  };

  const approveSelected = () => runBulkReview(selectedAssets, "approved", "Approve");
  const rejectSelected = () => runBulkReview(selectedAssets, "rejected", "Reject");
  const approveAll = () => runBulkReview(filteredApproved, "approved", "Approve");
  const rejectAll = () => runBulkReview(filteredApproved, "rejected", "Reject");

  // Regenerate helper: reused by "Regenerate selected" and "Regenerate all".
  const [regeneratingBulk, setRegeneratingBulk] = useState(false);
  const runBulkRegenerate = async (rows: AssetWithUrl[]) => {
    if (CREATIVE_GENERATION_PAUSED) { generationPausedToast(); return; }
    const eligible = rows.filter(
      (a) => a.source === "ai" && a.creative_type && a.prompt,
    );
    if (eligible.length === 0) {
      toast.error("Nothing to regenerate — no AI-generated creatives in the set.");
      return;
    }
    setRegeneratingBulk(true);
    setBulkBusy(true);
    const t = toast.loading(`Regenerating ${eligible.length} creative(s)…`);
    let ok = 0;
    let fail = 0;
    try {
      const CONCURRENCY = GENERATION_CONCURRENCY;
      for (let i = 0; i < eligible.length; i += CONCURRENCY) {
        const batch = eligible.slice(i, i + CONCURRENCY);
        const results = await Promise.allSettled(
          batch.map((asset) => genFn({ data: regeneratePayload(asset) })),
        );
        for (const r of results) {
          if (r.status === "fulfilled") ok += 1;
          else fail += 1;
        }
      }
      if (fail === 0) {
        toast.success(`Regenerated ${ok} creative(s)`, { id: t });
      } else {
        toast.error(`Regenerated ${ok}, failed ${fail} of ${eligible.length}`, {
          id: t,
        });
      }
      clearSelection();
      await loadAssets();
    } catch (e) {
      toast.error(errorMessage(e), { id: t });
    } finally {
      setBulkBusy(false);
      setRegeneratingBulk(false);
    }
  };

  const regenerateSelected = () => runBulkRegenerate(selectedAssets);
  const regenerateAll = () => runBulkRegenerate(filteredApproved);

  // ---- Blotato publish/schedule --------------------------------------------
  // Blotato is not connected yet — until the owner adds BLOTATO_API_KEY the
  // Publish/Schedule buttons render disabled with a helpful tooltip. When
  // configured, Publish confirms and posts now; Schedule opens a datetime
  // picker and calls the same server fn with `scheduled_at` set.
  const [blotatoConfigured, setBlotatoConfigured] = useState(false);
  const [scheduleFor, setScheduleFor] = useState<AssetWithUrl[] | null>(null);
  const [scheduleAt, setScheduleAt] = useState<string>("");
  const [publishBusy, setPublishBusy] = useState(false);
  const [blotatoAccounts, setBlotatoAccounts] = useState<BlotatoAccountLite[]>([]);
  const TARGET_LS_KEY = "studio.blotato.selectedTargets";
  const [selectedTargets, setSelectedTargets] = useState<Set<string>>(() => {
    if (typeof window === "undefined") return new Set();
    try {
      const raw = window.localStorage.getItem(TARGET_LS_KEY);
      if (!raw) return new Set();
      const arr = JSON.parse(raw);
      return new Set(Array.isArray(arr) ? arr.filter((x) => typeof x === "string") : []);
    } catch { return new Set(); }
  });
  const blotatoAccountsFn = useServerFn(listBlotatoAccountsFn);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const r = await blotatoStatusFn();
        if (cancelled) return;
        const configured = !!r.configured;
        setBlotatoConfigured(configured);
        if (configured) {
          try {
            const a = await blotatoAccountsFn();
            if (!cancelled && a.configured) setBlotatoAccounts(a.accounts as BlotatoAccountLite[]);
          } catch { /* keep list empty; UI shows guidance */ }
        }
      } catch {
        if (!cancelled) setBlotatoConfigured(false);
      }
    })();
    return () => { cancelled = true; };
  }, [blotatoStatusFn, blotatoAccountsFn]);

  const persistTargets = (next: Set<string>) => {
    setSelectedTargets(new Set(next));
    try { window.localStorage.setItem(TARGET_LS_KEY, JSON.stringify(Array.from(next))); } catch { /* ignore */ }
  };
  const toggleTarget = (id: string) => {
    const next = new Set(selectedTargets);
    if (next.has(id)) next.delete(id); else next.add(id);
    persistTargets(next);
  };

  const publishDisabledReason = (asset: AssetWithUrl): string | null => {
    if (!blotatoConfigured) return "Connect Blotato in Settings to activate publishing";
    if (asset.review_status !== "approved") return "Approve this creative first";
    const destination = resolvePublishDestination(asset, blotatoAccounts);
    if (destination.error) return destination.error;
    return null;
  };

  const bulkPublishDisabledReason = (rows: AssetWithUrl[]): string | null => {
    if (!blotatoConfigured) return "Connect Blotato in Settings to activate publishing";
    if (rows.length === 0) return "Nothing selected";
    if (!rows.some((a) => a.review_status === "approved"))
      return "None of the selected creatives are approved yet";
    if (!rows.some((a) => !resolvePublishDestination(a, blotatoAccounts).error)) {
      return "No selected creative has a connected platform-matched publish account";
    }
    return null;
  };

  const runPublish = async (
    items: PublishReviewItem[],
    scheduledAt: string | null,
    languageById: Record<string, "en" | "te"> = {},
    // Republish safety: the server refuses to re-submit a creative whose
    // previous submission Blotato has never confirmed (it may already be
    // live). Set once the operator has explicitly acknowledged that risk.
    acknowledgeUnconfirmed = false,
  ) => {

    if (!blotatoConfigured) {
      toast.error("Blotato is not connected yet.");
      return;
    }
    const eligible = items.filter((item) => item.asset.review_status === "approved" && item.account && !item.error);
    if (eligible.length === 0) {
      toast.error("No platform-matched creatives selected for publishing.");
      return;
    }
    setPublishBusy(true);
    const verb = scheduledAt ? "Scheduling" : "Publishing";
    const t = toast.loading(`${verb} ${eligible.length} creative(s) to their intended platform account…`);
    let ok = 0;
    let fail = 0;
    let lastErr = "";
    const blocked: PublishReviewItem[] = [];
    try {
      for (const item of eligible) {
        const asset = item.asset;
        const targetIds = item.account ? [item.account.id] : [];
        try {
          const res = await publishFn({
            data: {
              asset_id: asset.id,
              scheduled_at: scheduledAt,
              target_account_ids: targetIds,
              language: languageById[asset.id] ?? "en",
              acknowledge_unconfirmed: acknowledgeUnconfirmed,
            },
          });
          ok += 1;
          // Optimistically reflect the new status on the card so the badge
          // flips to "Published"/"Scheduled" immediately (loadAssets below
          // will re-confirm from the DB — but we no longer depend on it).
          const nowIso = new Date().toISOString();
          setAssets((prev) =>
            prev.map((a) =>
              a.id === asset.id
                ? {
                    ...a,
                    publish_status: res?.scheduled ? "scheduled" : "published",
                    scheduled_at: res?.scheduled ? (res.scheduledAt ?? scheduledAt) : a.scheduled_at,
                    published_at: res?.scheduled ? a.published_at : nowIso,
                    publish_error: null,
                  }
                : a,
            ),
          );
          logActivity(asset.id, scheduledAt ? "publish_scheduled" : "published", {
            target_account_ids: targetIds,
            scheduled_at: scheduledAt,
          });
        } catch (e) {
          const msg = errorMessage(e, "Blotato rejected the request");
          // Not a real failure — the server withheld the submission because a
          // previous one is still unconfirmed. Collect and ask the operator.
          if (msg.includes("UNCONFIRMED_PUBLISH")) {
            blocked.push(item);
            continue;
          }
          fail += 1;
          lastErr = msg;
          setAssets((prev) =>
            prev.map((a) =>
              a.id === asset.id ? { ...a, publish_status: "failed", publish_error: lastErr } : a,
            ),
          );
          logActivity(asset.id, "publish_failed", { error: lastErr });
          toast.error(`${asset.title?.slice(0, 60) ?? asset.id}: ${lastErr}`);
        }
      }
      if (blocked.length && ok === 0 && fail === 0) toast.dismiss(t);
      else if (fail === 0) toast.success(`${verb.slice(0, -3)}ed ${ok} creative(s)`, { id: t });
      else toast.error(`Done: ${ok} ok, ${fail} failed. Last error: ${lastErr}`, { id: t });
      await loadAssets();
      if (blocked.length) {
        setUnconfirmedRepublish({ items: blocked, scheduledAt, languageById });
      }
    } finally {
      setPublishBusy(false);
    }
  };

  // Republish-safety prompt (Step 6). Holds the creatives the server refused
  // because an earlier submission is still unconfirmed on Blotato's side.
  const [unconfirmedRepublish, setUnconfirmedRepublish] = useState<
    {
      items: PublishReviewItem[];
      scheduledAt: string | null;
      languageById: Record<string, "en" | "te">;
    } | null
  >(null);



  // Shared confirmation gate for every publish path (single card, bulk-
  // selected, publish-all, and batch-level). Lists the exact creatives and
  // target accounts so nothing goes out silently.
  const [publishConfirm, setPublishConfirm] = useState<
    {
      items: PublishReviewItem[];
      checkedIds: Set<string>;
      // Per-creative language choice. Defaults to English every time the
      // dialog opens (not persisted across dialog opens by design).
      languageById: Record<string, "en" | "te">;
      scheduledAt: string | null;
      label: string;
    } | null
  >(null);
  const teluguAvailableFor = (item: PublishReviewItem): boolean => {
    const pkg = item.asset.metadata?.publishing_package as
      | { captions_te?: Record<string, string> }
      | null
      | undefined;
    const acct = accountForAsset(item.asset);
    const captionKey = acct?.hashtagKey ?? item.asset.metadata?.platform ?? "";
    const text = pkg?.captions_te?.[captionKey];
    return typeof text === "string" && text.trim().length > 0;
  };
  const askPublish = (rows: AssetWithUrl[], scheduledAt: string | null, label = "Publish") => {
    const eligible = rows.filter((a) => a.review_status === "approved");
    if (eligible.length === 0) {
      toast.error("Only approved creatives can be published.");
      return;
    }
    const items = eligible.map((asset) => resolvePublishDestination(asset, blotatoAccounts));
    const readyItems = items.filter((item) => item.account && !item.error);
    if (readyItems.length === 0) {
      toast.error(items[0]?.error ?? "No selected creative has a connected platform-matched publish account.");
      return;
    }
    setPublishConfirm({
      items,
      checkedIds: new Set(readyItems.map((item) => item.asset.id)),
      languageById: Object.fromEntries(items.map((i) => [i.asset.id, "en" as const])),
      scheduledAt,
      label,
    });
  };

  const onPublishNow = (asset: AssetWithUrl) => {
    askPublish([asset], null, "Publish");
  };
  const onOpenSchedule = (rows: AssetWithUrl[]) => {
    setScheduleFor(rows);
    // default to +1 hour rounded
    const d = new Date(Date.now() + 60 * 60 * 1000);
    d.setSeconds(0, 0);
    const pad = (n: number) => String(n).padStart(2, "0");
    setScheduleAt(
      `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`,
    );
  };
  const confirmSchedule = async () => {
    if (!scheduleFor) return;
    const iso = scheduleAt ? new Date(scheduleAt).toISOString() : null;
    if (!iso) {
      toast.error("Pick a date/time first.");
      return;
    }
    const rows = scheduleFor;
    setScheduleFor(null);
    askPublish(rows, iso, "Schedule");
  };

  const publishSelected = () => askPublish(selectedAssets, null, "Publish selected");
  const publishAll = () => askPublish(filteredApproved, null, "Publish all shown");
  const scheduleSelected = () => onOpenSchedule(selectedAssets);
  const scheduleAllBulk = () => onOpenSchedule(filteredApproved);
  const publishReviewItems = publishConfirm?.items ?? [];
  const publishCheckedIds = publishConfirm?.checkedIds ?? new Set<string>();

  // Punarnava does a real browser reload (window.location.reload) so the brief
  // text and campaign plan reset too — a partial data refetch left those stale.



  return (
    <div className="min-w-0 max-w-full space-y-6">
{/* No overflow-x-hidden here: it clipped legitimate overflow like popovers,
    dropdown menus, tooltips, and floating badges hanging off card edges.
    Instead, individual long strings inside child rows use `truncate` /
    `break-words` / `min-w-0` to prevent horizontal page scroll. */}



      <StudioPageHeader
        title="Vaikunta Studio"
        description={undefined}
        action={
          <Button
            variant="outline"
            size="icon"
            onClick={() => window.location.reload()}
            title="Punarnava — refresh"
            aria-label="Punarnava — refresh"
          >
            <RefreshCw className="h-4 w-4" />
          </Button>
        }

      />


      {/* Status glance bar — notice layer pointing at cards further down. */}
      <StudioGlanceBar
        counts={glance}
        stuckCount={reconcileInfo?.stuckCount ?? 0}
        stuckItems={(reconcileInfo?.stuckItems ?? []).slice(0, 4).map((s: StuckSubmissionDto) => ({
          id: s.logId,
          title: s.assetTitle ?? s.assetId ?? s.submissionId,
          detail: `${s.platform ? `${s.platform} · ` : ""}unconfirmed ${s.hoursUnconfirmed}h`,
        }))}
        campaignRunning={campaignRunning}
        onViewAll={(anchorId) => {
          // The "Unconfirmed over 48h" anchor lives inside the Koshalaya tab;
          // the rest of the glance anchors live inside Paripalana. Switch tab
          // first, then scroll after the DOM mounts on the next tick.
          setActiveTab(anchorId === "koshalaya-scheduled-pending" ? "kosha" : "paripalana");
          setTimeout(() => {
            document.getElementById(anchorId)?.scrollIntoView({ behavior: "smooth", block: "start" });
          }, 0);
        }}
      />

      {/* Mantra banner — single-line invocation strip tinted with the current Rasa accent. */}
      <div className="-mt-2 mb-4 overflow-hidden rounded-lg border border-[var(--accent)]/25 bg-[var(--accent)]/10 px-4 py-2">
        <p
          className="whitespace-nowrap overflow-hidden text-ellipsis text-center italic tracking-wide text-[var(--accent)]"
          style={{ fontSize: "clamp(10px, 1.4vw, 14px)" }}
          title="Hare Krishna Hare Krishna Krishna Krishna Hare Hare, Hare Rama Hare Rama Rama Rama Hare Hare"
        >
          Hare Krishna Hare Krishna Krishna Krishna Hare Hare, Hare Rama Hare Rama Rama Rama Hare Hare
        </p>
      </div>




      {/* Phase 1 redesign — top-level block: Campaign Generation.
          Wraps everything used to CREATE content (brief → plan → concept →
          accounts → Ad Campaign Sizes → Publish targets → Advanced batch).
          Collapse strip stays visible; contents unchanged. */}
      <div className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {([
          { id: "udbhava" as const, label: "Udbhava" },
          { id: "paripalana" as const, label: "Paripalana" },
          { id: "darpana" as const, label: "Darpana" },
          { id: "kosha" as const, label: "Koshalaya" },
        ]).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setActiveTab(t.id)}
            className={`rounded-lg border px-4 py-3 text-sm font-semibold transition-colors ${
              activeTab === t.id
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-card text-foreground hover:bg-muted/40"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {activeTab === "udbhava" && (
      <Card className="p-0">
        <button
          type="button"
          onClick={() => setGenBlockOpen((v) => !v)}
          className="flex w-full items-center gap-2 px-4 py-3 text-left text-sm font-semibold text-foreground transition-colors hover:bg-muted/30"
        >
          <ChevronDown className={`h-4 w-4 transition-transform ${genBlockOpen ? "rotate-180" : ""}`} />
          <span>Udbhava</span>
        </button>
        {genBlockOpen && (
          <div className="space-y-6 border-t border-border p-4 sm:p-5">

      {/* Creative Brief — natural-language input */}
      <Card className="space-y-4 p-4 sm:p-5">
        <div className="flex items-center gap-2">
          <Wand2 className="h-4 w-4 text-primary" />
          <h2 className="text-sm font-semibold">Nirmana</h2>
          <div className="ml-auto flex items-center gap-1">
            <Popover>
              <PopoverTrigger asChild>
                <Button type="button" size="icon" variant="ghost" className="h-7 w-7" title="Darshan">
                  <Sparkles className="h-3.5 w-3.5" />
                </Button>
              </PopoverTrigger>
              <PopoverContent align="end" className="w-[320px] space-y-2 p-3">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-3.5 w-3.5 text-primary" />
                  <span className="text-xs font-medium">Darshan</span>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => void refreshSuggestions()}
                    disabled={suggestionsLoading || planning || campaignRunning}
                    className="ml-auto h-7 gap-1.5 text-xs"
                  >
                    {suggestionsLoading ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : (
                      <RefreshCw className="h-3 w-3" />
                    )}
                    Chaitanya
                  </Button>
                </div>
                <Input
                  value={suggestionsProductQuery}
                  onChange={(e) => setSuggestionsProductQuery(e.target.value)}
                  placeholder="Search products…"
                  className="h-7 text-xs"
                />
                <Select value={suggestionsProduct} onValueChange={setSuggestionsProduct}>
                  <SelectTrigger className="h-7 w-full text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="max-h-[320px]">
                    {(["retail", "business"] as LoanTopicGroup[]).map((grp) => {
                      const q = suggestionsProductQuery.trim().toLowerCase();
                      const items = LOAN_TOPICS
                        .filter((t) => t.group === grp)
                        .filter((t) => !q || t.label.toLowerCase().includes(q))
                        .sort((a, b) => a.label.localeCompare(b.label));
                      if (items.length === 0) return null;
                      return (
                        <SelectGroup key={grp}>
                          <SelectLabel className="text-[10px] uppercase tracking-wide text-muted-foreground">
                            {LOAN_TOPIC_GROUP_LABEL[grp]}
                          </SelectLabel>
                          {items.map((t) => (
                            <SelectItem key={t.value} value={t.value} className="text-xs">
                              {t.label}
                            </SelectItem>
                          ))}
                        </SelectGroup>
                      );
                    })}
                  </SelectContent>
                </Select>
                {(() => {
                  const aiIdeas = suggestions?.byProduct[suggestionsProduct] ?? [];
                  if (aiIdeas.length === 0) return null;
                  return (
                    <div className="flex flex-wrap gap-1.5">
                      {aiIdeas.map((idea, i) => (
                        <button
                          key={`${suggestionsProduct}-${i}`}
                          type="button"
                          onClick={() => setBrief(idea)}
                          disabled={planning || campaignRunning}
                          title={idea}
                          className="max-w-full rounded-full border border-primary/30 bg-background px-2.5 py-1 text-left text-[11px] text-foreground transition-colors hover:border-primary hover:bg-primary/5 disabled:opacity-50"
                        >
                          {idea.length > 60 ? `${idea.slice(0, 60)}…` : idea}
                        </button>
                      ))}
                    </div>
                  );
                })()}
              </PopoverContent>
            </Popover>
            <Button
              type="button"
              size="icon"
              variant="ghost"
              className="h-7 w-7"
              title="Vani — expand or draft the brief"
              disabled={planning || campaignRunning}
              onClick={() => {
                if (brief.trim().length > 0) {
                  setVaniEmphasis("");
                  setVaniExpandOpen(true);
                } else {
                  setCreatePromptOpen(true);
                }
              }}
            >
              <Wand2 className="h-3.5 w-3.5" />
            </Button>
            <Badge variant="outline" className="gap-1 text-[10px]">
              <ShieldCheck className="h-3 w-3" /> Brand Lock
            </Badge>
          </div>
        </div>
        {groundedReport ? (
          <div className="flex items-center gap-2 rounded-md border border-primary/30 bg-primary/5 px-3 py-2">
            <Sparkles className="h-3.5 w-3.5 shrink-0 text-primary" />
            <span className="text-xs text-foreground">
              Grounded in Trend Report:{" "}
              <span className="font-medium">{groundedReport.title}</span>
            </span>
          </div>
        ) : null}

        <div className="rounded-xl border-2 border-border bg-background shadow-md ring-1 ring-black/[0.02] transition-all focus-within:border-primary/60 focus-within:shadow-lg focus-within:ring-2 focus-within:ring-primary/20">
          <Textarea
            rows={4}
            value={brief}
            onChange={(e) => setBrief(e.target.value)}
            placeholder=""
            disabled={planning || campaignRunning}
            className="min-h-[110px] resize-none border-0 bg-transparent text-sm shadow-none focus-visible:ring-0 focus-visible:ring-offset-0"
          />
          {refImage ? (
            <div className="flex items-center gap-2 border-t border-border/60 px-3 py-2">
              <img
                src={refImage.dataUrl}
                alt="Attached reference"
                className="h-10 w-10 rounded-md border border-border object-cover"
              />
              <span className="min-w-0 flex-1 truncate text-xs text-muted-foreground">
                {refImage.name}
              </span>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setRefImage(null)}
                className="h-7 gap-1 text-xs"
              >
                <XIcon className="h-3 w-3" /> Remove
              </Button>
            </div>
          ) : null}
          <div className="flex items-center gap-2 border-t border-border/60 px-3 py-2">
            <input
              ref={refImageInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (!file) return;
                if (!file.type.startsWith("image/")) {
                  toast.error("Please attach an image file.");
                  return;
                }
                if (file.size > 20 * 1024 * 1024) {
                  toast.error("Image must be under 20 MB.");
                  return;
                }
                const reader = new FileReader();
                reader.onload = () => {
                  const dataUrl = String(reader.result || "");
                  if (dataUrl) setRefImage({ dataUrl, name: file.name });
                };
                reader.onerror = () => toast.error("Could not read that image.");
                reader.readAsDataURL(file);
              }}
            />
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={planning || campaignRunning}
              onClick={() => refImageInputRef.current?.click()}
              className="h-7 gap-1.5 text-xs text-muted-foreground hover:text-foreground"
            >
              <UploadCloud className="h-3.5 w-3.5" />
              {refImage ? "Replace image" : "Attach reference image"}
            </Button>
          </div>
        </div>
        <Dialog open={createPromptOpen} onOpenChange={setCreatePromptOpen}>
          <DialogContent className="max-w-xl">
            <DialogHeader>
              <DialogTitle>Create a brief from quick inputs</DialogTitle>
              <DialogDescription>
                Fill in a few quick fields and AI will draft a full brief into the box. You can edit it before running Analyze.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-3">
              <div className="space-y-1.5">
                <Label className="text-xs">Product / campaign focus</Label>
                <Input
                  value={cpProduct}
                  onChange={(e) => setCpProduct(e.target.value)}
                  placeholder="e.g. Home Loan for salaried IT professionals"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Key angle / hook</Label>
                <Input
                  value={cpAngle}
                  onChange={(e) => setCpAngle(e.target.value)}
                  placeholder="e.g. Balance transfer at lower EMI, ahead of RBI rate revision"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Target audience</Label>
                <Input
                  value={cpAudience}
                  onChange={(e) => setCpAudience(e.target.value)}
                  placeholder="e.g. 28–40 yr salaried, Hyderabad, HHI ₹15L+"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Extra notes (optional)</Label>
                <Textarea
                  rows={2}
                  value={cpNotes}
                  onChange={(e) => setCpNotes(e.target.value)}
                  placeholder="Mood, platforms, offer detail, etc."
                />
              </div>
            </div>
            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => setCreatePromptOpen(false)}
                disabled={createPromptLoading}
              >
                Cancel
              </Button>
              <Button
                onClick={async () => {
                  const hasAny = [cpProduct, cpAngle, cpAudience, cpNotes].some((s) => s.trim());
                  if (!hasAny) {
                    toast.error("Fill in at least one field.");
                    return;
                  }
                  setCreatePromptLoading(true);
                  try {
                    const res = await buildBriefFn({
                      data: {
                        product: cpProduct.trim(),
                        angle: cpAngle.trim(),
                        audience: cpAudience.trim(),
                        notes: cpNotes.trim(),
                      },
                    });
                    setBrief(res.brief);
                    setCreatePromptOpen(false);
                    toast.success("Brief created — review, then Analyze.");
                  } catch (e) {
                    toast.error(e instanceof Error ? e.message : "Failed to create brief");
                  } finally {
                    setCreatePromptLoading(false);
                  }
                }}
                disabled={createPromptLoading}
              >
                {createPromptLoading ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <Wand2 className="mr-2 h-4 w-4" />
                )}
                {createPromptLoading ? "Creating…" : "Vani"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <Dialog open={vaniExpandOpen} onOpenChange={setVaniExpandOpen}>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle>Vani — expand the current brief</DialogTitle>
              <DialogDescription>
                Vani will take what's already in Nirmana and sharpen it into a fuller brief. Add an optional emphasis, or leave blank to just expand as-is.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-3">
              <div className="rounded-md border border-border bg-muted/40 p-3 text-xs text-muted-foreground">
                <div className="mb-1 font-medium text-foreground">Seed (from Nirmana)</div>
                <div className="line-clamp-4 whitespace-pre-wrap">{brief}</div>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Anything specific to emphasise? (optional)</Label>
                <Textarea
                  rows={2}
                  value={vaniEmphasis}
                  onChange={(e) => setVaniEmphasis(e.target.value)}
                  placeholder="e.g. keep it Instagram-first, festive tone, focus on IT professionals"
                />
              </div>
            </div>
            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => setVaniExpandOpen(false)}
                disabled={createPromptLoading}
              >
                Cancel
              </Button>
              <Button
                onClick={async () => {
                  setCreatePromptLoading(true);
                  try {
                    const res = await buildBriefFn({
                      data: {
                        seed: brief.trim(),
                        emphasis: vaniEmphasis.trim(),
                      },
                    });
                    setBrief(res.brief);
                    setVaniExpandOpen(false);
                    toast.success("Brief expanded — review, then Analyze.");
                  } catch (e) {
                    toast.error(e instanceof Error ? e.message : "Failed to expand brief");
                  } finally {
                    setCreatePromptLoading(false);
                  }
                }}
                disabled={createPromptLoading}
              >
                {createPromptLoading ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <Wand2 className="mr-2 h-4 w-4" />
                )}
                {createPromptLoading ? "Expanding…" : "Expand with Vani"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>


        <div className="flex items-center justify-end gap-3">
          {CREATIVE_GENERATION_PAUSED && (
            <span className="text-xs text-muted-foreground">{GENERATION_PAUSED_NOTE}</span>
          )}
          <Button
            onClick={() => void onAnalyze()}
            disabled={CREATIVE_GENERATION_PAUSED || planning || campaignRunning || logoReady === false || brief.trim().length < 3}
            className="shrink-0"
            title={CREATIVE_GENERATION_PAUSED ? GENERATION_PAUSED_NOTE : undefined}
          >
            {planning ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <Wand2 className="mr-2 h-4 w-4" />
            )}
            {planning ? "Analyzing…" : "Haribol"}
          </Button>
        </div>

        {logoReady === false && (
          <div className="flex items-start gap-2 rounded-md border border-destructive/40 bg-destructive/5 p-3">
            <ImageOff className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
            <p className="text-xs text-muted-foreground">
              The AI never draws the CredUnique logo. Upload the official logo in{" "}
              <Link to="/studio/brand" className="font-medium text-foreground underline">
                Brand Assets
              </Link>{" "}
              to enable generation.
            </p>
          </div>
        )}
      </Card>

      {/* Editable AI campaign plan */}
      {plan && (
        <Card className="space-y-4 border-primary/30 p-4 sm:p-5">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-primary" />
            <h2 className="text-sm font-semibold">AI Campaign Plan</h2>
            <span className="text-xs text-muted-foreground">— edit anything below</span>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label className="text-sm">Campaign name</Label>
              <Textarea
                rows={1}
                value={plan.campaignName}
                onChange={(e) => updatePlan({ campaignName: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-sm">Objective</Label>
              <Select value={plan.objective} onValueChange={(v) => updatePlan({ objective: v })}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {BUSINESS_OBJECTIVES.map((o) => (
                    <SelectItem key={o.value} value={o.value}>
                      {o.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-sm">Target audience</Label>
              <Textarea
                rows={2}
                value={plan.audience}
                onChange={(e) => updatePlan({ audience: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-sm">Tone</Label>
              <Textarea
                rows={2}
                value={plan.tone}
                onChange={(e) => updatePlan({ tone: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-sm">Visual direction</Label>
              <Textarea
                rows={2}
                value={plan.visualDirection}
                onChange={(e) => updatePlan({ visualDirection: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-sm">Colour mood</Label>
              <Textarea
                rows={2}
                value={plan.colourMood}
                onChange={(e) => updatePlan({ colourMood: e.target.value })}
              />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label className="text-sm">Call to action</Label>
              <Textarea
                rows={1}
                value={plan.cta}
                onChange={(e) => updatePlan({ cta: e.target.value })}
              />
            </div>
            <div className="sm:col-span-2 pt-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-primary">
                Message Direction
              </p>
            </div>
            <div className="space-y-1.5">
              <Label className="text-sm">Angle</Label>
              <Select value={plan.angle} onValueChange={(v) => updatePlan({ angle: v })}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ANGLE_OPTIONS.map((o) => (
                    <SelectItem key={o.value} value={o.value}>
                      {o.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-sm">Voice / Stance</Label>
              <Select value={plan.voice} onValueChange={(v) => updatePlan({ voice: v })}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {VOICE_OPTIONS.map((o) => (
                    <SelectItem key={o.value} value={o.value}>
                      {o.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-sm">Persona</Label>
              <Select value={plan.persona} onValueChange={(v) => updatePlan({ persona: v })}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PERSONA_OPTIONS.map((o) => (
                    <SelectItem key={o.value} value={o.value}>
                      {o.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-sm">Occasion Tie-in</Label>
              <Select value={plan.occasion} onValueChange={(v) => updatePlan({ occasion: v })}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {OCCASION_OPTIONS.map((o) => (
                    <SelectItem key={o.value} value={o.value}>
                      {o.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Phase 2 — Concept Picker (Creative Style Library) is now
              collapsible and defaults CLOSED. The header (with count + Expand
              dialog) stays visible; the inline family list only mounts when
              the section is open. */}
          <div className="space-y-2 rounded-lg border border-border bg-muted/20 p-0">
            <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
              <button
                type="button"
                onClick={() => setConceptPickerOpen((v) => !v)}
                className="flex flex-1 items-center gap-2 text-left text-sm font-medium text-foreground"
              >
                <ChevronDown className={`h-4 w-4 transition-transform ${conceptPickerOpen ? "rotate-180" : ""}`} />
                <Label className="cursor-pointer text-sm">
                  Leela — Creative Style Library{" "}
                  <span className="text-muted-foreground">({conceptMediumSummary} selected)</span>
                </Label>
              </button>
              <Dialog>
                <DialogTrigger asChild>
                  <Button variant="outline" size="sm" className="h-7 gap-1.5 text-xs">
                    <Maximize2 className="h-3.5 w-3.5" />
                    Expand
                  </Button>
                </DialogTrigger>
                <DialogContent className="max-h-[85vh] max-w-3xl overflow-y-auto">
                  <DialogHeader>
                    <DialogTitle>
                      Leela — Creative Style Library ({conceptMediumSummary} selected)
                    </DialogTitle>
                  </DialogHeader>
                  <p className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                    <Badge className="text-[10px] px-1.5 py-0 bg-secondary text-secondary-foreground border-transparent">
                      Photo
                    </Badge>
                    <span>= standard cost</span>
                    <span className="text-border">·</span>
                    <Badge className="text-[10px] px-1.5 py-0 bg-gold text-gold-foreground border-transparent">
                      Illustration/Abstract
                    </Badge>
                    <span>= higher cost</span>
                  </p>
                  {renderConceptFamilies(true)}
                </DialogContent>
              </Dialog>
            </div>
            {conceptPickerOpen && (
              <div className="space-y-2 border-t border-border p-3">
                <p className="text-xs text-muted-foreground">
                  Pick styles from <span className="text-foreground">different families</span> so every
                  creative feels art-directed by a different agency (the No-Repeat Rule).
                </p>
                <p className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                  <span className="text-[10px]">Grey</span>
                  <Badge className="text-[10px] px-1.5 py-0 bg-secondary text-secondary-foreground border-transparent">
                    Photo
                  </Badge>
                  <span>= standard cost</span>
                  <span className="text-border">·</span>
                  <span className="text-[10px]">Gold</span>
                  <Badge className="text-[10px] px-1.5 py-0 bg-gold text-gold-foreground border-transparent">
                    Illustration/Abstract
                  </Badge>
                  <span>= higher cost, different visual style</span>
                </p>
                <div className="max-h-72 overflow-y-auto rounded-lg border border-border bg-background p-3">
                  {renderConceptFamilies(false)}
                </div>
              </div>
            )}
          </div>


          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Label className="text-sm">
                Accounts{" "}
                <span className="text-muted-foreground">
                  ({checkedAccountList.length} of {PLATFORM_ACCOUNTS.length} selected)
                </span>
              </Label>
              <div className="flex items-center gap-3 text-xs">
                <button
                  type="button"
                  onClick={() => setAllAccounts(true)}
                  disabled={campaignRunning}
                  className="text-primary hover:underline disabled:opacity-50"
                >
                  Select all
                </button>
                <button
                  type="button"
                  onClick={() => setAllAccounts(false)}
                  disabled={campaignRunning}
                  className="text-muted-foreground hover:underline disabled:opacity-50"
                >
                  Clear
                </button>
              </div>
            </div>
            <p className="text-xs text-muted-foreground">
              Each checked account gets its OWN unique concept, on-image headline and
              image at the correct pixel size — one AI image credit per account.
            </p>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {accountsByNetwork.map(([network, accts]) => (
                <div
                  key={network}
                  className="space-y-1.5 rounded-lg border border-border bg-muted/20 p-3"
                >
                  <div className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                    {network}
                  </div>
                  {accts.map((a) => {
                    const out = PLATFORM_OUTPUTS[a.format];
                    const active = selectedAccounts.has(a.key);
                    const est = accountCreditMap.get(a.key);
                    return (
                      <label
                        key={a.key}
                        className={`flex cursor-pointer items-center justify-between gap-2 rounded-md px-2 py-1 text-xs transition-colors ${
                          active ? "text-foreground" : "text-muted-foreground"
                        } ${campaignRunning ? "opacity-50" : "hover:bg-background"}`}
                      >
                        <span className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={active}
                            disabled={campaignRunning}
                            onChange={() => toggleAccount(a.key)}
                            className="h-3.5 w-3.5 accent-[hsl(var(--primary))]"
                          />
                          {a.variant ?? a.accountLabel}
                        </span>
                        <span className="flex items-center gap-2">
                          {est ? (
                            <span
                              className={`flex items-center gap-0.5 font-medium ${
                                est.isPremium
                                  ? "text-destructive"
                                  : "text-muted-foreground"
                              }`}
                              title={
                                est.isPremium
                                  ? "Gemini route — ~10x pricier"
                                  : "Standard route"
                              }
                            >
                              {est.isPremium && <Zap className="h-3 w-3" />}~
                              {est.credits.toFixed(2)}
                            </span>
                          ) : (
                            <span className="opacity-30">—</span>
                          )}
                          {out && (
                            <span className="opacity-70">
                              {out.w}×{out.h}
                            </span>
                          )}
                        </span>
                      </label>

                    );
                  })}
                </div>
              ))}
            </div>
          </div>

          {combinedGenList.length > 0 && (
            <div className="space-y-1.5">
              <Label className="text-sm text-muted-foreground">
                Concept preview (auto-assigned, one per account)
              </Label>
              <div className="max-h-40 overflow-y-auto rounded-lg border border-border bg-muted/20 p-3 text-xs">
                <ul className="space-y-1">
                  {accountConceptPreview.map(({ account, concept }) => {
                    const est = accountCreditMap.get(account.key);
                    return (
                      <li key={account.key} className="flex items-center justify-between gap-2">
                        <span className="text-foreground">
                          {account.platform} {account.variant ?? account.accountLabel}
                        </span>
                        <span className="flex items-center gap-2">
                          <span className="text-muted-foreground">{concept.label}</span>
                          {est && (
                            <span
                              className={`flex shrink-0 items-center gap-0.5 font-medium ${
                                est.isPremium ? "text-destructive" : "text-muted-foreground"
                              }`}
                            >
                              {est.isPremium && <Zap className="h-3 w-3" />}~
                              {est.credits.toFixed(2)}
                            </span>
                          )}
                        </span>
                      </li>
                    );
                  })}

                </ul>
              </div>
            </div>
          )}

          {/* Phase 2 — new panels inserted between Concept Picker and the
              Generate Campaign button: With/Without Content toggle, number
              of images, extra website destinations (Home Page + Landing
              Pages), and the relocated Advanced (manual) trigger. */}
          <OnImageContentToggle
            withContent={includeHeadline && includeCTA && includeAddress}
            disabled={campaignRunning || generating}
            onChange={(withContent) => {
              setIncludeHeadline(withContent);
              setIncludeCTA(withContent);
              setIncludeAddress(withContent);
            }}
          />

          <SameImageToggle
            value={sameImageAcrossPlatforms}
            disabled={campaignRunning || generating}
            onChange={setSameImageAcrossPlatforms}
          />

          <GroundedAngleToggle
            value={groundedAngle}
            disabled={campaignRunning || generating}
            onChange={setGroundedAngle}
          />




          <div className="flex flex-wrap items-center gap-3 rounded-lg border border-border bg-muted/20 p-3">
            <Label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Variations per format
            </Label>
            <input
              type="number"
              min={1}
              max={10}
              value={numImages}
              disabled={campaignRunning || generating}
              onChange={(e) => {
                setNumImagesTouched(true);
                setNumImages(Math.max(1, Math.min(10, Number(e.target.value) || 1)));
              }}
              className="h-8 w-20 rounded-md border border-input bg-background px-2 text-sm"
            />
            {numImagesTouched && numImages !== suggestedNumImages && (
              <button
                type="button"
                onClick={() => {
                  setNumImagesTouched(false);
                  setNumImages(suggestedNumImages);
                }}
                disabled={campaignRunning || generating}
                className="rounded-md border border-input bg-background px-2 py-1 text-[11px] font-medium text-muted-foreground hover:bg-muted"
                title="Reset to the suggested variation count"
              >
                Reset to suggested ({suggestedNumImages})
              </button>
            )}
            <p className="flex-1 text-xs text-muted-foreground">
              How many distinct images to render <strong>per selected format</strong> (each with a different concept). E.g. 2 formats × 3 variations = 6 images. Range 1–10.
            </p>
          </div>


          <div className="space-y-2 rounded-lg border border-border bg-muted/20 p-3">
            <div className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
              Website destinations
            </div>
            <label
              className={`flex cursor-pointer items-center justify-between gap-2 rounded-md px-2 py-1 text-xs transition-colors ${
                homePageSelected ? "text-foreground" : "text-muted-foreground"
              } ${campaignRunning ? "opacity-50" : "hover:bg-background"}`}
            >
              <span className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={homePageSelected}
                  disabled={campaignRunning}
                  onChange={(e) => setHomePageSelected(e.target.checked)}
                  className="h-3.5 w-3.5 accent-[hsl(var(--primary))]"
                />
                Home Page
              </span>
              <span className="opacity-70">1920×1080</span>
            </label>
            <details className="group rounded-md border border-input bg-background">
              <summary className="flex cursor-pointer items-center justify-between gap-2 px-2 py-1.5 text-xs">
                <span className="flex items-center gap-2">
                  <ChevronDown className="h-3.5 w-3.5 transition-transform group-open:rotate-180" />
                  Landing Pages
                  <span className="text-[10px] text-muted-foreground">
                    ({selectedLandingPages.size} of {Object.keys(LP_OFFERS).length} selected)
                  </span>
                </span>
                <span className="opacity-70">1920×1080</span>
              </summary>
              <div className="space-y-1 border-t border-border p-2">
                {Object.values(LP_OFFERS).map((lp) => {
                  const active = selectedLandingPages.has(lp.slug);
                  const name = lp.eyebrow.split("·")[0].trim();
                  return (
                    <label
                      key={lp.slug}
                      className={`flex cursor-pointer items-center justify-between gap-2 rounded-md px-2 py-1 text-xs transition-colors ${
                        active ? "text-foreground" : "text-muted-foreground"
                      } ${campaignRunning ? "opacity-50" : "hover:bg-muted/40"}`}
                    >
                      <span className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={active}
                          disabled={campaignRunning}
                          onChange={() =>
                            setSelectedLandingPages((prev) => {
                              const next = new Set(prev);
                              if (next.has(lp.slug)) next.delete(lp.slug);
                              else next.add(lp.slug);
                              return next;
                            })
                          }
                          className="h-3.5 w-3.5 accent-[hsl(var(--primary))]"
                        />
                        {name} Landing Page
                      </span>
                      <span className="opacity-70">1920×1080</span>
                    </label>
                  );
                })}
                <p className="px-2 pt-1 text-[10px] text-muted-foreground">
                  Auto-populated from <code>LP_OFFERS</code> — every new
                  landing page added under <code>src/lib/lp/offers.ts</code>
                  (the single registry that also drives the <code>/lp/*</code>
                  routes) appears here automatically.
                </p>
              </div>
            </details>
            {/* Phase-C3 — destination-only credit estimate readout. Mirrors the
                platform-generation estimate at the batch footer but scoped to
                just the checked Home Page + Landing Pages. Reflects the
                per-destination numImages expansion (Phase-C1). */}
            {destinationAccountList.length > 0 && (
              <div className="rounded-md border border-primary/20 bg-primary/5 px-2.5 py-2 text-[11px] text-foreground">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium">
                    {destinationAccountList.length} destination render
                    {destinationAccountList.length === 1 ? "" : "s"}
                  </span>
                  <span>
                    ~
                    {destinationAccountList
                      .reduce((sum, a) => sum + (accountCreditMap.get(a.key)?.credits ?? 0), 0)
                      .toFixed(2)}{" "}
                    credits est.
                  </span>
                </div>
                {numImages > 1 && (
                  <p className="mt-0.5 text-[10px] text-muted-foreground">
                    "Variations per format" applies per destination: each URL selected
                    above will render {numImages} distinct hero variations.
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Phase-C5: Advanced (manual) trigger removed. The Advanced Card block
              below it has also been removed. */}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">

            <p className="text-xs text-muted-foreground">
              {checkedAccountList.length} account{checkedAccountList.length === 1 ? "" : "s"}
              {destinationAccountList.length > 0 && (
                <> + {destinationAccountList.length} website destination{destinationAccountList.length === 1 ? "" : "s"}</>
              )}
              {" — "}
              <span className="text-foreground">
                ~{batchCreditEstimate.total.toFixed(2)} credits est.
              </span>
              {batchCreditEstimate.premiumCount > 0 && (
                <span className="ml-1 inline-flex items-center gap-0.5 font-medium text-destructive">
                  <Zap className="h-3 w-3" />
                  incl. {batchCreditEstimate.premiumCount} Gemini-route account
                  {batchCreditEstimate.premiumCount === 1 ? "" : "s"} (~
                  {batchCreditEstimate.premiumCredits.toFixed(2)})
                </span>
              )}
              {campaignJobs.length === 0 && (campaignStage || campaignProgress) && (
                <span className="ml-1 font-medium text-foreground">
                  {campaignStage ?? "Working…"}
                  {campaignProgress && campaignProgress.total > 0 && (
                    <> ({campaignProgress.done}/{campaignProgress.total} done)</>
                  )}
                </span>
              )}
            </p>

            {/* Fix 2 + Fix 5 — live per-item batch view: progress ring, current
                stage, batch position, and each job's own status. */}
            {campaignJobs.length > 0 && <BatchProgressPanel jobs={campaignJobs} />}


            {/* Sequential platform rendering — live progress so a long run never
                looks stuck. */}
            {batchProgress && batchProgress.total > 0 && (
              <p className="rounded-md border border-border bg-muted/40 px-3 py-2 text-xs font-medium">
                Generating platform {Math.min(batchProgress.done + 1, batchProgress.total)} of{" "}
                {batchProgress.total}…
              </p>
            )}

            {/* Partial run — never hide a failed platform from the operator. */}
            {failedVariants && failedVariants.platforms.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                <span>
                  {failedVariants.platforms.length} platform
                  {failedVariants.platforms.length === 1 ? "" : "s"} failed (
                  {failedVariants.platforms.map(formatLabel).join(", ")}).
                </span>
                <Button
                  size="sm"
                  variant="outline"
                  className="h-7"
                  disabled={CREATIVE_GENERATION_PAUSED || retryingVariants}
                  title={CREATIVE_GENERATION_PAUSED ? GENERATION_PAUSED_NOTE : undefined}
                  onClick={() => void retryFailedVariants()}
                >
                  {retryingVariants ? "Retrying…" : "Retry missing platforms"}
                </Button>
              </div>
            )}



            {CREATIVE_GENERATION_PAUSED && (
              <span className="text-xs text-muted-foreground">{GENERATION_PAUSED_NOTE}</span>
            )}
            <Button
              onClick={() => void runCampaign()}
              disabled={
                CREATIVE_GENERATION_PAUSED ||
                campaignRunning ||
                logoReady === false ||
                combinedGenList.length === 0
              }
              className="shrink-0"
              title={CREATIVE_GENERATION_PAUSED ? GENERATION_PAUSED_NOTE : undefined}
            >
              {campaignRunning ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="mr-2 h-4 w-4" />
              )}
              {campaignRunning ? "Generating campaign…" : "Srishti"}
            </Button>
          </div>
        </Card>
      )}

      {skippedAccounts.length > 0 && (
        <div className="flex flex-wrap items-start gap-3 rounded-lg border border-amber-400/60 bg-amber-50 p-4 text-sm dark:bg-amber-950/20">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <div className="min-w-0 flex-1 space-y-1">
            <p className="font-medium text-foreground">
              {skippedAccounts.length} platform{skippedAccounts.length === 1 ? " was" : "s were"} skipped due to a repeated quality-check failure
            </p>
            <p className="break-words text-muted-foreground">
              {skippedAccounts
                .map((a) => `${a.platform} ${a.accountLabel ?? a.variant ?? ""}`.trim())
                .join(", ")}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              disabled={campaignRunning || !plan}
              onClick={() => void runCampaign(skippedAccounts)}
            >
              {campaignRunning ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="mr-2 h-4 w-4" />
              )}
              Retry skipped platforms
            </Button>
            <Button
              size="icon"
              variant="ghost"
              aria-label="Dismiss skipped platforms"
              onClick={() => setSkippedAccounts([])}
            >
              <XIcon className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}

      {/* Sankalpa — umbrella heading grouping Vistara (ad formats)
          and Prasara (publish targets). Label-only, no logic. */}
      {plan && (
        <div className="pt-2">
          <h2 className="text-sm font-semibold text-foreground">Sankalpa</h2>
          <p className="text-xs text-muted-foreground">
            Where these creatives go — ad-format renders and publish targets.
          </p>
        </div>
      )}

      {/* Ad Campaign Sizes — Meta + LinkedIn paid placements. Independent of the
          Accounts section above: collapsed by default, every checkbox off,
          own Generate button that runs even when zero accounts are checked. */}
      {plan && (
        <Card className="p-0">
          <button
            type="button"
            onClick={() => setAdSizesOpen((v) => !v)}
            className="flex w-full items-center gap-2 px-4 py-3 text-left text-sm font-medium text-foreground transition-colors hover:bg-muted/30"
          >
            <ChevronDown className={`h-4 w-4 transition-transform ${adSizesOpen ? "rotate-180" : ""}`} />
            <span>Vistara</span>
          </button>
          {adSizesOpen && (
            <div className="space-y-4 border-t border-border p-4 sm:p-5">
              <div className="grid gap-3 sm:grid-cols-2">
                {(["meta", "linkedin"] as const).map((group) => {
                  const presets = AD_CAMPAIGN_PRESETS.filter((p) => p.group === group);
                  const title = group === "meta" ? "Meta (Facebook + Instagram)" : "LinkedIn";
                  const subtitle =
                    group === "meta"
                      ? "Identical ad specs — one render serves both networks."
                      : "LinkedIn's own native sizes.";
                  return (
                    <div key={group} className="space-y-2 rounded-lg border border-border bg-muted/20 p-3">
                      <div>
                        <div className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                          {title}
                        </div>
                        <div className="text-[11px] text-muted-foreground">{subtitle}</div>
                      </div>
                      <div className="space-y-1">
                        {presets.map((p) => {
                          const active = adSizesSelected.has(p.id);
                          const row = (
                            <label
                              key={p.id}
                              className={`flex cursor-pointer items-start justify-between gap-2 rounded-md px-2 py-1.5 text-xs transition-colors ${
                                active ? "text-foreground" : "text-muted-foreground"
                              } ${campaignRunning ? "opacity-50" : "hover:bg-background"}`}
                            >
                              <span className="flex items-start gap-2">
                                <input
                                  type="checkbox"
                                  checked={active}
                                  disabled={campaignRunning}
                                  onChange={() =>
                                    setAdSizesSelected((prev) => {
                                      const next = new Set(prev);
                                      if (next.has(p.id)) next.delete(p.id);
                                      else next.add(p.id);
                                      return next;
                                    })
                                  }
                                  className="mt-0.5 h-3.5 w-3.5 accent-[hsl(var(--primary))]"
                                />
                                <span className="flex flex-col">
                                  <span>
                                    {p.label}
                                    {p.carousel && (
                                      <span className="ml-1 rounded bg-destructive/10 px-1 py-0.5 text-[10px] font-medium text-destructive">
                                        {carouselCards} distinct images · higher cost
                                      </span>
                                    )}
                                  </span>
                                  {p.note && (
                                    <span className="text-[10px] text-muted-foreground">{p.note}</span>
                                  )}
                                </span>
                              </span>
                              <span className="flex shrink-0 flex-col items-end gap-0.5 opacity-80">
                                <span className="text-[11px]">{p.width}×{p.height}</span>
                                <span className="text-[10px] text-muted-foreground">
                                  ~{((p.carousel ? carouselCards : 1) * CREDIT_PER_GEMINI).toFixed(2)} cr
                                </span>
                              </span>
                            </label>
                          );
                          return p.carousel && active ? (
                            <div key={p.id} className="space-y-1">
                              {row}
                              <div className="ml-7 flex items-center gap-2 pb-1 text-[11px] text-muted-foreground">
                                <label htmlFor="carousel-count">Cards in this carousel</label>
                                <input
                                  id="carousel-count"
                                  type="number"
                                  min={2}
                                  max={10}
                                  value={carouselCount}
                                  disabled={campaignRunning}
                                  onChange={(e) => setCarouselCount(Number(e.target.value))}
                                  onBlur={() => setCarouselCount(carouselCards)}
                                  className="h-7 w-16 rounded-md border border-border bg-background px-2 text-xs text-foreground"
                                />
                                <span>(2–10)</span>
                              </div>
                            </div>
                          ) : (
                            row
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
              {/* Same content/shared-image controls as the campaign flow, so ad
                  sizes aren't stuck on whatever the panel above was set to. */}
              <OnImageContentToggle
                withContent={includeHeadline && includeCTA && includeAddress}
                disabled={campaignRunning || generating}
                onChange={(withContent) => {
                  setIncludeHeadline(withContent);
                  setIncludeCTA(withContent);
                  setIncludeAddress(withContent);
                }}
              />
              <SameImageToggle
                value={sameImageAcrossPlatforms}
                disabled={campaignRunning || generating}
                onChange={setSameImageAcrossPlatforms}
              />
              <GroundedAngleToggle
                value={groundedAngle}
                disabled={campaignRunning || generating}
                onChange={setGroundedAngle}
              />

              {adSizesSelected.has("meta_carousel") && (
                <div className="rounded-md border border-destructive/40 bg-destructive/5 p-3 text-xs text-muted-foreground">
                  <span className="font-medium text-destructive">Carousel selected:</span>{" "}
                  generates {carouselCards} DISTINCT AI images (not one repeated).
                  Cost is roughly {carouselCards}× a single Meta placement.
                </div>
              )}
              {(() => {
                const totalImages = AD_CAMPAIGN_PRESETS.reduce(
                  (sum, p) =>
                    adSizesSelected.has(p.id)
                      ? sum + (p.carousel ? carouselCards : 1)
                      : sum,
                  0,
                );
                const totalCredits = totalImages * CREDIT_PER_GEMINI;
                return (
                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
                    <div className="flex flex-col gap-0.5">
                      <p className="text-xs text-muted-foreground">
                        {adSizesSelected.size === 0
                          ? "Tick at least one preset to enable generation."
                          : `${adSizesSelected.size} preset${adSizesSelected.size === 1 ? "" : "s"} · ${totalImages} image${totalImages === 1 ? "" : "s"}`}
                      </p>
                      {totalImages > 0 && (
                        <p className="text-[11px] font-medium text-foreground">
                          ~{totalCredits.toFixed(2)} credits est.
                          <span className="ml-1 font-normal text-muted-foreground">
                            (upper bound; photo concepts cost less)
                          </span>
                        </p>
                      )}
                    </div>
                    <Button
                      onClick={() => void runAdSizes()}
                      disabled={campaignRunning || logoReady === false || adSizesSelected.size === 0}
                      className="shrink-0"
                    >
                      {campaignRunning ? (
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      ) : (
                        <Sparkles className="mr-2 h-4 w-4" />
                      )}
                      {campaignRunning
                        ? "Generating…"
                        : totalImages > 0
                          ? `Rachana (~${totalCredits.toFixed(2)} cr)`
                          : "Rachana"}
                    </Button>
                  </div>
                );
              })()}
            </div>
          )}
        </Card>
      )}

      {/* Working package (content draft) selector removed — not needed in current workflow.
          `activePostId` state is still preserved and auto-linked from search params. */}

      {/* Phase-C5: Advanced (manual) single-creative + per-platform batch card
          removed entirely. All generation now flows through the main
          Campaign Generation card above. */}



      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Generate {batchPlatforms.length} creatives?</AlertDialogTitle>
            <AlertDialogDescription>
              This will run {batchPlatforms.length} AI image generation
              {batchPlatforms.length === 1 ? "" : "s"} — one for each selected platform — and uses{" "}
              {batchPlatforms.length} image credit{batchPlatforms.length === 1 ? "" : "s"}. Each
              creative is sized for its platform and linked to the working package.
            </AlertDialogDescription>
          </AlertDialogHeader>

          <div className="space-y-3 text-sm">
            {selectedReady.length > 0 && (
              <div className="rounded-md border border-green-500/40 bg-green-500/5 p-3">
                <p className="flex items-center gap-1.5 font-medium text-foreground">
                  <span className="inline-block h-2 w-2 rounded-full bg-green-500" />
                  Ready to publish ({selectedReady.length})
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {selectedReady.map(formatLabel).join(", ")} — generated and can be published to
                  the connected account.
                </p>
              </div>
            )}
            {selectedManual.length > 0 && (
              <div className="rounded-md border border-border bg-muted/40 p-3">
                <p className="flex items-center gap-1.5 font-medium text-foreground">
                  <span className="inline-block h-2 w-2 rounded-full bg-muted-foreground/50" />
                  Manual posting ({selectedManual.length})
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {selectedManual.map(formatLabel).join(", ")} — generated and saved; post by hand
                  (no auto-publish channel).
                </p>
              </div>
            )}
            {selectedDisconnected.length > 0 && (
              <div className="rounded-md border border-yellow-500/40 bg-yellow-500/5 p-3">
                <p className="flex items-center gap-1.5 font-medium text-foreground">
                  <span className="inline-block h-2 w-2 rounded-full bg-yellow-500" />
                  Generate only — not connected ({selectedDisconnected.length})
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {selectedDisconnected.map(formatLabel).join(", ")} — creatives will be generated
                  and saved, but cannot be published until the account is connected in Settings.
                </p>
              </div>
            )}
          </div>

          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => void runBatch()}>
              Generate {batchPlatforms.length}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>



      {/* Upload — HIDDEN. Kept in the tree (behind a feature flag) so the
          uploadInputRef, uploadToBucket, ACCEPT, replace-file input and the
          rest of the upload pipeline further down still compile and work;
          the operator asked to hide the Canva / external-export entry point
          from the day-to-day surface without removing the underlying code. */}
      {false && (
        <Card className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
          <div className="flex items-center gap-2">
            <Upload className="h-4 w-4 text-primary" />
            <div>
              <h2 className="text-sm font-semibold">Upload assets</h2>
              <p className="text-xs text-muted-foreground">
                Canva & external exports — Images: JPG, PNG, WebP · Videos: MP4, MOV (max 50 MB each).
              </p>
            </div>
          </div>
          <input
            ref={uploadInputRef}
            type="file"
            accept={ACCEPT}
            multiple
            className="hidden"
            onChange={(e) => void onUploadFiles(e.target.files)}
          />
          <Button
            variant="outline"
            className="shrink-0"
            disabled={uploading}
            onClick={() => uploadInputRef.current?.click()}
          >
            {uploading ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <Upload className="mr-2 h-4 w-4" />
            )}
            {uploading ? "Uploading…" : "Choose files"}
          </Button>
        </Card>
      )}

      {/* Publish targets — Blotato account reference. Actual publishing is
          platform-locked per creative using metadata.platform/account_key. */}
      {blotatoConfigured && (
        <Card className="p-0">
          <button
            type="button"
            onClick={() => setPublishTargetsOpen((v) => !v)}
            className="flex w-full items-center gap-2 px-4 py-3 text-left text-sm font-medium text-foreground transition-colors hover:bg-muted/30"
          >
            <ChevronDown className={`h-4 w-4 transition-transform ${publishTargetsOpen ? "rotate-180" : ""}`} />
            <span>Prasara</span>
          </button>
          {publishTargetsOpen && (
            <div className="border-t border-border p-4 sm:p-5">
              {(() => {
                /* One row per REAL destination. Facebook Pages / LinkedIn
                   Company Pages are subaccounts in Blotato and never appear in
                   the top-level account list, so we flatten them in here —
                   that's why "Facebook Business" / "LinkedIn Business" were
                   missing. Reference-only: publishing itself stays
                   platform-locked per creative. */
                const targetRows = blotatoAccounts.flatMap((a) => {
                  const matched = matchPlatformAccount(a);
                  const base = {
                    key: a.id,
                    platform: a.platform,
                    label: blotatoAccountLabel(a),
                    manualOnly: matched?.key === "facebook_personal",
                  };
                  const pages = (a.pages ?? []).map((p) => ({
                    key: `${a.id}:page:${p.id}`,
                    platform: a.platform,
                    label: `${a.platform === "facebook" ? "Facebook" : "LinkedIn"} Business (${p.name ?? "Page"})`,
                    manualOnly: false,
                  }));
                  return [base, ...pages];
                });
                const allSelected =
                  targetRows.length > 0 && targetRows.every((r) => selectedTargets.has(r.key));
                return (
              <div className="rounded-md border border-slate-200 bg-slate-50/60 p-3">
                <div className="mb-2 flex items-center justify-between">
                  <div className="text-xs font-semibold text-slate-800">
                    Publish targets{" "}
                    <span className="font-normal text-muted-foreground">
                      (reference only)
                    </span>
                  </div>
                  {targetRows.length > 0 && (
                    <button
                      type="button"
                      className="text-[11px] font-medium text-slate-600 underline hover:text-slate-900"
                      onClick={() =>
                        persistTargets(
                          allSelected ? new Set() : new Set(targetRows.map((r) => r.key)),
                        )
                      }
                    >
                      {allSelected ? "Clear all" : "Select all"}
                    </button>
                  )}
                </div>
                {targetRows.length === 0 ? (
                  <p className="text-[11px] text-muted-foreground">
                    No accounts returned from Blotato yet. Connect at least one social account inside the Blotato dashboard, then reload.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {targetRows.map((row) => {
                      const checked = selectedTargets.has(row.key);
                      return (
                        <label
                          key={row.key}
                          className={`flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] ${
                            checked
                              ? "border-blue-500 bg-blue-50 text-blue-900"
                              : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                          }`}
                          title={row.manualOnly ? "Facebook restricts auto-posting to personal profiles. Post manually." : undefined}
                        >
                          <input
                            type="checkbox"
                            className="h-3 w-3"
                            checked={checked}
                            onChange={() => toggleTarget(row.key)}
                          />
                          <span className="uppercase tracking-wide text-[10px] font-semibold text-slate-500">
                            {row.platform}
                          </span>
                          <span>{row.label}</span>
                          {row.manualOnly && (
                            <span className="ml-1 rounded-full border border-amber-300 bg-amber-50 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-amber-800">
                              Manual only
                            </span>
                          )}
                        </label>
                      );
                    })}
                  </div>
                )}
              </div>
                );
              })()}
            </div>

          )}
        </Card>
      )}

      {/* hidden replace input */}
      <input
        ref={replaceInputRef}
        type="file"
        accept={ACCEPT}
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void onReplaceFile(f);
        }}
      />


          </div>
        )}
      </Card>
      )}

      {/* Phase 1 redesign — top-level block: Campaign Managing.
          Wraps the existing Asset Library (approve / reject / publish /
          download / delete / regenerate, bulk toolbar, filters, "Needs
          attention" held section). Contents unchanged. */}
      {activeTab === "paripalana" && (
      <Card className="p-0">
        <button
          type="button"
          onClick={() => setManageBlockOpen((v) => !v)}
          className="flex w-full items-center gap-2 px-4 py-3 text-left text-sm font-semibold text-foreground transition-colors hover:bg-muted/30"
        >
          <ChevronDown className={`h-4 w-4 transition-transform ${manageBlockOpen ? "rotate-180" : ""}`} />
          <span>Paripalana</span>
        </button>
        {manageBlockOpen && (
          <div className="space-y-6 border-t border-border p-4 sm:p-5">

            {(() => {
              const renderManagingSection = (
                scopedApproved: AssetWithUrl[],
                scopedHeld: AssetWithUrl[],
                sectionKey: string,
              ) => {
                /* THE single batch accordion for this page: groups a scoped list
                   by campaign_group (a batch = one generation) and renders, in
                   one place, the batch title/date/counts, the batch-level
                   actions, the per-concept zip shortcuts and the batch's own
                   creative cards. Newest batch first, one open at a time, and
                   batches with no remaining rows never appear. */
                const renderBatchAccordion = (
                  rows: AssetWithUrl[],
                  renderCard: (a: AssetWithUrl) => React.ReactNode,
                  gridClass: string,
                  kind: string,
                  withActions = false,
                  // Batch-level toolbar for HELD batches (approve / regenerate /
                  // download / delete). Applies to every held batch regardless of
                  // origin, so repurposed batches behave like generated ones.
                  heldActions = false,

                ) => {
                  const map = new Map<
                    string,
                    { name: string; created_at: string; rows: AssetWithUrl[] }
                  >();
                  for (const a of rows) {
                    const cg = a.metadata?.campaign_group || "__ungrouped__";
                    let entry = map.get(cg);
                    if (!entry) {
                      entry = {
                        name:
                          a.metadata?.campaign_name ||
                          (cg === "__ungrouped__" ? "Ungrouped" : "Campaign"),
                        created_at: a.created_at,
                        rows: [],
                      };
                      map.set(cg, entry);
                    }
                    if (a.created_at > entry.created_at) entry.created_at = a.created_at;
                    entry.rows.push(a);
                  }
                  const groups = [...map.entries()].sort((x, y) =>
                    y[1].created_at.localeCompare(x[1].created_at),
                  );
                  const stateKey = `${sectionKey}:${kind}`;
                  const current =
                    stateKey in libBatchOpen ? libBatchOpen[stateKey] : (groups[0]?.[0] ?? null);
                  return (
                    <div className="space-y-2">
                      {groups.map(([cg, entry]) => {
                        const open = current === cg;
                        // Concept map for this batch — powers the per-concept
                        // zip chips and the whole-batch ZIP export.
                        const concepts = new Map<string, AssetWithUrl[]>();
                        for (const a of entry.rows) {
                          const name = a.metadata?.concept || "Concept";
                          const arr = concepts.get(name) ?? [];
                          arr.push(a);
                          concepts.set(name, arr);
                        }
                        const conceptList = [...concepts.entries()];
                        const notApproved = entry.rows.filter(
                          (a) => a.review_status !== "approved",
                        );
                        const approvedRows = entry.rows.filter(
                          (a) => a.review_status === "approved",
                        );
                        const publishReason = bulkPublishDisabledReason(approvedRows);
                        return (
                          <div key={cg} className="rounded-lg border border-border bg-background">
                            <div className="flex flex-wrap items-center justify-between gap-2 p-3">
                              <button
                                type="button"
                                onClick={() =>
                                  setLibBatchOpen((prev) => ({
                                    ...prev,
                                    [stateKey]: open ? null : cg,
                                  }))
                                }
                                className="flex flex-1 items-center gap-2 text-left"
                              >
                                {open ? (
                                  <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" />
                                ) : (
                                  <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                                )}
                                <div>
                                  <p className="text-sm font-medium">{entry.name}</p>
                                  <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                                    <CalendarDays className="h-3 w-3" />
                                    {batchLabel(entry.created_at)} · {conceptList.length} concept
                                    {conceptList.length === 1 ? "" : "s"} · {entry.rows.length}{" "}
                                    creative{entry.rows.length === 1 ? "" : "s"}
                                  </p>
                                </div>
                              </button>
                              {open && withActions && (
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    className="h-8 gap-1.5 border-emerald-300 text-xs text-emerald-700 hover:bg-emerald-50 hover:text-emerald-800"
                                    disabled={bulkBusy || zipping || notApproved.length === 0}
                                    onClick={() => runBulkReview(notApproved, "approved", "Approve")}
                                    title={
                                      notApproved.length === 0
                                        ? "Every creative in this batch is already approved"
                                        : `Approve the ${notApproved.length} not-yet-approved creative(s) in this batch`
                                    }
                                  >
                                    <ThumbsUp className="h-3.5 w-3.5" />
                                    Approve batch
                                    {notApproved.length > 0 ? ` (${notApproved.length})` : ""}
                                  </Button>
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    className="h-8 gap-1.5 text-xs"
                                    disabled={
                                      bulkBusy ||
                                      zipping ||
                                      publishBusy ||
                                      approvedRows.length === 0 ||
                                      !!publishReason
                                    }
                                    onClick={() =>
                                      askPublish(approvedRows, null, `Publish "${entry.name}" batch`)
                                    }
                                    title={
                                      publishReason ??
                                      `Publish every approved creative in "${entry.name}"`
                                    }
                                  >
                                    <Send className="h-3.5 w-3.5" />
                                    Publish batch ({approvedRows.length})
                                  </Button>
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    className="h-8 gap-1.5 text-xs"
                                    disabled={
                                      bulkBusy ||
                                      zipping ||
                                      publishBusy ||
                                      approvedRows.length === 0 ||
                                      !!publishReason
                                    }
                                    onClick={() => onOpenSchedule(approvedRows)}
                                    title={
                                      publishReason ??
                                      `Schedule every approved creative in "${entry.name}"`
                                    }
                                  >
                                    <CalendarClock className="h-3.5 w-3.5" />
                                    Schedule batch ({approvedRows.length})
                                  </Button>

                                  <Button
                                    size="sm"
                                    className="h-8 gap-1.5 text-xs"
                                    disabled={zipping}
                                    onClick={() =>
                                      void downloadCampaignZip(
                                        entry.name,
                                        concepts,
                                        entry.created_at,
                                      )
                                    }
                                    title="Download the whole batch as one organized ZIP (Excel posting guide + images + SUMMARY.md)"
                                  >
                                    {zipping ? (
                                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                    ) : (
                                      <PackageOpen className="h-3.5 w-3.5" />
                                    )}
                                    Download batch
                                  </Button>
                                </div>
                              )}
                              {open && heldActions && (
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <label className="flex cursor-pointer items-center gap-1.5 text-xs text-muted-foreground">
                                    <input
                                      type="checkbox"
                                      checked={entry.rows.every((a) => selectedIds.has(a.id))}
                                      onChange={() =>
                                        setSelectedIds((prev) => {
                                          const next = new Set(prev);
                                          const all = entry.rows.every((a) => next.has(a.id));
                                          for (const a of entry.rows) {
                                            if (all) next.delete(a.id);
                                            else next.add(a.id);
                                          }
                                          return next;
                                        })
                                      }
                                    />
                                    Select batch
                                  </label>
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    className="h-8 gap-1.5 border-emerald-300 text-xs text-emerald-700 hover:bg-emerald-50 hover:text-emerald-800"
                                    disabled={bulkBusy || zipping || regeneratingHeld || notApproved.length === 0}
                                    onClick={() => runBulkReview(notApproved, "approved", "Approve")}
                                    title={`Manually approve the ${notApproved.length} held creative(s) in this batch`}
                                  >
                                    <ThumbsUp className="h-3.5 w-3.5" />
                                    Approve batch
                                    {notApproved.length > 0 ? ` (${notApproved.length})` : ""}
                                  </Button>
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    className="h-8 gap-1.5 text-xs"
                                    disabled={CREATIVE_GENERATION_PAUSED || bulkBusy || zipping || regeneratingHeld}
                                    onClick={() => void regenerateHeldRows(entry.rows)}
                                    title={CREATIVE_GENERATION_PAUSED ? GENERATION_PAUSED_NOTE : "Regenerate every creative in this batch with the AI"}
                                  >
                                    {regeneratingHeld ? (
                                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                    ) : (
                                      <RefreshCw className="h-3.5 w-3.5" />
                                    )}
                                    Regenerate batch ({entry.rows.length})
                                  </Button>
                                  <Button
                                    size="sm"
                                    className="h-8 gap-1.5 text-xs"
                                    disabled={zipping}
                                    onClick={() =>
                                      void downloadZip(entry.rows, `credunique_held_${entry.name}`)
                                    }
                                    title="Download every creative in this batch as a zip"
                                  >
                                    {zipping ? (
                                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                    ) : (
                                      <PackageOpen className="h-3.5 w-3.5" />
                                    )}
                                    Download batch
                                  </Button>
                                  <Button
                                    variant="destructive"
                                    size="sm"
                                    className="h-8 gap-1.5 text-xs"
                                    disabled={bulkBusy || zipping || regeneratingHeld}
                                    onClick={() => void deleteHeldRows(entry.rows)}
                                    title="Delete every creative in this batch"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                    Delete batch
                                  </Button>
                                </div>
                              )}

                            </div>
                            {open && (
                              <>
                                {withActions && conceptList.length > 0 && (
                                  <div className="flex flex-wrap gap-1.5 border-t border-border p-3">
                                    {conceptList.map(([conceptName, conceptRows]) => (
                                      <Button
                                        key={conceptName}
                                        variant="outline"
                                        size="sm"
                                        className="h-7 gap-1.5 text-[11px]"
                                        disabled={zipping}
                                        onClick={() =>
                                          void downloadZip(
                                            conceptRows,
                                            `credunique_${entry.name}_${conceptName}`,
                                          )
                                        }
                                        title={`Download ${conceptRows.length} platform creatives for "${conceptName}"`}
                                      >
                                        <FolderDown className="h-3 w-3" />
                                        {conceptName} ({conceptRows.length})
                                      </Button>
                                    ))}
                                  </div>
                                )}
                                <div className={`${gridClass} border-t border-border p-3`}>
                                  {entry.rows.map((a) => renderCard(a))}
                                </div>
                              </>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  );
                };


                const scopedSelected = scopedApproved.filter((a) => selectedIds.has(a.id));
                const scopedSelectedHeld = scopedHeld.filter((a) => selectedIds.has(a.id));
                const scopedAllSelected =
                  scopedApproved.length > 0 && scopedSelected.length === scopedApproved.length;
                const scopedAllHeldSelected =
                  scopedHeld.length > 0 && scopedSelectedHeld.length === scopedHeld.length;
                const toggleScopedSelectAll = () =>
                  setSelectedIds((prev) => {
                    const next = new Set(prev);
                    if (scopedAllSelected) for (const a of scopedApproved) next.delete(a.id);
                    else for (const a of scopedApproved) next.add(a.id);
                    return next;
                  });
                const toggleScopedSelectAllHeld = () =>
                  setSelectedIds((prev) => {
                    const next = new Set(prev);
                    if (scopedAllHeldSelected) for (const a of scopedHeld) next.delete(a.id);
                    else for (const a of scopedHeld) next.add(a.id);
                    return next;
                  });
                const downloadScopedSelected = async () => {
                  if (scopedSelected.length === 0) { toast.error("Select at least one creative first."); return; }
                  await downloadZip(scopedSelected, "credunique_selected_creatives");
                };
                const deleteScopedSelected = async () => {
                  if (scopedSelected.length === 0) { toast.error("Select at least one creative first."); return; }
                  if (!confirm(`Delete ${scopedSelected.length} selected creative(s) permanently?`)) return;
                  setBulkBusy(true);
                  const t = toast.loading(`Deleting ${scopedSelected.length} creative(s)…`);
                  let ok = 0;
                  try {
                    for (const asset of scopedSelected) {
                      try { await deleteFn({ data: { asset_id: asset.id } }); ok += 1; } catch { /* keep going */ }
                    }
                    toast.success(`Deleted ${ok} creative${ok === 1 ? "" : "s"}`, { id: t });
                    clearSelection();
                    await loadAssets();
                  } catch { toast.error("Bulk delete failed", { id: t }); }
                  finally { setBulkBusy(false); }
                };
                const approveScopedSelected = () => runBulkReview(scopedSelected, "approved", "Approve");
                const rejectScopedSelected = () => runBulkReview(scopedSelected, "rejected", "Reject");
                const regenerateScopedSelected = () => runBulkRegenerate(scopedSelected);
                const publishScopedSelected = () => askPublish(scopedSelected, null, "Publish selected");
                const scheduleScopedSelected = () => onOpenSchedule(scopedSelected);
                const approveScopedAll = () => runBulkReview(scopedApproved, "approved", "Approve");
                const rejectScopedAll = () => runBulkReview(scopedApproved, "rejected", "Reject");
                const regenerateScopedAll = () => runBulkRegenerate(scopedApproved);
                const publishScopedAll = () => askPublish(scopedApproved, null, "Publish all shown");
                const scheduleScopedAllBulk = () => onOpenSchedule(scopedApproved);
                // Phase-C6 bulk equivalents of per-card Archive / Move to Library.
                // Metadata-only patches — the underlying image and its storage
                // row are preserved so both actions are fully reversible.
                const bulkPatchMetadata = async (
                  rows: AssetWithUrl[],
                  patch: Record<string, unknown>,
                  verb: string,
                ) => {
                  if (rows.length === 0) { toast.error("Select at least one creative first."); return; }
                  setBulkBusy(true);
                  const t = toast.loading(`${verb} ${rows.length} creative(s)…`);
                  let ok = 0;
                  try {
                    for (const asset of rows) {
                      try {
                        const nextMeta = { ...(asset.metadata ?? {}), ...patch };
                        const { error } = await supabase
                          .from("studio_assets")
                          .update({ metadata: nextMeta as never })
                          .eq("id", asset.id);
                        if (!error) ok += 1;
                      } catch { /* keep going */ }
                    }
                    toast.success(`${verb.replace(/ing$/, "ed")} ${ok} creative${ok === 1 ? "" : "s"}`, { id: t });
                    clearSelection();
                    await loadAssets();
                  } catch { toast.error(`Bulk ${verb.toLowerCase()} failed`, { id: t }); }
                  finally { setBulkBusy(false); }
                };
                const archiveScopedSelected = () => {
                  const ids = scopedSelected.map((a) => a.id);
                  logActivityBulk(ids, "archived");
                  return bulkPatchMetadata(scopedSelected, { archived: true }, "Archiving");
                };
                const archiveScopedAll = () => {
                  const ids = scopedApproved.map((a) => a.id);
                  logActivityBulk(ids, "archived");
                  return bulkPatchMetadata(scopedApproved, { archived: true }, "Archiving");
                };
                const downloadScopedSelectedHeld = async () => {
                  if (scopedSelectedHeld.length === 0) { toast.error("Select at least one creative first."); return; }
                  await downloadZip(scopedSelectedHeld, "credunique_held_creatives");
                };
                // Row-scoped bulk actions for held creatives. Kept generic so the
                // held BATCH toolbar and the held section toolbar share exactly
                // the same behaviour, regardless of how a creative was created
                // (fresh generation or Repurpose).
                const deleteHeldRows = async (rows: AssetWithUrl[]) => {
                  if (rows.length === 0) { toast.error("Select at least one creative first."); return; }
                  if (!confirm(`Permanently delete ${rows.length} held creative(s)? This cannot be undone.`)) return;
                  setBulkBusy(true);
                  const t = toast.loading(`Deleting ${rows.length} creative(s)…`);
                  let ok = 0;
                  try {
                    for (const asset of rows) {
                      try { await deleteFn({ data: { asset_id: asset.id } }); ok += 1; } catch { /* keep going */ }
                    }
                    toast.success(`Deleted ${ok} held creative${ok === 1 ? "" : "s"}`, { id: t });
                    clearSelection();
                    await loadAssets();
                  } catch { toast.error("Bulk delete failed", { id: t }); }
                  finally { setBulkBusy(false); }
                };
                const regenerateHeldRows = async (rows: AssetWithUrl[]) => {
                  if (CREATIVE_GENERATION_PAUSED) { generationPausedToast(); return; }
                  if (rows.length === 0) { toast.error("Select at least one creative first."); return; }
                  setRegeneratingHeld(true);
                  setBulkBusy(true);
                  const t = toast.loading(`Regenerating ${rows.length} creative(s)…`);
                  let ok = 0; let fail = 0;
                  try {
                    const CONCURRENCY = GENERATION_CONCURRENCY;
                    for (let i = 0; i < rows.length; i += CONCURRENCY) {
                      const batch = rows.slice(i, i + CONCURRENCY);
                      const results = await Promise.allSettled(batch.map((asset) => {
                        if (!asset.creative_type || !asset.prompt) return Promise.reject(new Error("Missing AI brief on asset; skipped."));
                        return genFn({ data: regeneratePayload(asset) });
                      }));
                      for (const r of results) { if (r.status === "fulfilled") ok += 1; else fail += 1; }
                    }
                    if (fail === 0) toast.success(`Regenerated ${ok} creative${ok === 1 ? "" : "s"}`, { id: t });
                    else toast.error(`Regenerated ${ok}, failed ${fail} of ${rows.length}`, { id: t });
                    clearSelection();
                    await loadAssets();
                  } catch (e) { toast.error(errorMessage(e), { id: t }); }
                  finally { setBulkBusy(false); setRegeneratingHeld(false); }
                };
                const deleteScopedSelectedHeld = () => deleteHeldRows(scopedSelectedHeld);
                const regenerateScopedSelectedHeld = () => regenerateHeldRows(scopedSelectedHeld);

                return (
                  <>
      {/* Asset library */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold">Asset library</h2>
        <div className="flex flex-wrap items-center justify-end gap-2">
          {activePostId && (
            <label className="flex cursor-pointer items-center gap-1.5 text-xs text-muted-foreground">
              <input
                type="checkbox"
                checked={onlyThisPackage}
                onChange={(e) => setOnlyThisPackage(e.target.checked)}
              />
              Only this package
            </label>
          )}
          {scopedApproved.length > 0 && (
            <label className="flex cursor-pointer items-center gap-1.5 text-xs text-muted-foreground">
              <input
                type="checkbox"
                checked={scopedAllSelected}
                onChange={toggleScopedSelectAll}
              />
              Select all{filtersActive ? " shown" : ""}
            </label>
          )}
          {scopedSelected.length > 0 && (
            <>
              <Button
                variant="default"
                size="sm"
                className="h-8 gap-1.5 text-xs"
                disabled={zipping || bulkBusy}
                onClick={() => void downloadScopedSelected()}
                title="Download the selected creatives as a zip"
              >
                {zipping ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Download className="h-3.5 w-3.5" />
                )}
                Download selected ({scopedSelected.length})
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="h-8 gap-1.5 border-emerald-300 text-xs text-emerald-700 hover:bg-emerald-50 hover:text-emerald-800"
                disabled={bulkBusy || zipping}
                onClick={() => void approveScopedSelected()}
                title="Mark the selected creatives as human-approved"
              >
                <ThumbsUp className="h-3.5 w-3.5" />
                Approve selected ({scopedSelected.length})
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="h-8 gap-1.5 border-amber-300 text-xs text-amber-700 hover:bg-amber-50 hover:text-amber-800"
                disabled={bulkBusy || zipping}
                onClick={() => void rejectScopedSelected()}
                title="Mark the selected creatives as rejected"
              >
                <ThumbsDown className="h-3.5 w-3.5" />
                Reject selected ({scopedSelected.length})
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="h-8 gap-1.5 text-xs"
                disabled={CREATIVE_GENERATION_PAUSED || bulkBusy || zipping || regeneratingBulk}
                onClick={() => void regenerateScopedSelected()}
                title={CREATIVE_GENERATION_PAUSED ? GENERATION_PAUSED_NOTE : "Regenerate the selected AI creatives"}
              >
                {regeneratingBulk ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <RefreshCw className="h-3.5 w-3.5" />
                )}
                Regenerate selected ({scopedSelected.length})
              </Button>
              <Button
                variant="ghost"
                size="sm"
                className="h-8 gap-1.5 text-xs text-destructive hover:text-destructive"
                disabled={bulkBusy || zipping}
                onClick={() => void deleteScopedSelected()}
                title="Delete the selected creatives"
              >
                {bulkBusy && !regeneratingBulk ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Trash2 className="h-3.5 w-3.5" />
                )}
                Delete selected ({scopedSelected.length})
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="h-8 gap-1.5 text-xs"
                disabled={bulkBusy || zipping || publishBusy || !!bulkPublishDisabledReason(scopedSelected)}
                onClick={() => publishScopedSelected()}
                title={bulkPublishDisabledReason(scopedSelected) ?? "Publish the selected creatives via Blotato"}
              >
                <Send className="h-3.5 w-3.5" />
                Publish selected ({scopedSelected.length})
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="h-8 gap-1.5 text-xs"
                disabled={bulkBusy || zipping || publishBusy || !!bulkPublishDisabledReason(scopedSelected)}
                onClick={() => scheduleScopedSelected()}
                title={bulkPublishDisabledReason(scopedSelected) ?? "Schedule the selected creatives via Blotato"}
              >
                <CalendarClock className="h-3.5 w-3.5" />
                Schedule selected ({scopedSelected.length})
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="h-8 gap-1.5 text-xs"
                disabled={bulkBusy || zipping}
                onClick={() => void archiveScopedSelected()}
                title="Archive the selected creatives (soft-hide; still visible in Media Library)"
              >
                <ArchiveIcon className="h-3.5 w-3.5" />
                Archive selected ({scopedSelected.length})
              </Button>
            </>
          )}
          {scopedApproved.length > 0 && (
            <>
              <Button
                variant="outline"
                size="sm"
                className="h-8 gap-1.5 text-xs"
                disabled={zipping}
                onClick={() =>
                  void downloadZip(
                    scopedApproved,
                    onlyThisPackage && activePostId
                      ? `credunique_${postTitle(activePostId) ?? "package"}_creatives`
                      : "credunique_creatives",
                  )
                }
                title="Download all shown creatives as a zip"
              >
                {zipping ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <FolderDown className="h-3.5 w-3.5" />
                )}
                Download all ({scopedApproved.length})
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="h-8 gap-1.5 border-emerald-300 text-xs text-emerald-700 hover:bg-emerald-50 hover:text-emerald-800"
                disabled={bulkBusy || zipping}
                onClick={() => {
                  if (
                    confirm(
                      `Approve all ${scopedApproved.length} creative(s) currently shown?`,
                    )
                  )
                    void approveScopedAll();
                }}
                title="Mark every creative in the filtered set as human-approved"
              >
                <ThumbsUp className="h-3.5 w-3.5" />
                Approve all ({scopedApproved.length})
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="h-8 gap-1.5 border-amber-300 text-xs text-amber-700 hover:bg-amber-50 hover:text-amber-800"
                disabled={bulkBusy || zipping}
                onClick={() => {
                  if (
                    confirm(
                      `Reject all ${scopedApproved.length} creative(s) currently shown?`,
                    )
                  )
                    void rejectScopedAll();
                }}
                title="Mark every creative in the filtered set as rejected"
              >
                <ThumbsDown className="h-3.5 w-3.5" />
                Reject all ({scopedApproved.length})
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="h-8 gap-1.5 text-xs"
                disabled={CREATIVE_GENERATION_PAUSED || bulkBusy || zipping || regeneratingBulk}
                onClick={() => {
                  if (
                    confirm(
                      `Regenerate every AI creative in the ${scopedApproved.length} shown? This will call the image generator for each one.`,
                    )
                  )
                    void regenerateScopedAll();
                }}
                title={CREATIVE_GENERATION_PAUSED ? GENERATION_PAUSED_NOTE : "Regenerate every AI creative in the filtered set"}
              >
                {regeneratingBulk ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <RefreshCw className="h-3.5 w-3.5" />
                )}
                Regenerate all
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="h-8 gap-1.5 text-xs"
                disabled={bulkBusy || zipping || publishBusy || !!bulkPublishDisabledReason(scopedApproved)}
                onClick={() => publishScopedAll()}
                title={bulkPublishDisabledReason(scopedApproved) ?? "Publish every approved creative in the filtered set"}
              >
                <Send className="h-3.5 w-3.5" />
                Publish all
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="h-8 gap-1.5 text-xs"
                disabled={bulkBusy || zipping || publishBusy || !!bulkPublishDisabledReason(scopedApproved)}
                onClick={() => scheduleScopedAllBulk()}
                title={bulkPublishDisabledReason(scopedApproved) ?? "Schedule every approved creative in the filtered set"}
              >
                <CalendarClock className="h-3.5 w-3.5" />
                Schedule all
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="h-8 gap-1.5 text-xs"
                disabled={bulkBusy || zipping}
                onClick={() => {
                  if (
                    confirm(
                      `Archive all ${scopedApproved.length} creative(s) currently shown? They will be hidden from the main library but still visible in Media Library. Reversible.`,
                    )
                  )
                    void archiveScopedAll();
                }}
                title="Archive every creative in the filtered set (soft-hide)"
              >
                <ArchiveIcon className="h-3.5 w-3.5" />
                Archive all ({scopedApproved.length})
              </Button>
            </>
          )}
          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => void loadAssets()}>
            <RefreshCw className="h-3.5 w-3.5" />
          </Button>

        </div>
      </div>

      {/* Library filters — bulk select/download/delete act on what's shown */}
      <div id="studio-library" aria-hidden className="h-0" />
      {!loading && scopedApproved.length > 0 && (
        <div className="mb-3 flex flex-wrap items-center gap-2 rounded-lg border border-border bg-muted/20 p-2">
          <span className="text-[11px] font-medium text-muted-foreground">Filter:</span>
          {campaignNames.length > 0 && (
            <Select value={campaignFilter} onValueChange={setCampaignFilter}>
              <SelectTrigger className="h-8 w-auto min-w-[9rem] text-xs">
                <SelectValue placeholder="All campaigns" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All campaigns</SelectItem>
                {campaignNames.map((n) => (
                  <SelectItem key={n} value={n}>
                    {n}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          {batchDates.length > 1 && (
            <Select value={dateFilter} onValueChange={setDateFilter}>
              <SelectTrigger className="h-8 w-auto min-w-[8rem] text-xs">
                <SelectValue placeholder="All dates" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All dates</SelectItem>
                {batchDates.map((d) => (
                  <SelectItem key={d} value={d}>
                    {d}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          <span className="text-[11px] text-muted-foreground">
            {scopedApproved.length} shown
          </span>
          {filtersActive && (
            <Button
              variant="ghost"
              size="sm"
              className="h-7 text-[11px]"
              onClick={() => {
                setCampaignFilter("all");
                setDateFilter("all");
              }}
            >
              Clear
            </Button>
          )}
        </div>
      )}



      {!loading && scopedHeld.length > 0 && (
        <Card id="studio-needs-attention" className="mb-4 border-red-200 bg-red-50/40 p-3">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <AlertTriangle className="h-4 w-4 text-red-600" />
              <p className="text-sm font-semibold text-red-700">
                Needs attention — held or unreviewed ({scopedHeld.length})
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <label className="flex cursor-pointer items-center gap-1.5 text-xs text-muted-foreground">
                <input
                  type="checkbox"
                  checked={scopedAllHeldSelected}
                  onChange={toggleScopedSelectAllHeld}
                />
                Select all
              </label>
              {scopedSelectedHeld.length > 0 && (
                <>
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-8 gap-1.5 text-xs"
                    disabled={zipping || bulkBusy || regeneratingHeld}
                    onClick={() => void downloadScopedSelectedHeld()}
                    title="Download the selected held creatives as a zip"
                  >
                    {zipping ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Download className="h-3.5 w-3.5" />
                    )}
                    Download selected ({scopedSelectedHeld.length})
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-8 gap-1.5 text-xs"
                    disabled={CREATIVE_GENERATION_PAUSED || bulkBusy || zipping || regeneratingHeld}
                    onClick={() => void regenerateScopedSelectedHeld()}
                    title={CREATIVE_GENERATION_PAUSED ? GENERATION_PAUSED_NOTE : "Regenerate the selected held creatives with the AI"}
                  >
                    {regeneratingHeld ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <RefreshCw className="h-3.5 w-3.5" />
                    )}
                    Regenerate selected ({scopedSelectedHeld.length})
                  </Button>
                  <Button
                    variant="destructive"
                    size="sm"
                    className="h-8 gap-1.5 text-xs"
                    disabled={bulkBusy || zipping || regeneratingHeld}
                    onClick={() => void deleteScopedSelectedHeld()}
                    title="Delete the selected held creatives"
                  >
                    {bulkBusy && !regeneratingHeld ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Trash2 className="h-3.5 w-3.5" />
                    )}
                    Delete selected ({scopedSelectedHeld.length})
                  </Button>

                </>
              )}
            </div>
          </div>
          <p className="mb-3 text-xs text-muted-foreground">
            These creatives either did not pass the Director's quality gate after retries, or the
            Director review could not run — so they are kept out of the Library. Review the report
            and regenerate, or bulk-select and delete stale ones (e.g. old creatives rejected under
            an outdated compliance rule).
          </p>


          {(() => {
          const renderHeldCard = (asset: AssetWithUrl) => {

              const busy = busyId === asset.id;
              const checked = selectedIds.has(asset.id);
              return (
                <Card
                  key={asset.id}
                  className={`flex flex-col overflow-hidden ${checked ? "ring-2 ring-primary" : ""}`}
                >
                  <div className="relative flex aspect-square items-center justify-center bg-muted">
                    <label
                      className="absolute left-2 top-2 z-10 flex h-6 w-6 cursor-pointer items-center justify-center rounded bg-background/80 shadow-sm"
                      title="Select this creative"
                    >
                      <input
                        type="checkbox"
                        className="h-4 w-4 cursor-pointer"
                        checked={checked}
                        onChange={() => toggleSelect(asset.id)}
                      />
                    </label>

                    {asset.url ? (
                      <img
                        src={asset.url}
                        alt={asset.title ?? "held creative"}
                        className="h-full w-full object-contain opacity-90"
                      />
                    ) : (
                      <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
                    )}
                    {busy && (
                      <div className="absolute inset-0 flex items-center justify-center bg-background/60">
                        <Loader2 className="h-6 w-6 animate-spin text-primary" />
                      </div>
                    )}
                  </div>
                  <div className="flex flex-1 flex-col gap-2 p-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge variant="outline" className="gap-1">
                        <ImageIcon className="h-3 w-3" />
                        {destinationLabel(asset, asset.creative_type ? TYPE_LABEL[asset.creative_type] : (!assetHasContent(asset) ? "Clean render" : "Image"))}
                      </Badge>
                      <ReviewBadge status={asset.review_status ?? "pending"} />
                      <PublishBadge status={asset.publish_status} scheduledAt={asset.scheduled_at} publishedAt={asset.published_at} error={asset.publish_error} checkedAt={asset.publish_checked_at} publicUrl={asset.publish_public_url} />
                      {asset.created_at && (
                        <span className="text-[10px] text-muted-foreground" title={new Date(asset.created_at).toLocaleString()}>
                          Generated {batchLabel(asset.created_at)}
                        </span>
                      )}
                    </div>
                    <p className="line-clamp-2 text-xs text-muted-foreground">
                      {asset.prompt ?? asset.title ?? "Untitled"}
                    </p>
                    <DirectorApprovalPanel
                      score={asset.director_score}
                      status={asset.director_status}
                      report={asset.director_report}
                    />
                    <div className="mt-auto flex flex-wrap gap-1.5 pt-1">
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-8 gap-1 border-emerald-300 px-2 text-xs text-emerald-700 hover:bg-emerald-50 hover:text-emerald-800"
                        disabled={busy}
                        onClick={() => void onReview(asset, "approved")}
                        title="Mark as human-approved"
                      >
                        <ThumbsUp className="h-3.5 w-3.5" />
                        Approve
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-8 gap-1 border-amber-300 px-2 text-xs text-amber-700 hover:bg-amber-50 hover:text-amber-800"
                        disabled={busy}
                        onClick={() => void onReview(asset, "rejected")}
                        title="Mark as rejected"
                      >
                        <ThumbsDown className="h-3.5 w-3.5" />
                        Reject
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-8 gap-1 border-indigo-300 px-2 text-xs text-indigo-700 hover:bg-indigo-50 hover:text-indigo-800"
                        disabled={busy || manualApproveBusy}
                        onClick={() => openManualApprove(asset)}
                        title="Override the Director hold and move this creative into the Library — requires a written reason."
                      >
                        <ShieldCheck className="h-3.5 w-3.5" />
                        Manual approve
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-8 gap-1 px-2 text-xs"
                        disabled={busy || publishBusy || !!publishDisabledReason(asset)}
                        onClick={() => onPublishNow(asset)}
                        title={publishDisabledReason(asset) ?? "Publish now via Blotato"}
                      >
                        <Send className="h-3.5 w-3.5" />
                        Publish
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-8 gap-1 px-2 text-xs"
                        disabled={busy || publishBusy || !!publishDisabledReason(asset)}
                        onClick={() => onOpenSchedule([asset])}
                        title={publishDisabledReason(asset) ?? "Schedule via Blotato"}
                      >
                        <CalendarClock className="h-3.5 w-3.5" />
                        Schedule
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-8 px-2 text-xs"
                        disabled={CREATIVE_GENERATION_PAUSED || busy}
                        title={CREATIVE_GENERATION_PAUSED ? GENERATION_PAUSED_NOTE : undefined}
                        onClick={() => void onRegenerate(asset)}
                      >
                        <RefreshCw className="mr-1 h-3.5 w-3.5" />
                        Regenerate
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-8 px-2 text-xs"
                        disabled={busy || !asset.url}
                        onClick={() => void onDownload(asset)}
                      >
                        <Download className="mr-1 h-3.5 w-3.5" />
                        Download
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-8 px-2 text-xs"
                        disabled={busy || !asset.url}
                        onClick={() => void onShare(asset)}
                        title="Share via your device's share sheet (WhatsApp, Status, …)"
                      >
                        <Share2 className="mr-1 h-3.5 w-3.5" />
                        Share
                      </Button>

                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-8 px-2 text-xs text-destructive hover:text-destructive"
                        disabled={busy}
                        onClick={() => void onDelete(asset)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                </Card>
              );
          };
          return renderBatchAccordion(
            scopedHeld,
            renderHeldCard,
            "grid gap-3 sm:grid-cols-2 xl:grid-cols-3",
            "held",
            false,
            true,

          );
          })()}

        </Card>
      )}

      {loading ? (
        <div className="flex items-center justify-center py-16">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : scopedApproved.length === 0 ? (
        <Card className="flex flex-col items-center justify-center gap-2 py-16 text-center">
          <ImageIcon className="h-8 w-8 text-muted-foreground" />
          <p className="text-sm font-medium">No approved creatives yet</p>
          <p className="max-w-sm text-sm text-muted-foreground">
            Generate an on-brand creative — AI creatives appear here once the Director
            approves them.
          </p>
        </Card>
      ) : (
        <>
          {lastRunGroup && thisRunAssets.length > 0 && (
            <div className="mb-4 rounded-lg border-2 border-primary/60 bg-primary/10 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                  <Sparkles className="h-3.5 w-3.5 text-primary" />
                  This run — {thisRunAssets.length} new creative{thisRunAssets.length === 1 ? "" : "s"} from your latest generation
                </p>
                <button
                  type="button"
                  onClick={() => setLastRunGroup(null)}
                  className="rounded-md border border-input bg-background px-2 py-1 text-[11px] font-medium text-muted-foreground hover:bg-muted"
                  title="Dismiss the This-run highlight"
                >
                  Dismiss
                </button>
              </div>
              <p className="mt-1 text-[11px] text-muted-foreground">
                These are the only assets from this generation — older results below belong to earlier runs.
              </p>
            </div>
          )}
          {orphanVariantGroups.length > 0 && (
            <div className="mb-4 space-y-2 rounded-lg border border-dashed border-border bg-muted/30 p-3">
              <p className="text-xs font-medium text-muted-foreground">
                Concept packs — download every platform size in one zip
              </p>
              <div className="flex flex-wrap gap-2">
                {orphanVariantGroups.map(([gid, rows]) => {
                  const label = postTitle(rows[0].post_id) ?? rows[0].prompt ?? "Concept";
                  const short = label.length > 28 ? `${label.slice(0, 28)}…` : label;
                  return (
                    <Button
                      key={gid}
                      variant="outline"
                      size="sm"
                      className="h-8 gap-1.5 text-xs"
                      disabled={zipping}
                      onClick={() =>
                        void downloadZip(rows, `credunique_${label}_creatives`)
                      }
                      title={`Download ${rows.length} platform variants of "${label}"`}
                    >
                      <FolderDown className="h-3.5 w-3.5" />
                      {short} ({rows.length})
                    </Button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Mobile-only backdrop for the expanded card overlay. */}
          {expandedCardId && (
            <div
              className="fixed inset-0 z-40 bg-black/60 sm:hidden"
              onClick={() => setExpandedCardId(null)}
              aria-hidden
            />
          )}

          {(() => {
          const renderApprovedCard = (asset: AssetWithUrl) => {

            const isVideo = asset.asset_type === "video";
            const busy = busyId === asset.id;
            const checked = selectedIds.has(asset.id);
            /* On phones cards stay compact (thumbnail + label) until tapped;
               tapping expands the same card into a full-screen overlay. On
               sm+ everything renders as before. */
            const expanded = expandedCardId === asset.id;
            return (
              <Card
                key={asset.id}
                className={`flex flex-col overflow-hidden ${checked ? "ring-2 ring-primary" : ""} ${
                  expanded
                    ? "max-sm:fixed max-sm:inset-3 max-sm:z-50 max-sm:overflow-y-auto max-sm:shadow-2xl"
                    : ""
                }`}
              >
                <div
                  className={`relative flex items-center justify-center bg-muted ${
                    expanded ? "aspect-square" : "aspect-square max-sm:aspect-[16/9]"
                  }`}
                >

                  <label
                    className="absolute left-2 top-2 z-10 flex h-6 w-6 cursor-pointer items-center justify-center rounded bg-background/80 shadow-sm"
                    title="Select this creative"
                  >
                    <input
                      type="checkbox"
                      className="h-4 w-4 cursor-pointer"
                      checked={checked}
                      onChange={() => toggleSelect(asset.id)}
                    />
                  </label>
                  {/* Tap-based activity popover — works on touch AND mouse.
                      Replaces the previous HoverCard which was invisible on
                      mobile. Prefetches on open so the log lazy-loads once. */}
                  <Popover
                    open={activityPopoverFor === asset.id}
                    onOpenChange={(open) => {
                      if (open) {
                        prefetchHistory(asset.id);
                        setActivityPopoverFor(asset.id);
                      } else if (activityPopoverFor === asset.id) {
                        setActivityPopoverFor(null);
                      }
                    }}
                  >
                    <PopoverTrigger asChild>
                      <button
                        type="button"
                        className="absolute right-2 top-2 z-10 flex h-7 w-7 items-center justify-center rounded bg-background/80 text-muted-foreground shadow-sm hover:text-foreground"
                        aria-label="Show activity history"
                        title="Show activity history"
                      >
                        <HistoryIcon className="h-4 w-4" />
                      </button>
                    </PopoverTrigger>
                    <PopoverContent
                      side="top"
                      align="end"
                      className={
                        Array.isArray(historyByAsset[asset.id]) &&
                        (historyByAsset[asset.id] as AssetActivityEntry[]).length > 3
                          ? "w-96 p-4"
                          : "w-72 p-3"
                      }
                    >
                      <AssetActivityHover entries={historyByAsset[asset.id]} />
                    </PopoverContent>
                  </Popover>
                  {asset.url ? (
                    isVideo ? (
                      <video src={asset.url} controls className="h-full w-full object-contain" />
                    ) : (
                      <img
                        src={asset.url}
                        alt={asset.title ?? "creative"}
                        className="h-full w-full object-contain"
                      />
                    )
                  ) : (
                    <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
                  )}
                  {busy && (
                    <div className="absolute inset-0 flex items-center justify-center bg-background/60">
                      <Loader2 className="h-6 w-6 animate-spin text-primary" />
                    </div>
                  )}
                  {expanded && (
                    <button
                      type="button"
                      className="absolute bottom-2 right-2 z-10 flex h-8 items-center gap-1 rounded-full bg-background/90 px-3 text-xs font-medium shadow-sm sm:hidden"
                      onClick={() => setExpandedCardId(null)}
                    >
                      <XIcon className="h-3.5 w-3.5" /> Close
                    </button>
                  )}
                </div>

                {/* Compact mobile summary — tap to open the full detail view. */}
                {!expanded && (
                  <button
                    type="button"
                    className="flex items-center justify-between gap-2 border-t border-border px-3 py-2 text-left sm:hidden"
                    onClick={() => setExpandedCardId(asset.id)}
                  >
                    <span className="min-w-0 truncate text-xs font-medium text-foreground">
                      {destinationLabel(asset, asset.creative_type ? TYPE_LABEL[asset.creative_type] : (isVideo ? "Video" : "Image"))}
                    </span>
                    <Maximize2 className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                  </button>
                )}

                <div className={`flex-1 flex-col gap-2 p-3 ${expanded ? "flex" : "hidden sm:flex"}`}>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge variant="outline" className="gap-1">
                      {isVideo ? <Film className="h-3 w-3" /> : <ImageIcon className="h-3 w-3" />}
                      {destinationLabel(asset, asset.creative_type ? TYPE_LABEL[asset.creative_type] : (!assetHasContent(asset) && !isVideo ? "Clean render" : isVideo ? "Video" : "Image"))}
                    </Badge>
                    <Badge variant={asset.source === "ai" ? "secondary" : "outline"} className="text-[10px]">
                      {asset.source === "ai" ? "AI" : "Upload"}
                    </Badge>
                    <ReviewBadge status={asset.review_status ?? "pending"} />
                    <PublishBadge status={asset.publish_status} scheduledAt={asset.scheduled_at} publishedAt={asset.published_at} error={asset.publish_error} checkedAt={asset.publish_checked_at} publicUrl={asset.publish_public_url} />
                    {galleryIds.has(asset.id) && (
                      <Badge variant="secondary" className="gap-1 text-[10px]">
                        <Images className="h-3 w-3" /> In Website Gallery
                      </Badge>
                    )}
                    {asset.metadata?.manual_approval && (
                      <Badge
                        variant="outline"
                        className="gap-1 border-indigo-300 text-[10px] text-indigo-700"
                        title={
                          `Manually approved on ${new Date(asset.metadata.manual_approval.at).toLocaleString()}` +
                          ` — bypassed the Director hold (was: ${asset.metadata.manual_approval.prior_status ?? "unknown"}).\n` +
                          `Reason: ${asset.metadata.manual_approval.reason}`
                        }
                      >
                        <ShieldCheck className="h-3 w-3" /> Manually approved
                      </Badge>
                    )}
                    {asset.created_at && (
                      <span className="text-[10px] text-muted-foreground" title={new Date(asset.created_at).toLocaleString()}>
                        Generated {batchLabel(asset.created_at)}
                      </span>
                    )}
                    {asset.size_bytes ? (
                      <span className="text-[10px] text-muted-foreground">
                        {prettyBytes(asset.size_bytes)}
                      </span>
                    ) : null}
                  </div>

                  {latestByAsset[asset.id] && (
                    <p
                      className="text-[11px] text-muted-foreground"
                      title={new Date(latestByAsset[asset.id]!.created_at).toLocaleString()}
                    >
                      <span className="font-medium text-foreground">Last:</span>{" "}
                      {ACTIVITY_LABELS[latestByAsset[asset.id]!.action] ?? latestByAsset[asset.id]!.action}
                      {" · "}
                      {new Date(latestByAsset[asset.id]!.created_at).toLocaleString(undefined, {
                        dateStyle: "medium",
                        timeStyle: "short",
                      })}
                    </p>
                  )}


                  <p className="line-clamp-2 text-xs text-muted-foreground">
                    {asset.prompt ?? asset.original_name ?? asset.title ?? "Untitled"}
                  </p>

                  {asset.source === "ai" && (
                    <DirectorApprovalPanel
                      score={asset.director_score}
                      status={asset.director_status}
                      report={asset.director_report}
                    />
                  )}

                  {asset.metadata?.publishing_package && (
                    <PublishingPackagePanel pkg={asset.metadata.publishing_package} />
                  )}





                  {/* Legacy "Link to draft" campaign selector removed —
                      creative-to-draft linking is no longer part of the
                      Creative Studio workflow. */}


                  <div className="mt-auto flex flex-wrap gap-1.5 pt-1">
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-8 gap-1 border-emerald-300 px-2 text-xs text-emerald-700 hover:bg-emerald-50 hover:text-emerald-800"
                      disabled={busy}
                      onClick={() => void onReview(asset, "approved")}
                      title="Mark as human-approved"
                    >
                      <ThumbsUp className="h-3.5 w-3.5" />
                      Approve
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-8 gap-1 border-amber-300 px-2 text-xs text-amber-700 hover:bg-amber-50 hover:text-amber-800"
                      disabled={busy}
                      onClick={() => void onReview(asset, "rejected")}
                      title="Mark as rejected"
                    >
                      <ThumbsDown className="h-3.5 w-3.5" />
                      Reject
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-8 gap-1 px-2 text-xs"
                      disabled={busy || publishBusy || !!publishDisabledReason(asset)}
                      onClick={() => onPublishNow(asset)}
                      title={publishDisabledReason(asset) ?? "Publish now via Blotato"}
                    >
                      <Send className="h-3.5 w-3.5" />
                      Publish
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-8 gap-1 px-2 text-xs"
                      disabled={busy || publishBusy || !!publishDisabledReason(asset)}
                      onClick={() => onOpenSchedule([asset])}
                      title={publishDisabledReason(asset) ?? "Schedule via Blotato"}
                    >
                      <CalendarClock className="h-3.5 w-3.5" />
                      Schedule
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-8 px-2 text-xs"
                      onClick={() => void onDownload(asset)}
                      disabled={!asset.url}
                    >
                      <Download className="mr-1 h-3.5 w-3.5" />
                      Download
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-8 px-2 text-xs"
                      onClick={() => void onShare(asset)}
                      disabled={!asset.url}
                      title="Share via your device's share sheet (WhatsApp, Status, …)"
                    >
                      <Share2 className="mr-1 h-3.5 w-3.5" />
                      Share
                    </Button>

                    <Button
                      variant="outline"
                      size="sm"
                      className="h-8 px-2 text-xs"
                      disabled={busy}
                      onClick={() => {
                        replaceTarget.current = asset;
                        replaceInputRef.current?.click();
                      }}
                    >
                      <ReplaceIcon className="mr-1 h-3.5 w-3.5" />
                      Replace
                    </Button>
                    {asset.source === "ai" && (
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-8 px-2 text-xs"
                        disabled={CREATIVE_GENERATION_PAUSED || busy}
                        title={CREATIVE_GENERATION_PAUSED ? GENERATION_PAUSED_NOTE : undefined}
                        onClick={() => void onRegenerate(asset)}
                      >
                        <RefreshCw className="mr-1 h-3.5 w-3.5" />
                        Regenerate
                      </Button>
                    )}
                    {isGalleryEligible(asset) && !galleryIds.has(asset.id) && (
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-8 gap-1 border-primary/30 px-2 text-xs text-primary hover:bg-primary/5"
                        disabled={busy || galleryBusyId === asset.id}
                        onClick={() => void onAddToGallery(asset)}
                        title="Feature this clean creative in the public website gallery (max 10)"
                      >
                        <ImagePlus className="h-3.5 w-3.5" />
                        Add to Website Gallery
                      </Button>
                    )}
                    {isGalleryEligible(asset) && (
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-8 gap-1 border-accent/30 px-2 text-xs text-accent hover:bg-accent/5"
                            disabled={busy || landingHeroBusyKey?.startsWith(`${asset.id}:`)}
                            title="Set this clean creative as the hero image for a landing page (replaces the current one)"
                          >
                            <MapPin className="h-3.5 w-3.5" />
                            Set as Landing Page Hero
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-56">
                          <DropdownMenuLabel className="text-xs">
                            Replace hero on…
                          </DropdownMenuLabel>
                          <DropdownMenuSeparator />
                          {Object.values(LP_OFFERS).map((offer) => (
                            <DropdownMenuItem
                              key={offer.slug}
                              onSelect={() => void onSetAsLandingHero(asset, offer.slug)}
                              className="text-xs"
                            >
                              /lp/{offer.slug}
                            </DropdownMenuItem>
                          ))}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    )}
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-8 gap-1 px-2 text-xs"
                      onClick={() => toggleHistory(asset.id)}
                      title="Show activity history for this creative"
                    >
                      <HistoryIcon className="h-3.5 w-3.5" />
                      History
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-8 px-2 text-xs text-destructive hover:text-destructive"
                      disabled={busy}
                      onClick={() => void onDelete(asset)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                  {historyOpen.has(asset.id) && (
                    <AssetHistoryPanel entries={historyByAsset[asset.id]} />
                  )}
                </div>
              </Card>
            );
          };
          return renderBatchAccordion(
            scopedApproved,
            renderApprovedCard,
            "grid gap-4 sm:grid-cols-2 xl:grid-cols-3",
            "approved",
            true,

          );
          })()}

        </>
      )}
                  </>
                );
              };
              return (
                <div className="space-y-4">
                  <div className="rounded-lg border border-border bg-background">
                    <button
                      type="button"
                      onClick={() => setWithBlockOpen((v) => !v)}
                      className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs font-semibold text-foreground transition-colors hover:bg-muted/30"
                    >
                      <ChevronDown className={`h-4 w-4 transition-transform ${withBlockOpen ? "rotate-180" : ""}`} />
                      <span>With Content</span>
                      <span className="text-[11px] font-normal text-muted-foreground">
                        Headline, CTA and address baked in — {withApproved.length} approved{withHeld.length ? ` · ${withHeld.length} held` : ""}
                      </span>
                    </button>
                    {withBlockOpen && (
                      <div className="space-y-6 border-t border-border p-3 sm:p-4">
                        {renderManagingSection(withApproved, withHeld, "with")}
                      </div>
                    )}
                  </div>
                  <div className="rounded-lg border border-border bg-background">
                    <button
                      type="button"
                      onClick={() => setWithoutBlockOpen((v) => !v)}
                      className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs font-semibold text-foreground transition-colors hover:bg-muted/30"
                    >
                      <ChevronDown className={`h-4 w-4 transition-transform ${withoutBlockOpen ? "rotate-180" : ""}`} />
                      <span>Website &amp; landing renders (no text)</span>
                      <span className="text-[11px] font-normal text-muted-foreground">
                        Clean photo + logo only — used for homepage gallery and landing pages, not social posts — {withoutApproved.length} approved{withoutHeld.length ? ` · ${withoutHeld.length} held` : ""}
                      </span>

                    </button>
                    {withoutBlockOpen && (
                      <div className="space-y-6 border-t border-border p-3 sm:p-4">
                        {renderManagingSection(withoutApproved, withoutHeld, "without")}
                      </div>
                    )}
                  </div>
                </div>
              );
            })()}



          </div>
        )}
      </Card>
      )}

      {/* Phase 7 — top-level block: Website Gallery management.
          Shows the images currently featured on the public homepage
          auto-scrolling gallery. Supports multi-select delete with a
          confirmation dialog. Deletion is gallery-only — the source
          creative remains in the Asset Library. */}
      {activeTab === "darpana" && (() => {
        const galleryAssets = assets.filter((a) => galleryIds.has(a.id));
        const allSelected =
          galleryAssets.length > 0 &&
          galleryAssets.every((a) => gallerySelected.has(a.id));
        const toggleOne = (id: string) => {
          setGallerySelected((prev) => {
            const next = new Set(prev);
            if (next.has(id)) next.delete(id);
            else next.add(id);
            return next;
          });
        };
        const toggleAll = () => {
          if (allSelected) setGallerySelected(new Set());
          else setGallerySelected(new Set(galleryAssets.map((a) => a.id)));
        };
        return (
          <Card className="p-0">
            <button
              type="button"
              onClick={() => setGalleryBlockOpen((v) => !v)}
              className="flex w-full items-center gap-2 px-4 py-3 text-left text-sm font-semibold text-foreground transition-colors hover:bg-muted/30"
            >
              <ChevronDown
                className={`h-4 w-4 transition-transform ${galleryBlockOpen ? "rotate-180" : ""}`}
              />
              <Images className="h-4 w-4" />
              <span>Darpana</span>
              <span className="text-xs font-normal text-muted-foreground">
                {galleryAssets.length} / {GALLERY_SLOTS} live
              </span>
            </button>
            {galleryBlockOpen && (
              <div className="border-t border-border p-4 sm:p-5">
                <p className="mb-3 text-xs text-muted-foreground">
                  Darpana holds {GALLERY_SLOTS} live images. Adding an 11th bumps the oldest out —
                  its bare photo moves to the Repurpose shelf in Koshalaya, nothing is lost.
                </p>
                {galleryAssets.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    No images in the Website Gallery yet. Approve a
                    &ldquo;Without Content&rdquo; creative and click{" "}
                    <span className="font-medium">Add to Website Gallery</span>{" "}
                    to feature it on the homepage.
                  </p>
                ) : (
                  <>
                    <div className="mb-3 flex flex-wrap items-center gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={toggleAll}
                      >
                        {allSelected ? "Clear selection" : "Select all"}
                      </Button>
                      <Button
                        type="button"
                        variant="destructive"
                        size="sm"
                        disabled={gallerySelected.size === 0 || galleryDeleteBusy}
                        onClick={() => setGalleryConfirmOpen(true)}
                      >
                        <Trash2 className="mr-1 h-3.5 w-3.5" />
                        Remove from gallery
                        {gallerySelected.size > 0 ? ` (${gallerySelected.size})` : ""}
                      </Button>
                      <span className="ml-auto text-xs text-muted-foreground">
                        Removing an image only takes it off the homepage — the
                        original creative stays in your Asset Library.
                      </span>
                    </div>
                    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
                      {galleryAssets.map((asset) => {
                        const checked = gallerySelected.has(asset.id);
                        return (
                          <li
                            key={asset.id}
                            className={`group relative overflow-hidden rounded-lg border ${
                              checked ? "border-primary ring-2 ring-primary/40" : "border-border"
                            } bg-muted`}
                          >
                            <button
                              type="button"
                              onClick={() => toggleOne(asset.id)}
                              className="block w-full text-left"
                              aria-pressed={checked}
                              aria-label={checked ? "Deselect image" : "Select image"}
                            >
                              <div className="aspect-square w-full overflow-hidden bg-muted">
                                {asset.url ? (
                                  <img
                                    src={asset.url}
                                    alt={asset.title ?? "Gallery image"}
                                    loading="lazy"
                                    decoding="async"
                                    className="h-full w-full object-cover transition-transform group-hover:scale-[1.02]"
                                  />
                                ) : (
                                  <div className="grid h-full w-full place-items-center text-xs text-muted-foreground">
                                    <ImageOff className="h-5 w-5" />
                                  </div>
                                )}
                              </div>
                              <span
                                className={`absolute left-2 top-2 grid h-5 w-5 place-items-center rounded border text-[10px] font-bold ${
                                  checked
                                    ? "border-primary bg-primary text-primary-foreground"
                                    : "border-border bg-background/80 text-transparent"
                                }`}
                                aria-hidden
                              >
                                ✓
                              </span>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </>
                )}
              </div>
            )}
          </Card>
        );
      })()}

      <AlertDialog open={galleryConfirmOpen} onOpenChange={setGalleryConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              Remove {gallerySelected.size} image
              {gallerySelected.size === 1 ? "" : "s"} from the Website Gallery?
            </AlertDialogTitle>
            <AlertDialogDescription>
              This only removes the selected image{gallerySelected.size === 1 ? "" : "s"} from
              the homepage auto-scrolling gallery. The original creative
              {gallerySelected.size === 1 ? " stays" : "s stay"} in your Asset
              Library and can be re-added at any time.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={galleryDeleteBusy}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                void onDeleteSelectedFromGallery();
              }}
              disabled={galleryDeleteBusy}
            >
              {galleryDeleteBusy ? "Removing…" : "Remove from gallery"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>


      {/* Koshalaya — the reuse vault. Two permanent sections (Repurpose shelf of
          bare photos + Scheduled/Pending branded creatives). No archive, no
          restore: see KoshalayaPanel. */}
      {activeTab === "kosha" && (
        <KoshalayaPanel
          onAssetsChanged={() => void loadAssets()}
          onCheckStatus={() => void runReconcileNow()}
          statusBusy={reconcileBusy}
          blotatoConfigured={blotatoConfigured}
          onDirectPublish={publishDirectAsset}
          onPlaceInGallery={placeAssetInGallery}
          onPlaceAsLandingHero={placeAssetAsLandingHero}
        />
      )}


      {/* Publish confirmation — resolves each creative to its own intended
          platform/account. Global Publish targets are informational only; the
          creative metadata is the source of truth. */}
      <AlertDialog
        open={!!publishConfirm}
        onOpenChange={(v) => !v && setPublishConfirm(null)}
      >
        <AlertDialogContent className="max-w-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle>
              {publishConfirm?.label ?? "Publish"} — confirm?
            </AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-3 text-xs">
                {(() => {
                  const alreadyPublished = publishReviewItems.filter(
                    (item) =>
                      publishCheckedIds.has(item.asset.id) &&
                      item.asset.publish_status === "published" &&
                      item.asset.published_at,
                  );
                  if (alreadyPublished.length === 0) return null;
                  return (
                    <div className="rounded-lg border border-amber-500/30 bg-amber-50 p-3 text-amber-900 dark:bg-amber-950/30 dark:text-amber-100">
                      <div className="flex items-start gap-2">
                        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                        <div className="min-w-0 flex-1 space-y-1">
                          <p className="font-medium">
                            {alreadyPublished.length === 1
                              ? "This creative was already published."
                              : `${alreadyPublished.length} of these creatives were already published.`}
                          </p>
                          <ul className="space-y-0.5">
                            {alreadyPublished.map((item) => (
                              <li key={item.asset.id} className="break-words text-amber-800/90 dark:text-amber-200/90">
                                <span className="font-medium">
                                  {item.asset.title ?? item.asset.id.slice(0, 8)}
                                </span>
                                {" "}
                                — published{" "}
                                {new Date(item.asset.published_at!).toLocaleString(undefined, {
                                  dateStyle: "medium",
                                  timeStyle: "short",
                                })}
                              </li>
                            ))}
                          </ul>
                          <p className="text-[11px] text-amber-700/80 dark:text-amber-300/80">
                            Publishing again will post the content a second time.
                          </p>
                        </div>
                      </div>
                    </div>
                  );
                })()}
                <p className="text-muted-foreground">
                  Each creative is locked to its intended platform. Review the exact destination before publishing.
                </p>
                <div className="max-h-80 space-y-2 overflow-y-auto overflow-x-hidden pr-1">
                  {publishReviewItems.map((item) => {
                    const checked = publishCheckedIds.has(item.asset.id);
                    const ready = Boolean(item.account && !item.error);
                    const title = item.asset.title ?? item.asset.id.slice(0, 8);
                    const destination = item.account
                      ? `${blotatoPlatformNice(item.platform)} → ${blotatoAccountLabel(item.account)}`
                      : item.error ?? "No destination";
                    const teAvailable = teluguAvailableFor(item);
                    const lang =
                      publishConfirm?.languageById[item.asset.id] ?? "en";
                    const setLang = (next: "en" | "te") => {
                      setPublishConfirm((prev) =>
                        prev
                          ? {
                              ...prev,
                              languageById: {
                                ...prev.languageById,
                                [item.asset.id]: next,
                              },
                            }
                          : prev,
                      );
                    };
                    const languageToggle = (
                      <div
                        className="mt-2 inline-flex overflow-hidden rounded-md border border-border text-[11px]"
                        onClick={(e) => e.preventDefault()}
                      >
                        <button
                          type="button"
                          disabled={!ready || publishBusy}
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            setLang("en");
                          }}
                          className={`px-2 py-0.5 ${
                            lang === "en"
                              ? "bg-primary text-primary-foreground"
                              : "bg-background text-foreground hover:bg-muted/40"
                          } disabled:cursor-not-allowed disabled:opacity-50`}
                        >
                          English
                        </button>
                        <button
                          type="button"
                          disabled={!ready || publishBusy || !teAvailable}
                          title={
                            !teAvailable
                              ? "No Telugu caption available for this platform"
                              : undefined
                          }
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            if (teAvailable) setLang("te");
                          }}
                          className={`border-l border-border px-2 py-0.5 ${
                            lang === "te"
                              ? "bg-primary text-primary-foreground"
                              : "bg-background text-foreground hover:bg-muted/40"
                          } disabled:cursor-not-allowed disabled:opacity-50`}
                        >
                          Telugu
                        </button>
                      </div>
                    );
                    const body = (
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium text-foreground" title={title}>{title}</p>
                        <p className={ready ? "mt-0.5 break-words text-muted-foreground" : "mt-0.5 break-words text-destructive"}>
                          {destination}
                        </p>
                        {ready && languageToggle}
                      </div>
                    );
                    if (publishReviewItems.length === 1) {
                      return (
                        <div key={item.asset.id} className="flex items-start gap-3 rounded-md border border-border bg-muted/20 p-3">
                          <Send className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                          {body}
                        </div>
                      );
                    }
                    return (
                      <label
                        key={item.asset.id}
                        className={`flex items-start gap-3 rounded-md border p-3 ${
                          ready
                            ? "cursor-pointer border-border bg-background hover:bg-muted/30"
                            : "cursor-not-allowed border-border bg-muted/20 opacity-70"
                        }`}
                      >
                        <Checkbox
                          checked={checked}
                          disabled={!ready || publishBusy}
                          onCheckedChange={(nextChecked) => {
                            const on = nextChecked === true;
                            setPublishConfirm((prev) => {
                              if (!prev) return prev;
                              const next = new Set(prev.checkedIds);
                              if (on) next.add(item.asset.id);
                              else next.delete(item.asset.id);
                              return { ...prev, checkedIds: next };
                            });
                          }}
                          className="mt-0.5"
                        />
                        {body}
                      </label>
                    );
                  })}
                </div>
                {publishConfirm?.scheduledAt && (
                  <p className="text-muted-foreground">
                    Scheduled for {new Date(publishConfirm.scheduledAt).toLocaleString()}
                  </p>
                )}
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={publishBusy}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={publishBusy || publishCheckedIds.size === 0}
              onClick={() => {
                const pending = publishConfirm;
                setPublishConfirm(null);
                if (pending) {
                  const selected = pending.items.filter((item) => pending.checkedIds.has(item.asset.id));
                  void runPublish(selected, pending.scheduledAt, pending.languageById);
                }
              }}
            >
              <Send className="mr-1.5 h-3.5 w-3.5" />
              {publishConfirm?.scheduledAt ? "Schedule" : "Publish now"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Republish safety (Step 6) — an earlier submission for these creatives
          hasn't been confirmed by Blotato yet, so it may already be live.
          Publishing again could double-post. */}
      <AlertDialog
        open={!!unconfirmedRepublish}
        onOpenChange={(v) => !v && setUnconfirmedRepublish(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>This may already be live</AlertDialogTitle>
            <AlertDialogDescription>
              {unconfirmedRepublish?.items.length ?? 0} creative(s) have an earlier submission that
              Blotato hasn&apos;t confirmed yet — it may already have gone out. Run
              &ldquo;Check status now&rdquo; first, or continue anyway if you&apos;re sure.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={publishBusy}>Cancel</AlertDialogCancel>
            <Button
              variant="outline"
              size="sm"
              disabled={reconcileBusy}
              onClick={() => {
                setUnconfirmedRepublish(null);
                void runReconcileNow();
              }}
            >
              <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
              Check status now
            </Button>
            <AlertDialogAction
              disabled={publishBusy}
              onClick={() => {
                const pending = unconfirmedRepublish;
                setUnconfirmedRepublish(null);
                if (pending) {
                  void runPublish(pending.items, pending.scheduledAt, pending.languageById, true);
                }
              }}
            >
              <Send className="mr-1.5 h-3.5 w-3.5" />
              Publish anyway
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>


      {/* Blotato schedule picker — one dialog reused for per-card + bulk. */}
      <Dialog open={!!scheduleFor} onOpenChange={(v) => !v && setScheduleFor(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Schedule via Blotato</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <p className="text-xs text-muted-foreground">
              {scheduleFor?.length ?? 0} approved creative(s) will be queued to Blotato for this date/time.
            </p>
            <Label className="text-xs">Post at</Label>
            <input
              type="datetime-local"
              value={scheduleAt}
              onChange={(e) => setScheduleAt(e.target.value)}
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
            />
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="ghost" size="sm" onClick={() => setScheduleFor(null)}>
                Cancel
              </Button>
              <Button size="sm" onClick={() => void confirmSchedule()} disabled={publishBusy}>
                <CalendarClock className="mr-1 h-3.5 w-3.5" />
                Schedule
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Manual approve (Director override) — one-way, requires typed reason. */}
      <Dialog
        open={!!manualApproveAsset}
        onOpenChange={(o) => {
          if (!o && !manualApproveBusy) {
            setManualApproveAsset(null);
            setManualApproveReason("");
          }
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-indigo-600" />
              Manual approve — override Director hold
            </DialogTitle>
            <DialogDescription>
              This bypasses the automated Director gate and moves this creative into the Library.
              A written reason is required and will be permanently logged on the asset alongside your
              user id and timestamp, so it stays distinguishable from AI-approved creatives.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="manual-approve-reason">Reason (required)</Label>
            <Textarea
              id="manual-approve-reason"
              rows={4}
              value={manualApproveReason}
              onChange={(e) => setManualApproveReason(e.target.value)}
              placeholder="e.g. Reviewed manually — copy is compliant, logo placement acceptable for this campaign."
              disabled={manualApproveBusy}
              maxLength={500}
            />
            <p className="text-[11px] text-muted-foreground">
              {manualApproveReason.trim().length}/500 characters — minimum 8.
            </p>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setManualApproveAsset(null);
                setManualApproveReason("");
              }}
              disabled={manualApproveBusy}
            >
              Cancel
            </Button>
            <Button
              onClick={() => void submitManualApprove()}
              disabled={manualApproveBusy || manualApproveReason.trim().length < 8}
              className="bg-indigo-600 hover:bg-indigo-700"
            >
              {manualApproveBusy ? (
                <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
              ) : (
                <ShieldCheck className="mr-1.5 h-3.5 w-3.5" />
              )}
              Approve manually
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

const ACTIVITY_LABELS: Record<string, string> = {
  generated: "Generated",
  approved: "Approved",
  rejected: "Rejected",
  archived: "Archived",
  restored: "Restored",
  published: "Published",
  publish_failed: "Publish failed",
  publish_scheduled: "Scheduled to publish",
  website_gallery_added: "Added to Website Gallery",
  landing_hero_set: "Set as Landing Page hero",
  replaced: "Image replaced",
  regenerated: "Regenerated",
  director_manual_approve: "Manually approved (Director override)",
};

function AssetHistoryPanel({
  entries,
}: {
  entries: AssetActivityEntry[] | "loading" | undefined;
}) {
  if (entries === "loading" || entries === undefined) {
    return (
      <div className="mt-2 rounded-md border border-dashed border-border px-3 py-2 text-[11px] text-muted-foreground">
        Loading history…
      </div>
    );
  }
  if (!entries.length) {
    return (
      <div className="mt-2 rounded-md border border-dashed border-border px-3 py-2 text-[11px] text-muted-foreground">
        No activity recorded yet.
      </div>
    );
  }
  return (
    <ul className="mt-2 space-y-1 rounded-md border border-border bg-muted/30 px-3 py-2 text-[11px]">
      {entries.map((e) => {
        const label = ACTIVITY_LABELS[e.action] ?? e.action;
        const details = e.details as Record<string, unknown> | null | undefined;
        const detailStr =
          details && typeof details === "object"
            ? Object.entries(details)
                .filter(([, v]) => v !== null && v !== undefined && v !== "")
                .map(([k, v]) => `${k}: ${typeof v === "object" ? JSON.stringify(v) : String(v)}`)
                .join(" · ")
            : "";
        return (
          <li key={e.id} className="flex flex-wrap items-baseline gap-x-2">
            <span className="font-medium text-foreground">{label}</span>
            {detailStr && <span className="text-muted-foreground">{detailStr}</span>}
            <span className="ml-auto text-muted-foreground">
              {new Date(e.created_at).toLocaleString()}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

/**
 * Glanceable hover popover of an asset's activity log. Reuses the same
 * lazy-loaded `historyByAsset` cache as the full History panel. Compact for
 * ≤3 entries, larger multi-line format when there are more.
 */
function AssetActivityHover({
  entries,
}: {
  entries: AssetActivityEntry[] | "loading" | undefined;
}) {
  if (entries === "loading" || entries === undefined) {
    return <p className="text-[11px] text-muted-foreground">Loading activity…</p>;
  }
  if (!entries.length) {
    return (
      <p className="text-[11px] text-muted-foreground">
        No activity recorded yet — actions on this creative will show up here.
      </p>
    );
  }
  const large = entries.length > 3;
  const shown = large ? entries.slice(0, 8) : entries;
  return (
    <div className={large ? "space-y-2" : "space-y-1"}>
      <p className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
        Activity ({entries.length})
      </p>
      <ul className={large ? "space-y-1.5" : "space-y-0.5"}>
        {shown.map((e) => {
          const label = ACTIVITY_LABELS[e.action] ?? e.action;
          const details = e.details as Record<string, unknown> | null | undefined;
          const detailStr =
            details && typeof details === "object"
              ? Object.entries(details)
                  .filter(([, v]) => v !== null && v !== undefined && v !== "")
                  .map(([k, v]) => `${k}: ${typeof v === "object" ? JSON.stringify(v) : String(v)}`)
                  .join(" · ")
              : "";
          const when = new Date(e.created_at).toLocaleString(undefined, {
            dateStyle: "medium",
            timeStyle: "short",
          });
          if (large) {
            return (
              <li key={e.id} className="border-l-2 border-primary/40 pl-2">
                <div className="text-xs font-medium text-foreground">{label}</div>
                {detailStr && (
                  <div className="text-[11px] text-muted-foreground">{detailStr}</div>
                )}
                <div className="text-[10px] text-muted-foreground">{when}</div>
              </li>
            );
          }
          return (
            <li key={e.id} className="flex items-baseline justify-between gap-2 text-[11px]">
              <span className="font-medium text-foreground">{label}</span>
              <span className="text-muted-foreground">{when}</span>
            </li>
          );
        })}
      </ul>
      {large && entries.length > shown.length && (
        <p className="text-[10px] text-muted-foreground">
          + {entries.length - shown.length} older entries — open History for the full log.
        </p>
      )}
    </div>
  );
}



