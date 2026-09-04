/**
 * Reuse & Repurpose engine (server-only).
 *
 * A "source photo" is the BARE AI photograph produced during a generation run,
 * stored under `sources/…` BEFORE any branding, headline, CTA or address block
 * is composited on top. Those photos already cleared the raw-photo triage and
 * (through their master creative) the Creative Director, so they are the one
 * asset in the studio worth reusing: re-rendering from a stored source photo
 * costs ZERO AI image credits.
 *
 * This module owns:
 *   • the Repurpose shelf (`studio_source_photos`) — registration, listing,
 *     manual deletion;
 *   • `runRepurpose` — take a shelf photo + a NEW brief, write NEW on-image
 *     copy, re-render + re-brand for the chosen platforms, and put the master
 *     through the FULL Director review (never inherited, never bypassed);
 *   • the one-time archive cleanup (Part D) that migrates legacy archived
 *     creatives' bare photos onto the shelf and deletes the branded leftovers.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { loadBrandProfile } from "./brand.functions";
import {
  DIRECTOR_MAX_ATTEMPTS,
  DIRECTOR_STATUS,
  type DirectorReport,
} from "./creative/report";
import { PLATFORM_OUTPUTS, type PlatformOutput } from "./creative/formats";
import type { HeroCopy } from "./creative/render.server";

type Db = SupabaseClient<Database>;

const STORAGE_BUCKET = "studio-assets";

/** Where a shelf photo came from. */
export type SourcePhotoOrigin =
  | "creative"
  | "gallery_evicted"
  | "gallery_evicted_upload"
  | "archive_cleanup";

export interface SourcePhotoDto {
  id: string;
  storage_path: string;
  origin: string;
  origin_asset_id: string | null;
  title: string | null;
  repurpose_count: number;
  last_repurposed_at: string | null;
  created_at: string;
  /** Signed thumbnail URL (1h). Null when the object is missing. */
  url: string | null;
}

/**
 * Put a bare photo on the Repurpose shelf. Idempotent on `storage_path`, and
 * deliberately non-fatal: registration must never break the caller (generation,
 * gallery eviction, cleanup) that produced the photo.
 */
export async function registerSourcePhoto(
  supabase: Db,
  input: {
    storage_path: string;
    origin: SourcePhotoOrigin;
    origin_asset_id?: string | null;
    title?: string | null;
    created_by?: string | null;
  },
): Promise<void> {
  if (!input.storage_path) return;
  try {
    await supabase.from("studio_source_photos").upsert(
      {
        storage_path: input.storage_path,
        origin: input.origin,
        origin_asset_id: input.origin_asset_id ?? null,
        title: input.title ?? null,
        created_by: input.created_by ?? null,
      },
      { onConflict: "storage_path", ignoreDuplicates: true },
    );
  } catch (e) {
    console.error("[repurpose] registerSourcePhoto failed", (e as Error).message);
  }
}

/** The shelf, newest first, with signed thumbnails. */
export async function listSourcePhotoRows(supabase: Db): Promise<SourcePhotoDto[]> {
  const { data, error } = await supabase
    .from("studio_source_photos")
    .select(
      "id, storage_path, origin, origin_asset_id, title, repurpose_count, last_repurposed_at, created_at",
    )
    .order("created_at", { ascending: false })
    .limit(500);
  if (error) throw new Error(error.message);

  const rows = data ?? [];
  const paths = rows.map((r) => r.storage_path);
  const signed = paths.length
    ? (await supabase.storage.from(STORAGE_BUCKET).createSignedUrls(paths, 3600)).data ?? []
    : [];
  const urlByPath = new Map(
    signed
      .filter((s) => s.path && s.signedUrl)
      .map((s) => [s.path as string, s.signedUrl as string]),
  );

  return rows.map((r) => ({
    id: r.id,
    storage_path: r.storage_path,
    origin: r.origin,
    origin_asset_id: r.origin_asset_id,
    title: r.title,
    repurpose_count: r.repurpose_count,
    last_repurposed_at: r.last_repurposed_at,
    created_at: r.created_at,
    url: urlByPath.get(r.storage_path) ?? null,
  }));
}

