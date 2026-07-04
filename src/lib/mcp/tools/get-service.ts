import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { SERVICES } from "../data";

export default defineTool({
  name: "get_service",
  title: "Get a CredUnique service",
  description:
    "Get details for a single CredUnique service by its slug (e.g. business-loans, loan-against-property, working-capital, business-banking-solutions, credit-resolution, balance-transfer-topup).",
  inputSchema: {
    slug: z.string().describe("The service slug, e.g. 'business-loans'."),
  },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: ({ slug }) => {
    const service = SERVICES.find((s) => s.slug === slug.trim().toLowerCase());
    if (!service) {
      return {
        content: [
          {
            type: "text",
            text: `No service found for "${slug}". Available slugs: ${SERVICES.map((s) => s.slug).join(", ")}.`,
          },
        ],
        isError: true,
      };
    }
    return {
      content: [
        {
          type: "text",
          text: `${service.name}\n${service.summary}\nHelps with: ${service.helps_with.join(", ")}\nPage: ${service.page}`,
        },
      ],
      structuredContent: { service },
    };
  },
});
