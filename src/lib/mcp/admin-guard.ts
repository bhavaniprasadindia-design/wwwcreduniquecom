import { createClient } from "@supabase/supabase-js";
import type { ToolContext, ToolHandlerResult } from "@lovable.dev/mcp-js";

/**
 * Gate an MCP tool behind the app's admin role.
 *
 * Verifies the caller carries a valid Supabase bearer token (the MCP server's
 * OAuth issuer accepts Supabase user tokens) and holds the `admin` role via the
 * same `has_role` RPC used across the Studio server functions.
 *
 * Returns an error `ToolHandlerResult` when the caller is not an authenticated
 * admin, or `null` when access is granted. Import-safe: no env reads at module
 * scope — `process.env` is read inside the function, at request time.
 */
export async function assertMcpAdmin(ctx: ToolContext): Promise<ToolHandlerResult | null> {
  if (!ctx.isAuthenticated()) {
    return {
      content: [
        {
          type: "text",
          text: "Not authenticated. Sign in as a CredUnique admin to use this tool.",
        },
      ],
      isError: true,
    };
  }

  const token = ctx.getToken();
  const userId = ctx.getUserId();
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY;

  if (!token || !userId || !url || !key) {
    return {
      content: [{ type: "text", text: "Server auth is not configured." }],
      isError: true,
    };
  }

  const supabase = createClient(url, key, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: isAdmin, error } = await supabase.rpc("has_role", {
    _user_id: userId,
    _role: "admin",
  });

  if (error || !isAdmin) {
    return {
      content: [{ type: "text", text: "Forbidden: admin role required." }],
      isError: true,
    };
  }

  return null;
}
