/**
 * Content memory (server-only).
 *
 * A lightweight "what have we made recently" layer. It performs plain DATABASE
 * READS only — no AI calls, no image credits — pulling the last ~30 days of:
 *   - topics/titles used            (studio_posts.title)
 *   - concepts used                 (studio_assets.metadata.concept)
 *   - headlines used                (studio_assets.metadata.copy.headline)
 *   - trend reports/topics          (studio_trend_reports.title)
 *
 * The result is summarised into a short "recently used — avoid repeating" block
 * that is appended to the existing generation prompts (Content Studio, Art
 * Director, hero-copy batch) so future output deliberately diverges from what
 * already exists. Nothing here publishes anywhere.
 *
 * Reads run through the service-role admin client so the same helper works from
 * every generation path (some of which have no per-request auth context). This
 * is internal, admin-only tooling — it never returns data to unauthenticated
 * callers directly; callers gate access themselves.
 */

import type { ContentMemory } from "./memory.functions";

export type { ContentMemory };

/** De-duplicate case-insensitively, keep first casing, trim, drop empties. */
function uniqStrings(values: unknown[], limit: number): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const v of values) {
    const s = typeof v === "string" ? v.trim().replace(/\s+/g, " ") : "";
    if (!s) continue;
    const key = s.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(s);
    if (out.length >= limit) break;
  }
  return out;
}

/**
 * Read the last `days` of used topics, concepts and headlines. Fails soft:
 * on any query error it returns whatever it could gather (never throws), so a
 * memory hiccup can never block generation.
 */
export async function getRecentMemory(days = 30): Promise<ContentMemory> {
  const empty: ContentMemory = { topics: [], concepts: [], headlines: [], trends: [] };
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();

    const [postsRes, assetsRes, trendsRes] = await Promise.all([
      supabaseAdmin
        .from("studio_posts")
        .select("title, created_at")
        .gte("created_at", since)
        .order("created_at", { ascending: false })
        .limit(80),
      supabaseAdmin
        .from("studio_assets")
        .select("metadata, created_at")
        .eq("source", "ai")
        .gte("created_at", since)
        .order("created_at", { ascending: false })
        .limit(160),
      supabaseAdmin
        .from("studio_trend_reports")
        .select("title, created_at")
        .gte("created_at", since)
        .order("created_at", { ascending: false })
        .limit(60),
    ]);

    const topics = uniqStrings((postsRes.data ?? []).map((p) => p.title), 40);
    const trends = uniqStrings((trendsRes.data ?? []).map((t) => t.title), 40);

    const conceptVals: unknown[] = [];
    const headlineVals: unknown[] = [];
    for (const a of assetsRes.data ?? []) {
      const meta = (a.metadata ?? {}) as Record<string, unknown>;
      conceptVals.push(meta.concept);
      const copy = (meta.copy ?? {}) as Record<string, unknown>;
      headlineVals.push(copy.headline);
    }
    const concepts = uniqStrings(conceptVals, 40);
    const headlines = uniqStrings(headlineVals, 40);

    return { topics, concepts, headlines, trends };
  } catch {
    return empty;
  }
}

/** True when there is nothing worth telling the model to avoid. */
export function isMemoryEmpty(mem: ContentMemory): boolean {
  return (
    mem.topics.length === 0 &&
    mem.concepts.length === 0 &&
    mem.headlines.length === 0 &&
    mem.trends.length === 0
  );
}

/**
 * Compact "recently used — avoid repeating" block for injection into an existing
 * generation prompt. Returns "" when there is nothing to avoid, so callers can
 * append it unconditionally.
 */
export function memoryPromptBlock(mem: ContentMemory): string {
  if (isMemoryEmpty(mem)) return "";
  const lines: string[] = [
    "RECENTLY USED (internal content memory — the last ~30 days of what we already made):",
  ];
  if (mem.topics.length)
    lines.push(`- Topics/titles already used: ${mem.topics.slice(0, 20).join(" | ")}`);
  if (mem.concepts.length)
    lines.push(`- Concepts already used: ${mem.concepts.slice(0, 20).join(" | ")}`);
  if (mem.headlines.length)
    lines.push(`- Headlines already used: ${mem.headlines.slice(0, 20).join(" | ")}`);
  lines.push(
    "Avoid repeating these recently-used topics, concepts, and headlines — pick something genuinely different (a fresh angle, a different concept, and new headline wording).",
  );
  return lines.join("\n");
}

/**
 * Read the active operator-defined "lessons learned" / feedback rules from
 * `studio_lessons_learned`. Fails soft on any DB error (returns []). Reads via
 * the service-role admin client so the same helper works from every generation
 * path (some of which have no per-request auth context).
 */
export async function getActiveLessons(): Promise<string[]> {
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data } = await supabaseAdmin
      .from("studio_lessons_learned")
      .select("rule_text, active, created_at")
      .eq("active", true)
      .order("created_at", { ascending: false })
      .limit(50);
    return uniqStrings((data ?? []).map((r) => r.rule_text), 50);
  } catch {
    return [];
  }
}

/**
 * Compact "operator rules to always follow" block for injection into every
 * generation prompt. Returns "" when there are no active rules, so callers can
 * append it unconditionally. This is the owner's live feedback / lessons-
 * learned surface — mirrors the memory-prompt pattern above.
 */
export function lessonsPromptBlock(rules: string[]): string {
  if (!rules.length) return "";
  const lines: string[] = [
    "OPERATOR RULES (feedback / lessons learned — the owner has explicitly asked that ALL future content follow these; treat them as non-negotiable, higher priority than any generic suggestion above):",
  ];
  for (const r of rules.slice(0, 50)) {
    lines.push(`- ${r}`);
  }
  return lines.join("\n");
}
