import { defineMcp } from "@lovable.dev/mcp-js";
import listServices from "./tools/list-services";
import getService from "./tools/get-service";
import companyOverview from "./tools/company-overview";

/**
 * CredUnique MCP server (public).
 *
 * Exposes read-only, public information about CredUnique so AI assistants
 * (ChatGPT, Claude, Cursor) can answer accurately about the advisory's
 * services, process and contact details. No private data and no auth required.
 *
 * The source-code inspection tools (`list_code_files`, `read_code_file`) live
 * on a separate, admin-only endpoint — see `src/lib/mcp/index-dev.ts`.
 *
 * Import-safe: no env reads, I/O or throws at module scope.
 */
export default defineMcp({
  name: "credunique-mcp",
  title: "CredUnique",
  version: "0.1.0",
  instructions:
    "Tools for CredUnique, an independent loan & banking advisory in India. Business info: `list_services` (all services), `get_service` (one service by slug), `company_overview` (positioning, process, contact/booking). CredUnique gives guidance only — it is not a lender.",
  tools: [listServices, getService, companyOverview],
});
