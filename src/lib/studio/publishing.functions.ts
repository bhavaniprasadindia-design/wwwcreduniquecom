import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { PLATFORMS, type PlatformConnection } from "@/lib/studio/publishing";

/**
 * Publishing — scheduling and publishing of APPROVED packages.
 *
 * Workflow (continues the funnel after Review & Approve):
 *   approved → scheduled (with schedule_at) → published
 *   approved → published (publish/record now)
 *   scheduled → approved (unschedule)
 *
 * Publishing is manual-first: there are no third-party posting credentials
 * wired up, so "publish" records the act of publishing (audit log in
 * studio_publish_log) while the operator posts the prepared copy + creatives
 * to each channel. This keeps the engine credit-light (pure status
 * transitions + an audit row, no AI calls) and avoids storing platform tokens.
 */

const ScheduleInput = z.object({
  id: z.string().uuid(),
  scheduleAt: z.string().datetime(),
});

const IdInput = z.object({ id: z.string().uuid() });

const PublishInput = z.object({
  id: z.string().uuid(),
  note: z.string().trim().max(1000).optional().default(""),
  mode: z.enum(["manual", "direct"]).optional().default("manual"),
});

async function assertAdmin(supabase: typeof import("@/integrations/supabase/client").supabase, userId: string) {
  const { data: isAdmin, error } = await supabase.rpc("has_role", {
    _user_id: userId,
    _role: "admin",
  });
  if (error) throw new Error(error.message);
  if (!isAdmin) throw new Error("Forbidden: admin role required.");
}

/** Schedule an approved post for a future time. */
export const schedulePost = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => ScheduleInput.parse(data))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    await assertAdmin(supabase, userId);

    const when = new Date(data.scheduleAt);
    if (Number.isNaN(when.getTime())) throw new Error("Invalid schedule time.");

    const { data: post, error: getErr } = await supabase
      .from("studio_posts")
      .select("id, status")
      .eq("id", data.id)
      .single();
    if (getErr) throw new Error(getErr.message);
    if (!["approved", "scheduled"].includes(post.status)) {
      throw new Error(`Only approved posts can be scheduled (current: ${post.status}).`);
    }

    const stamp = new Date().toISOString();
    const { error } = await supabase
      .from("studio_posts")
      .update({ status: "scheduled", schedule_at: when.toISOString(), updated_at: stamp })
      .eq("id", data.id);
    if (error) throw new Error(error.message);

    await supabase.from("studio_publish_log").insert({
      post_id: data.id,
      action: "scheduled",
      status: "ok",
      actor: userId,
      detail: { schedule_at: when.toISOString() },
    });

    return { ok: true, status: "scheduled" as const, scheduleAt: when.toISOString() };
  });

/** Return a scheduled post to the approved pool (cancel the schedule). */
export const unschedulePost = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => IdInput.parse(data))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    await assertAdmin(supabase, userId);

    const { data: post, error: getErr } = await supabase
      .from("studio_posts")
      .select("id, status")
      .eq("id", data.id)
      .single();
    if (getErr) throw new Error(getErr.message);
    if (post.status !== "scheduled") {
      throw new Error(`Only scheduled posts can be unscheduled (current: ${post.status}).`);
    }

    const stamp = new Date().toISOString();
    const { error } = await supabase
      .from("studio_posts")
      .update({ status: "approved", schedule_at: null, updated_at: stamp })
      .eq("id", data.id);
    if (error) throw new Error(error.message);

    await supabase.from("studio_publish_log").insert({
      post_id: data.id,
      action: "unscheduled",
      status: "ok",
      actor: userId,
      detail: {},
    });

    return { ok: true, status: "approved" as const };
  });

/** Record a post as published (after the operator posts it to the channels). */
export const markPublished = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => PublishInput.parse(data))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    await assertAdmin(supabase, userId);

    const { data: post, error: getErr } = await supabase
      .from("studio_posts")
      .select("id, status, platforms")
      .eq("id", data.id)
      .single();
    if (getErr) throw new Error(getErr.message);
    if (!["approved", "scheduled"].includes(post.status)) {
      throw new Error(`Only approved or scheduled posts can be published (current: ${post.status}).`);
    }

    // Direct Publish Mode (Future): requires connected platform APIs. Until the
    // Meta / LinkedIn / X / YouTube integrations + credentials are wired up,
    // direct publishing is unavailable and the engine stays in manual mode.
    if (data.mode === "direct") {
      throw new Error(
        "Direct publishing is not connected yet. Connect the platform APIs (Meta, LinkedIn, X, YouTube) to enable it; use Manual mode for now.",
      );
    }

    const stamp = new Date().toISOString();
    const { error } = await supabase
      .from("studio_posts")
      .update({ status: "published", updated_at: stamp })
      .eq("id", data.id);
    if (error) throw new Error(error.message);

    await supabase.from("studio_publish_log").insert({
      post_id: data.id,
      action: "published",
      status: "ok",
      actor: userId,
      detail: { note: data.note, mode: data.mode, platforms: post.platforms ?? [] },
    });

    return { ok: true, status: "published" as const, mode: data.mode };
  });

/**
 * Direct / automatic publishing — the permanent engine.
 *
 * These functions power the adapter-based architecture: detect platform
 * capability + connected credentials, then publish automatically wherever
 * supported and prepare a manual handoff everywhere else. They are admin-only
 * and the heavy engine is imported lazily inside each handler so the server-only
 * adapter code never leaks into the client bundle.
 */

/** Live connection status for every known platform (admin Settings + routing). */
export const getPlatformConnections = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<PlatformConnection[]> => {
    const { supabase, userId } = context;
    await assertAdmin(supabase, userId);
    const { getConnections } = await import("@/lib/studio/engine.server");
    return getConnections(Object.keys(PLATFORMS));
  });

/**
 * Publish an approved/scheduled post NOW across all its platforms. Auto where
 * credentials are connected, manual handoff elsewhere — detected per platform.
 */
export const publishPostNow = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => IdInput.parse(data))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    await assertAdmin(supabase, userId);

    const { data: post, error } = await supabase
      .from("studio_posts")
      .select("id, status")
      .eq("id", data.id)
      .single();
    if (error) throw new Error(error.message);
    if (!["approved", "scheduled", "partial", "failed", "published"].includes(post.status)) {
      throw new Error(`Only approved/scheduled posts can be published (current: ${post.status}).`);
    }

    const { runPublishForPost } = await import("@/lib/studio/engine.server");
    return runPublishForPost(supabase, data.id, userId);
  });

/** Retry a single failed automatic platform target. */
export const retryPublishTarget = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => z.object({ targetId: z.string().uuid() }).parse(data))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    await assertAdmin(supabase, userId);
    const { retryTarget } = await import("@/lib/studio/engine.server");
    return retryTarget(supabase, data.targetId, userId);
  });

/** Mark a manual platform target as posted (optionally store the permalink). */
export const markManualTargetDone = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    z
      .object({
        targetId: z.string().uuid(),
        permalink: z.string().trim().url().max(500).optional().or(z.literal("")),
      })
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    await assertAdmin(supabase, userId);

    const { data: target, error } = await supabase
      .from("studio_publish_targets")
      .update({
        status: "manual_done",
        permalink: data.permalink || null,
        error: null,
      })
      .eq("id", data.targetId)
      .select("post_id, platform")
      .single();
    if (error) throw new Error(error.message);

    await supabase.from("studio_publish_log").insert({
      post_id: target.post_id,
      action: "manual_posted",
      platform: target.platform,
      status: "ok",
      actor: userId,
      detail: { permalink: data.permalink || null },
    });

    return { ok: true as const };
  });
