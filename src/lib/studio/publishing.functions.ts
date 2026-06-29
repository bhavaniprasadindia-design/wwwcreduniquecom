import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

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
