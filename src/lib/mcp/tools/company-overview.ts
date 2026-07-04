import { defineTool } from "@lovable.dev/mcp-js";
import { COMPANY_OVERVIEW, INDUSTRIES } from "../data";

export default defineTool({
  name: "company_overview",
  title: "CredUnique overview & contact",
  description:
    "Get an overview of CredUnique: positioning, how the advisory process works, the industries served, contact details (phone, WhatsApp, email, office, hours) and how to book a free consultation.",
  inputSchema: {},
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: () => {
    const c = COMPANY_OVERVIEW.contact;
    const text = [
      `${COMPANY_OVERVIEW.name}`,
      COMPANY_OVERVIEW.positioning,
      COMPANY_OVERVIEW.experience,
      "",
      `Process: ${COMPANY_OVERVIEW.process.join(" → ")}`,
      `Industries served: ${INDUSTRIES.join(", ")}`,
      "",
      `Phone / WhatsApp: ${c.phone} (${c.whatsapp})`,
      `Email: ${c.email}`,
      `Office: ${c.office}`,
      `Hours: ${c.hours}`,
      `Book a consultation: ${c.book_consultation}`,
      "",
      COMPANY_OVERVIEW.compliance,
    ].join("\n");

    return {
      content: [{ type: "text", text }],
      structuredContent: { overview: COMPANY_OVERVIEW, industries: INDUSTRIES },
    };
  },
});
