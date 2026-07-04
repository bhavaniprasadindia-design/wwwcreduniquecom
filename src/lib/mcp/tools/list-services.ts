import { defineTool } from "@lovable.dev/mcp-js";
import { SERVICES } from "../data";

export default defineTool({
  name: "list_services",
  title: "List CredUnique services",
  description:
    "List all advisory services CredUnique offers (business loans, LAP, working capital, business banking, credit resolution, balance transfer & top-up) with a short summary and page path for each.",
  inputSchema: {},
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: () => ({
    content: [
      {
        type: "text",
        text: SERVICES.map(
          (s) => `- ${s.name} (${s.slug}): ${s.summary} → ${s.page}`,
        ).join("\n"),
      },
    ],
    structuredContent: { services: SERVICES },
  }),
});
