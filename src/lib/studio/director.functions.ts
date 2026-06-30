import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Json } from "@/integrations/supabase/types";
import {
  emptyStages,
  computeHealth,
  OBJECTIVE_LABEL,
  type StrategyBrief,
  type ContentMixItem,
  type ChecklistItem,
} from "./director.ts";

/**
 * AI Marketing Director — strategy brief generation.
 *
 * Credit-light, on-demand: one low-cost Lovable AI (Gemini Flash) call,
 * grounded in the Business Assets library + Knowledge Base + Brand voice,
 * turns a business OBJECTIVE plus the Director's clarifying answers into a
 * structured strategy brief. The brief carries the Director's own strategy &
 * compliance self-assessment, which seeds the Campaign Health Score. Saved to
 * `studio_campaigns` so it is reused and never re-billed automatically.
 */

const BriefInput = z.object({
  objective: z.string().trim().min(1).max(60),
  priority: z.enum(["High", "Medium", "Low"]).default("Medium"),
  inputs: z.object({
    city: z.string().trim().max(120).default(""),
    audience: z.string().trim().max(160).default(""),
    loanProduct: z.string().trim().max(160).default(""),
    offer: z.string().trim().max(200).default(""),
    channel: z.enum(["Organic", "Paid", "Both"]).default("Organic"),
    timeline: z.string().trim().max(120).default(""),
    budget: z.string().trim().max(120).default(""),
    notes: z.string().trim().max(600).default(""),
  }),
});

export type BriefParams = z.infer<typeof BriefInput>;

/* --------------------------- normalisers --------------------------- */

const asStringArray = (v: unknown, cap = 12): string[] =>
  (Array.isArray(v) ? v : [])
    .map((x) => String(x ?? "").trim())
    .filter(Boolean)
    .slice(0, cap);

function normalizeMix(value: unknown): ContentMixItem[] {
  const arr = Array.isArray(value) ? value : [];
  return arr
    .map((raw) => {
      const r = (raw ?? {}) as Record<string, unknown>;
      const count = Number(r.count);
      return {
        format: String(r.format ?? "").slice(0, 80),
        count: Number.isFinite(count) ? Math.max(1, Math.min(20, Math.round(count))) : 1,
        theme: String(r.theme ?? "").slice(0, 160),
      } satisfies ContentMixItem;
    })
    .filter((m) => m.format.length > 0)
    .slice(0, 10);
}

function normalizeChecklist(value: unknown): ChecklistItem[] {
  const arr = Array.isArray(value) ? value : [];
  return arr
    .map((raw) => {
      const r = (raw ?? {}) as Record<string, unknown>;
      return {
        question: String(r.question ?? "").slice(0, 160),
        answer: String(r.answer ?? "").slice(0, 280),
      } satisfies ChecklistItem;
    })
    .filter((c) => c.question.length > 0)
    .slice(0, 12);
}

function clampScore(v: unknown, fallback = 70): number {
  const n = Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(0, Math.min(100, Math.round(n)));
}

function normalizeBrief(value: unknown): StrategyBrief {
  const r = (value ?? {}) as Record<string, unknown>;
  return {
    objective_restated: String(r.objective_restated ?? "").slice(0, 400),
    target_audience: String(r.target_audience ?? "").slice(0, 400),
    pain_point: String(r.pain_point ?? "").slice(0, 400),
    big_idea: String(r.big_idea ?? "").slice(0, 500),
    platforms: asStringArray(r.platforms, 8),
    content_mix: normalizeMix(r.content_mix),
    creative_style: String(r.creative_style ?? "").slice(0, 400),
    messaging_pillars: asStringArray(r.messaging_pillars, 8),
    compliance_notes: asStringArray(r.compliance_notes, 8),
    success_metric: String(r.success_metric ?? "").slice(0, 200),
    director_checklist: normalizeChecklist(r.director_checklist),
    strategy_score: clampScore(r.strategy_score),
    compliance_score: clampScore(r.compliance_score),
    recommended_next_step: String(r.recommended_next_step ?? "").slice(0, 400),
  };
}

/* --------------------------- server fn ----------------------------- */