/**
 * Manual delete: removes the shelf row, and the storage object ONLY when no
 * other record still points at that same file. "Use as-is" / "Send to page"
 * create `studio_assets` rows that reuse the very same `sources/…` object (no
 * re-encode), and Darpana / landing heroes sign that same path — deleting the
 * file would break the live website and the creative library.
 */
export async function deleteSourcePhotoRow(supabase: Db, id: string): Promise<void> {
  const { data: row, error } = await supabase
    .from("studio_source_photos")
    .select("storage_path")
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!row) return;

  const { data: refs } = await supabase
    .from("studio_assets")
    .select("id")
    .eq("storage_path", row.storage_path)
    .is("file_deleted_at", null)
    .limit(1);
  const stillUsed = (refs?.length ?? 0) > 0;

  if (!stillUsed) {
    await supabase.storage.from(STORAGE_BUCKET).remove([row.storage_path]);
  } else {
    console.log(`[repurpose] keeping file ${row.storage_path}: still referenced by a creative`);
  }

  const { error: delErr } = await supabase.from("studio_source_photos").delete().eq("id", id);
  if (delErr) throw new Error(delErr.message);
}


export interface RepurposeInput {
  source_photo_path: string;
  platforms: string[];
  brief: string;
  creative_type: string;
  headline?: string;
  subline?: string;
  cta?: string;
  include_headline?: boolean;
  include_cta?: boolean;
  include_address?: boolean;
  destination_kind?: "home_page" | "landing_page" | null;
  destination_key?: string | null;
  campaign_name?: string | null;
  loan_topic?: string | null;
}

export interface RepurposeResult {
  master_asset_id: string;
  created: number;
  failed: string[];
  director_status: string;
  director_score: number;
  director_pass: boolean;
}

/**
 * Repurpose one shelf photo into a fresh set of branded creatives.
 *
 * Explicitly NOT part of this flow (kept in the campaign runner only): AI image
 * generation, raw-photo triage (the photo already passed once), campaign
 * creation, sibling no-repeat logic, account-matrix planning, trend research.
 */
