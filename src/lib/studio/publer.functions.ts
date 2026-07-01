/**
 * Publer workspace status — powers the single "Publer engine" card in Settings.
 *
 * Publishing for every platform runs through Publer. This exposes a safe,
 * admin-only summary of whether the shared Publer credentials are set and which
 * social accounts the workspace has connected — never the credential values.
 */
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export interface PublerStatus {
  configured: boolean;
  accounts: Array<{ provider: string; name: string; type: string | null }>;
  error: string | null;
}

async function assertAdmin(
  supabase: typeof import("@/integrations/supabase/client").supabase,
  userId: string,
) {
  const { data: isAdmin, error } = await supabase.rpc("has_role", {
    _user_id: userId,
    _role: "admin",
  });
  if (error) throw new Error(error.message);
  if (!isAdmin) throw new Error("Forbidden: admin role required.");
}

export const getPublerStatus = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<PublerStatus> => {
    await assertAdmin(context.supabase, context.userId);

    const { isPublerConfigured, listAccounts } = await import(
      "@/lib/studio/publishers/publer.server"
    );

    if (!isPublerConfigured()) {
      return { configured: false, accounts: [], error: null };
    }

    try {
      const accounts = await listAccounts(true);
      return {
        configured: true,
        accounts: accounts.map((a) => ({
          provider: a.provider,
          name: a.name ?? a.provider,
          type: a.type ?? null,
        })),
        error: null,
      };
    } catch (e) {
      return { configured: true, accounts: [], error: (e as Error).message };
    }
  });
