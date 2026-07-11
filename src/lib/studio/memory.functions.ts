import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/** Shared shape of the content-memory read (client-safe declaration). */
export interface ContentMemory {
  /** Recent post/campaign titles (topics we've already covered). */
  topics: string[];
  /** Recent creative concepts already used. */
  concepts: string[];
  /** Recent on-image / post headlines already used. */
  headlines: string[];
  /** Recent Trend Research report titles. */
  trends: string[];
}

/**
 * Admin-gated wrapper around the server-only content-memory reader, for the
 * "Recent memory (for reference only)" archive panel in Trend Research. Plain DB
 * reads — no AI call, no credits.
 */
export const getContentMemory = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    z.object({ days: z.number().int().min(1).max(120).optional() }).parse(data ?? {}),
  )
  .handler(async ({ data, context }): Promise<ContentMemory> => {
    const { supabase, userId } = context;
    const { data: isAdmin, error: roleErr } = await supabase.rpc("has_role", {
      _user_id: userId,
      _role: "admin",
    });
    if (roleErr) throw new Error(roleErr.message);
    if (!isAdmin) throw new Error("Forbidden: admin role required.");

    const { getRecentMemory } = await import("./memory.server");
    return getRecentMemory(data.days ?? 45);
  });
