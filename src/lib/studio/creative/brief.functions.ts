import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  BUSINESS_OBJECTIVES,
  DEFAULT_OBJECTIVE,
  objectiveByValue,
} from "./objectives";
import { CREATIVE_CONCEPTS, conceptByValue } from "./concepts";
import { PLATFORM_OUTPUT_VALUES } from "./formats";

/**
 * Creative Brief → editable AI campaign plan (server-only logic).
 *
 * The operator describes a campaign in plain English ("a premium Home Loan
 * campaign for young IT professionals in Hyderabad, blue & gold, Facebook +
 * Instagram + LinkedIn…"). This turns that into a structured, EDITABLE plan the
 * operator can tweak before generating. It never generates images — it only
 * plans. On any AI failure it returns a safe brand-derived plan so the UI never
 * hard-fails.
 */

export interface CampaignPlanConcept {
  value: string;
  label: string;
}

export interface CampaignPlan {
  campaignName: string;
  objective: string;
  audience: string;
  businessGoal: string;
  marketingAngle: string;
  tone: string;
  visualDirection: string;
  colourMood: string;
  cta: string;
  concepts: CampaignPlanConcept[];
  platforms: string[];
}

const DEFAULT_PLATFORMS = [
  "instagram_post",
  "facebook_post",
  "linkedin_post",
  "whatsapp_status",
];

const DEFAULT_CONCEPTS = [
  "premium_corporate",
  "modern_banking_office",
  "success_story",
  "clean_minimal_white",
  "financial_growth",
];

function toStr(v: unknown, fallback: string): string {
  return typeof v === "string" && v.trim() ? v.trim().replace(/\s+/g, " ") : fallback;
}

function snapObjective(v: unknown): string {
  if (typeof v === "string") {
    const s = v.trim().toLowerCase();
    const exact = BUSINESS_OBJECTIVES.find((o) => o.value === s);
    if (exact) return exact.value;
    const byLabel = BUSINESS_OBJECTIVES.find((o) => o.label.toLowerCase() === s);
    if (byLabel) return byLabel.value;
    const partial = BUSINESS_OBJECTIVES.find(
      (o) => s.includes(o.value.replace(/_/g, " ")) || s.includes(o.label.toLowerCase()),
    );
    if (partial) return partial.value;
  }
  return DEFAULT_OBJECTIVE;
}

function snapConcepts(v: unknown): CampaignPlanConcept[] {
  const out: CampaignPlanConcept[] = [];
  const seen = new Set<string>();
  const add = (value: string) => {
    const c = conceptByValue(value);
    if (c && !seen.has(c.value)) {
      seen.add(c.value);
      out.push({ value: c.value, label: c.label });
    }
  };
  if (Array.isArray(v)) {
    for (const item of v) {
      if (typeof item === "string") {
        add(item.trim().toLowerCase().replace(/[^a-z0-9]+/g, "_"));
      } else if (item && typeof item === "object" && typeof (item as { value?: unknown }).value === "string") {
        add((item as { value: string }).value.trim().toLowerCase());
      }
    }
  }
  // Ensure at least 4 concepts so the campaign has real variety.
  if (out.length < 4) {
    for (const dc of DEFAULT_CONCEPTS) {
      if (out.length >= 5) break;
      add(dc);
    }
  }
  return out.slice(0, 7);
}

function snapPlatforms(v: unknown): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  const add = (p: string) => {
    if (PLATFORM_OUTPUT_VALUES.includes(p) && !seen.has(p)) {
      seen.add(p);
      out.push(p);
    }
  };
  if (Array.isArray(v)) {
    for (const item of v) {
      if (typeof item !== "string") continue;
      const s = item.trim().toLowerCase().replace(/[^a-z0-9]+/g, "_");
      add(s);
      // Common shorthand mapping.
      if (s.includes("instagram") && !s.includes("story")) add("instagram_post");
      if (s.includes("story")) add("instagram_story");
      if (s.includes("facebook")) add("facebook_post");
      if (s.includes("linkedin")) add("linkedin_post");
      if (s.includes("youtube")) add("youtube_thumbnail");
      if (s.includes("whatsapp")) add("whatsapp_status");
      if (s.includes("pinterest")) add("pinterest_pin");
    }
  }
  return out.length ? out : DEFAULT_PLATFORMS;
}