export async function runRepurpose(
  supabase: Db,
  userId: string,
  input: RepurposeInput,
): Promise<RepurposeResult> {
  const { data: shelfRow, error: shelfErr } = await supabase
    .from("studio_source_photos")
    .select("id, storage_path, repurpose_count")
    .eq("storage_path", input.source_photo_path)
    .maybeSingle();
  if (shelfErr) throw new Error(shelfErr.message);
  if (!shelfRow) throw new Error("That photo is no longer on the Repurpose shelf.");

  const targets: PlatformOutput[] = [...new Set(input.platforms)]
    .map((p) => PLATFORM_OUTPUTS[p])
    .filter(Boolean);
  if (!targets.length) throw new Error("Pick at least one destination.");

  const brand = await loadBrandProfile(supabase, userId);
  if (!brand.logo_path && !brand.logo_white_path) {
    throw new Error(
      "No official CredUnique logo is configured. Upload it in Settings → Brand Assets first.",
    );
  }

  const { loadBrandFonts } = await import("./creative/fonts.server");
  const fonts = await loadBrandFonts();
  if (!fonts) throw new Error("Brand fonts are unavailable — try again shortly.");

  const { renderHeroCreative } = await import("./creative/render.server");
  const { applyBrandLogo } = await import("./creative/overlay.server");
  const { reviewCreative } = await import("./creative/review.server");
  const { generateHeroCopy, composeHeroCopy } = await import("./creative/copy.server");
  const { generatePublishingPackage, generatePersonalCaption } = await import(
    "./creative/package.server"
  );

  // The bare photo — downloaded ONCE and reused for the master and every
  // variant. No AI image call anywhere in this function.
  const dl = await supabase.storage.from(STORAGE_BUCKET).download(input.source_photo_path);
  if (dl.error || !dl.data) throw new Error("That source photo could not be loaded from storage.");
  const photoBytes = new Uint8Array(await dl.data.arrayBuffer());

  const includeHeadline = input.include_headline ?? true;
  const includeCTA = input.include_cta ?? true;
  const includeAddress = input.include_address ?? true;
  const include = { headline: includeHeadline, cta: includeCTA, address: includeAddress };

  const copyCtx = {
    brief: input.brief,
    creativeTypeLabel: input.creative_type,
    loanTopic: input.loan_topic ?? undefined,
    platform: targets[0].platform,
    brandVoice: brand.brand_voice,
  };

  const manualCopy =
    input.headline || input.subline || input.cta
      ? { headline: input.headline, subline: input.subline, cta: input.cta }
      : null;

  /** Fresh on-image copy every time — the old creative's copy is never reused. */
  const writeCopy = async (feedback?: string): Promise<HeroCopy> => {
    if (manualCopy) return composeHeroCopy(brand, copyCtx, manualCopy);
    if (!includeHeadline) return composeHeroCopy(brand, copyCtx, {});
    return generateHeroCopy(
      brand,
      feedback ? { ...copyCtx, brief: `${copyCtx.brief}\n\nDirector corrections: ${feedback}` } : copyCtx,
    );
  };

  const master = targets[0];
  let heroCopy: HeroCopy | null = null;
  let bytes: Uint8Array | null = null;
  let bestReview: import("./creative/review.server").CreativeReview | null = null;
  const improvements: string[] = [];
  let attemptsRun = 0;
  let reviewUnavailable = false;
  let feedback: string | undefined;

  // FULL Director gate. The photo can't be regenerated here, so a rejection
  // retries the COPY (a cheap text call) — the pass threshold is never lowered
  // and a held verdict is still recorded honestly.
  for (let attempt = 0; attempt < DIRECTOR_MAX_ATTEMPTS; attempt += 1) {
    attemptsRun = attempt + 1;
    const copy = await writeCopy(feedback);
    let rendered: Uint8Array | null = renderHeroCreative({
      format: master,
      photoBytes,
      copy,
      fonts,
      include,
    });
    const finished = await applyBrandLogo(rendered);
    rendered = null;

    const review = await reviewCreative(finished, {
      brief: input.brief,
      creativeTypeLabel: input.creative_type,
      platform: master.platform,
      loanProduct: input.loan_topic ?? undefined,
      hasOnImageCopy: includeHeadline || includeCTA || includeAddress,
    });

    if (!review) {
      bytes = finished;
      heroCopy = copy;
      bestReview = null;
      reviewUnavailable = true;
      break;
    }
    if (!bestReview || review.score > bestReview.score) {
      bestReview = review;
      bytes = finished;
      heroCopy = copy;
    }
    if (review.pass) {
      bestReview = review;
      bytes = finished;
      heroCopy = copy;
      break;
    }
    if (review.corrections) improvements.push(review.corrections);
    feedback = [review.corrections, review.issues.join("; ")]
      .filter(Boolean)
      .join(" — ")
      .slice(0, 600);
    // Manual copy can't be rewritten — one honest attempt is all there is.
    if (manualCopy) break;
  }

  if (!bytes || !heroCopy) throw new Error("The creative could not be rendered from that photo.");

  const reviewed = !reviewUnavailable && bestReview !== null;
  const report: DirectorReport = {
    score: reviewed ? bestReview!.score : 0,
    pass: reviewed ? bestReview!.pass : false,
    attempts: attemptsRun,
    criteria: reviewed ? bestReview!.criteria : {},
    issues: reviewed ? bestReview!.issues : [],
    improvements_made: improvements.slice(0, 8),
    reasons: reviewed
      ? bestReview!.reasons
      : ["Director review could not run — needs manual review."],
    matched: {
      brief: reviewed ? (bestReview!.criteria.brief_match ?? 0) >= 60 : false,
      audience: reviewed ? (bestReview!.criteria.audience_fit ?? 0) >= 60 : false,
      platform: reviewed ? (bestReview!.criteria.platform_suitability ?? 0) >= 60 : false,
    },
    reviewed_at: new Date().toISOString(),
    failure_category:
      reviewed && !bestReview!.pass ? bestReview!.failureCategory || "other" : undefined,
  };
  const directorStatus = reviewed
    ? report.pass
      ? DIRECTOR_STATUS.APPROVED
      : DIRECTOR_STATUS.HELD
    : DIRECTOR_STATUS.REVIEW_UNAVAILABLE;
  const directorFields = {
    director_score: report.score,
    director_pass: report.pass,
    director_status: directorStatus,
    director_report:
      report as unknown as Database["public"]["Tables"]["studio_assets"]["Row"]["director_report"],
    director_reviewed_at: report.reviewed_at,
  };

  const packageCtx = {
    brief: input.brief,
    headline: heroCopy.headline,
    support: heroCopy.subline,
    creativeTypeLabel: input.creative_type,
    loanTopic: input.loan_topic ?? undefined,
    platforms: targets.map((t) => t.platform),
    cta: heroCopy.cta,
    website: brand.website,
    social: brand.social_links,
  };
  const [publishingPackage, personalCaption] = await Promise.all([
    generatePublishingPackage(brand, packageCtx),
    generatePersonalCaption(brand, packageCtx),
  ]);

  const variantGroup = crypto.randomUUID();
  const baseMeta = {
    variant_group: variantGroup,
    source_photo_path: input.source_photo_path,
    repurposed_from: input.source_photo_path,
    copy: heroCopy,
    publishing_package: publishingPackage,
    personal_caption: personalCaption,
    campaign_name: input.campaign_name ?? null,
    destination_kind: input.destination_kind ?? null,
    destination_key: input.destination_key ?? null,
    include,
  };

  const masterPath = `creatives/${userId}/${crypto.randomUUID()}.png`;
  const masterSize = bytes.byteLength;
  const { error: upErr } = await supabase.storage
    .from(STORAGE_BUCKET)
    .upload(masterPath, bytes, { contentType: "image/png", upsert: false });
  if (upErr) throw new Error(`Upload failed: ${upErr.message}`);
  // Free the multi-MB master PNG before the variant loop allocates canvases.
  bytes = null;

  const { data: inserted, error: insErr } = await supabase
    .from("studio_assets")
    .insert({
      asset_type: "image",
      creative_type: input.creative_type,
      source: "ai",
      storage_path: masterPath,
      mime_type: "image/png",
      width: master.w,
      height: master.h,
      size_bytes: masterSize,
      aspect: master.orientation,
      prompt: input.brief,
      title: `Repurposed — ${master.platform} — ${input.brief.slice(0, 48)}`,
      created_by: userId,
      metadata: {
        ...baseMeta,
        is_master: true,
        platform: master.platform,
      } as unknown as Database["public"]["Tables"]["studio_assets"]["Insert"]["metadata"],
      ...directorFields,
    })
    .select("id")
    .single();
  if (insErr) throw new Error(insErr.message);

  // Zero-cost extra sizes — SEQUENTIAL so at most one heavy RGBA pipeline is
  // resident at a time (Worker memory ceiling).
  const failed: string[] = [];
  let created = 1;
  for (const pf of targets.slice(1)) {
    try {
      let rendered: Uint8Array | null = renderHeroCreative({
        format: pf,
        photoBytes,
        copy: heroCopy,
        fonts,
        include,
      });
      let withLogo: Uint8Array | null = await applyBrandLogo(rendered);
      rendered = null;
      const vpath = `creatives/${userId}/${crypto.randomUUID()}.png`;
      const size = withLogo.byteLength;
      const { error: vUpErr } = await supabase.storage
        .from(STORAGE_BUCKET)
        .upload(vpath, withLogo, { contentType: "image/png", upsert: false });
      withLogo = null;
      if (vUpErr) {
        failed.push(pf.platform);
        continue;
      }
      const { error: vInsErr } = await supabase.from("studio_assets").insert({
        asset_type: "image",
        creative_type: input.creative_type,
        source: "ai",
        storage_path: vpath,
        mime_type: "image/png",
        width: pf.w,
        height: pf.h,
        size_bytes: size,
        aspect: pf.orientation,
        prompt: input.brief,
        title: `Repurposed — ${pf.platform}`,
        created_by: userId,
        metadata: {
          ...baseMeta,
          is_master: false,
          platform: pf.platform,
        } as unknown as Database["public"]["Tables"]["studio_assets"]["Insert"]["metadata"],
        ...directorFields,
      });
      if (vInsErr) {
        failed.push(pf.platform);
        continue;
      }
      created += 1;
    } catch (e) {
      failed.push(pf.platform);
      console.error("[repurpose] variant failed", pf.platform, (e as Error).message);
    }
  }

  await supabase
    .from("studio_source_photos")
    .update({
      repurpose_count: (shelfRow.repurpose_count ?? 0) + 1,
      last_repurposed_at: new Date().toISOString(),
    })
    .eq("id", shelfRow.id);

  return {
    master_asset_id: inserted.id,
    created,
    failed,
    director_status: directorStatus,
    director_score: report.score,
    director_pass: report.pass,
  };
}

