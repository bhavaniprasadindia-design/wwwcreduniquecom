import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  BUSINESS_OBJECTIVES,
  DEFAULT_OBJECTIVE,
  objectiveByValue,
} from "./objectives";
import { CREATIVE_CONCEPTS, CONCEPT_FAMILIES, conceptByValue, type CreativeConcept } from "./concepts";
import { PLATFORM_OUTPUT_VALUES } from "./formats";
import {
  ANGLE_OPTIONS,
  VOICE_OPTIONS,
  PERSONA_OPTIONS,
  OCCASION_OPTIONS,
  DEFAULT_ANGLE,
  DEFAULT_VOICE,
  DEFAULT_PERSONA,
  DEFAULT_OCCASION,
  snapMessageOption,
} from "./message-direction";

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
  angle: string;
  voice: string;
  persona: string;
  occasion: string;
  concepts: CampaignPlanConcept[];
  platforms: string[];
}

const DEFAULT_PLATFORMS = [
  "instagram_post",
  "facebook_post",
  "linkedin_post",
  "whatsapp_status",
];

// Default concepts span DISTINCT visual families so even the fallback plan is
// varied (no five office scenes).
const DEFAULT_CONCEPTS = [
  "premium_corporate",
  "family_keys_handover",
  "financial_growth_dashboard",
  "loan_consultation",
  "real_estate_premium",
  "success_story",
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

/**
 * Snap the AI's concept picks into valid concepts while ENFORCING the No-Repeat
 * Rule: prefer one concept per visual family so no campaign is five variations
 * of the same shot. Falls back to family-spanning defaults if too few remain.
 */
function snapConcepts(v: unknown): CampaignPlanConcept[] {
  const primary: CreativeConcept[] = [];
  const overflow: CreativeConcept[] = [];
  const seen = new Set<string>();
  const usedFamilies = new Set<string>();

  const add = (value: string) => {
    const c = conceptByValue(value);
    if (!c || seen.has(c.value)) return;
    seen.add(c.value);
    // First concept of a family goes to primary; later same-family picks are
    // held back as overflow so variety wins first.
    if (usedFamilies.has(c.family)) {
      overflow.push(c);
    } else {
      usedFamilies.add(c.family);
      primary.push(c);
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

  // Ensure at least 4 concepts, always preferring fresh families first.
  if (primary.length < 4) {
    for (const dc of DEFAULT_CONCEPTS) {
      if (primary.length >= 5) break;
      const c = conceptByValue(dc);
      if (c && !seen.has(c.value) && !usedFamilies.has(c.family)) {
        seen.add(c.value);
        usedFamilies.add(c.family);
        primary.push(c);
      }
    }
  }

  // Combine: family-diverse picks first, then any same-family overflow to top up.
  const ordered = [...primary, ...overflow].slice(0, 7);
  return ordered.map((c) => ({ value: c.value, label: c.label }));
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
    angle: DEFAULT_ANGLE,
    voice: DEFAULT_VOICE,
    persona: DEFAULT_PERSONA,
    occasion: DEFAULT_OCCASION,
    concepts: snapConcepts(DEFAULT_CONCEPTS),
    platforms: DEFAULT_PLATFORMS,
  };
}

const PlanInput = z.object({
  brief: z.string().trim().min(3, "Describe the campaign you want.").max(20000),
  referenceImage: z
    .string()
    .trim()
    .max(30_000_000, "Reference image is too large.")
    .optional(),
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
    // Present the Creative Style Library grouped by visual family so the Director
    // can deliberately spread its picks across families (the No-Repeat Rule).
    const byFamily = new Map<string, CreativeConcept[]>();
    for (const c of CREATIVE_CONCEPTS) {
      const arr = byFamily.get(c.family) ?? [];
      arr.push(c);
      byFamily.set(c.family, arr);
    }
    const conceptLibrary = [...byFamily.entries()]
      .map(([fam, list]) => {
        const famLabel = CONCEPT_FAMILIES[fam] ?? fam;
        return `• ${famLabel}: ${list.map((c) => `${c.value} (${c.label})`).join(", ")}`;
      })
      .join("\n");
    const platformList = PLATFORM_OUTPUT_VALUES.join(", ");

    const system = [
      "You are the Creative Director for CredUnique, a premium India-first financial-advisory brand (Strategic Loan Guidance, Business Banking & Financial Advisory). CredUnique is NOT a lender and never promises approvals or guaranteed outcomes.",
      "Think like a top advertising-agency Creative Director, not an image generator. Before choosing concepts, reason internally: What story am I telling? Who is the audience? What emotion should they feel? Which completely different visual styles will make this campaign feel fresh and premium? Then choose.",
      "Read the operator's free-text brief and produce a COMPLETE, structured campaign plan. Be decisive: infer sensible values for anything the operator did not state.",
      "Return STRICT JSON only with this exact shape:",
      '{"campaignName": string, "objective": string, "audience": string, "businessGoal": string, "marketingAngle": string, "tone": string, "visualDirection": string, "colourMood": string, "cta": string, "angle": string, "voice": string, "persona": string, "occasion": string, "concepts": string[], "platforms": string[]}',
      `objective MUST be one of these values: ${objectiveList}.`,
      "This is the CredUnique Creative Style Library, grouped by visual family:",
      conceptLibrary,
      "concepts MUST be 4-6 values chosen from the library above. CRITICAL NO-REPEAT RULE: pick each concept from a DIFFERENT visual family so every creative feels designed by a different agency — never pick two concepts from the same family, and never make a campaign of only office/corporate scenes. Deliberately mix e.g. a corporate shot, a human/family moment, a product or property visual, and a data/illustration treatment. Aim for less than 30% visual similarity between any two picks.",
      "For a Home Loan campaign, a strong diverse set looks like: premium_corporate, family_keys_handover, real_estate_premium, financial_growth_dashboard, loan_consultation — NOT three office scenes.",
      `platforms MUST be values chosen from: ${platformList}. Map the operator's mentioned channels; if none stated, choose a sensible mix.`,
      "Also decide these 4 message-direction fields based on the brief:",
      `angle MUST be one of: ${ANGLE_OPTIONS.map((o) => o.value).join(", ")}. This is WHY the customer is borrowing — infer from the brief's context.`,
      `voice MUST be one of: ${VOICE_OPTIONS.map((o) => o.value).join(", ")}. This is HOW CredUnique presents itself in this campaign's tone.`,
      `persona MUST be one of: ${PERSONA_OPTIONS.map((o) => o.value).join(", ")}. This is WHO the target customer is — infer from the brief's audience description.`,
      `occasion MUST be one of: ${OCCASION_OPTIONS.map((o) => o.value).join(", ")}. Only pick a specific festival/season if the brief mentions it or the current date is genuinely close to it; otherwise use "none".`,
      "campaignName: short, human, Title Case (e.g. 'Home Loan Awareness'). tone: 3 words separated by ' • '. cta: a single short action phrase. Keep every field concise and free of guaranteed-outcome language.",
    ].join("\n");

    try {
      const raw = (await aiChatJson({
        apiKey,
        model: "google/gemini-3-flash-preview",
        system,
        user: `BRIEF:\n${data.brief}${data.referenceImage ? "\n\nA reference image is attached. Use it as visual/mood inspiration when choosing concepts, colour mood and visual direction." : ""}`,
        module: "creative",
        operation: "planCampaign",
        timeoutMs: 30_000,
        userImageUrl: data.referenceImage,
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
        angle: snapMessageOption(ANGLE_OPTIONS, raw.angle, DEFAULT_ANGLE),
        voice: snapMessageOption(VOICE_OPTIONS, raw.voice, DEFAULT_VOICE),
        persona: snapMessageOption(PERSONA_OPTIONS, raw.persona, DEFAULT_PERSONA),
        occasion: snapMessageOption(OCCASION_OPTIONS, raw.occasion, DEFAULT_OCCASION),
        concepts: snapConcepts(raw.concepts),
        platforms: snapPlatforms(raw.platforms),
      };
    } catch (e) {
      logStudioFailure("creative", "planCampaign", e);
      return fallback;
    }
  });
