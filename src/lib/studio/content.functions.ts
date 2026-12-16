import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Json } from "@/integrations/supabase/types";

/**
 * Content Studio — credit-light, on-demand.
 *
 * Turns a topic/brief (optionally seeded from a Trend Research recommendation)
 * into per-channel content variants in English & Telugu, grounded in the
 * Studio Knowledge Base. A single low-cost Lovable AI (Gemini Flash) call
 * produces every requested variant, which are saved onto one draft post in
 * `studio_posts`. Nothing publishes — every post still passes the review gate.
 */

export const CONTENT_CHANNELS = [
  { value: "facebook", label: "Facebook" },
  { value: "instagram", label: "Instagram" },
  { value: "linkedin", label: "LinkedIn" },
  { value: "x", label: "X (Twitter)" },
  { value: "whatsapp_status", label: "WhatsApp Status" },
  { value: "youtube_community", label: "YouTube Community" },
  { value: "youtube_shorts", label: "YouTube Shorts script" },
  { value: "article", label: "Educational Article" },
] as const;

export const CONTENT_LANGUAGES = [
  { value: "en", label: "English" },
  { value: "te", label: "Telugu" },
] as const;

type ChannelValue = (typeof CONTENT_CHANNELS)[number]["value"];
type LanguageValue = (typeof CONTENT_LANGUAGES)[number]["value"];

const CHANNEL_VALUES = CONTENT_CHANNELS.map((c) => c.value) as [ChannelValue, ...ChannelValue[]];
const LANGUAGE_VALUES = CONTENT_LANGUAGES.map((l) => l.value) as [
  LanguageValue,
  ...LanguageValue[],
];

const CHANNEL_LABEL: Record<string, string> = Object.fromEntries(
  CONTENT_CHANNELS.map((c) => [c.value, c.label]),
);
const LANGUAGE_LABEL: Record<string, string> = { en: "English", te: "Telugu" };

const GenerateInput = z.object({
  topic: z.string().trim().min(3, "Add a topic or brief.").max(400),
  notes: z.string().trim().max(800).optional().default(""),
  channels: z.array(z.enum(CHANNEL_VALUES)).min(1, "Pick at least one channel."),
  languages: z.array(z.enum(LANGUAGE_VALUES)).min(1, "Pick at least one language."),
  cta: z.string().trim().max(160).optional().default(""),
  destination_url: z.string().trim().max(300).optional().default(""),
  trend_report_id: z.string().uuid().optional(),
});

export interface ContentVariant {
  channel: ChannelValue;
  language: LanguageValue;
  body: string;
  hashtags: string[];
}

export interface GeneratedPost {
  id: string;
  title: string;
  status: string;
  language: string;
  platforms: string[];
  variants: ContentVariant[];
  destination_url: string | null;
  created_at: string;
}

