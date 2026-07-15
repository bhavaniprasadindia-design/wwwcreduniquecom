// Public endpoint for client-driven Meta CAPI events (Contact,
// CompleteRegistration, SubmitApplication, PageView). The client POSTs
// non-PII context and this handler forwards a server-side event using the
// META_CONVERSIONS_API_TOKEN — the token is never exposed to the browser.
//
// For Lead events, the primary lead endpoints (/api/public/leads and
// /api/public/credit-resolution) fire CAPI directly server-side, where
// hashed PII is available; this endpoint is for lower-signal events.

import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { extractClientSignals, sendCapiEvent, type CapiEventName } from "@/lib/meta-capi.server";

const bodySchema = z.object({
  event_name: z.enum(["Contact", "CompleteRegistration", "SubmitApplication", "PageView"]),
  event_id: z.string().trim().max(64).optional(),
  event_source_url: z.string().trim().max(2048).optional(),
  content_name: z.string().trim().max(200).optional(),
  content_category: z.string().trim().max(120).optional(),
  value: z.number().finite().optional(),
  currency: z.string().trim().max(8).optional(),
  // Optional plain-text PII (server hashes it). Client-side callers usually omit this.
  email: z.string().trim().max(255).optional(),
  phone: z.string().trim().max(32).optional(),
});

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...corsHeaders },
  });
}

export const Route = createFileRoute("/api/public/meta-capi")({
  server: {
    handlers: {
      OPTIONS: async () => new Response(null, { status: 204, headers: corsHeaders }),
      POST: async ({ request }) => {
        let payload: unknown;
        try {
          payload = await request.json();
        } catch {
          return json({ error: "Invalid JSON body" }, 400);
        }
        const parsed = bodySchema.safeParse(payload);
        if (!parsed.success) {
          return json({ error: "Validation failed" }, 422);
        }
        const data = parsed.data;
        const signals = extractClientSignals(request);
        const customData: Record<string, unknown> = {};
        if (data.content_name) customData.content_name = data.content_name;
        if (data.content_category) customData.content_category = data.content_category;
        if (typeof data.value === "number") customData.value = data.value;
        if (data.currency) customData.currency = data.currency;

        const result = await sendCapiEvent({
          eventName: data.event_name as CapiEventName,
          eventId: data.event_id ?? undefined,
          eventSourceUrl: data.event_source_url ?? request.headers.get("referer") ?? undefined,
          userData: {
            email: data.email ?? null,
            phone: data.phone ?? null,
            clientIpAddress: signals.clientIpAddress,
            clientUserAgent: signals.clientUserAgent,
            fbp: signals.fbp,
            fbc: signals.fbc,
          },
          customData,
        });
        return json({ ok: result.ok });
      },
    },
  },
});
