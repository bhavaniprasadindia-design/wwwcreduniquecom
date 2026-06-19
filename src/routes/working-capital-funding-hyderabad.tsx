import { createFileRoute } from "@tanstack/react-router";
import { Award, Compass, FileText, Handshake, Headphones, ListChecks } from "lucide-react";
import {
  ServiceLanding,
  type ServiceLandingContent,
} from "@/components/landing/ServiceLanding";

const URL = "https://www.credunique.com/working-capital-funding-hyderabad";

const faqs = [
  {
    q: "Is CredUnique a bank, NBFC or lender?",
    a: "No. CredUnique is a financial consultation and loan guidance brand. We assist with eligibility understanding, documentation guidance and lender coordination. Approval is always subject to lender policies.",
  },
  {
    q: "Do you guarantee working capital approval?",
    a: "No. Approval, limits, interest rate and timelines depend on lender evaluation, your business profile, documentation and applicable policies.",
  },
  {
    q: "Can I meet a working capital consultant in Hyderabad?",
    a: "Yes. In-person discussions are available at our Ameerpet, Hyderabad office by prior appointment. You can also begin through WhatsApp or phone, with PAN India guidance where applicable.",
  },
  {
    q: "What is the difference between OD and Cash Credit?",
    a: "Both are working capital facilities with different structures. Our advisors help you understand which structure suits your cash-flow pattern, subject to lender assessment.",
  },
  {
    q: "What documents are usually discussed for working capital?",
    a: "Requirements vary by lender. Commonly discussed documents include KYC, business registration, bank statements, GST returns, financials and existing limit details.",
  },
];

const content: ServiceLandingContent = {
  breadcrumbLabel: "Working Capital Funding Consultant in Hyderabad",
  eyebrow: "Working Capital Guidance",
  heroTitle: (
    <>
      Working Capital Funding Consultant
      <span className="block text-white/95">in Hyderabad</span>
    </>
  ),
  heroDescription:
    "Advisor-first guidance on working capital, OD and Cash Credit for day-to-day operations — eligibility understanding, documentation support and lender coordination.",
  heroBadges: [
    "Cash Flow Management",
    "OD / Cash Credit",
    "Inventory Funding",
    "MSME Working Capital",
  ],
  introHeading: "Structured working capital guidance",
  introParagraphs: [
    "CredUnique supports business owners in Hyderabad and across India with structured guidance on working capital funding. We begin by understanding your operating cycle, cash-flow pattern and funding requirement.",
    "We focus on eligibility understanding, documentation guidance and lender coordination — not instant decisions or guaranteed outcomes. Final approval, limits and terms always rest with the lender.",
  ],
  whoWeHelp: [
    { title: "Traders & Distributors", desc: "Businesses managing inventory, receivables and supplier cycles." },
    { title: "Manufacturers", desc: "Units funding raw material, production and order cycles." },
    { title: "MSMEs & Enterprises", desc: "Small and medium enterprises exploring working capital limits." },
    { title: "Service Businesses", desc: "Firms smoothing operating expenses and payment gaps." },
    { title: "Growing Businesses", desc: "Businesses scaling operations and order volumes." },
    { title: "Existing Borrowers", desc: "Businesses reviewing or enhancing existing limits." },
  ],
  useCases: [
    "Managing day-to-day cash flow",
    "Inventory and stock funding",
    "Funding receivables and payment gaps",
    "OD / Cash Credit requirements",
    "Seasonal or order-based demand",
    "Supplier and vendor payments",
    "Operating expense smoothing",
    "MSME working capital requirements",
    "Enhancing or reviewing existing limits",
  ],
  whyChoose: [
    { icon: Award, title: "8+ Years of Experience", desc: "Practical guidance across working capital and business funding." },
    { icon: ListChecks, title: "Structured Guidance", desc: "A clear, step-by-step path from enquiry through lender coordination." },
    { icon: FileText, title: "Documentation Clarity", desc: "Help organising business documents so reviews move smoothly." },
    { icon: Handshake, title: "Advisor-Led Process", desc: "Requirement-focused consultation without pressure-based selling." },
    { icon: Compass, title: "Practical Advice", desc: "Honest guidance grounded in your operating cycle and goals." },
    { icon: Headphones, title: "Continued Support", desc: "Coordination through processing stages and post-disbursal where applicable." },
  ],
  documentation: [
    "KYC of business and promoters",
    "Business registration and proof",
    "Bank statements",
    "GST returns where applicable",
    "Financial statements / ITR",
    "Existing limit and obligation details",
  ],
  faqs,
  waMessage:
    "Hello CredUnique, I would like guidance on working capital funding in Hyderabad.",
  contactInterest: "business-commercial-funding",
  path: "/working-capital-funding-hyderabad",
  creditAdvisory: {
    heading: "Funding Readiness Assessment",
    body: "Businesses facing funding challenges due to credit profile concerns can explore structured guidance through our Credit Resolution & Funding Readiness service.",
    ctaLabel: "Explore Service",
  },
};

export const Route = createFileRoute("/working-capital-funding-hyderabad")({
  head: () => ({
    meta: [
      { title: "Working Capital Funding Consultant in Hyderabad | CredUnique" },
      {
        name: "description",
        content:
          "Working capital funding consultant in Hyderabad. Advisor-first guidance on cash flow, OD / Cash Credit and MSME working capital — eligibility, documentation and lender coordination.",
      },
      { property: "og:title", content: "Working Capital Funding Consultant in Hyderabad | CredUnique" },
      {
        property: "og:description",
        content:
          "Structured guidance on working capital, OD and Cash Credit for businesses in Hyderabad. Advisor-first, no instant or guaranteed approval claims.",
      },
      { property: "og:type", content: "website" },
      { property: "og:url", content: URL },
    ],
    links: [{ rel: "canonical", href: URL }],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "Service",
          name: "Working Capital Funding Consultant in Hyderabad",
          serviceType: "Working capital funding consultation and guidance",
          areaServed: "IN",
          provider: {
            "@type": "Organization",
            name: "CredUnique",
            url: "https://www.credunique.com/",
            address: {
              "@type": "PostalAddress",
              addressLocality: "Ameerpet, Hyderabad",
              addressRegion: "Telangana",
              addressCountry: "IN",
            },
          },
        }),
      },
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: faqs.map((f) => ({
            "@type": "Question",
            name: f.q,
            acceptedAnswer: { "@type": "Answer", text: f.a },
          })),
        }),
      },
    ],
  }),
  component: () => <ServiceLanding content={content} />,
});
