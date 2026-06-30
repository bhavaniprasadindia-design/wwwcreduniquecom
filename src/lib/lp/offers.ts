/**
 * Google Ads landing-page content. One entry per /lp/* route.
 *
 * These pages are conversion-only and noindex — they exist purely for paid
 * traffic and never compete with the SEO pages (e.g.
 * /business-loan-consultant-hyderabad). One offer, one CTA, one form each.
 *
 * Tone is advisory-first and compliance-safe: no guaranteed approvals,
 * interest rates, or sanction promises.
 */

export interface LpBenefit {
  title: string;
  desc: string;
}

export interface LpOffer {
  /** Route segment + lead source suffix (source_page = `ads:${slug}`). */
  slug: string;
  metaTitle: string;
  metaDescription: string;
  eyebrow: string;
  heroTitle: string;
  heroHighlight: string;
  heroDescription: string;
  /** 3–4 short trust chips shown under the hero. */
  trustPoints: string[];
  /** Benefit cards. */
  benefits: LpBenefit[];
  formHeading: string;
  formSubtext: string;
  ctaLabel: string;
  waMessage: string;
}

export const LP_OFFERS: Record<string, LpOffer> = {
  "business-loan-hyderabad": {
    slug: "business-loan-hyderabad",
    metaTitle: "Business Loan Guidance in Hyderabad | CredUnique",
    metaDescription:
      "Talk to a CredUnique advisor about business loan options in Hyderabad. Eligibility guidance, documentation support and multi-lender coordination.",
    eyebrow: "Business Loan · Hyderabad",
    heroTitle: "Business loan guidance for Hyderabad enterprises",
    heroHighlight: "Advisor-led, from eligibility to file submission",
    heroDescription:
      "Share your requirement and a CredUnique advisor will help you understand eligibility, organise documentation and approach the right lenders — clearly and without pressure.",
    trustPoints: [
      "8+ years of advisory experience",
      "Multi-bank & NBFC network",
      "Documentation guidance",
      "Confidential process",
    ],
    benefits: [
      {
        title: "Eligibility clarity",
        desc: "Understand the factors lenders assess before you apply, so there are no surprises.",
      },
      {
        title: "Right-lender matching",
        desc: "We help you approach lenders suited to your profile and funding need.",
      },
      {
        title: "Documentation support",
        desc: "Prepare a well-organised file so reviews can move smoothly.",
      },
    ],
    formHeading: "Get business loan guidance",
    formSubtext: "An advisor will call you back during working hours.",
    ctaLabel: "Request a callback",
    waMessage: "Hello CredUnique, I'd like guidance on a business loan in Hyderabad.",
  },
  "working-capital": {
    slug: "working-capital",
    metaTitle: "Working Capital Funding Guidance | CredUnique",
    metaDescription:
      "CredUnique advisors help businesses understand working capital options — CC, OD, and term facilities — with eligibility and documentation guidance.",
    eyebrow: "Working Capital",
    heroTitle: "Keep your cash flow moving",
    heroHighlight: "Working capital guidance for growing businesses",
    heroDescription:
      "Whether it's a cash credit limit, overdraft or short-term facility, our advisors help you understand the options and prepare a clean file for lender review.",
    trustPoints: [
      "CC / OD / term guidance",
      "Multi-lender coordination",
      "MSME-friendly",
      "Confidential process",
    ],
    benefits: [
      {
        title: "Match the facility to the need",
        desc: "Understand which working-capital structure fits your operating cycle.",
      },
      {
        title: "Lender coordination",
        desc: "We help you approach banks and NBFCs suited to your turnover and profile.",
      },
      {
        title: "File preparation",
        desc: "Organise financials and documents so assessments are smoother.",
      },
    ],
    formHeading: "Get working capital guidance",
    formSubtext: "An advisor will call you back during working hours.",
    ctaLabel: "Request a callback",
    waMessage: "Hello CredUnique, I'd like guidance on working capital funding.",
  },
  "lap-hyderabad": {
    slug: "lap-hyderabad",
    metaTitle: "Loan Against Property Guidance in Hyderabad | CredUnique",
    metaDescription:
      "Unlock value from your property with advisor-led loan-against-property guidance in Hyderabad. Eligibility, valuation and documentation support.",
    eyebrow: "Loan Against Property · Hyderabad",
    heroTitle: "Loan against property, guided clearly",
    heroHighlight: "Use your property's value for funding",
    heroDescription:
      "Our advisors help Hyderabad property owners understand eligibility, valuation factors and documentation for a loan against residential or commercial property.",
    trustPoints: [
      "Residential & commercial",
      "Valuation guidance",
      "Multi-bank network",
      "Confidential process",
    ],
    benefits: [
      {
        title: "Understand your eligibility",
        desc: "Know how property type, value and income shape lender decisions.",
      },
      {
        title: "Right-lender matching",
        desc: "We help you approach lenders that suit your property and requirement.",
      },
      {
        title: "Documentation support",
        desc: "Prepare title, valuation and income documents in good order.",
      },
    ],
    formHeading: "Get loan-against-property guidance",
    formSubtext: "An advisor will call you back during working hours.",
    ctaLabel: "Request a callback",
    waMessage: "Hello CredUnique, I'd like guidance on a loan against property in Hyderabad.",
  },
  "personal-loan": {
    slug: "personal-loan",
    metaTitle: "Personal Loan Guidance | CredUnique",
    metaDescription:
      "Advisor-led personal loan guidance from CredUnique — understand eligibility, documentation and lender options for salaried and self-employed applicants.",
    eyebrow: "Personal Loan",
    heroTitle: "Personal loan guidance, without the guesswork",
    heroHighlight: "For salaried & self-employed applicants",
    heroDescription:
      "Share your requirement and an advisor will help you understand eligibility factors, organise documents and approach suitable lenders for a personal loan.",
    trustPoints: [
      "Salaried & self-employed",
      "Eligibility clarity",
      "Multi-lender network",
      "Confidential process",
    ],
    benefits: [
      {
        title: "Eligibility clarity",
        desc: "Understand income, obligations and profile factors lenders look at.",
      },
      {
        title: "Suitable lender options",
        desc: "We help you approach lenders that fit your profile and need.",
      },
      {
        title: "Documentation support",
        desc: "Prepare a clean file so applications move smoothly.",
      },
    ],
    formHeading: "Get personal loan guidance",
    formSubtext: "An advisor will call you back during working hours.",
    ctaLabel: "Request a callback",
    waMessage: "Hello CredUnique, I'd like guidance on a personal loan.",
  },
  "home-loan": {
    slug: "home-loan",
    metaTitle: "Home Loan Guidance | CredUnique",
    metaDescription:
      "CredUnique advisors guide home buyers through eligibility, documentation and lender options for home loans and balance transfers.",
    eyebrow: "Home Loan",
    heroTitle: "Buy with confidence — home loan guidance",
    heroHighlight: "New purchase & balance transfer",
    heroDescription:
      "From first-time purchase to balance transfer, our advisors help you understand eligibility, prepare documentation and approach lenders suited to your profile.",
    trustPoints: [
      "Purchase & balance transfer",
      "Eligibility guidance",
      "Multi-bank network",
      "Confidential process",
    ],
    benefits: [
      {
        title: "Plan before you apply",
        desc: "Understand eligibility and the documents lenders will expect.",
      },
      {
        title: "Right-lender matching",
        desc: "We help you approach lenders that fit your property and profile.",
      },
      {
        title: "Balance transfer review",
        desc: "Already have a home loan? We help you weigh a transfer option.",
      },
    ],
    formHeading: "Get home loan guidance",
    formSubtext: "An advisor will call you back during working hours.",
    ctaLabel: "Request a callback",
    waMessage: "Hello CredUnique, I'd like guidance on a home loan.",
  },
};
