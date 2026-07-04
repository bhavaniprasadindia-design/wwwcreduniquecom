import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { CODE_FILES, CODE_PATHS } from "../code-index";
import { assertMcpAdmin } from "../admin-guard";

export default defineTool({
  name: "read_code_file",
  title: "Read a project source file",
  description:
    "Read the full contents of one project source file by its path (as returned by `list_code_files`, e.g. 'src/routes/index.tsx'). Read-only.",
  inputSchema: {
    path: z
      .string()
      .min(1)
      .describe("Project-relative file path, e.g. 'src/lib/mcp/index.ts'."),
  },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async ({ path }, ctx) => {
    const denied = await assertMcpAdmin(ctx);
    if (denied) return denied;
    const key = path.replace(/^\.?\//, "");
    const content = CODE_FILES[key];
    if (content === undefined) {
      const suggestions = CODE_PATHS.filter((p) =>
        p.toLowerCase().includes(key.toLowerCase()),
      ).slice(0, 10);
      return {
        content: [
          {
            type: "text",
            text:
              `No file at "${path}".` +
              (suggestions.length
                ? ` Did you mean:\n${suggestions.join("\n")}`
                : " Use list_code_files to see available paths."),
          },
        ],
        isError: true,
      };
    }
    return {
      content: [{ type: "text", text: content }],
      structuredContent: { path: key, bytes: content.length },
    };
  },
});
