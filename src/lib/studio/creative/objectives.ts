/**
 * Business objectives for the Creative Studio (client-safe).
 *
 * The Creative Studio is not limited to loan-lead creatives. An operator picks a
 * business objective before generating, and the engine adapts the PHOTO subject,
 * the on-image COPY (eyebrow / headline / support / CTA), and the per-platform
 * HASHTAGS accordingly — while CredUnique branding, the locked logo/disclaimer
 * and compliance rules always stay intact.
 *
 * This module is imported by both the browser UI and the server generation
 * pipeline, so it must stay free of any server-only imports.
 */

export interface BusinessObjective {
  value: string;
  label: string;
  /** One-line operator hint shown in the picker. */
  description: string;
  /** Editorial photo subject the AI photograph should depict. */
  photoSubject: string;
  /** Copywriting angle for eyebrow / headline / support. */
  copyAngle: string;
  /** Suggested eyebrow / positioning label (Title Case). */
  eyebrow: string;
  /** Approved CTAs suited to this objective (snap target for copy). */
  ctas: string[];
  /** Objective-specific approved hashtag pool (brand tag always prepended). */
  hashtags: string[];
  /** SEO keyword seeds used as a safe fallback. */
  seoKeywords: string[];
}

/** Default objective — preserves the original loan-lead behaviour. */
export const DEFAULT_OBJECTIVE = "loan_leads";