export const generateDirectorBrief = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => BriefInput.parse(data))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;

    const { data: isAdmin, error: roleErr } = await supabase.rpc("has_role", {
      _user_id: userId,
      _role: "admin",
    });
    if (roleErr) throw new Error(roleErr.message);
    if (!isAdmin) throw new Error("Forbidden: admin role required.");

    const apiKey = process.env.LOVABLE_API_KEY;
    if (!apiKey) throw new Error("AI is not configured (missing LOVABLE_API_KEY).");

    // Ground in the Knowledge Base.
    const { data: kb } = await supabase
      .from("studio_knowledge_base")
      .select("entry_type, title, content")
      .eq("is_active", true);
    const entries = kb ?? [];
    const grouped = (type: string) =>
      entries
        .filter((e) => e.entry_type === type)
        .map((e) => `- ${e.title}: ${e.content}`)
        .join("\n");

    const services = grouped("services") || "(none provided)";
    const brandVoice =
      grouped("brand_voice") ||
      "Advisory-first, trustworthy, India-first, no false promises. CredUnique is a financial advisory, NOT a lender.";
    const compliance =
      grouped("compliance") ||
      "No guaranteed-approval or guaranteed-outcome claims. RBI-compliant, factual, advisory tone.";
    const destinations = grouped("destination_url") || "- Default: /contact";

    // Live Business Assets as the single source of truth.
    const { data: assetRows } = await supabase
      .from("studio_assets_library")
      .select("category, name")
      .eq("is_active", true);
    const assetsByCat = (cat: string) =>
      (assetRows ?? [])
        .filter((a) => a.category === cat)
        .map((a) => a.name)
        .join(", ") || "(none)";

    const objectiveLabel = OBJECTIVE_LABEL[data.objective] ?? data.objective;
    const i = data.inputs;
    const briefInputs = [
      `Business objective: ${objectiveLabel}`,
      `Campaign priority: ${data.priority}`,
      i.city ? `Target city/region: ${i.city}` : "",
      i.audience ? `Audience: ${i.audience}` : "",
      i.loanProduct ? `Loan/product focus: ${i.loanProduct}` : "",
      i.offer ? `Offer: ${i.offer}` : "",
      `Channel approach: ${i.channel}`,
      i.timeline ? `Timeline: ${i.timeline}` : "",
      i.budget ? `Budget: ${i.budget}` : "",
      i.notes ? `Extra notes: ${i.notes}` : "",
    ]
      .filter(Boolean)
      .join("\n");

    const system = [
      "You are the CredUnique Marketing Director — a senior strategist whose behaviour is modelled on the best practices of experienced Indian financial-marketing agencies.",
      "CredUnique is an India-first financial ADVISORY brand (loan guidance, business banking solutions, financial advisory). It is NOT a lender and never guarantees approvals or outcomes.",
      "Think like a director, not a content bot: start from the business objective, define the audience and their real pain point, choose a sharp campaign angle, then a platform + content mix that fits the objective and channel approach.",
      "Ground everything in the brand voice, services, compliance rules and the Business Assets below. Prefer the listed cities, industries, loans, offers and campaign types.",
      "Be realistic and credit-aware: recommend a focused, executable plan, not an exhaustive one.",
      "Output ONLY a single JSON object (no markdown, no prose) with EXACTLY these keys:",
      `{
 "objective_restated": "one crisp sentence restating the business goal in marketing terms",
 "target_audience": "specific audience profile",
 "pain_point": "the core problem this campaign solves for them",
 "big_idea": "the campaign angle / central creative idea",
 "platforms": ["the 2-4 best platforms for this objective"],
 "content_mix": [{"format":"Reel|Carousel|Article|Short Video|Post|Story","count":1,"theme":"what it covers"}],
 "creative_style": "visual & tonal direction for the creatives",
 "messaging_pillars": ["3-5 key messages to repeat"],
 "compliance_notes": ["advisory-safe rules & disclaimers for this campaign"],
 "success_metric": "the single metric that proves this campaign worked",
 "director_checklist": [{"question":"the strategist question","answer":"the director's answer for THIS campaign"}],
 "strategy_score": 0-100 integer (how strong & coherent this strategy is),
 "compliance_score": 0-100 integer (confidence the plan stays advisory-safe),
 "recommended_next_step": "the single next action (usually: run research on these topics)"
}`,
      "For director_checklist, answer these questions for this campaign: objective, audience, pain point, campaign angle, platforms, content mix, creative style, compliance, brand fit, and what to learn/measure.",
    ].join("\n");

    const userPrompt = [
      "=== BRAND VOICE ===",
      brandVoice,
      "=== SERVICES ===",
      services,
      "=== COMPLIANCE RULES ===",
      compliance,
      "=== DESTINATION URLS ===",
      destinations,
      "=== BUSINESS ASSETS (single source of truth) ===",
      `Loans: ${assetsByCat("loan")}`,
      `Industries: ${assetsByCat("industry")}`,
      `Cities: ${assetsByCat("city")}`,
      `Languages: ${assetsByCat("language")}`,
      `Offers: ${assetsByCat("offer")}`,
      `Campaign types: ${assetsByCat("campaign_type")}`,
      "=== THIS CAMPAIGN ===",
      briefInputs,
      "",
      "Produce the strategy brief now as the JSON object.",
    ].join("\n");

    let res: Response;
    try {
      res = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "google/gemini-3-flash-preview",
          messages: [
            { role: "system", content: system },
            { role: "user", content: userPrompt },
          ],
          response_format: { type: "json_object" },
        }),
      });
    } catch (e) {
      throw new Error(`AI request failed: ${(e as Error).message}`);
    }

    if (res.status === 429)
      throw new Error("AI is rate-limited right now. Please try again in a moment.");
    if (res.status === 402)
      throw new Error("AI credits are exhausted. Add credits to continue.");
    if (!res.ok) {
      const body = await res.text().catch(() => "");
      throw new Error(`AI error ${res.status}: ${body.slice(0, 300)}`);
    }

    const payload = (await res.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    const content = payload.choices?.[0]?.message?.content ?? "";
    let parsed: unknown;
    try {
      parsed = JSON.parse(content);
    } catch {
      const m = content.match(/\{[\s\S]*\}/);
      parsed = m ? JSON.parse(m[0]) : {};
    }

    const brief = normalizeBrief(parsed);
    if (!brief.big_idea && !brief.target_audience && brief.content_mix.length === 0) {
      throw new Error("The Director returned an empty brief. Adjust the inputs and try again.");
    }

    const stages = emptyStages();
    const health = computeHealth(brief, stages, null);
    const name = `${objectiveLabel}${data.inputs.city ? ` · ${data.inputs.city}` : ""}`;

    const { data: inserted, error: insErr } = await supabase
      .from("studio_campaigns")
      .insert({
        name: name.slice(0, 140),
        objective: data.objective,
        priority: data.priority,
        inputs: data.inputs as unknown as Json,
        brief: brief as unknown as Json,
        stages: stages as unknown as Json,
        health: health as unknown as Json,
        recommendation: brief.recommended_next_step,
        status: "brief",
        created_by: userId,
      })
      .select("id")
      .single();

    if (insErr) throw new Error(insErr.message);

    return { id: inserted.id, brief, health, name };
  });