/** Safe, brand-derived fallback plan built directly from the brief. */
function fallbackPlan(brief: string): CampaignPlan {
  const objective = objectiveByValue(DEFAULT_OBJECTIVE);
  return {
    campaignName: toStr(brief.slice(0, 48), "CredUnique Campaign"),
    objective: objective.value,
    audience: "Indian business owners and professionals",
    businessGoal: "Generate qualified enquiries",
    marketingAngle: objective.copyAngle.slice(0, 160),
    tone: "Professional • Trustworthy • Premium",
    visualDirection: "Premium India-first corporate banking aesthetic",
    colourMood: "Navy blue and gold, clean and premium",
    cta: objective.ctas[0],
    concepts: snapConcepts(DEFAULT_CONCEPTS),
    platforms: DEFAULT_PLATFORMS,
  };
}

const PlanInput = z.object({
  brief: z.string().trim().min(3, "Describe the campaign you want.").max(2000),
});

export const planCampaign = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => PlanInput.parse(data))
  .handler(async ({ data, context }): Promise<CampaignPlan> => {
    const { supabase, userId } = context;
    const { data: isAdmin, error: roleErr } = await supabase.rpc("has_role", {
      _user_id: userId,
      _role: "admin",
    });
    if (roleErr) throw new Error(roleErr.message);
    if (!isAdmin) throw new Error("Forbidden: admin role required.");

    const apiKey = process.env.LOVABLE_API_KEY;
    const fallback = fallbackPlan(data.brief);
    if (!apiKey) return fallback;

    const { aiChatJson, logStudioFailure } = await import("../ai-gateway.server");

    const objectiveList = BUSINESS_OBJECTIVES.map((o) => `${o.value} (${o.label})`).join(", ");
    const conceptList = CREATIVE_CONCEPTS.map((c) => `${c.value} (${c.label})`).join(", ");
    const platformList = PLATFORM_OUTPUT_VALUES.join(", ");

    const system = [
      "You are the Creative Director for CredUnique, a premium India-first financial-advisory brand (Strategic Loan Guidance, Business Banking & Financial Advisory). CredUnique is NOT a lender and never promises approvals or guaranteed outcomes.",
      "Read the operator's free-text brief and produce a COMPLETE, structured campaign plan. Be decisive: infer sensible values for anything the operator did not state.",
      "Return STRICT JSON only with this exact shape:",
      '{"campaignName": string, "objective": string, "audience": string, "businessGoal": string, "marketingAngle": string, "tone": string, "visualDirection": string, "colourMood": string, "cta": string, "concepts": string[], "platforms": string[]}',
      `objective MUST be one of these values: ${objectiveList}.`,
      `concepts MUST be 4-6 values chosen from: ${conceptList}. Pick concepts that give real visual variety and suit the brief.`,
      `platforms MUST be values chosen from: ${platformList}. Map the operator's mentioned channels; if none stated, choose a sensible mix.`,
      "campaignName: short, human, Title Case (e.g. 'Home Loan Awareness'). tone: 3 words separated by ' • '. cta: a single short action phrase. Keep every field concise and free of guaranteed-outcome language.",
    ].join("\n");

    try {
      const raw = (await aiChatJson({
        apiKey,
        model: "google/gemini-3-flash-preview",
        system,
        user: `BRIEF:\n${data.brief}`,
        module: "creative",
        operation: "planCampaign",
        timeoutMs: 30_000,
      })) as Record<string, unknown>;

      return {
        campaignName: toStr(raw.campaignName, fallback.campaignName).slice(0, 60),
        objective: snapObjective(raw.objective),
        audience: toStr(raw.audience, fallback.audience).slice(0, 160),
        businessGoal: toStr(raw.businessGoal, fallback.businessGoal).slice(0, 160),
        marketingAngle: toStr(raw.marketingAngle, fallback.marketingAngle).slice(0, 240),
        tone: toStr(raw.tone, fallback.tone).slice(0, 80),
        visualDirection: toStr(raw.visualDirection, fallback.visualDirection).slice(0, 160),
        colourMood: toStr(raw.colourMood, fallback.colourMood).slice(0, 120),
        cta: toStr(raw.cta, fallback.cta).slice(0, 60),
        concepts: snapConcepts(raw.concepts),
        platforms: snapPlatforms(raw.platforms),
      };
    } catch (e) {
      logStudioFailure("creative", "planCampaign", e);
      return fallback;
    }
  });
