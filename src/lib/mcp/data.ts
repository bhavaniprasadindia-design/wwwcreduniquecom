/**
 * Structured, public CredUnique service catalog for the MCP server.
 *
 * Import-safe: no env reads, no I/O at module scope. Consumed by the MCP tools
 * so external AI assistants (ChatGPT, Claude, Cursor) can read accurate,
 * public information about CredUnique. Keep in sync with the site's services.
 */

export interface ServiceEntry {
  slug: string;
  name: string;
  summary: string;
  helps_with: string[];
  page: string;
}

export const SERVICES: ServiceEntry[] = [
  {
    slug: "business-loans",
    name: "Business Loans",
    summary:
      "Eligibility guidance, right-lender matching and documentation support for MSMEs, traders, manufacturers and retailers.",
    helps_with: ["Eligibility clarity", "Lender selection", "Documentation preparation"],
    page: "/business-loan-consultant-hyderabad",
  },
  {
    slug: "loan-against-property",
    name: "Loan Against Property (LAP)",
    summary:
      "Guidance on borrowing against residential or commercial property, valuation expectations and documentation.",
    helps_with: ["Valuation expectations", "Documentation", "Lender selection"],
    page: "/loan-against-property-hyderabad",
  },
  {
    slug: "working-capital",
    name: "Working Capital Funding",
    summary:
      "Help understanding Cash Credit (CC), Overdraft (OD) and term facilities to keep cash flow moving.",
    helps_with: ["CC / OD / term facilities", "Cash-flow planning", "Eligibility"],
    page: "/working-capital-funding-hyderabad",
  },
  {
    slug: "business-banking-solutions",
    name: "Business Banking Solutions",
    summary: "Current accounts, banking setup and relationship guidance for businesses.",
    helps_with: ["Current accounts", "Banking setup", "Relationship guidance"],
    page: "/business-banking-solutions",
  },
  {
    slug: "credit-resolution",
    name: "Credit Resolution & Funding Readiness",
    summary:
      "Help improving your credit profile and getting funding-ready before approaching lenders.",
    helps_with: ["Credit profile review", "Funding readiness", "Pre-application guidance"],
    page: "/credit-resolution-funding-readiness",
  },
  {
    slug: "balance-transfer-topup",
    name: "Balance Transfer & Top-Up",
    summary: "Guidance on moving an existing loan to a better structure and unlocking a top-up.",
    helps_with: ["Better loan structure", "Top-up funding", "Comparison guidance"],
    page: "/balance-transfer-topup",
  },
];

export const INDUSTRIES = [
  "MSMEs",
  "Traders",
  "Manufacturers",
  "Retailers",
  "Professionals",
  "Growing enterprises across Telangana and India",
];

export const COMPANY_OVERVIEW = {
  name: "CredUnique",
  positioning:
    "Independent loan and banking advisory for Indian businesses and professionals, based in Hyderabad. CredUnique advises you before connecting you to a lender — it is NOT a lender and does not disburse loans itself.",
  experience: "8+ years of advisory experience with a multi-bank & NBFC network.",
  process: [
    "Understand the requirement",
    "Assess eligibility factors",
    "Organise documentation",
    "Approach the right lenders",
    "Support through the process",
  ],
  contact: {
    phone: "+91 63014 62001",
    whatsapp: "https://wa.me/916301462001",
    email: "info@credunique.com",
    office:
      "Wellwork, Plot no. 8-3-323/3, Lower Ground Floor, Vasavi MPM Grand, Ameerpet, Hyderabad, Telangana – 500073, India",
    hours: "Monday – Saturday · 10:00 AM – 7:00 PM",
    book_consultation: "https://calendly.com/credunique/new-meeting",
    website: "https://www.credunique.com",
  },
  compliance:
    "CredUnique provides guidance only. No guaranteed approvals, interest rates, sanction amounts or timelines are promised.",
};
