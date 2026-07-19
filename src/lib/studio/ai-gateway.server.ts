/**
 * Shared Lovable AI Gateway helper (server-only).
 *
 * Every Studio module (Research, Content, Creative, Director) previously
 * repeated the same inline fetch + 429/402/error mapping + JSON-parse fallback.
 * Those copies drifted and none of them had a timeout, so a hung gateway could
 * stall the whole worker. This module centralises:
 *   - one consistent error surface (rate-limit / credits / generic),
 *   - a hard request timeout (no more silent hangs),
 *   - safe JSON parsing for chat responses, and
 *   - structured failure logging for production observability.
 *
 * `.server.ts` filename → stripped from the client bundle by import protection.
 * Import it dynamically inside server-function handlers.
 */

const GATEWAY_BASE = "https://ai.gateway.lovable.dev/v1";

/** Default hard timeout so a slow/hung gateway fails fast instead of hanging. */
const DEFAULT_TIMEOUT_MS = 60_000;

/** Error thrown for any AI-gateway failure, carrying the HTTP status when known. */
export class AiGatewayError extends Error {
  status?: number;
  constructor(message: string, status?: number) {
    super(message);
    this.name = "AiGatewayError";
    this.status = status;
  }
}

/**
 * Structured server-side failure log. Always includes the module + operation so
 * production issues can be traced. Never logs secrets (callers pass no keys).
 */
export function logStudioFailure(
  module: string,
  operation: string,
  error: unknown,
  extra?: Record<string, unknown>,
): void {
  const message = error instanceof Error ? error.message : String(error);
  const status =
    error instanceof AiGatewayError && error.status ? ` status=${error.status}` : "";
  const detail = extra && Object.keys(extra).length ? ` ${JSON.stringify(extra)}` : "";
  console.error(`[studio:${module}] ${operation} failed${status}: ${message}${detail}`);
}

/** Map a non-OK gateway response to a clear, user-facing message. */
function messageForStatus(status: number, body: string): string {
  if (status === 429)
    return "AI is rate-limited right now. Please try again in a moment.";
  if (status === 402) return "AI credits are exhausted. Add credits to continue.";
  return `AI error ${status}: ${body.slice(0, 300)}`;
}

/** Parse model JSON output, tolerating markdown fences / surrounding prose. */
export function safeJsonParse(content: string): unknown {
  try {
    return JSON.parse(content);
  } catch {
    const match = content.match(/\{[\s\S]*\}/);
    if (match) {
      try {
        return JSON.parse(match[0]);
      } catch {
        return {};
      }
    }
    return {};
  }
}

async function gatewayFetch(
  path: string,
  apiKey: string,
  body: unknown,
  module: string,
  operation: string,
  timeoutMs: number,
  externalSignal?: AbortSignal,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  if (externalSignal) {
    if (externalSignal.aborted) controller.abort();
    else externalSignal.addEventListener("abort", () => controller.abort(), { once: true });
  }

  let res: Response;
  try {
    res = await fetch(`${GATEWAY_BASE}${path}`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
  } catch (e) {
    const aborted = (e as Error)?.name === "AbortError";
    const err = new AiGatewayError(
      aborted
        ? "AI request timed out. Please try again."
        : `AI request failed: ${(e as Error).message}`,
    );
    logStudioFailure(module, operation, err);
    throw err;
  } finally {
    clearTimeout(timer);
  }

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    const err = new AiGatewayError(messageForStatus(res.status, text), res.status);
    logStudioFailure(module, operation, err, { body: text.slice(0, 300) });
    throw err;
  }

  return res;
}

/**
 * Run a chat completion that returns a JSON object, with consistent error
 * handling, timeout and safe parsing. Returns the parsed object (or `{}` when
 * the model returns unparseable output — callers normalise the shape).
 */
