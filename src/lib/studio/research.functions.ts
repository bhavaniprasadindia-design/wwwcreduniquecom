import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Json } from "@/integrations/supabase/types";
import { clampScore } from "./score.ts";

/**
 * Trend Research — Asset-driven, credit-light, on-demand.
 *
 * Runs only when an admin clicks. It grounds a SINGLE low-cost Lovable AI
 * (Gemini Flash) call in the Business Assets library + Knowledge Base and
 * returns one combined, structured strategic report. Saved to
 * `studio_trend_reports` so it is reused, favorited, re-run and never
 * re-billed automatically.
 */

const RunInput = z.object({
  loans: z.array(z.string().trim().max(80)).max(20).optional().default([]),
  industries: z.array(z.string().trim().max(80)).max(20).optional().default([]),
  cities: z.array(z.string().trim().max(80)).max(20).optional().default([]),
  languages: z.array(z.string().trim().max(40)).max(10).optional().default([]),
  offers: z.array(z.string().trim().max(80)).max(20).optional().default([]),
  campaignTypes: z.array(z.string().trim().max(80)).max(20).optional().default([]),
  customTopic: z.string().trim().max(400).optional().default(""),
  depth: z.enum(["quick", "standard", "deep"]).optional().default("standard"),
});

export type ResearchParams = z.infer<typeof RunInput>;

/** A content idea doubles as a lead-opportunity recommendation. */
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

export interface CalendarItem {
  when: string;
  theme: string;
  channel: string;
  action: string;
}

/** Full structured strategic report. */
export interface StructuredResearchReport {
  opportunity_score: number;
  opportunity_label: "High" | "Medium" | "Low";
  summary: string;
  market_insights: string[];
  target_audience: string[];
  search_trends: string[];
  seo_keywords: string[];
  content_ideas: LeadRecommendation[];
  social_media_angles: string[];
  telugu_content_ideas: string[];
  short_video_ideas: string[];
  lead_magnet_ideas: string[];
  cta_recommendations: string[];
  competitor_observations: string[];
  banking_regulatory_updates: string[];
  seasonal_opportunities: string[];
  risks_compliance_notes: string[];
  ai_recommendations: string[];
  campaign_calendar: CalendarItem[];
  next_action: string;
}

export interface TrendReport {
  id: string;
  title: string;
  source: string;
  status: string;
  is_favorite: boolean;
  recommendations: LeadRecommendation[];
  report: StructuredResearchReport;
  params: ResearchParams;
  created_at: string;
}

const asStringArray = (v: unknown, cap = 24): string[] =>
  (Array.isArray(v) ? v : [])
    .map((x) => String(x ?? "").trim())
    .filter(Boolean)
    .slice(0, cap);

function normalizeRecommendations(value: unknown): LeadRecommendation[] {
  const arr = Array.isArray(value) ? value : [];
  return arr
    .map((raw) => {
      const r = (raw ?? {}) as Record<string, unknown>;
      const opp = String(r.estimated_lead_opportunity ?? "Medium");
      const lang = String(r.language ?? "English");
      return {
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
      } satisfies LeadRecommendation;
    })
    .filter((r) => r.title.length > 0);
}

function normalizeCalendar(value: unknown): CalendarItem[] {
  const arr = Array.isArray(value) ? value : [];
  return arr
    .map((raw) => {
      const r = (raw ?? {}) as Record<string, unknown>;
      return {
        when: String(r.when ?? r.week ?? "").slice(0, 60),
        theme: String(r.theme ?? "").slice(0, 160),
        channel: String(r.channel ?? "").slice(0, 80),
        action: String(r.action ?? "").slice(0, 200),
      } satisfies CalendarItem;
    })
    .filter((c) => c.theme.length > 0 || c.action.length > 0)
    .slice(0, 16);
}

