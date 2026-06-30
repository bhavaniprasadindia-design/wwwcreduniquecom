import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/**
 * Studio Leads CRM — server functions.
 *
 * Google Sheets is the source of truth for lead management. These functions
 * are admin-gated: the caller must be authenticated AND hold the `admin` role.
 */

const STATUS_VALUES = [
  "new",
  "contacted",
  "qualified",
  "consultation",
  "won",
  "lost",
] as const;

export type LeadStatus = (typeof STATUS_VALUES)[number];

type AuthedContext = { supabase: { rpc: (fn: "has_role", args: { _user_id: string; _role: "admin" }) => Promise<{ data: boolean | null }> }; userId: string };

async function assertAdmin(context: AuthedContext) {
  const { data: isAdmin } = await context.supabase.rpc("has_role", {
    _user_id: context.userId,
    _role: "admin",
  });
  if (!isAdmin) throw new Error("Forbidden");
}

export const listLeads = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context as unknown as AuthedContext);
    const { readLeadsFromSheet } = await import("@/lib/studio/leads.server");
    return readLeadsFromSheet();
  });


export const updateLeadStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) =>
    z
      .object({
        rowNumber: z.number().int().min(1).max(100000),
        status: z.enum(STATUS_VALUES),
      })
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context as unknown as AuthedContext);
    const { writeLeadStatus } = await import("@/lib/studio/leads.server");
    const result = await writeLeadStatus(data.rowNumber, data.status);
    if (!result.ok) throw new Error(result.error ?? "Status update failed");
    return { ok: true as const };
  });