function normalizeVariants(
  value: unknown,
  channels: ChannelValue[],
  languages: LanguageValue[],
): ContentVariant[] {
  const arr = Array.isArray(value)
    ? value
    : Array.isArray((value as { variants?: unknown })?.variants)
      ? (value as { variants: unknown[] }).variants
      : [];
  const validChannels = new Set<string>(channels);
  const validLanguages = new Set<string>(languages);
  return arr
    .map((raw) => {
      const r = (raw ?? {}) as Record<string, unknown>;
      const channel = String(r.channel ?? "");
      const language = String(r.language ?? "");
      const hashtags = Array.isArray(r.hashtags)
        ? r.hashtags.map((h) => String(h).replace(/^#/, "").trim()).filter(Boolean).slice(0, 12)
        : [];
      const out: ContentVariant = {
        channel: channel as ChannelValue,
        language: language as LanguageValue,
        body: String(r.body ?? "").slice(0, 6000),
        hashtags,
      };
      return out;
    })
    .filter(
      (v) => validChannels.has(v.channel) && validLanguages.has(v.language) && v.body.length > 0,
    );
}

export const generateContent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => GenerateInput.parse(data))
  .handler(async ({ data, context }): Promise<GeneratedPost> => {
    const { supabase, userId } = context;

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
    const brandVoice =
      grouped("brand_voice") ||
      "Advisory-first, trustworthy, India-first, plain-spoken, no false promises.";
    const compliance =
      grouped("compliance") ||
      "No guaranteed-approval claims. RBI-compliant, factual, educational tone.";
    const faqs = grouped("faq");
    const topPosts = grouped("top_post");

    const channelLabels = data.channels.map((c) => CHANNEL_LABEL[c]).join(", ");
    const languageLabels = data.languages.map((l) => LANGUAGE_LABEL[l]).join(", ");

    // Content memory: a plain DB read (no AI call) of what we've made recently,
    // so this generation deliberately avoids repeating recent topics/headlines.
    const { getRecentMemory, memoryPromptBlock, getActiveLessons, lessonsPromptBlock } =
      await import("./memory.server");
    const memoryBlock = memoryPromptBlock(await getRecentMemory(30));
    const lessonsBlock = lessonsPromptBlock(await getActiveLessons());

    const system = [
      "You are CredUnique's India-first marketing copywriter.",
      "CredUnique is an advisory platform: Strategic Loan Guidance, Business Banking Solutions & Financial Advisory.",
      "Write trust-building, educational, lead-focused content per channel and per language.",
      "Stay strictly grounded in the provided Knowledge Base. Respect brand voice and compliance rules; never promise guaranteed approval.",
      "Telugu variants must be written in natural Telugu script (not transliteration), keeping financial terms clear.",
      "TELUGU PLAIN-LANGUAGE RULE (applies to every Telugu variant): write everyday spoken Telugu the way a common person actually talks. A shopkeeper, driver, small-business owner or salaried worker with normal schooling must get the point in 2 seconds on first read. NO bookish, literary, Sanskritised, government-notice or news-anchor Telugu. NO stiff literal translation of polished English. NO Telugu equivalents of corporate/bookish jargon (do NOT translate optimize, leverage, seamless, empower, unlock, holistic, restructure, streamline, flexibility, breathing room, navigate, journey, transform, ecosystem into their formal Telugu counterparts — rephrase the idea in plain spoken words instead). Short sentences, everyday verbs, concrete nouns. English financial terms like EMI / credit score / NBFC / top-up / LAP / GST MAY stay in English inside the Telugu sentence — that's how real Telugu speakers talk. If a Telugu line sounds like a bank circular, a legal notice, or a school textbook, rewrite it until it sounds like normal conversation.",
      "Match each channel's native style and length (LinkedIn = professional, Instagram = punchy + emojis, X = concise, WhatsApp Status = very short, YouTube Shorts script = spoken hook + scenes + CTA, Educational Article = structured with short paragraphs).",
      "Every piece of content must follow this structure: (1) name a real, specific problem the client actually has, plainly and calmly — never dramatized; (2) show CredUnique's specific fix for that exact problem, grounded in the Knowledge Base; (3) end with a clear, low-pressure next step.",
      "Write in plain, simple Indian English — short sentences, everyday words, no jargon. A reader should understand the point within the first line.",
      "For Facebook, Instagram, and LinkedIn specifically: (1) hook line naming the real problem; (2) one plain-English definition if needed; (3) a 'this depends on' checklist (✅ bullets, 4-6 factors); (4) a concrete numbers section (📌) using only the real ranges from the Knowledge Base; (5) one line on CredUnique's fix; (6) CTA (📞 call/WhatsApp + 🌐 website); (7) engagement ask; (8) 12-15 hashtags.",
      "Return ONLY valid JSON.",
      memoryBlock
        ? "Freshness matters: an internal memory of recently-used topics, concepts and headlines is provided below — do not repeat them; choose a genuinely different angle and fresh wording."
        : "",
    ]
      .filter(Boolean)
      .join(" ");

    const userPrompt = `Topic / brief: ${data.topic}
${data.notes ? `Extra notes: ${data.notes}` : ""}
${data.cta ? `Preferred CTA: ${data.cta}` : ""}
${data.destination_url ? `Destination URL to reference: ${data.destination_url}` : ""}

Generate one variant for EACH combination of these channels and languages.
Channels: ${channelLabels}
Languages: ${languageLabels}

KNOWLEDGE BASE
Services / Offers:
${services}

Brand voice:
${brandVoice}

Compliance rules:
${compliance}
${faqs ? `\nFAQs:\n${faqs}` : ""}
${topPosts ? `\nTop past posts (style reference):\n${topPosts}` : ""}
${memoryBlock ? `\n${memoryBlock}` : ""}
${lessonsBlock ? `\n${lessonsBlock}` : ""}

Channel keys to use exactly: ${data.channels.join(", ")}
Language keys to use exactly: ${data.languages.join(", ")}

Return JSON with this exact shape:
{"title":"short internal title for this post","variants":[{"channel":"<one of the channel keys>","language":"<one of the language keys>","body":"the full ready-to-post content","hashtags":["tag1","tag2"]}]}`;

    const { aiChatJson } = await import("./ai-gateway.server");
    const parsed = await aiChatJson({
      apiKey,
      model: "google/gemini-3-flash-preview",
      system,
      user: userPrompt,
      module: "content",
      operation: "generateContent",
    });

    const variants = normalizeVariants(parsed, data.channels, data.languages);
    if (variants.length === 0) {
      throw new Error("The AI returned no usable content. Try a clearer topic or fewer channels.");
    }

    const aiTitle =
      typeof (parsed as { title?: unknown })?.title === "string"
        ? String((parsed as { title: string }).title).slice(0, 140)
        : "";
    const title = aiTitle || data.topic.slice(0, 120);

    const platforms = Array.from(new Set(variants.map((v) => v.channel)));
    const primaryLanguage = data.languages.includes("en") ? "en" : data.languages[0];

    const { data: inserted, error: insErr } = await supabase
      .from("studio_posts")
      .insert({
        title,
        status: "draft",
        variants: variants as unknown as NonNullable<Json>,
        platforms,
        language: primaryLanguage,
        destination_url: data.destination_url || null,
        trend_report_id: data.trend_report_id ?? null,
        created_by: userId,
      })
      .select("id, title, status, language, platforms, variants, destination_url, created_at")
      .single();

    if (insErr) throw new Error(insErr.message);

    return {
      id: inserted.id,
      title: inserted.title,
      status: inserted.status,
      language: inserted.language,
      platforms: inserted.platforms,
      variants,
      destination_url: inserted.destination_url,
      created_at: inserted.created_at,
    };
  });

export const updatePostVariants = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    z
      .object({
        id: z.string().uuid(),
        title: z.string().trim().min(1).max(140).optional(),
        variants: z
          .array(
            z.object({
              channel: z.enum(CHANNEL_VALUES),
              language: z.enum(LANGUAGE_VALUES),
              body: z.string().max(6000),
              hashtags: z.array(z.string().max(60)).max(12).default([]),
            }),
          )
          .min(1),
      })
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: isAdmin, error: roleErr } = await supabase.rpc("has_role", {
      _user_id: userId,
      _role: "admin",
    });
    if (roleErr) throw new Error(roleErr.message);
    if (!isAdmin) throw new Error("Forbidden: admin role required.");

    const platforms = Array.from(new Set(data.variants.map((v) => v.channel)));
    const { error } = await supabase
      .from("studio_posts")
      .update({
        variants: data.variants as unknown as NonNullable<Json>,
        platforms,
        updated_at: new Date().toISOString(),
        ...(data.title ? { title: data.title } : {}),
      })
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