export async function aiChatJson(opts: {
  apiKey: string;
  model: string;
  system: string;
  user: string;
  module: string;
  operation: string;
  timeoutMs?: number;
  signal?: AbortSignal;
  /**
   * When true, attach the gateway's web-search plugin so the model grounds its
   * answer in live Google Search results (returns real source citations).
   * Confirmed supported for `google/*` models via `plugins: [{ id: "web" }]`.
   * Default off so every other caller is unchanged.
   */
  webSearch?: boolean;
  /**
   * Optional reference image (data URL or https URL). When provided, the user
   * message is sent as multimodal content so the model can see the image
   * alongside the text prompt.
   */
  userImageUrl?: string;
}): Promise<unknown> {
  const userContent: unknown = opts.userImageUrl
    ? [
        { type: "text", text: opts.user },
        { type: "image_url", image_url: { url: opts.userImageUrl } },
      ]
    : opts.user;
  const body: Record<string, unknown> = {
    model: opts.model,
    messages: [
      { role: "system", content: opts.system },
      { role: "user", content: userContent },
    ],
    response_format: { type: "json_object" },
  };
  if (opts.webSearch) {
    body.plugins = [{ id: "web" }];
  }

  const res = await gatewayFetch(
    "/chat/completions",
    opts.apiKey,
    body,
    opts.module,
    opts.operation,
    opts.timeoutMs ?? DEFAULT_TIMEOUT_MS,
    opts.signal,
  );

  const payload = (await res.json()) as {
    choices?: { message?: { content?: string } }[];
  };
  const content = payload.choices?.[0]?.message?.content ?? "";
  return safeJsonParse(content);
}

/**
 * Generate a single image and return the raw decoded bytes, with consistent
 * error handling and timeout. Callers do any post-processing (e.g. brand logo).
 */
export async function aiGenerateImageBytes(opts: {
  apiKey: string;
  model: string;
  prompt: string;
  size: string;
  quality?: string;
  module: string;
  operation: string;
  timeoutMs?: number;
  signal?: AbortSignal;
}): Promise<Uint8Array> {
  const res = await gatewayFetch(
    "/images/generations",
    opts.apiKey,
    {
      model: opts.model,
      prompt: opts.prompt,
      size: opts.size,
      quality: opts.quality ?? "low",
      n: 1,
    },
    opts.module,
    opts.operation,
    opts.timeoutMs ?? DEFAULT_TIMEOUT_MS,
    opts.signal,
  );

  const payload = (await res.json()) as { data?: { b64_json?: string }[] };
  const b64 = payload.data?.[0]?.b64_json;
  if (!b64) {
    const err = new AiGatewayError("The AI did not return an image. Try a clearer brief.");
    logStudioFailure(opts.module, opts.operation, err);
    throw err;
  }
  return Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
}

/** Decode a base64 (optionally data-URL prefixed) string into raw bytes. */
function decodeBase64Image(raw: string): Uint8Array {
  const b64 = raw.includes(",") ? raw.slice(raw.indexOf(",") + 1) : raw;
  return Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
}

/**
 * Generate an image with a Gemini image model. Gemini image generation is NOT
 * served by the OpenAI `/images/generations` endpoint — it comes back through
 * the chat/completions image-output path, so this dispatches there and decodes
 * the returned image (data-URL or bare base64). Used by the medium→model
 * routing so illustration / abstract concepts render on a genuinely different
 * visual prior than the photoreal path.
 */
