import { createFileRoute } from "@tanstack/react-router";
import { Award, Compass, FileText, Handshake, Headphones, ListChecks } from "lucide-react";
import {
  ServiceLanding,
  type ServiceLandingContent,
} from "@/components/landing/ServiceLanding";

const URL = "https://www.credunique.com/business-loan-consultant-hyderabad";

const faqs = [
  {
    q: "Is CredUnique a bank, NBFC or lender?",
    a: "No. CredUnique is a financial consultation and loan guidance brand. We assist with eligibility understanding, documentation guidance and lender coordination. Approval is always subject to lender policies.",
  },
  {
    q: "Do you guarantee business loan approval?",
    a: "No. Approval, sanction amount, interest rate and timelines depend on lender evaluation, your business profile, documentation and applicable policies.",
  },
  {
    q: "Can I meet a business loan consultant in Hyderabad?",
    a: "Yes. In-person discussions are available at our Ameerpet, Hyderabad office by prior appointment. You can also begin through WhatsApp or phone, with PAN India guidance where applicable.",
  },
  {
    q: "What documents are usually discussed for business funding?",
    a: "Requirements vary by lender. Commonly discussed documents include KYC, business registration, bank statements, financials, GST returns and existing loan details.",
  },
  {
    q: "How does CredUnique help with working capital and MSME funding?",
    a: "We help you understand eligibility, organise documentation and coordinate with suitable lenders for working capital, MSME and expansion requirements based on your profile.",
  },
];

const content: ServiceLandingContent = {
  breadcrumbLabel: "Business Loan Consultant in Hyderabad",
  eyebrow: "Business Loan Guidance",
  heroTitle: (
    <>
      Business Loan Consultant
      <span className="block text-white/95">in Hyderabad</span>
    </>
  ),
  heroDescription:
    "Advisor-first guidance on business loans, working capital and MSME funding — eligibility understanding, documentation support and lender coordination for growing businesses.",
  heroBadges: [
    "Business Expansion",
    "Working Capital",
    "MSME Funding",
    "Cash Flow Support",
  ],
  introHeading: "Structured business funding guidance",
  introParagraphs: [
    "CredUnique supports business owners and entrepreneurs in Hyderabad and across India with structured guidance on business loans and growth funding. Every engagement begins with understanding your requirement, turnover profile and timelines.",
    "We focus on eligibility understanding, documentation guidance and lender coordination — not instant decisions or guaranteed outcomes. Final approval and terms always rest with the lender.",
  ],
  whoWeHelp: [
    { title: "Business Owners", desc: "Proprietors and partnerships planning expansion or new requirements." },
    { title: "MSMEs & Enterprises", desc: "Micro, small and medium enterprises exploring scheme-aligned funding." },
    { title: "Manufacturers & Traders", desc: "Businesses managing inventory, orders and seasonal cash-flow needs." },
    { title: "Service Businesses", desc: "Agencies and service firms funding operations and growth." },
    { title: "Self-Employed Professionals", desc: "Practising professionals structuring funding for their practice." },
    { title: "Growing Startups", desc: "Established startups with revenue planning their next stage." },
  ],
  useCases: [
    "Business expansion and new locations",
    "Working capital for day-to-day operations",
    "MSME and scheme-aligned funding",
    "Cash flow support during growth",
    "Purchase of inventory or raw material",
    "Funding new orders or contracts",
    "Equipment and capacity additions",
    "Consolidating short-term requirements",
    "Business growth and scale-up plans",
  ],
  whyChoose: [
    { icon: Award, title: "8+ Years of Experience", desc: "Practical guidance across business and commercial funding requirements." },
    { icon: ListChecks, title: "Structured Guidance", desc: "A clear, step-by-step path from enquiry through lender coordination." },
    { icon: FileText, title: "Documentation Clarity", desc: "Help organising business documents so reviews move smoothly." },
    { icon: Handshake, title: "Advisor-Led Process", desc: "Requirement-focused consultation without pressure-based selling." },
    { icon: Compass, title: "Practical Advice", desc: "Honest guidance grounded in your business profile and goals." },
    { icon: Headphones, title: "Continued Support", desc: "Coordination through processing stages and post-disbursal where applicable." },
  ],
  documentation: [
    "KYC of business and promoters",
    "Business registration and proof",
    "Bank statements",
    "GST returns where applicable",
    "Financial statements / ITR",
    "Existing loan and obligation details",
  ],
  faqs,
  waMessage:
    "Hello CredUnique, I would like guidance on a business loan in Hyderabad.",
  contactInterest: "business-commercial-funding",
  path: "/business-loan-consultant-hyderabad",
  creditAdvisory: {
    heading: "Facing Credit Profile Challenges?",
    body: [
      "Credit-related issues such as old defaults, settled accounts, written-off loans, or reporting concerns may impact funding eligibility.",
      "Explore our Credit Resolution & Funding Readiness service to better understand your options and funding readiness.",
    ],
    ctaLabel: "Explore Credit Resolution Services",
  },
};

export const Route = createFileRoute("/business-loan-consultant-hyderabad")({
  head: () => ({
    meta: [
      { title: "Business Loan Consultant in Hyderabad | CredUnique" },
      {
        name: "description",
        content:
          "Business loan consultant in Hyderabad. Advisor-first guidance on business expansion, working capital and MSME funding — eligibility, documentation and lender coordination.",
      },
      { property: "og:title", content: "Business Loan Consultant in Hyderabad | CredUnique" },
      {
        property: "og:description",
        content:
          "Structured guidance on business loans, working capital and MSME funding in Hyderabad. Advisor-first, no instant or guaranteed approval claims.",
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
          name: "Business Loan Consultant in Hyderabad",
          serviceType: "Business loan consultation and guidance",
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