export interface ArchiveCleanupSummary {
  scanned: number;
  photosShelved: number;
  creativesDeleted: number;
  filesRemoved: number;
}

/**
 * Part D — one-time backlog cleanup. Legacy archived creatives (`metadata
 * .archived === true`) are branded leftovers from when Koshalaya was an
 * archive. Their BARE photo (if any) moves onto the Repurpose shelf; the
 * branded image file and its asset row are then deleted. Source photos under
 * `sources/…` are never deleted here.
 */
export async function cleanupArchivedCreatives(
  supabase: Db,
  userId: string,
): Promise<ArchiveCleanupSummary> {
  const { data, error } = await supabase
    .from("studio_assets")
    .select("id, storage_path, title, created_by, metadata")
    .eq("metadata->>archived", "true")
    .limit(2000);
  if (error) throw new Error(error.message);

  const rows = data ?? [];
  const summary: ArchiveCleanupSummary = {
    scanned: rows.length,
    photosShelved: 0,
    creativesDeleted: 0,
    filesRemoved: 0,
  };
  if (!rows.length) return summary;

  // 1) Shelve every distinct bare photo before anything is deleted.
  const seen = new Set<string>();
  for (const row of rows) {
    const meta = (row.metadata ?? {}) as { source_photo_path?: string | null };
    const path = meta.source_photo_path;
    if (!path || seen.has(path)) continue;
    seen.add(path);
    await registerSourcePhoto(supabase, {
      storage_path: path,
      origin: "archive_cleanup",
      origin_asset_id: row.id,
      title: row.title,
      created_by: row.created_by ?? userId,
    });
    summary.photosShelved += 1;
  }

  // 2) Delete the branded image files (never the `sources/…` originals).
  const filePaths = rows
    .map((r) => r.storage_path)
    .filter((p): p is string => !!p && !p.startsWith("sources/"));
  for (let i = 0; i < filePaths.length; i += 100) {
    const chunk = filePaths.slice(i, i + 100);
    const { error: rmErr } = await supabase.storage.from(STORAGE_BUCKET).remove(chunk);
    if (!rmErr) summary.filesRemoved += chunk.length;
  }

  // 3) Delete the asset rows (activity log + gallery rows cascade).
  const ids = rows.map((r) => r.id);
  for (let i = 0; i < ids.length; i += 200) {
    const chunk = ids.slice(i, i + 200);
    const { error: delErr } = await supabase.from("studio_assets").delete().in("id", chunk);
    if (!delErr) summary.creativesDeleted += chunk.length;
  }

  return summary;
}

