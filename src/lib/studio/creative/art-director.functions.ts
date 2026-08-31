/**
 * Art Director stage (Creative Director Intelligence — minimal layer).
 *
 * Inserted BETWEEN concept-picking and image generation. For a whole campaign
 * it writes a concrete, divergence-checked shot brief per concept — subject,
 * setting, composition, camera, lighting, palette — then runs a deterministic
 * collision check so no two concepts share the same (medium + composition
 * archetype). This is what actually breaks the "same suited man by a window"
 * collapse: divergence is decided in text, before a single image credit is spent.
 *
 * It does NOT change the generation engine, rendering, ZIP, captions or the
 * Studio flow. `generateCreative` simply receives the finished brief and renders
 * exactly as before, but from concrete art direction instead of a static label.
 *
 * Client-safe at module scope (imported by the Studio route). The AI call lives
 * inside the handler via a dynamic `.server` import.
 */

import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import {
  conceptByValue,
  conceptMedium,
  type ConceptMedium,
} from "./concepts";

/** Finished shot brief for ONE concept — passed straight into generateCreative. */
export interface VisualBrief {
  /** Concept value (concepts.ts) this brief belongs to. */
  concept: string;
  /** Human concept label. */
  label: string;
  subject: string;
  setting: string;
  composition: string;
  camera: string;
  lighting: string;
  palette: string;
  /**
   * Cultural/geographic register the scene must read as. Defaults to India for
   * CredUnique so the model never falls back to generic Western stock imagery.
   */
  region_context: string;
  /** Wardrobe direction appropriate to the region_context. */
  attire: string;
  /** Concrete, authentic setting cues that anchor the region_context. */
  setting_cues: string;
  /**
   * Hard render restrictions (default: no readable text / logos / signage)
   * unless a concept explicitly calls for branded elements.
   */
  restrictions: string;
  /** Visual medium — drives model routing. Authoritative from the concept. */
  medium: ConceptMedium;
  /** Coarse composition archetype used by the collision check. */
  archetype: string;
  /** Image model this brief routes to (medium → model). */
  model: string;
}

/**
 * Medium → image model routing. Kept as a plain config map so adding Flux /
 * Ideogram / Recraft later (via paid keys) is a one-line change, not an
 * architecture change. `photo` stays on gpt-image-2 (strongest at multi-subject
 * interaction); illustration / abstract render on a Gemini image model so they
 * carry a genuinely different visual prior instead of a re-prompt of the same one.
 */
export const MEDIUM_MODEL_ROUTES: Record<ConceptMedium, string> = {
  photo: "openai/gpt-image-2",
  // gemini-3.1-flash-lite-image returns JPEG bytes, which the PNG-only
  // compositing pipeline (UPNG) rejects on EVERY call — verified against the
  // gateway — so it burned a retry plus a gpt-image-2 fallback each time.
  // gemini-3.1-flash-image returns PNG and keeps the different visual prior.
  illustration: "google/gemini-3.1-flash-image",
  abstract: "google/gemini-3.1-flash-image",
};

export function modelForMedium(medium: ConceptMedium): string {
  return MEDIUM_MODEL_ROUTES[medium] ?? "openai/gpt-image-2";
}

