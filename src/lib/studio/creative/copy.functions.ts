import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { loadBrandProfile } from "../brand.functions";
import type { HeroCopy } from "./render.server";

/**
 * Batch Hero-copy generation (client-callable server function).
 *
 * The campaign runner (studio.creative.tsx) generates several creatives from
 * ONE brief. Previously each creative wrote its own headline independently, so
 * two creatives from the same brief/objective landed on near-identical
 * headlines (e.g. both opening "Fuel Your Scale With Precision…").
 *
 * This function makes ONE AI call for the whole set, forcing every headline to
 * diverge, then returns copy per item (keyed back to each account/concept). The
 * per-item single-call `generateHeroCopy` remains the fallback and is still used
 * for single/independent generations.
 */

export interface HeroCopyBatchItemResult extends HeroCopy {
  /** Echoed back so the client can map copy to the right account/concept. */
  key: string;
}

const BatchInput = z.object({
  brief: z.string().trim().max(2000),
  objective: z.string().trim().max(60).optional(),
  creativeTypeLabel: z.string().trim().max(80).optional(),
  audience: z.string().trim().max(200).optional(),
  loanTopic: z.string().trim().max(120).optional(),
  brandVoice: z.string().trim().max(600).optional(),
  items: z
    .array(
      z.object({
        key: z.string().trim().min(1).max(120),
        platform: z.string().trim().max(80).optional(),
        conceptMood: z.string().trim().max(200).optional(),
        loanTopic: z.string().trim().max(120).optional(),
      }),
    )
    .min(1)
    .max(32),
});

export const generateHeroCopyBatchFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => BatchInput.parse(data))
  .handler(async ({ data, context }): Promise<HeroCopyBatchItemResult[]> => {
    const { supabase, userId } = context;
    const { data: isAdmin, error: roleErr } = await supabase.rpc("has_role", {
      _user_id: userId,
      _role: "admin",
    });
    if (roleErr) throw new Error(roleErr.message);
    if (!isAdmin) throw new Error("Forbidden: admin role required.");

    const brand = await loadBrandProfile(supabase, userId);
    const { generateHeroCopyBatch } = await import("./copy.server");

    const contexts = data.items.map((item) => ({
      brief: data.brief,
      creativeTypeLabel: data.creativeTypeLabel,
      loanTopic: item.loanTopic || data.loanTopic,
      audience: data.audience,
      platform: item.platform,
      brandVoice: data.brandVoice,
      objective: data.objective,
      conceptMood: item.conceptMood,
    }));

    const copies = await generateHeroCopyBatch(brand, contexts);
    return copies.map((copy, i) => ({ ...copy, key: data.items[i].key }));
  });