/**
 * "Use as-is" — register a BARE shelf photo as a real (approved) creative
 * WITHOUT any AI call, copy generation, overlay or Director pass.
 *
 * The new `studio_assets` row points at the very same `sources/…` object, so no
 * pixel is re-encoded and no storage is duplicated. `source = "koshalaya_direct"`
 * makes these rows obvious in logs and audits, and because the photo carries no
 * on-image text the row is marked `include: {headline:false, cta:false,
 * address:false}` — exactly what Darpana / landing-hero placement requires.
 *
 * The row is what lets a bare photo travel through the EXISTING pipelines
 * (website gallery, landing hero, Blotato publisher) with no second pipeline.
 */
export interface DirectAssetInput {
  /** studio_source_photos.id */
  id: string;
  /** PLATFORM_ACCOUNTS.key when the photo is destined for a social account. */
  account_key?: string | null;
  /** PLATFORM_OUTPUTS key the account renders at (drives publish routing). */
  platform?: string | null;
  /** Operator-written caption used verbatim by the publisher. */
  caption?: string | null;
  width?: number | null;
  height?: number | null;
  destination_kind?: "home_page" | "landing_page" | null;
  destination_key?: string | null;
  /** Which publishing_package.hashtags/captions key the caption is stored under. */
  caption_key?: string | null;
}

