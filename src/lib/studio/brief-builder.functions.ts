/**
 * Brief builder — two modes:
 *  1. "expand" — take an existing seed (whatever is in the Nirmana textarea)
 *     and sharpen it into a fuller brief, inferring audience/hook/tone.
 *  2. "quick"  — fresh quick inputs (product/angle/audience/notes) when the
 *     Nirmana textarea is empty. Legacy path.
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

    const commonRules = [
      "You are CredUnique's Creative Director. CredUnique is an advisory platform for Strategic Loan Guidance, Business Banking Solutions and Financial Advisory across Telangana and pan-India — 8+ years, 60+ lenders.",
      "Output ONE tightly-written creative brief (single paragraph, 3–5 sentences, ~60–110 words).",
      "The brief must describe: the product/campaign focus, target audience, key message / angle, mood or visual direction, and 2–4 platforms it should suit (Facebook, Instagram, LinkedIn, WhatsApp, Pinterest).",
      "Stay factual and RBI-compliant — never promise guaranteed approval or specific sanction outcomes.",
      'Return ONLY valid minified JSON of the form {"brief":"..."} — no markdown, no commentary.',
    ];

    let system: string;
    let user: string;

    if (hasSeed) {
      system = [
        ...commonRules,
        "Task: EXPAND and SHARPEN the seed idea below into the full brief. Preserve its intent and any specifics already stated (product line, offer, angle, audience if mentioned). Infer whatever the seed leaves implicit — target audience, hook, tone, platforms — grounded in what is written. Do NOT invent facts that contradict the seed.",
      ].join(" ");
      user = [
        `Seed idea (this is what to expand):\n${data.seed.trim()}`,
        data.emphasis.trim() ? `\nEmphasise: ${data.emphasis.trim()}` : "",
      ]
        .filter(Boolean)
        .join("\n");
    } else {
      system = [
        ...commonRules,
        "Task: expand the user's quick inputs into the full brief.",
      ].join(" ");
      user = [
        data.product ? `Product / campaign: ${data.product}` : "",
        data.angle ? `Key angle / hook: ${data.angle}` : "",
        data.audience ? `Target audience: ${data.audience}` : "",
        data.notes ? `Extra notes: ${data.notes}` : "",
      ]
        .filter(Boolean)
        .join("\n");
    }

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