/**
 * Recompute a campaign's stages + Health Score from a partial stage update and
 * the campaign's recorded post metrics. Credit-free (no AI). Used when the
 * Director marks research/content/creative as approved or after results land.
 */
export const updateCampaignStages = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    z
      .object({
        id: z.string().uuid(),
        stages: z.record(z.string(), z.enum(["pending", "in_progress", "approved", "done"])),
      })
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;

    const { data: isAdmin } = await supabase.rpc("has_role", {
      _user_id: userId,
      _role: "admin",
    });
    if (!isAdmin) throw new Error("Forbidden: admin role required.");

    const { data: row, error } = await supabase
      .from("studio_campaigns")
      .select("brief, stages")
      .eq("id", data.id)
      .single();
    if (error) throw new Error(error.message);

    const stages = {
      ...emptyStages(),
      ...((row.stages ?? {}) as Record<string, unknown>),
      ...data.stages,
    } as Parameters<typeof computeHealth>[1];
    const brief = (row.brief ?? null) as StrategyBrief | null;

    // Aggregate metrics from posts linked to this campaign.
    const { data: posts } = await supabase
      .from("studio_posts")
      .select("id")
      .eq("campaign_id", data.id);
    const postIds = (posts ?? []).map((p) => p.id);
    let metrics: Parameters<typeof computeHealth>[2] = null;
    if (postIds.length) {
      const { data: m } = await supabase
        .from("studio_post_metrics")
        .select("reach, likes, comments, shares, clicks, leads_count")
        .in("post_id", postIds);
      if (m && m.length) {
        metrics = m.reduce(
          (acc, r) => ({
            reach: acc.reach + (r.reach ?? 0),
            engagement:
              acc.engagement + (r.likes ?? 0) + (r.comments ?? 0) + (r.shares ?? 0),
            clicks: acc.clicks + (r.clicks ?? 0),
            leads: acc.leads + (r.leads_count ?? 0),
          }),
          { reach: 0, engagement: 0, clicks: 0, leads: 0 },
        );
      }
    }

    const health = computeHealth(brief, stages, metrics);

    const { error: upErr } = await supabase
      .from("studio_campaigns")
      .update({
        stages: stages as unknown as Json,
        health: health as unknown as Json,
      })
      .eq("id", data.id);
    if (upErr) throw new Error(upErr.message);

    return { stages, health };
  });