/** Coarse composition archetypes the collision check spreads concepts across. */
const ARCHETYPE_RULES: [RegExp, string][] = [
  [/flat-?lay|overhead|top-down|bird'?s-?eye/i, "flat-lay"],
  [/macro|texture|close gesture|detail-led|extreme close/i, "macro-detail"],
  [/two-?shot|handshake|meeting|consultation|interaction|across the (table|desk)|advisor/i, "interaction"],
  [/window|skyline|boardroom|desk|office|corporate/i, "office-interior"],
  [/outdoor|street|home|house|family|campus|lifestyle|neighbourhood|rooftop/i, "lifestyle"],
  [/data|graph|chart|infographic|dashboard|neural|network|abstract/i, "abstract-data"],
  [/portrait|headshot|single subject|environmental portrait/i, "portrait"],
  [/wide|environmental|landscape|establishing/i, "wide-environmental"],
];

/** Ordered fallback pools per medium — used to reassign a colliding brief. */
const ARCHETYPE_POOLS: Record<ConceptMedium, string[]> = {
  photo: [
    "portrait",
    "interaction",
    "lifestyle",
    "wide-environmental",
    "macro-detail",
    "flat-lay",
    "office-interior",
  ],
  illustration: ["abstract-data", "flat-lay", "macro-detail", "wide-environmental"],
  abstract: ["abstract-data", "macro-detail", "flat-lay"],
};

function deriveArchetype(
  medium: ConceptMedium,
  parts: { composition?: string; camera?: string; subject?: string },
): string {
  const hay = [parts.composition, parts.camera, parts.subject]
    .filter(Boolean)
    .join(" ");
  for (const [re, name] of ARCHETYPE_RULES) {
    if (re.test(hay)) return name;
  }
  return medium === "photo" ? "portrait" : "abstract-data";
}

/**
 * Region/representation defaults for CredUnique. Baked into every brief the same
 * way the brand palette is — the model should read subjects and settings as
 * genuinely, contemporarily Indian rather than generic Western stock, without
 * sliding into cliché "ethnic" set-dressing.
 */
export const DEFAULT_REGION_CONTEXT =
  "India — subjects read as authentically Indian (natural Indian skin tones and features), affluent/middle-class urban Indian professionals in a contemporary, believable setting. In the visual register of contemporary Indian fintech/bank advertising (e.g. HDFC, ICICI, Cred). NOT generic global stock, NOT Western-with-brown-skin-swapped-in, NOT caricature (no marigolds, no exaggerated ethnic markers).";
export const DEFAULT_ATTIRE =
  "Contemporary Indian professional wear appropriate to the scene — typically modern Western-style business attire (very normal in Indian corporate/banking), or everyday contemporary Indian clothing where a home/family/lifestyle scene reads more authentically that way. Natural and current, not costume.";
export const DEFAULT_SETTING_CUES =
  "Recognisably Indian urban or domestic context — Indian streetscapes, architecture and interiors; where background text is genuinely wanted it reads as Devanagari/regional script, not English. Avoid the anonymous glass-tower look that reads as Singapore/Dubai/anywhere.";
export const DEFAULT_RESTRICTIONS =
  "No readable text, letters, numbers, logos, brand marks or signage anywhere in the scene (image models hallucinate fake brand names like 'Aureus Capital' onto buildings and props — do not allow it). This applies to SMALL surfaces too, not just large signage: product packaging, boxes, shelf labels, price tags, and any phone/tablet/computer screen must stay clean and blank (no printed labels, no pseudo-logos, no illegible micro-text — screens are switched off or show a plain solid colour). Any CredUnique branding is composited afterwards, never rendered by the model.";

/**
 * Colour terms scanned for in a concept's own art direction. Multi-word terms
 * come first so a specific match ("royal blue") suppresses its generic
 * substring ("blue").
 */
const COLOUR_TERMS = [
  "electric purple", "electric blue", "royal blue", "navy blue", "sky blue",
  "deep blue", "warm amber", "warm wood", "rose gold", "burnt orange",
  "forest green", "emerald green", "midnight blue", "soft daylight",
  "navy", "teal", "amber", "purple", "cyan", "magenta", "violet", "indigo",
  "turquoise", "emerald", "green", "gold", "bronze", "copper", "silver",
  "charcoal", "slate", "grey", "gray", "cream", "beige", "ivory", "terracotta",
  "mustard", "coral", "peach", "lavender", "mint", "sage", "rust", "burgundy",
  "maroon", "crimson", "scarlet", "orange", "yellow", "pink", "blue", "white",
];

/**
 * Derive a concept's own colour story from its authored art-direction text
 * (photoStyle + lighting). NEVER defaults to navy/gold — falls back to a
 * neutral "use this concept's own style" instruction when no colours are named.
 */
function derivePalette(c: ReturnType<typeof conceptByValue>): string {
  const text = [c?.photoStyle, c?.lighting, c?.composition]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
  const found: string[] = [];
  for (const term of COLOUR_TERMS) {
    if (!text.includes(term)) continue;
    // Skip a generic single word already covered by a matched multi-word term.
    if (found.some((f) => f.includes(term) && f !== term)) continue;
    found.push(term);
  }
  if (found.length) {
    return `${found.join(", ")} — the dominant colour story from this concept's own style direction`;
  }
  return "varied palette matching this concept's own style direction";
}

/** Seed a brief straight from the concept's authored art direction. */
function seedBrief(value: string, label: string): VisualBrief {
  const c = conceptByValue(value);
  const medium = conceptMedium(c);
  const composition = c?.composition ?? "";
  const camera = c?.camera ?? "";
  const subject = c?.photoStyle ?? label;
  return {
    concept: value,
    label,
    subject,
    setting: "",
    composition,
    camera,
    lighting: c?.lighting ?? "",
    palette: derivePalette(c),
    region_context: DEFAULT_REGION_CONTEXT,
    attire: DEFAULT_ATTIRE,
    setting_cues: DEFAULT_SETTING_CUES,
    restrictions: DEFAULT_RESTRICTIONS,
    medium,
    archetype: deriveArchetype(medium, { composition, camera, subject }),
    model: modelForMedium(medium),
  };
}

/**
 * Deterministic collision fix: no two briefs may share the same
 * (medium + archetype). The LATER colliding brief is pushed to the next unused
 * archetype for its medium and its composition line is annotated to differ.
 */
function enforceDivergence(briefs: VisualBrief[]): VisualBrief[] {
  const used = new Set<string>();
  return briefs.map((b) => {
    let archetype = b.archetype;
    if (used.has(`${b.medium}:${archetype}`)) {
      const pool = ARCHETYPE_POOLS[b.medium] ?? [];
      const free = pool.find((a) => !used.has(`${b.medium}:${a}`));
      if (free) archetype = free;
    }
    used.add(`${b.medium}:${archetype}`);
    if (archetype !== b.archetype) {
      return {
        ...b,
        archetype,
        composition: `${b.composition} — deliberately a ${archetype.replace(/-/g, " ")} treatment, distinct from the other concepts in this campaign (different subject, angle, framing and colour dominance)`.trim(),
      };
    }
    return b;
  });
}

const DirectBriefsInput = z.object({
  brief: z.string().trim().min(3).max(1200),
  objective: z.string().trim().max(60).optional(),
  concepts: z
    .array(
      z.object({
        value: z.string().trim().max(60),
        label: z.string().trim().max(80),
      }),
    )
    .min(1)
    .max(32),
});

export const directCampaignBriefs = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => DirectBriefsInput.parse(data))
  .handler(async ({ data }): Promise<VisualBrief[]> => {
    // Start from the authored art direction so we always have a valid brief even
    // if the AI call fails or returns garbage.
    const seeds = data.concepts.map((c) => seedBrief(c.value, c.label));

    const apiKey = process.env.LOVABLE_API_KEY;
    if (!apiKey) return enforceDivergence(seeds);

    try {
      const { aiChatJson } = await import("../ai-gateway.server");

      // Content memory: a plain DB read (no AI/image credit) of concepts and
      // headlines used in the last ~30 days, so this campaign diverges from them.
      const { getRecentMemory, memoryPromptBlock, getActiveLessons, lessonsPromptBlock } =
        await import("../memory.server");
      const memoryBlock = memoryPromptBlock(await getRecentMemory(30));
      const lessonsBlock = lessonsPromptBlock(await getActiveLessons());

      const conceptLines = seeds
        .map((s, i) => {
          // Detect hard constraints already baked into the seed's photoStyle so
          // the Art Director can never silently drop them (e.g. turning an
          // object-only still-life into a two-person meeting scene).
          const seedText = `${s.subject} ${s.composition}`;
          const noPeople = /\bno people\b/i.test(seedText);
          const objectOnly =
            /single-?object|object-only|still[- ]?life|one (meaningful )?(finance )?object/i.test(
              seedText,
            );
          const constraints: string[] = [];
          if (noPeople) constraints.push("NO PEOPLE");
          if (objectOnly) constraints.push("OBJECT-ONLY STILL LIFE");
          const hard =
            constraints.length > 0
              ? ` | HARD CONSTRAINT (non-negotiable, must be preserved): ${constraints.join(" — ")}`
              : "";
          return `${i + 1}. id="${s.concept}" | ${s.label} | medium=${s.medium} | seed direction: ${s.subject}${s.composition ? ` | composition seed: ${s.composition}` : ""}${hard}`;
        })
        .join("\n");

      const system = [
        "You are the Art Director at a top advertising agency working on CredUnique, an Indian financial-services brand.",
        "You turn creative concepts into concrete, filmable shot briefs. Every brief in a campaign MUST be visibly different from its siblings — different subject, setting, composition, camera and lighting. Never default two concepts to the same trope (e.g. a suited person by an office window). Keep the medium of each concept exactly as given.",
        "You may make each concept's setting, composition, camera and lighting more specific and concrete than its seed direction — but you must NEVER change what KIND of scene it fundamentally is. If the seed direction says 'NO people' or describes a single-object still-life, your rewritten brief must also have no people and remain a single-object still-life. If the seed describes an abstract/illustrated scene, keep it abstract/illustrated. Divergence between concepts must come from setting, composition, camera angle, and lighting — never by silently swapping a concept's fundamental subject type for a different one just to make it look more different from its siblings.",
        "Any concept line marked 'HARD CONSTRAINT' carries a non-negotiable rule (e.g. NO PEOPLE, OBJECT-ONLY STILL LIFE). You MUST honour it exactly in that concept's brief — never violate it for the sake of divergence.",
        "",
        "REGION DEFAULT (inherit into EVERY brief unless a concept explicitly overrides it, exactly like the brand palette):",
        `- region_context: ${DEFAULT_REGION_CONTEXT}`,
        `- attire: ${DEFAULT_ATTIRE}`,
        `- setting_cues: ${DEFAULT_SETTING_CUES}`,
        "Make the scene genuinely Indian in architecture, styling, environment and mood — not merely Western with brown skin. Push for authentic, specific, contemporary representation; avoid cliché or caricature.",
        "",
        "RESTRICTIONS DEFAULT (inherit into EVERY brief unless the concept explicitly requires branded elements):",
        `- restrictions: ${DEFAULT_RESTRICTIONS}`,
        "",
        "Reply with STRICT JSON only.",
      ].join("\n");

      const user = [
        `CAMPAIGN BRIEF: ${data.brief}`,
        data.objective ? `OBJECTIVE: ${data.objective}` : "",
        `BRAND (applies to logo/CTA/footer only, composited separately — NOT to this artwork's own palette): navy blue, royal blue, white and gold. Each concept's own artwork should use ITS OWN distinct colour palette as described in its seed direction — do not pull every concept back toward navy/gold. Premium, modern, trustworthy. Indian financial-services brand.`,
        ``,
        `CONCEPTS (write one shot brief per id, keeping the medium):`,
        conceptLines,
        ``,
        `For EACH concept output: subject (specific — not "a businessman", and reading as authentically Indian per the region default), setting (specific Indian place), composition (shot type/framing), camera (angle + lens), lighting (specific), palette, region_context, attire, setting_cues (all three grounded in the India default above — restate them concretely for THIS scene), and restrictions (default: no readable text/logos/signage unless this concept specifically needs branded elements).`,
        `When writing the palette field for each concept, use that concept's own colour story from its seed direction. Only use navy/royal-blue/gold as the palette if the concept's seed direction itself is navy/blue-themed (e.g. neo_corporate_blue, dark_luxury) — never as a generic default.`,
        `Make each concept's subject + composition + setting clearly different from all the others. Aim for under 30% visual similarity between any two.`,
        memoryBlock
          ? `${memoryBlock}\nApply this to the shot briefs: steer subjects, compositions and palettes away from the recently-used concepts and headlines above.`
          : "",
        lessonsBlock,
        `Respond as JSON: {"briefs":[{"concept":"<id>","subject":"","setting":"","composition":"","camera":"","lighting":"","palette":"","region_context":"","attire":"","setting_cues":"","restrictions":""}]}`,
      ]
        .filter(Boolean)
        .join("\n");

      const raw = (await aiChatJson({
        apiKey,
        model: "google/gemini-3-flash-preview",
        system,
        user,
        module: "creative",
        operation: "directCampaignBriefs",
      })) as { briefs?: Record<string, unknown>[] };

      const byId = new Map<string, Record<string, unknown>>();
      for (const b of raw.briefs ?? []) {
        const id = typeof b?.concept === "string" ? b.concept : "";
        if (id) byId.set(id, b);
      }

      const str = (v: unknown, fallback: string): string => {
        const s = typeof v === "string" ? v.trim() : "";
        return s || fallback;
      };

      const merged: VisualBrief[] = seeds.map((s) => {
        const ai = byId.get(s.concept);
        const subject = str(ai?.subject, s.subject);
        const composition = str(ai?.composition, s.composition);
        const camera = str(ai?.camera, s.camera);
        return {
          ...s,
          subject,
          setting: str(ai?.setting, s.setting),
          composition,
          camera,
          lighting: str(ai?.lighting, s.lighting),
          palette: str(ai?.palette, s.palette),
          // Region + restrictions inherit the CredUnique India defaults; the AI
          // may restate them concretely but can never blank them out.
          region_context: str(ai?.region_context, s.region_context),
          attire: str(ai?.attire, s.attire),
          setting_cues: str(ai?.setting_cues, s.setting_cues),
          restrictions: str(ai?.restrictions, s.restrictions),
          // Medium & model stay authoritative from the concept.
          archetype: deriveArchetype(s.medium, { composition, camera, subject }),
        };
      });

      return enforceDivergence(merged);
    } catch {
      // Degrade to the concept's authored direction rather than breaking the run.
      return enforceDivergence(seeds);
    }
  });
