import { defineMcp } from "@lovable.dev/mcp-js";
import listServices from "./tools/list-services";
import getService from "./tools/get-service";
import companyOverview from "./tools/company-overview";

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
    "Public tools for CredUnique, an independent loan & banking advisory in India. Use `list_services` to see all services, `get_service` for details on one, and `company_overview` for positioning, process and contact/booking details. CredUnique gives guidance only — it is not a lender.",
  tools: [listServices, getService, companyOverview],
});