export interface DirectAssetResult {
  asset_id: string;
  storage_path: string;
  width: number | null;
  height: number | null;
  account_key: string | null;
  platform: string | null;
  reused: boolean;
}

export async function createDirectAssetFromSourcePhoto(
  supabase: Db,
  userId: string,
  input: DirectAssetInput,
): Promise<DirectAssetResult> {
  const { data: photo, error } = await supabase
    .from("studio_source_photos")
    .select("id, storage_path, title")
    .eq("id", input.id)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!photo) throw new Error("That photo is no longer on the Repurpose shelf.");

  const w = input.width && input.width > 0 ? Math.round(input.width) : null;
  const h = input.height && input.height > 0 ? Math.round(input.height) : null;
  const aspect =
    w && h ? (Math.abs(w - h) / Math.max(w, h) < 0.05 ? "square" : w > h ? "landscape" : "portrait") : null;
  const ext = (photo.storage_path.split(".").pop() ?? "png").toLowerCase();
  const mime = ext === "jpg" || ext === "jpeg" ? "image/jpeg" : ext === "webp" ? "image/webp" : "image/png";
  const captionKey = input.caption_key ?? input.platform ?? null;
  const caption = (input.caption ?? "").trim();

  const metadata: Record<string, unknown> = {
    is_master: true,
    source_photo_path: photo.storage_path,
    koshalaya_direct: true,
    account_key: input.account_key ?? null,
    platform: input.platform ?? null,
    destination_kind: input.destination_kind ?? null,
    destination_key: input.destination_key ?? null,
    // A bare photo carries no composited text.
    include: { headline: false, cta: false, address: false },
  };
  if (caption && captionKey) {
    metadata.publishing_package = { captions: { [captionKey]: caption }, hashtags: {} };
  }

  const { data: inserted, error: insErr } = await supabase
    .from("studio_assets")
    .insert({
      asset_type: "image",
      creative_type: "social_image",
      source: "koshalaya_direct",
      storage_path: photo.storage_path,
      mime_type: mime,
      width: w,
      height: h,
      aspect,
      title: photo.title ?? "Bare photo (used as-is)",
      review_status: "approved",
      publish_status: "not_connected",
      // No Director pass is run: the photo is used untouched, exactly as the
      // operator sees it, so there is nothing composited to review.
      director_status: DIRECTOR_STATUS.APPROVED,
      director_pass: true,
      created_by: userId,
      metadata: metadata as never,
    })
    .select("id, storage_path, width, height")
    .single();
  if (insErr) throw new Error(insErr.message);

  return {
    asset_id: inserted.id,
    storage_path: inserted.storage_path,
    width: inserted.width,
    height: inserted.height,
    account_key: input.account_key ?? null,
    platform: input.platform ?? null,
    reused: true,
  };
}
