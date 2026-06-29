import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/**
 * Review & Approve — the mandatory human approval gate.
 *
 * Nothing schedules or publishes without an explicit approval here. Approval
 * covers the COMPLETE marketing package (content variants + linked creatives),
 * not just the text. Status flow:
 *
 *   draft → pending_review → approved → scheduled / published
 *                         ↘ rejected
 *   (request changes sends an item back to draft with reviewer notes)
 *
 * Credit-light: pure status transitions, no AI calls.
 */

export const REVIEW_DECISIONS = ["approve", "request_changes", "reject"] as const;
export type ReviewDecision = (typeof REVIEW_DECISIONS)[number];

async function assertAdmin(
  supabase: Parameters<Parameters<typeof requireSupabaseAuth>[number]> extends never
    ? never
    : never,
): Promise<never> {
  throw new Error("unused");
}

const SubmitInput = z.object({ id: z.string().uuid() });

/** Send a draft (or a previously-rejected post) into the review queue. */
export const submitForReview = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => SubmitInput.parse(data))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;

    const { data: isAdmin, error: roleErr } = await supabase.rpc("has_role", {
      _user_id: userId,
      _role: "admin",
    });
    if (roleErr) throw new Error(roleErr.message);
    if (!isAdmin) throw new Error("Forbidden: admin role required.");

    const { data: post, error: getErr } = await supabase
      .from("studio_posts")
      .select("id, status, variants")
      .eq("id", data.id)
      .single();
    if (getErr) throw new Error(getErr.message);

    if (!["draft", "rejected"].includes(post.status)) {
      throw new Error(`Only draft or rejected posts can be submitted (current: ${post.status}).`);
    }
    const variants = Array.isArray(post.variants) ? post.variants : [];
    if (variants.length === 0) {
      throw new Error("Add at least one content variant before submitting for review.");
    }

    const { error } = await supabase
      .from("studio_posts")
      .update({ status: "pending_review", updated_at: new Date().toISOString() })
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true, status: "pending_review" as const };
  });

const DecideInput = z.object({
  id: z.string().uuid(),
  decision: z.enum(REVIEW_DECISIONS),
  notes: z.string().trim().max(1000).optional().default(""),
});

/**
 * Reviewer decision on a pending post.
 * - approve         → approved   (ready for scheduling/publishing)
 * - request_changes → draft      (back to the author with notes)
 * - reject          → rejected   (notes required)
 */
export const decideReview = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => DecideInput.parse(data))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;

    const { data: isAdmin, error: roleErr } = await supabase.rpc("has_role", {
      _user_id: userId,
      _role: "admin",
    });
    if (roleErr) throw new Error(roleErr.message);
    if (!isAdmin) throw new Error("Forbidden: admin role required.");

    if ((data.decision === "reject" || data.decision === "request_changes") && !data.notes) {
      throw new Error("Add a note explaining what needs to change.");
    }

    const { data: post, error: getErr } = await supabase
      .from("studio_posts")
      .select("id, status")
      .eq("id", data.id)
      .single();
    if (getErr) throw new Error(getErr.message);
    if (post.status !== "pending_review") {
      throw new Error(`Only posts pending review can be decided (current: ${post.status}).`);
    }

    const nextStatus =
      data.decision === "approve"
        ? "approved"
        : data.decision === "request_changes"
          ? "draft"
          : "rejected";

    const stamp = new Date().toISOString();
    const note =
      data.decision === "approve"
        ? data.notes
          ? `Approved — ${data.notes}`
          : "Approved."
        : data.decision === "request_changes"
          ? `Changes requested — ${data.notes}`
          : `Rejected — ${data.notes}`;

    const { error } = await supabase
      .from("studio_posts")
      .update({
        status: nextStatus,
        review_notes: `[${stamp}] ${note}`,
        updated_at: stamp,
      })
      .eq("id", data.id);
    if (error) throw new Error(error.message);

    return { ok: true, status: nextStatus };
  });