export const BUSINESS_OBJECTIVES: BusinessObjective[] = [
  {
    value: "loan_leads",
    label: "Loan Lead Generation",
    description: "Drive enquiries for loan guidance & advisory (default).",
    // Empty subject → the engine keeps the loan-topic visual intelligence.
    photoSubject: "",
    copyAngle:
      "Position CredUnique's strategic loan guidance and advisory. Benefit-led, invite an enquiry — never promise approval or outcomes.",
    eyebrow: "Strategic Loan Guidance",
    ctas: [
      "Book a Free Consultation",
      "Check Your Loan Eligibility",
      "Talk to a Loan Advisor",
      "Get Professional Guidance",
    ],
    hashtags: [
      "#BusinessLoan",
      "#MSMEFinance",
      "#LoanAgainstProperty",
      "#WorkingCapital",
      "#HomeLoan",
      "#BusinessGrowth",
      "#FinancialGuidance",
      "#LoanConsultancy",
      "#FinancialAdvisory",
      "#SMEFinance",
      "#IndianBusiness",
      "#FundingReady",
    ],
    seoKeywords: [
      "business loan consultancy",
      "msme finance india",
      "loan against property",
      "working capital loan",
      "financial advisory",
    ],
  },
  {
    value: "partner_recruitment",
    label: "Partner Recruitment",
    description: "Recruit channel / DSA / referral partners.",
    photoSubject:
      "a confident partnership scene — two Indian business professionals shaking hands or collaborating in a modern office, a channel-partner / DSA meeting, mutual growth and trust",
    copyAngle:
      "Invite professionals, DSAs and consultants to partner with CredUnique. Emphasise growth, trust and attractive rewards on successful disbursals as per our partner policy — no guaranteed earnings.",
    eyebrow: "Partner Program",
    ctas: ["Become a Partner", "Join the Partner Program", "Partner With Us"],
    hashtags: [
      "#PartnerProgram",
      "#BusinessPartner",
      "#ChannelPartner",
      "#ReferralPartner",
      "#GrowWithCredUnique",
      "#BusinessOpportunity",
      "#FinancialServices",
      "#PartnerNetwork",
      "#IndianBusiness",
    ],
    seoKeywords: [
      "loan referral partner program",
      "become a financial partner",
      "dsa partner india",
      "channel partner finance",
      "partner with credunique",
    ],
  },
  {
    value: "referral_program",
    label: "Referral Program",
    description: "Encourage clients & partners to refer.",
    photoSubject:
      "a warm business networking scene — a satisfied Indian client introducing / referring a fellow business owner, professionals connecting, collaborative and trustworthy",
    copyAngle:
      "Encourage existing clients and partners to refer businesses that need loan guidance. Mention attractive rewards on successful disbursals as per our referral policy — never guaranteed payouts.",
    eyebrow: "Referral Network",
    ctas: ["Refer a Client", "Join the Referral Network", "Start Referring"],
    hashtags: [
      "#ReferralProgram",
      "#ReferAndGrow",
      "#PartnerNetwork",
      "#BusinessNetwork",
      "#GrowWithCredUnique",
      "#FinancialServices",
      "#IndianBusiness",
    ],
    seoKeywords: [
      "loan referral program",
      "refer and earn finance",
      "business referral network",
      "referral rewards india",
      "credunique referral",
    ],
  },
  {
    value: "brand_awareness",
    label: "Brand Awareness",
    description: "Build trust & recognition for CredUnique.",
    photoSubject:
      "a premium, aspirational Indian corporate brand scene — confident business people, a modern office or city skyline, conveying trust, stability and credibility",
    copyAngle:
      "Build recognition and trust in CredUnique as a premium India-first financial advisory brand. Confident and calm — establish credibility, not a hard sell.",
    eyebrow: "Trusted Financial Advisory",
    ctas: ["Learn More", "Discover CredUnique", "Get Professional Guidance"],
    hashtags: [
      "#CredUnique",
      "#FinancialAdvisory",
      "#BusinessGrowth",
      "#FinancialGuidance",
      "#TrustedAdvisor",
      "#IndianBusiness",
      "#MSMEIndia",
      "#BusinessBanking",
    ],
    seoKeywords: [
      "financial advisory india",
      "trusted loan consultancy",
      "credunique",
      "business finance guidance",
      "msme advisory",
    ],
  },
  {
    value: "financial_education",
    label: "Financial Education",
    description: "Educate audiences on finance & credit.",
    photoSubject:
      "an educational business scene — a professional mentor explaining to an Indian business owner, someone learning on a tablet or whiteboard, charts on screen (no legible text), a guidance / knowledge setting",
    copyAngle:
      "Teach a single, useful financial concept (credit score, cash flow, documentation, funding readiness). Helpful and clear — value-first, soft invitation to learn more. No guarantees.",
    eyebrow: "Financial Know-How",
    ctas: ["Learn More", "Read the Guide", "Get Professional Guidance"],
    hashtags: [
      "#FinancialLiteracy",
      "#FinancialEducation",
      "#CreditScore",
      "#FinancialPlanning",
      "#BusinessFinance",
      "#MoneyTips",
      "#SMEFinance",
      "#FinancialGuidance",
    ],
    seoKeywords: [
      "financial literacy india",
      "improve credit score",
      "business cash flow tips",
      "funding readiness guide",
      "msme finance education",
    ],
  },
  {
    value: "customer_testimonials",
    label: "Customer Testimonials",
    description: "Share client success & trust stories.",
    photoSubject:
      "a genuine, warm portrait of a happy Indian business owner in their real workplace — authentic satisfied expression, natural setting (shop, office, factory, clinic)",
    copyAngle:
      "Share a realistic client experience of the guidance/planning process (not a guaranteed sanction or outcome). Warm, credible, human — social proof that builds trust.",
    eyebrow: "Client Experience",
    ctas: ["Book a Free Consultation", "Talk to a Loan Advisor", "Get Professional Guidance"],
    hashtags: [
      "#ClientSuccess",
      "#CustomerStory",
      "#Testimonial",
      "#TrustedAdvisor",
      "#BusinessGrowth",
      "#FinancialGuidance",
      "#IndianBusiness",
    ],
    seoKeywords: [
      "client success story finance",
      "loan consultancy reviews",
      "credunique testimonials",
      "business owner experience",
      "financial advisory trust",
    ],
  },
  {
    value: "service_promotions",
    label: "Service Promotions",
    description: "Promote a specific CredUnique service.",
    photoSubject:
      "a polished corporate service scene relevant to financial advisory — a professional consultation, an advisor guiding an Indian business owner, organised and premium",
    copyAngle:
      "Promote a specific CredUnique service (loan guidance, business banking, credit resolution, funding readiness). Clear value and a confident invitation — compliant, no guaranteed outcomes.",
    eyebrow: "CredUnique Services",
    ctas: ["Book a Free Consultation", "Talk to a Loan Advisor", "Get Professional Guidance"],
    hashtags: [
      "#FinancialServices",
      "#BusinessBanking",
      "#LoanConsultancy",
      "#FinancialAdvisory",
      "#BusinessGrowth",
      "#MSMEFinance",
      "#IndianBusiness",
    ],
    seoKeywords: [
      "business banking solutions",
      "credit resolution service",
      "funding readiness",
      "loan advisory service",
      "financial consultancy india",
    ],
  },
  {
    value: "hiring",
    label: "Hiring / Careers",
    description: "Attract talent to join CredUnique.",
    photoSubject:
      "a vibrant, diverse Indian workplace — a collaborative professional team smiling at work, modern office culture, energetic and inclusive",
    copyAngle:
      "Attract talent to join CredUnique. Highlight team culture, growth and purpose. Warm and inviting — encourage applications. No compensation guarantees.",
    eyebrow: "We're Hiring",
    ctas: ["Apply Now", "Join Our Team", "View Openings"],
    hashtags: [
      "#Hiring",
      "#WeAreHiring",
      "#JobOpening",
      "#CareersAtCredUnique",
      "#FinanceJobs",
      "#JoinOurTeam",
      "#NowHiring",
      "#IndiaJobs",
    ],
    seoKeywords: [
      "finance jobs india",
      "credunique careers",
      "loan advisor jobs",
      "fintech hiring",
      "join credunique",
    ],
  },
  {
    value: "corporate_announcements",
    label: "Corporate Announcement",
    description: "Milestones, news & company updates.",
    photoSubject:
      "a premium corporate milestone scene — a professional Indian team celebrating, a modern office, a handshake or announcement moment, aspirational and credible",
    copyAngle:
      "Announce a company milestone, partnership, expansion or update. Confident and celebratory but professional — reinforce credibility and trust.",
    eyebrow: "Company Update",
    ctas: ["Learn More", "Read the Announcement", "Discover CredUnique"],
    hashtags: [
      "#CredUnique",
      "#CompanyNews",
      "#Announcement",
      "#Milestone",
      "#FinancialServices",
      "#BusinessNews",
      "#IndianBusiness",
    ],
    seoKeywords: [
      "credunique news",
      "company milestone",
      "financial services announcement",
      "business expansion india",
      "fintech update",
    ],
  },
];

const OBJECTIVE_MAP: Record<string, BusinessObjective> = Object.fromEntries(
  BUSINESS_OBJECTIVES.map((o) => [o.value, o]),
);

/** Resolve an objective by value, falling back to the loan-lead default. */
export function objectiveByValue(value: string | undefined | null): BusinessObjective {
  if (value && OBJECTIVE_MAP[value]) return OBJECTIVE_MAP[value];
  return OBJECTIVE_MAP[DEFAULT_OBJECTIVE];
}

export const OBJECTIVE_LABEL: Record<string, string> = Object.fromEntries(
  BUSINESS_OBJECTIVES.map((o) => [o.value, o.label]),
);