function normalizeReport(value: unknown): StructuredResearchReport {
  const r = (value ?? {}) as Record<string, unknown>;
  const score = clampScore(r.opportunity_score);
  const labelRaw = String(r.opportunity_label ?? "");
  const label = (["High", "Medium", "Low"].includes(labelRaw)
    ? labelRaw
    : score >= 70
      ? "High"
      : score >= 40
        ? "Medium"
        : "Low") as StructuredResearchReport["opportunity_label"];

  return {
    opportunity_score: score,
    opportunity_label: label,
    summary: String(r.summary ?? "").slice(0, 800),
    market_insights: asStringArray(r.market_insights),
    target_audience: asStringArray(r.target_audience),
    search_trends: asStringArray(r.search_trends),
    seo_keywords: asStringArray(r.seo_keywords, 40),
    content_ideas: normalizeRecommendations(r.content_ideas).slice(0, 12),
    social_media_angles: asStringArray(r.social_media_angles),
    telugu_content_ideas: asStringArray(r.telugu_content_ideas),
    short_video_ideas: asStringArray(r.short_video_ideas),
    lead_magnet_ideas: asStringArray(r.lead_magnet_ideas),
    cta_recommendations: asStringArray(r.cta_recommendations),
    competitor_observations: asStringArray(r.competitor_observations),
    banking_regulatory_updates: asStringArray(r.banking_regulatory_updates),
    seasonal_opportunities: asStringArray(r.seasonal_opportunities),
    risks_compliance_notes: asStringArray(r.risks_compliance_notes),
    ai_recommendations: asStringArray(r.ai_recommendations),
    campaign_calendar: normalizeCalendar(r.campaign_calendar),
    next_action: String(r.next_action ?? "").slice(0, 400),
  };
}

