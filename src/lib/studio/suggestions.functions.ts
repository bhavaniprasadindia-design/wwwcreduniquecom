/**
 * Topic suggestions for Creative Studio.
 *
 * Runs a single grounded (live web-search) Lovable AI call to produce a fresh
 * set of "suggested topic" chips per loan product. Reuses the same signal
 * sources Trend Research uses — live web trends, regulatory/seasonal hooks,
 * competitor angles — and excludes topics/concepts/headlines already used in
 * the last 30 days (see memory.server.ts). Manual only: called on demand from
 * the Creative Brief card, never on a timer.
 */
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { LOAN_TOPICS } from "./brand";

export interface TopicSuggestions {
  /** Map of loan-product `value` → 5 short suggested topic briefs. */
  byProduct: Record<string, string[]>;
  generatedAt: string;
}

const asStr = (v: unknown) => (typeof v === "string" ? v.trim() : "");

export const getTopicSuggestions = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<TopicSuggestions> => {
    const { supabase, userId } = context;

    // Admin-only, same as Trend Research.
    const { data: isAdmin, error: roleErr } = await supabase.rpc("has_role", {
      _user_id: userId,
      _role: "admin",
    });
    if (roleErr) throw new Error(roleErr.message);
    if (!isAdmin) throw new Error("Forbidden: admin role required.");

    const apiKey = process.env.LOVABLE_API_KEY;
    if (!apiKey) throw new Error("AI is not configured (missing LOVABLE_API_KEY).");

    // Pull the 30-day content memory so freshly-used topics don't reappear.
    const { getRecentMemory } = await import("./memory.server");
    const mem = await getRecentMemory(30);
    const avoidLines: string[] = [];
    if (mem.topics.length)
      avoidLines.push(`Topics already used: ${mem.topics.slice(0, 25).join(" | ")}`);
    if (mem.concepts.length)
      avoidLines.push(`Concepts already used: ${mem.concepts.slice(0, 25).join(" | ")}`);
    if (mem.headlines.length)
      avoidLines.push(`Headlines already used: ${mem.headlines.slice(0, 25).join(" | ")}`);
    if (mem.trends.length)
      avoidLines.push(`Recent trend reports: ${mem.trends.slice(0, 15).join(" | ")}`);
    const avoidBlock = avoidLines.length
      ? `RECENTLY USED — do NOT propose anything that overlaps with these; pick genuinely fresh angles:\n${avoidLines.map((l) => `- ${l}`).join("\n")}`
      : "No recent content on file — feel free to propose foundational angles.";

    const productsBlock = LOAN_TOPICS.map((t) => `- ${t.value}: ${t.label}`).join("\n");
    const productKeys = LOAN_TOPICS.map((t) => t.value);

    const system = [
      "You are CredUnique's India-first content strategist. CredUnique is an advisory platform for Strategic Loan Guidance, Business Banking Solutions and Financial Advisory across Telangana and pan-India.",
      "Task: propose exactly 5 fresh, distinct content-topic ideas per loan product, tuned to what is happening RIGHT NOW in India (live web search: RBI/banking regulatory updates, seasonal / financial-year / tax-season hooks, current search trends, competitor moves).",
      "STYLE RULES for each idea (STRICT — these are scannable UI chips, not sentences):",
      "  • Keep it SHORT: aim for under 55 characters, hard max 70. Chips get truncated in the UI.",
      "  • Plain, punchy language a first-time borrower understands in one glance.",
      "  • ONE clear angle per chip. No 'concept: elaboration' colon structure. No em-dash sub-clauses.",
      "  • Avoid jargon and acronyms (RBI, OTS, NPA, EMI, MSME, etc.). Use the plain word instead (e.g. 'settlement' not 'OTS', 'monthly payment' not 'EMI'). 'CIBIL' or 'credit score' is fine when the chip is about credit score impact.",
      "  • No quotes, no framework names, no regulatory citations, no dates in the chip text.",
      "  • Write like a punchy social caption line, not a whitepaper title.",
      "The 5 ideas for a product must cover different angles so a full week of content can be produced without repeating (e.g. regulatory update, seasonal hook, competitor gap, search-trend answer, evergreen advisory) — but the CHIP text stays short and plain regardless of the underlying angle.",
      "Good examples: 'Restructure before stress hits your credit' · 'Settlements: what they really do to your score' · 'Top-up loan or new loan — which is cheaper?' · 'Hidden fees lenders don't tell you about'.",
      "Bad examples (DO NOT PRODUCE): 'Pre-emptive restructuring: Acting before the Incipient Stress framework triggers' · 'One-Time Settlement (OTS) myths: Protecting your CIBIL during…'.",
      "Never promise guaranteed approval or a specific sanction outcome. RBI-compliant, factual, advisory tone.",
      "Return ONLY valid minified JSON, no markdown, no commentary.",
    ].join(" ");

    const user = `LOAN PRODUCTS (use these exact keys):
${productsBlock}

${avoidBlock}

Return JSON with EXACTLY this shape — 5 strings per product key, no more, no less:
{
${productKeys.map((k) => `  "${k}": ["idea 1", "idea 2", "idea 3", "idea 4", "idea 5"]`).join(",\n")}
}`;

    const { aiChatJson } = await import("./ai-gateway.server");
    const raw = await aiChatJson({
      apiKey,
      model: "google/gemini-3-flash-preview",
      system,
      user,
      module: "suggestions",
      operation: "getTopicSuggestions",
      webSearch: true,
    });

    const parsed = (raw ?? {}) as Record<string, unknown>;
    const byProduct: Record<string, string[]> = {};
    for (const key of productKeys) {
      const arr = Array.isArray(parsed[key]) ? (parsed[key] as unknown[]) : [];
      const ideas = arr
        .map(asStr)
        .filter(Boolean)
        .map((s) => s.replace(/\s+/g, " ").replace(/[.。]+$/g, "").slice(0, 70))
        .slice(0, 5);
      byProduct[key] = ideas;
    }

    return { byProduct, generatedAt: new Date().toISOString() };
  });
