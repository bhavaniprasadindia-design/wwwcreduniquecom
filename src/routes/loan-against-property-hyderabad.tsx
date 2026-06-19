import { createFileRoute } from "@tanstack/react-router";
import { Award, Compass, FileText, Handshake, Headphones, ListChecks } from "lucide-react";
import {
  ServiceLanding,
  type ServiceLandingContent,
} from "@/components/landing/ServiceLanding";

const URL = "https://www.credunique.com/loan-against-property-hyderabad";

const faqs = [
  {
    q: "Is CredUnique a bank, NBFC or lender?",
    a: "No. CredUnique is a financial consultation and loan guidance brand. We assist with eligibility understanding, documentation guidance and lender coordination. Approval is always subject to lender policies.",
  },
  {
    q: "Do you guarantee loan against property approval?",
    a: "No. Approval, sanction amount, loan-to-value, interest rate and timelines depend on lender evaluation, the property, your profile and applicable policies.",
  },
  {
    q: "Can I meet a loan against property consultant in Hyderabad?",
    a: "Yes. In-person discussions are available at our Ameerpet, Hyderabad office by prior appointment. You can also begin through WhatsApp or phone, with PAN India guidance where applicable.",
  },
  {
    q: "Which properties are usually considered?",
    a: "Both residential and commercial properties are commonly discussed. Acceptability, valuation and eligibility depend on lender policy and property documents.",
  },
  {
    q: "What documents are usually discussed for LAP?",
    a: "Requirements vary by lender. Commonly discussed documents include KYC, income proof, bank statements, complete property documents and existing loan details.",
  },
];

const content: ServiceLandingContent = {
  breadcrumbLabel: "Loan Against Property Consultant in Hyderabad",
  eyebrow: "Loan Against Property Guidance",
  heroTitle: (
    <>
      Loan Against Property Consultant
      <span className="block text-white/95">in Hyderabad</span>
    </>
  ),
  heroDescription:
    "Advisor-first guidance on mortgage-based funding against residential and commercial property — eligibility understanding, documentation support and lender coordination.",
  heroBadges: [
    "Residential Property",
    "Commercial Property",
    "Mortgage Funding",
    "Business & Personal Needs",
  ],
  introHeading: "Structured loan against property guidance",
  introParagraphs: [
    "CredUnique supports property owners in Hyderabad and across India with structured guidance on loan against property. We begin by understanding your requirement, the property and your repayment profile.",
    "We focus on eligibility understanding, documentation guidance and lender coordination — not instant decisions or guaranteed outcomes. Final approval, loan-to-value and terms always rest with the lender.",
  ],
  whoWeHelp: [
    { title: "Residential Property Owners", desc: "Owners exploring funding against a self-owned home or plot." },
    { title: "Commercial Property Owners", desc: "Owners of shops, offices or commercial units seeking funding." },
    { title: "Business Owners", desc: "Businesses unlocking property value for growth requirements." },
    { title: "Self-Employed Professionals", desc: "Professionals structuring mortgage-based funding." },
    { title: "Salaried Individuals", desc: "Individuals planning larger personal financial requirements." },
    { title: "Existing Borrowers", desc: "Owners exploring balance transfer or additional funding." },
  ],
  useCases: [
    "Business expansion and working capital",
    "Funding large personal requirements",
    "Education or family commitments",
    "Consolidating existing obligations",
    "Property purchase or renovation plans",
    "Medical or planned major expenses",
    "Balance transfer of an existing loan",
    "Long-term funding at lower EMIs",
    "Unlocking idle property value",
  ],
  whyChoose: [
    { icon: Award, title: "8+ Years of Experience", desc: "Practical guidance across property and mortgage-based funding." },
    { icon: ListChecks, title: "Structured Guidance", desc: "A clear, step-by-step path from enquiry through lender coordination." },
    { icon: FileText, title: "Documentation Clarity", desc: "Help organising property and income documents for smoother reviews." },
    { icon: Handshake, title: "Advisor-Led Process", desc: "Requirement-focused consultation without pressure-based selling." },
    { icon: Compass, title: "Practical Advice", desc: "Honest guidance grounded in your property and repayment profile." },
    { icon: Headphones, title: "Continued Support", desc: "Coordination through processing stages and post-disbursal where applicable." },
  ],
  documentation: [
    "KYC of applicants",
    "Income proof / ITR",
    "Bank statements",
    "Complete property documents",
    "Property tax / ownership proof",
    "Existing loan and obligation details",
  ],
  faqs,
  waMessage:
    "Hello CredUnique, I would like guidance on a loan against property in Hyderabad.",
  contactInterest: "property-mortgage-solutions",
  path: "/loan-against-property-hyderabad",
  creditAdvisory: {
    heading: "Preparing for Future Funding?",
    body: [
      "Credit profile concerns can affect property-backed funding applications.",
      "Learn how CredUnique helps clients review credit challenges and improve funding readiness.",
    ],
    ctaLabel: "Learn More",
  },
};

export const Route = createFileRoute("/loan-against-property-hyderabad")({
  head: () => ({
    meta: [
      { title: "Loan Against Property Consultant in Hyderabad | CredUnique" },
      {
        name: "description",
        content:
          "Loan against property consultant in Hyderabad. Advisor-first guidance on mortgage funding against residential and commercial property — eligibility, documentation and lender coordination.",
      },
      { property: "og:title", content: "Loan Against Property Consultant in Hyderabad | CredUnique" },
      {
        property: "og:description",
        content:
          "Structured guidance on loan against residential and commercial property in Hyderabad. Advisor-first, no instant or guaranteed approval claims.",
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
          name: "Loan Against Property Consultant in Hyderabad",
          serviceType: "Loan against property consultation and guidance",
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