export async function aiGenerateImageBytesGemini(opts: {
  apiKey: string;
  model: string;
  prompt: string;
  module: string;
  operation: string;
  timeoutMs?: number;
  signal?: AbortSignal;
}): Promise<Uint8Array> {
  const res = await gatewayFetch(
    "/chat/completions",
    opts.apiKey,
    {
      model: opts.model,
      messages: [{ role: "user", content: opts.prompt }],
      modalities: ["image", "text"],
    },
    opts.module,
    opts.operation,
    opts.timeoutMs ?? DEFAULT_TIMEOUT_MS,
    opts.signal,
  );

  const payload = (await res.json()) as {
    choices?: {
      message?: {
        images?: { image_url?: { url?: string } }[];
        content?: string | { type?: string; image_url?: { url?: string } }[];
      };
    }[];
  };
  const msg = payload.choices?.[0]?.message;
  // Preferred shape: message.images[].image_url.url (data URL).
  let raw = msg?.images?.[0]?.image_url?.url;
  // Fallback: an image block inside a structured content array.
  if (!raw && Array.isArray(msg?.content)) {
    const block = msg.content.find((c) => c?.image_url?.url);
    raw = block?.image_url?.url;
  }
  if (!raw) {
    const err = new AiGatewayError("The AI did not return an image. Try a clearer brief.");
    logStudioFailure(opts.module, opts.operation, err);
    throw err;
  }
  return decodeBase64Image(raw);
}

/**
 * Set of Gemini image models the gateway serves through `/images/generations`
 * using the Vertex `generateContent` request body (NOT the OpenAI `prompt`
 * shape and NOT the chat/completions modalities shape). Nano Banana 2 Lite
 * (gemini-3.1-flash-lite-image) 400s on both of those, so it must go here.
 */
const GENERATE_CONTENT_IMAGE_MODELS = new Set<string>([
  "google/gemini-3.1-flash-lite-image",
]);

/**
 * Generate an image with a Gemini image model that expects the Vertex
 * `generateContent` body on the `/images/generations` endpoint. The gateway
 * returns the usual `{ data: [{ b64_json }] }` shape.
 */
export async function aiGenerateImageBytesGeminiGenerateContent(opts: {
  apiKey: string;
  model: string;
  prompt: string;
  module: string;
  operation: string;
  timeoutMs?: number;
  signal?: AbortSignal;
}): Promise<Uint8Array> {
  const res = await gatewayFetch(
    "/images/generations",
    opts.apiKey,
    {
      model: opts.model,
      contents: [{ role: "user", parts: [{ text: opts.prompt }] }],
    },
    opts.module,
    opts.operation,
    opts.timeoutMs ?? DEFAULT_TIMEOUT_MS,
    opts.signal,
  );

  const payload = (await res.json()) as {
    data?: { b64_json?: string }[];
  };
  const raw = payload.data?.[0]?.b64_json;
  if (!raw) {
    const err = new AiGatewayError("The AI did not return an image. Try a clearer brief.");
    logStudioFailure(opts.module, opts.operation, err);
    throw err;
  }
  return decodeBase64Image(raw);
}

/**
 * Route an image request to the correct endpoint for its model family:
 *   • `openai/*` (e.g. gpt-image-2) → `/images/generations`
 *   • everything else (Gemini image models) → chat/completions image output
 * Keeps the medium→model routing a one-line config change while ensuring each
 * family hits the endpoint it actually supports (Gemini 400s on the OpenAI path).
 */
export async function aiGenerateImageBytesRouted(opts: {
  apiKey: string;
  model: string;
  prompt: string;
  size: string;
  quality?: string;
  module: string;
  operation: string;
  timeoutMs?: number;
  signal?: AbortSignal;
}): Promise<Uint8Array> {
  if (opts.model.startsWith("openai/")) {
    return aiGenerateImageBytes(opts);
  }
  if (GENERATE_CONTENT_IMAGE_MODELS.has(opts.model)) {
    return aiGenerateImageBytesGeminiGenerateContent({
      apiKey: opts.apiKey,
      model: opts.model,
      prompt: opts.prompt,
      module: opts.module,
      operation: opts.operation,
      timeoutMs: opts.timeoutMs,
      signal: opts.signal,
    });
  }
  return aiGenerateImageBytesGemini({
    apiKey: opts.apiKey,
    model: opts.model,
    prompt: opts.prompt,
    module: opts.module,
    operation: opts.operation,
    timeoutMs: opts.timeoutMs,
    signal: opts.signal,
  });
}
