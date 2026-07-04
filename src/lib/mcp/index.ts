import { defineMcp } from "@lovable.dev/mcp-js";
import listServices from "./tools/list-services";
import getService from "./tools/get-service";
import companyOverview from "./tools/company-overview";
import listCodeFiles from "./tools/list-code-files";
import readCodeFile from "./tools/read-code-file";

/**
 * CredUnique MCP server.
 *
 * Exposes read-only, public information about CredUnique so AI assistants
 * (ChatGPT, Claude, Cursor) can answer accurately about the advisory's
 * services, process and contact details. No private data and no auth required.
 *
 * Import-safe: no env reads, I/O or throws at module scope.
 */
export default defineMcp({
  name: "credunique-mcp",
  title: "CredUnique",
  version: "0.1.0",
  instructions:
    "Tools for CredUnique, an independent loan & banking advisory in India. Business info: `list_services` (all services), `get_service` (one service by slug), `company_overview` (positioning, process, contact/booking). CredUnique gives guidance only — it is not a lender. Source code: `list_code_files` to browse the app's source paths and `read_code_file` to read a file — use these to explain, review or reason about how the app is built.",
  tools: [listServices, getService, companyOverview, listCodeFiles, readCodeFile],
});
