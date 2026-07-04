import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { CODE_PATHS } from "../code-index";
import { assertMcpAdmin } from "../admin-guard";

export default defineTool({
  name: "list_code_files",
  title: "List project source files",
  description:
    "List the source-code file paths available in this project (src/** plus key root config files). Optionally pass a case-insensitive substring to filter the list (e.g. 'routes', '.tsx', 'mcp'). Use this to discover files, then call `read_code_file` to read one.",
  inputSchema: {
    filter: z
      .string()
      .optional()
      .describe("Optional case-insensitive substring to filter file paths."),
  },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async ({ filter }, ctx) => {
    const denied = await assertMcpAdmin(ctx);
    if (denied) return denied;
    const q = filter?.trim().toLowerCase();
    const paths = q
      ? CODE_PATHS.filter((p) => p.toLowerCase().includes(q))
      : CODE_PATHS;
    return {
      content: [
        {
          type: "text",
          text:
            paths.length === 0
              ? `No files match "${filter}".`
              : `${paths.length} file(s):\n${paths.join("\n")}`,
        },
      ],
      structuredContent: { count: paths.length, paths },
    };
  },
});
