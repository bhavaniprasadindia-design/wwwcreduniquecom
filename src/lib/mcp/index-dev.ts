import { auth, defineMcp } from "@lovable.dev/mcp-js";
import listCodeFiles from "./tools/list-code-files";
import readCodeFile from "./tools/read-code-file";

/**
 * CredUnique MCP server (admin-only, developer tools).
 *
 * Exposes the project's source-code inspection tools (`list_code_files`,
 * `read_code_file`). Unlike the public business endpoint, this server requires
 * the caller to sign in via Supabase OAuth AND hold the `admin` role — the
 * per-tool `assertMcpAdmin` guard enforces the role check on every call.
 *
 * The OAuth issuer must be the direct Supabase host (never the `.lovable.cloud`
 * proxy, which fails RFC 8414 issuer matching). The project ref is the only
 * Supabase value that survives publish unchanged; Vite inlines
 * `VITE_SUPABASE_PROJECT_ID` as a literal at build time.
 *
 * Import-safe: no env reads, I/O or throws at module scope.
 */
const projectRef = import.meta.env.VITE_SUPABASE_PROJECT_ID ?? "project-ref-unset";

export default defineMcp({
  name: "credunique-mcp-dev",
  title: "CredUnique (Developer)",
  version: "0.1.0",
  instructions:
    "Admin-only developer tools for the CredUnique app. `list_code_files` browses source paths; `read_code_file` reads one file. Requires a signed-in CredUnique admin.",
  auth: auth.oauth.issuer({
    issuer: `https://${projectRef}.supabase.co/auth/v1`,
    acceptedAudiences: "authenticated",
  }),
  tools: [listCodeFiles, readCodeFile],
});