function buildTitle(p: ResearchParams): string {
  const topics = [...p.loans, ...p.campaignTypes];
  const where = p.cities.length ? ` · ${p.cities.join(", ")}` : "";
  if (p.customTopic) return `${p.customTopic.slice(0, 70)}${where}`;
  if (topics.length) return `${topics.slice(0, 3).join(", ")}${where}`;
  if (p.industries.length) return `${p.industries.slice(0, 3).join(", ")}${where}`;
  return `Research run${where}`;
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

    const hasSelection =
      data.loans.length ||
      data.industries.length ||
      data.cities.length ||
      data.offers.length ||
      data.campaignTypes.length ||
      data.customTopic.length;
    if (!hasSelection) {
      throw new Error("Pick at least one asset or enter a custom topic.");
    }

    const apiKey = process.env.LOVABLE_API_KEY;
    if (!apiKey) throw new Error("AI is not configured (missing LOVABLE_API_KEY).");

    // Ground in the Knowledge Base (RLS-scoped to admin).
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
      "Advisory-first, trustworthy, India-first, no false promises.";
    const compliance =
      grouped("compliance") ||
      "No guaranteed-approval claims. RBI-compliant, factual tone.";
    const destinations = grouped("destination_url") || "- Default: /contact";

    // Pull the live Business Assets to use as the single source of truth.
    const { data: assetRows } = await supabase
      .from("studio_assets_library")
      .select("category, name")
      .eq("is_active", true);
    const assetsByCat = (cat: string) =>
      (assetRows ?? [])
        .filter((a) => a.category === cat)
        .map((a) => a.name)
        .join(", ") || "(none)";

    const selections = [
      data.loans.length ? `Loan products: ${data.loans.join(", ")}` : "",
      data.industries.length ? `Industries: ${data.industries.join(", ")}` : "",
      data.cities.length ? `Cities: ${data.cities.join(", ")}` : "",
      data.languages.length ? `Languages: ${data.languages.join(", ")}` : "",
      data.offers.length ? `Offers: ${data.offers.join(", ")}` : "",
      data.campaignTypes.length
        ? `Campaign types: ${data.campaignTypes.join(", ")}`
        : "",
      data.customTopic ? `Custom focus: ${data.customTopic}` : "",
    ]
      .filter(Boolean)
      .join("\n");

    const depthNote =
      data.depth === "quick"
        ? "Keep each list to 3-4 of the strongest items."
        : data.depth === "deep"
          ? "Be thorough: 6-8 items per list where useful."
          : "Aim for 4-6 items per list.";

    // Operator "lessons learned" rules — applied to every generation prompt.
    const { getActiveLessons, lessonsPromptBlock } = await import("./memory.server");
    const lessonsBlock = lessonsPromptBlock(await getActiveLessons());

    const system = [
      "You are CredUnique's India-first marketing strategist and financial-services research assistant.",
      "CredUnique is an advisory platform: Strategic Loan Guidance, Business Banking Solutions & Financial Advisory, focused on Telangana (Hyderabad, Warangal, Karimnagar, Khammam) and pan-India.",
      "Produce ONE combined, lead-generation-focused strategic research report for the selected assets.",
      "Stay grounded in the provided Business Assets, Knowledge Base, brand voice and compliance rules.",
      "Map every CTA/destination to a real URL from the destinations list. Never promise guaranteed approval.",
      "Return ONLY valid minified JSON, no markdown, no commentary.",
      lessonsBlock,
    ]
      .filter(Boolean)
      .join(" ");

    const userPrompt = `RESEARCH REQUEST
${selections}
Detail level: ${depthNote}

BUSINESS ASSETS (single source of truth)
Loans: ${assetsByCat("loan")}
Industries: ${assetsByCat("industry")}
Cities: ${assetsByCat("city")}
Languages: ${assetsByCat("language")}
Offers: ${assetsByCat("offer")}
Campaign types: ${assetsByCat("campaign_type")}

KNOWLEDGE BASE
Services / Offers:
${services}

Brand voice:
${brandVoice}

Compliance rules:
${compliance}

Destination URLs (pick CTAs from these):
${destinations}

Return JSON with EXACTLY this shape (fill every field; arrays of short strings unless noted):
{
 "opportunity_score": 0-100 integer,
 "opportunity_label": "High|Medium|Low",
 "summary": "2-3 sentence executive summary",
 "market_insights": ["..."],
 "target_audience": ["specific customer profiles for the selected assets"],
 "search_trends": ["what people are searching now"],
 "seo_keywords": ["high-intent keyword phrases"],
 "content_ideas": [{"title":"","rationale":"why it earns enquiries","estimated_lead_opportunity":"High|Medium|Low","opportunity_reason":"","platform":"Instagram|LinkedIn|YouTube Shorts|WhatsApp|Blog|Facebook","format":"Reel|Carousel|Article|Short Video|Post","language":"English|Telugu|Both","hook":"scroll-stopping line","suggested_cta":"","destination_url":"one URL from destinations"}],
 "social_media_angles": ["..."],
 "telugu_content_ideas": ["ideas in/for Telugu audiences"],
 "short_video_ideas": ["reel/short concepts"],
 "lead_magnet_ideas": ["checklists, calculators, guides"],
 "cta_recommendations": ["..."],
 "competitor_observations": ["what other loan advisors are doing"],
 "banking_regulatory_updates": ["relevant RBI/banking/scheme notes"],
 "seasonal_opportunities": ["festivals, financial-year, tax-season hooks"],
 "risks_compliance_notes": ["claims to avoid, disclaimers to include"],
 "ai_recommendations": ["prioritised next moves"],
 "campaign_calendar": [{"when":"Week 1","theme":"","channel":"","action":""}],
 "next_action": "the single recommended next step"
}`;

    const { aiChatJson, logStudioFailure } = await import("./ai-gateway.server");
    const primaryKey: string = apiKey;

    // Primary structured-research call. When the caller has narrowed the brief
    // heavily (e.g. a specific city + niche loan combination) some models
    // occasionally return an empty / truncated JSON object; that used to
    // present to the user as "The AI returned an empty report" with no clue
    // that a filter was the trigger. Retry once on empty before giving up.
    const callPrimary = (): Promise<unknown> =>
      aiChatJson({
        apiKey: primaryKey,
        model: "google/gemini-3-flash-preview",
        system,
        user: userPrompt,
        module: "research",
        operation: "runTrendResearch",
      });

    let parsed = await callPrimary();
    let report = normalizeReport(parsed);
    const isThin = (r: StructuredResearchReport) =>
      r.content_ideas.length === 0 &&
      r.market_insights.length === 0 &&
      r.seo_keywords.length === 0;
    if (isThin(report)) {
      logStudioFailure("research", "runTrendResearch:empty-retry", new Error("empty parse"), {
        cities: data.cities.length,
        loans: data.loans.length,
      });
      try {
        parsed = await callPrimary();
        report = normalizeReport(parsed);
      } catch (retryErr) {
        logStudioFailure("research", "runTrendResearch:retry-failed", retryErr);
      }
    }

    // Ground the four time-sensitive current-affairs fields in LIVE web search
    // instead of the model's training memory. This runs one extra grounded call
    // (web-search plugin) and overwrites only those four fields. If it fails or
    // returns nothing, the memory-based values from the main call are kept so
    // research never breaks.
    const focus = [
      ...data.loans,
      ...data.industries,
      ...data.campaignTypes,
      data.customTopic,
    ]
      .filter(Boolean)
      .join(", ");
    const where = data.cities.length ? data.cities.join(", ") : "Telangana & pan-India";
    try {
      const groundedPrompt = `Using CURRENT, up-to-date information from live web search for India${
        focus ? ` (focus: ${focus})` : ""
      }, region: ${where}.
Return ONLY minified JSON with EXACTLY these four keys, each an array of 4-6 short, factual, dated strings drawn from real current sources (not memory). Prefer the most recent items and include the month/year where relevant:
{
 "banking_regulatory_updates": ["recent RBI / banking / scheme changes relevant to loans & MSMEs"],
 "seasonal_opportunities": ["current festivals, financial-year, tax-season or seasonal hooks happening now / next"],
 "search_trends": ["what people in India are actually searching about loans & finance right now"],
 "competitor_observations": ["what loan advisors / fintechs / banks are currently doing in marketing"]
}`;
      const groundedRaw = await aiChatJson({
        apiKey,
        model: "google/gemini-3-flash-preview",
        system:
          "You are a financial-services current-affairs researcher for India. Use live web results. Return ONLY valid minified JSON, no markdown, no commentary.",
        user: groundedPrompt,
        module: "research",
        operation: "runTrendResearch:grounded",
        webSearch: true,
      });
      const g = (groundedRaw ?? {}) as Record<string, unknown>;
      const bru = asStringArray(g.banking_regulatory_updates);
      const seo = asStringArray(g.seasonal_opportunities);
      const st = asStringArray(g.search_trends);
      const co = asStringArray(g.competitor_observations);
      if (bru.length) report.banking_regulatory_updates = bru;
      if (seo.length) report.seasonal_opportunities = seo;
      if (st.length) report.search_trends = st;
      if (co.length) report.competitor_observations = co;
    } catch (e) {
      // Non-fatal: keep the main call's values if grounding fails.
      logStudioFailure("research", "runTrendResearch:grounded", e);
    }

    const recommendations = report.content_ideas;
    if (
      recommendations.length === 0 &&
      report.market_insights.length === 0 &&
      report.seo_keywords.length === 0
    ) {
      throw new Error("The AI returned an empty report. Try a different selection.");
    }

    const title = buildTitle(data);

    const { data: inserted, error: insErr } = await supabase
      .from("studio_trend_reports")
      .insert({
        title,
        source: "ai_synthesis",
        status: "ready",
        recommendations: recommendations as unknown as NonNullable<Json>,
        report: report as unknown as NonNullable<Json>,
        params: data as unknown as NonNullable<Json>,
        raw_signals: {
          grounded_entries: entries.length,
          note: "Combined structured research via Lovable AI (Gemini Flash). Current-affairs fields grounded in live web search.",
        } as unknown as NonNullable<Json>,
        created_by: userId,
      })
      .select("id, title, source, status, is_favorite, created_at")
      .single();

    if (insErr) throw new Error(insErr.message);

    return {
      id: inserted.id,
      title: inserted.title,
      source: inserted.source,
      status: inserted.status,
      is_favorite: inserted.is_favorite,
      recommendations,
      report,
      params: data,
      created_at: inserted.created_at,
    };
  });
