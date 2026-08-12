/**
 * Silent lead extractor (server-only) — the "note-taker" agent.
 *
 * Nithya (the chat model) no longer emits any machine-readable lead block. She
 * just talks. This module runs a SEPARATE, low-temperature AI call that reads
 * the full conversation transcript and extracts the visitor's contact details
 * as strict minified JSON. It never guesses — a field is only populated when the
 * visitor clearly stated it themselves.
 *
 * `.server.ts` filename → stripped from the client bundle by import protection.
 * Import it dynamically inside the /api/chat server route handler.
 */

import { safeJsonParse } from "@/lib/studio/ai-gateway.server";
import { CHAT_MODEL } from "@/lib/chat/knowledge";

const GATEWAY_URL = "https://ai.gateway.lovable.dev/v1/chat/completions";
const EXTRACT_TIMEOUT_MS = 20_000;

const EXTRACTOR_SYSTEM =
  'You are a silent data-extraction tool for a loan advisory chat log. Read the conversation and output ONLY minified JSON: {"name": string|null, "phone": string|null, "email": string|null, "requirement": string|null}. Only fill a field if the visitor CLEARLY and explicitly stated it themselves. Never guess, infer, or invent. Use null for anything not clearly given. No other output.';

export interface ExtractedLead {
  name: string | null;
  phone: string | null;
  email: string | null;
  requirement: string | null;
}

interface TranscriptTurn {
  role: "user" | "assistant";
  content: string;
}

function normalizeField(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (/^(null|n\/a|na|none|unknown)$/i.test(trimmed)) return null;
  return trimmed;
}

/**
 * Run the silent extractor over a conversation transcript. Returns the four
 * fields (any of which may be null). On any failure it returns all-null so the
 * live chat is never affected and extraction can be retried next turn.
 */
export async function extractLeadFromHistory(
  history: TranscriptTurn[],
  apiKey: string,
): Promise<ExtractedLead> {
  const empty: ExtractedLead = { name: null, phone: null, email: null, requirement: null };
  if (!apiKey || history.length === 0) return empty;

  const transcript = history
    .map((t) => `${t.role === "user" ? "Visitor" : "Nithya"}: ${t.content}`)
    .join("\n");

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), EXTRACT_TIMEOUT_MS);
  try {
    const res = await fetch(GATEWAY_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: CHAT_MODEL,
        temperature: 0,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: EXTRACTOR_SYSTEM },
          { role: "user", content: transcript },
        ],
      }),
      signal: controller.signal,
    });

    if (!res.ok) {
      console.warn(`[chat/lead-extractor] gateway responded ${res.status}`);
      return empty;
    }

    const payload = (await res.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    const content = payload.choices?.[0]?.message?.content ?? "";
    const parsed = safeJsonParse(content) as Partial<ExtractedLead> | null;
    if (!parsed || typeof parsed !== "object") return empty;

    return {
      name: normalizeField(parsed.name),
      phone: normalizeField(parsed.phone),
      email: normalizeField(parsed.email),
      requirement: normalizeField(parsed.requirement),
    };
  } catch (err) {
    console.warn("[chat/lead-extractor] extraction failed", err);
    return empty;
  } finally {
    clearTimeout(timer);
  }
}
