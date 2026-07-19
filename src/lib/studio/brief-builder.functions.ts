/**
 * Brief builder — two modes:
 *  1. "expand" — take an existing seed (whatever is in the Nirmana textarea)
 *     and sharpen it into a fuller brief, inferring audience/hook/tone.
 *  2. "quick"  — fresh quick inputs (product/angle/audience/notes) when the
 *     Nirmana textarea is empty. Legacy path.
 *
 * Grounding: before calling the AI, we pull real business context from the
 * Knowledge Base (studio_knowledge_base) and the Brand Assets profile
 * (studio_brand_profile) so Vani stays consistent with actual products,
 * brand voice, and CTAs — instead of relying on hardcoded generic facts.
 */
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

const Input = z.object({
  seed: z.string().trim().max(4000).optional().default(""),
  emphasis: z.string().trim().max(500).optional().default(""),
  product: z.string().trim().max(200).optional().default(""),
  angle: z.string().trim().max(500).optional().default(""),
  audience: z.string().trim().max(300).optional().default(""),
  notes: z.string().trim().max(500).optional().default(""),
});

function clip(s: string, max: number): string {
  return s.length > max ? s.slice(0, max - 1) + "…" : s;
}

export const buildBriefFromInputs = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => Input.parse(data))
  .handler(async ({ data, context }): Promise<{ brief: string }> => {
    const { supabase, userId } = context;

    const { data: isAdmin, error: roleErr } = await supabase.rpc("has_role", {
      _user_id: userId,
      _role: "admin",
    });
    if (roleErr) throw new Error(roleErr.message);
    if (!isAdmin) throw new Error("Forbidden: admin role required.");

    const apiKey = process.env.LOVABLE_API_KEY;
    if (!apiKey) throw new Error("AI is not configured (missing LOVABLE_API_KEY).");

    const hasSeed = data.seed.trim().length > 0;
    const hasQuick = [data.product, data.angle, data.audience, data.notes].some(
      (s) => s && s.trim().length > 0,
    );
    if (!hasSeed && !hasQuick) {
      throw new Error("Provide a seed brief or at least one quick input.");
    }

    // --- Grounding: Knowledge Base ---------------------------------------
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

    const kbServices = grouped("services");
    const kbBrandVoice = grouped("brand_voice");
    const kbCompliance = grouped("compliance");
    const kbFaqs = grouped("faq");

    // --- Grounding: Brand Profile ----------------------------------------
    const { data: brandRow } = await supabase
      .from("studio_brand_profile")
      .select("brand_voice, cta_library")
      .limit(1)
      .maybeSingle();
    const brandVoice =
      (brandRow?.brand_voice as string | null) ??
      kbBrandVoice ??
      "Advisory-first, trustworthy, India-first, plain-spoken, no false promises.";
    const ctaLibrary = Array.isArray(brandRow?.cta_library)
      ? (brandRow!.cta_library as string[])
      : [];

    // --- Grounding: Operator lessons learned -----------------------------
    const { getActiveLessons, lessonsPromptBlock } = await import("./memory.server");
    const activeLessons = await getActiveLessons();
    const lessonsBlock = lessonsPromptBlock(activeLessons);

    const groundingBlock = [
      "GROUNDING CONTEXT — treat as ground truth. Do NOT contradict.",
      kbServices ? `SERVICES OFFERED:\n${clip(kbServices, 1800)}` : "",
      `BRAND VOICE:\n${clip(brandVoice, 800)}`,
      ctaLibrary.length ? `APPROVED CTAs (pick one, do not invent): ${ctaLibrary.join(" | ")}` : "",
      kbCompliance
        ? `COMPLIANCE:\n${clip(kbCompliance, 800)}`
        : "COMPLIANCE: RBI-compliant, factual, advisory. No guaranteed-approval or guaranteed-outcome claims.",
      kbFaqs ? `RELEVANT FAQs:\n${clip(kbFaqs, 1200)}` : "",
      lessonsBlock,
    ]
      .filter(Boolean)
      .join("\n\n");

    const commonRules = [
      "You are CredUnique's Creative Director. CredUnique is an advisory platform for Strategic Loan Guidance, Business Banking Solutions and Financial Advisory across Telangana and pan-India.",
      "Output ONE tightly-written creative brief (single paragraph, 3–5 sentences, ~60–110 words).",
      "The brief must describe: the product/campaign focus, target audience, key message / angle, mood or visual direction, and 2–4 platforms it should suit.",
      "PRESERVE SPECIFICS: If the seed or grounding context names concrete product features, offers, or details (e.g. top-up loan option, balance transfer, specific tenure/rate framing), you MUST carry them into the brief verbatim — do NOT smooth them out or drop them for readability.",
      "PLATFORM CHOICE: Choose platforms that fit the product's audience per the grounding context. Mass-market consumer products (Personal Loan, Home Loan, credit-repair) → Facebook, Instagram, WhatsApp, and only add YouTube/Pinterest when it truly fits. LinkedIn is ONLY for B2B / business-banking / SME / commercial-advisory products, or when the seed explicitly targets professionals. Do NOT default to LinkedIn for mass-market consumer loan campaigns.",
      "Stay factual and RBI-compliant — never promise guaranteed approval or specific sanction outcomes.",
      "Prefer CTA language from the APPROVED CTAs list when the brief references a call to action.",
      'Return ONLY valid minified JSON of the form {"brief":"..."} — no markdown, no commentary.',
    ];

    let taskLine: string;
    let user: string;

    if (hasSeed) {
      taskLine =
        "Task: EXPAND and SHARPEN the seed idea below into the full brief. Preserve its intent AND every concrete detail it mentions (product features, offers, audience specifics). Infer whatever the seed leaves implicit — target audience, hook, tone, platforms — grounded in the GROUNDING CONTEXT above. Do NOT invent facts that contradict the seed or the grounding context.";
      user = [
        `Seed idea (this is what to expand):\n${data.seed.trim()}`,
        data.emphasis.trim() ? `\nEmphasise: ${data.emphasis.trim()}` : "",
      ]
        .filter(Boolean)
        .join("\n");
    } else {
      taskLine = "Task: expand the user's quick inputs into the full brief, grounded in the context above.";
      user = [
        data.product ? `Product / campaign: ${data.product}` : "",
        data.angle ? `Key angle / hook: ${data.angle}` : "",
        data.audience ? `Target audience: ${data.audience}` : "",
        data.notes ? `Extra notes: ${data.notes}` : "",
      ]
        .filter(Boolean)
        .join("\n");
    }

    const system = [groundingBlock, "", ...commonRules, taskLine].join("\n");

    const { aiChatJson } = await import("./ai-gateway.server");
    const raw = (await aiChatJson({
      apiKey,
      model: "google/gemini-3.5-flash",
      system,
      user,
      module: "brief-builder",
      operation: hasSeed ? "expandBrief" : "buildBriefFromInputs",
    })) as { brief?: unknown } | null;

    const brief = typeof raw?.brief === "string" ? raw.brief.trim() : "";
    if (!brief) throw new Error("AI did not return a brief. Try again with more detail.");
    return { brief: brief.replace(/^["']|["']$/g, "").trim() };
  });
