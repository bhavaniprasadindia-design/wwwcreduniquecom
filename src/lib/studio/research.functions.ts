import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Json } from "@/integrations/supabase/types";

/**
 * Trend Research — credit-light, on-demand.
 *
 * Runs only when an admin clicks "Run research". It grounds a single
 * low-cost Lovable AI (Gemini Flash) call in the Studio Knowledge Base and
 * returns ranked *lead-opportunity* recommendations (not just trends), then
 * persists them to `studio_trend_reports` so they are reused, never re-billed.
 */

const RunInput = z.object({
  focus: z
    .string()
    .trim()
    .min(2, "Add a short focus, e.g. 'MSME working capital in Hyderabad'")
    .max(280),
  market: z.string().trim().max(120).optional().default("India (Telugu states + pan-India)"),
  count: z.number().int().min(3).max(8).optional().default(6),
});

export interface LeadRecommendation {
  title: string;
  rationale: string;
  estimated_lead_opportunity: "High" | "Medium" | "Low";
  opportunity_reason: string;
  platform: string;
  format: string;
  language: "English" | "Telugu" | "Both";
  hook: string;
  suggested_cta: string;
  destination_url: string;
}

export interface TrendReport {
  id: string;
  title: string;
  source: string;
  status: string;
  recommendations: LeadRecommendation[];
  raw_signals: { focus: string; market: string; grounded_entries: number; note: string };
  created_at: string;
}

const REC_KEYS: (keyof LeadRecommendation)[] = [
  "title",
  "rationale",
  "estimated_lead_opportunity",
  "opportunity_reason",
  "platform",
  "format",
  "language",
  "hook",
  "suggested_cta",
  "destination_url",
];

function normalizeRecommendations(value: unknown): LeadRecommendation[] {
  const arr = Array.isArray(value)
    ? value
    : Array.isArray((value as { recommendations?: unknown })?.recommendations)
      ? (value as { recommendations: unknown[] }).recommendations
      : [];
  return arr
    .map((raw) => {
      const r = (raw ?? {}) as Record<string, unknown>;
      const opp = String(r.estimated_lead_opportunity ?? "Medium");
      const lang = String(r.language ?? "English");
      const out: LeadRecommendation = {
        title: String(r.title ?? "").slice(0, 160),
        rationale: String(r.rationale ?? "").slice(0, 600),
        estimated_lead_opportunity: (["High", "Medium", "Low"].includes(opp)
          ? opp
          : "Medium") as LeadRecommendation["estimated_lead_opportunity"],
        opportunity_reason: String(r.opportunity_reason ?? "").slice(0, 400),
        platform: String(r.platform ?? "").slice(0, 80),
        format: String(r.format ?? "").slice(0, 80),
        language: (["English", "Telugu", "Both"].includes(lang)
          ? lang
          : "English") as LeadRecommendation["language"],
        hook: String(r.hook ?? "").slice(0, 280),
        suggested_cta: String(r.suggested_cta ?? "").slice(0, 160),
        destination_url: String(r.destination_url ?? "").slice(0, 300),
      };
      return out;
    })
    .filter((r) => r.title.length > 0 && REC_KEYS.every((k) => k in r));
}

export const runTrendResearch = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => RunInput.parse(data))
  .handler(async ({ data, context }): Promise<TrendReport> => {
    const { supabase, userId } = context;

    // Authorize: admins only.
    const { data: isAdmin, error: roleErr } = await supabase.rpc("has_role", {
      _user_id: userId,
      _role: "admin",
    });
    if (roleErr) throw new Error(roleErr.message);
    if (!isAdmin) throw new Error("Forbidden: admin role required.");

    const apiKey = process.env.LOVABLE_API_KEY;
    if (!apiKey) throw new Error("AI is not configured (missing LOVABLE_API_KEY).");

    // Ground in the Knowledge Base (RLS-scoped to admin).
    const { data: kb } = await supabase
      .from("studio_knowledge_base")
      .select("entry_type, title, content")
      .eq("is_active", true)
      .order("entry_type", { ascending: true });

    const entries = kb ?? [];
    const grouped = (type: string) =>
      entries
        .filter((e) => e.entry_type === type)
        .map((e) => `- ${e.title}: ${e.content}`)
        .join("\n");

    const services = grouped("services") || "(none provided)";
    const brandVoice = grouped("brand_voice") || "Advisory-first, trustworthy, India-first, no false promises.";
    const compliance = grouped("compliance") || "No guaranteed-approval claims. RBI-compliant, factual tone.";
    const destinations = grouped("destination_url") || "- Default: /contact";

    const system = [
      "You are CredUnique's India-first marketing strategist.",
      "CredUnique is an advisory platform: Strategic Loan Guidance, Business Banking Solutions & Financial Advisory.",
      "Produce ranked LEAD-OPPORTUNITY recommendations (content ideas that will generate enquiries), not generic trends.",
      "Stay strictly grounded in the provided Knowledge Base. Respect brand voice and compliance rules.",
      "Every recommendation MUST map a CTA to a real destination URL from the Knowledge Base destinations list.",
      "Return ONLY valid JSON.",
    ].join(" ");

    const userPrompt = `Focus: ${data.focus}
Target market: ${data.market}
Generate ${data.count} recommendations.

KNOWLEDGE BASE
Services / Offers:
${services}

Brand voice:
${brandVoice}

Compliance rules:
${compliance}

Destination URLs (pick CTAs from these):
${destinations}

Return JSON with this exact shape:
{"recommendations":[{"title":"string","rationale":"why this earns enquiries now","estimated_lead_opportunity":"High|Medium|Low","opportunity_reason":"short why for the rating","platform":"Instagram|LinkedIn|YouTube Shorts|WhatsApp|Blog|Facebook","format":"Reel|Carousel|Article|Short Video|Post","language":"English|Telugu|Both","hook":"scroll-stopping opening line","suggested_cta":"action-oriented CTA","destination_url":"one URL from the destinations list"}]}`;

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

    if (res.status === 429) {
      throw new Error("AI is rate-limited right now. Please try again in a moment.");
    }
    if (res.status === 402) {
      throw new Error("AI credits are exhausted. Add credits to continue.");
    }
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
      // Try to salvage a JSON object substring.
      const m = content.match(/\{[\s\S]*\}/);
      parsed = m ? JSON.parse(m[0]) : { recommendations: [] };
    }

    const recommendations = normalizeRecommendations(parsed);
    if (recommendations.length === 0) {
      throw new Error("The AI returned no usable recommendations. Try a more specific focus.");
    }

    const title = `${data.focus.slice(0, 80)} — ${recommendations.length} lead ideas`;
    const raw_signals = {
      focus: data.focus,
      market: data.market,
      grounded_entries: entries.length,
      note: "Generated on-demand from the Knowledge Base via Lovable AI (Gemini Flash).",
    };

    const { data: inserted, error: insErr } = await supabase
      .from("studio_trend_reports")
      .insert({
        title,
        source: "ai_synthesis",
        status: "ready",
        recommendations: recommendations as unknown as object,
        raw_signals: raw_signals as unknown as object,
        created_by: userId,
      })
      .select("id, title, source, status, recommendations, raw_signals, created_at")
      .single();

    if (insErr) throw new Error(insErr.message);

    return {
      id: inserted.id,
      title: inserted.title,
      source: inserted.source,
      status: inserted.status,
      recommendations,
      raw_signals,
      created_at: inserted.created_at,
    };
  });
