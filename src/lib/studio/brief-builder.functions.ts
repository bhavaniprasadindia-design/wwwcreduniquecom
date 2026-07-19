/**
 * Brief builder — turns quick user inputs (product, angle, audience) into a
 * full creative brief string. This runs BEFORE the existing Analyze step —
 * the user reviews/edits the generated brief, then clicks Analyze as usual.
 */
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

const Input = z.object({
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

    const hasAny = [data.product, data.angle, data.audience, data.notes].some(
      (s) => s && s.trim().length > 0,
    );
    if (!hasAny) throw new Error("Provide at least one input (product, angle, audience, or notes).");

    const system = [
      "You are CredUnique's Creative Director. CredUnique is an advisory platform for Strategic Loan Guidance, Business Banking Solutions and Financial Advisory across Telangana and pan-India — 8+ years, 60+ lenders.",
      "Task: expand the user's quick inputs into ONE tightly-written creative brief (a single paragraph, 3–5 sentences, ~60–110 words).",
      "The brief must describe: the product/campaign focus, target audience, key message / angle, mood or visual direction, and 2–4 platforms it should suit (e.g. Facebook, Instagram, LinkedIn, WhatsApp, Pinterest).",
      "Stay factual and RBI-compliant — never promise guaranteed approval or specific sanction outcomes.",
      'Return ONLY valid minified JSON of the form {"brief":"..."} — no markdown, no commentary. The brief value is the full paragraph.',
    ].join(" ");

    const user = [
      data.product ? `Product / campaign: ${data.product}` : "",
      data.angle ? `Key angle / hook: ${data.angle}` : "",
      data.audience ? `Target audience: ${data.audience}` : "",
      data.notes ? `Extra notes: ${data.notes}` : "",
    ]
      .filter(Boolean)
      .join("\n");

    const { aiChatJson } = await import("./ai-gateway.server");
    const raw = (await aiChatJson({
      apiKey,
      model: "google/gemini-3.5-flash",
      system,
      user,
      module: "brief-builder",
      operation: "buildBriefFromInputs",
    })) as { brief?: unknown } | null;

    const brief = typeof raw?.brief === "string" ? raw.brief.trim() : "";
    if (!brief) throw new Error("AI did not return a brief. Try again with more detail.");
    return { brief: brief.replace(/^["']|["']$/g, "").trim() };
  });
