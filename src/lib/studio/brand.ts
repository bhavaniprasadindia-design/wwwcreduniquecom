/**
 * CredUnique permanent Brand System ("Brand Lock").
 *
 * This module is the single source of truth for how every AI creative must
 * look and read. The editable parts (logo, contact, footer, colours, CTA
 * library, disclaimer, social links) live in the `studio_brand_profile` table
 * so the founder can tune them from Settings → Brand Assets; the
 * non-negotiable rules (compliance, topic→visual intelligence, template
 * rotation, photography direction) live here in code so the AI can never
 * drift from them.
 *
 * Once a brand profile exists, the Creative Studio applies all of this
 * automatically — the founder never has to repeat brand instructions.
 */

// ----------------------------------------------------------------------------
// Editable profile (mirrors the studio_brand_profile row)
// ----------------------------------------------------------------------------

export interface BrandColors {
  navy: string;
  royalBlue: string;
  white: string;
  gold: string;
}

export interface BrandProfile {
  id: string;
  logo_path: string | null;
  logo_white_path: string | null;
  logo_horizontal_path: string | null;
  logo_white_horizontal_path: string | null;
  watermark_path: string | null;
  qr_path: string | null;
  colors: BrandColors;
  fonts: string[];
  brand_voice: string;
  website: string;
  phone: string;
  email: string;
  footer_text: string;
  disclaimer: string;
  cta_library: string[];
  social_links: Record<string, string>;
  icon_style: string;
  human_image_style: string;
  layout_style: string;
}

/** Brand colours — locked. Used both for tokens and the AI prompt. */
export const BRAND_COLORS: BrandColors = {
  navy: "#0B1B34",
  royalBlue: "#2563EB",
  white: "#FFFFFF",
  gold: "#C8A96B",
};

/** Brand fonts — locked. No decorative fonts. */
export const BRAND_FONTS = ["Poppins", "Montserrat"];

/** The disclaimer is FIXED — never rewritten by the AI. */
export const FIXED_DISCLAIMER =
  "CredUnique is a financial consultancy and guidance platform. Loan approval is subject to applicant eligibility, documentation, and lender policies.";

/** Approved CTAs. The engine rotates between these — it never invents new ones. */
export const CTA_LIBRARY = [
  "Book a Free Consultation",
  "Check Your Loan Eligibility",
  "Talk to a Loan Advisor",
  "Schedule a Consultation",
  "Contact CredUnique Today",
  "Learn More",
  "Get Professional Guidance",
];

export const DEFAULT_BRAND_VOICE =
  "Advisory-first, calm, premium and trustworthy. Speaks as a professional financial consultancy that guides — never pressures. Confident but never boastful. India-first, MSME-aware.";

export const DEFAULT_ICON_STYLE =
  "Clean, modern line/duotone icons in navy and gold. Consistent stroke weight. No clip-art, no emoji, no cartoon icons.";

export const DEFAULT_HUMAN_IMAGE_STYLE =
  "Premium, realistic Indian corporate photography. Natural skin tones and expressions, authentic business settings, soft professional lighting. No fake AI faces, no plastic skin, no distorted hands, no exaggerated smiles, no cartoon style.";

export const DEFAULT_LAYOUT_STYLE =
  "Premium corporate layout with generous whitespace, strong grid, clear typographic hierarchy and balanced spacing. Print-quality, high resolution, modern fintech feel.";

/** Sensible defaults used to seed the profile and as a safe fallback. */
export const DEFAULT_BRAND_PROFILE: Omit<BrandProfile, "id"> = {
  logo_path: null,
  logo_white_path: null,
  logo_horizontal_path: null,
  logo_white_horizontal_path: null,
  watermark_path: null,
  qr_path: null,
  colors: BRAND_COLORS,
  fonts: BRAND_FONTS,
  brand_voice: DEFAULT_BRAND_VOICE,
  website: "www.credunique.com",
  phone: "+91 63014 62001",
  email: "info@credunique.com",
  footer_text: "www.credunique.com  ·  +91 63014 62001",
  disclaimer: FIXED_DISCLAIMER,
  cta_library: CTA_LIBRARY,
  social_links: {
    instagram: "https://www.instagram.com/credunique/",
    facebook: "https://www.facebook.com/profile.php?id=61589860585282",
    linkedin: "https://www.linkedin.com/company/credunique/",
    // Fixed per-account posting handles (edited in Brand Assets). The two X
    // accounts don't exist yet, so their handles start blank.
    facebook_personal: "facebook.com/bhavaniprasadindia",
    facebook_business: "facebook.com/credunique",
    instagram_personal: "instagram.com/bhavaniprasadindia",
    instagram_business: "instagram.com/credunique",
    linkedin_personal: "linkedin.com/in/bhavani-prasad-chittimalla",
    linkedin_business: "linkedin.com/company/credunique",
    x_personal: "",
    x_business: "",
    // Google Business Profile — manual-posting reference only (no API). Used as
    // a reference row in the Posting Guide; reuses an existing creative image.
    google_business_profile:
      "https://www.google.com/search?q=CredUnique&sca_esv=37ff785e71d96777&sxsrf=APpeQnsMzAqrdw6uY7FgJ_6f4V8JiCHVKQ%3A1783797752339&source=hp#ebo=0&mpd=~17919494271515139834/promote/updates",
  },
  icon_style: DEFAULT_ICON_STYLE,
  human_image_style: DEFAULT_HUMAN_IMAGE_STYLE,
  layout_style: DEFAULT_LAYOUT_STYLE,
};

// ----------------------------------------------------------------------------
// Compliance — never negotiable
// ----------------------------------------------------------------------------

export const COMPLIANCE_FORBIDDEN = [
  "Guaranteed Loan",
  "Guaranteed Approval",
  "Guaranteed Sanction",
  "Guaranteed Disbursement",
  "100% Approval",
  "Instant Loan",
  "Quick / same-day loan promises",
  "Lowest Interest Guaranteed",
  "Loan Without Documents",
  "Before/After visuals implying guaranteed financial success or guaranteed outcomes",
];

export const COMPLIANCE_POSITIONING = [
  "Strategic Loan Guidance",
  "Business Banking Solutions",
  "Documentation Support",
  "Financial Consultancy",
  "Profile Structuring",
  "Cash Flow Advisory",
  "Structured Financial Guidance",
  "Banking Coordination",
  "Funding Advisory",
];

/**
 * Compliant, realistic storytelling arcs. These replace dramatic
 * "before → after success" stories with professional business scenarios that
 * stay within consultancy positioning (process / readiness, never outcomes).
 */
export const STORY_SCENARIOS = [
  "Cash Flow Challenge → Better Financial Planning",
  "Documentation Issues → Structured Loan Readiness",
  "Business Expansion Planning with Strategic Guidance",
  "Growth Through Strategic Financial Guidance",
  "Scattered Finances → Organised Profile Structuring",
  "Funding Confusion → Clear, Guided Next Steps",
];

export function pickStory(): string {
  return STORY_SCENARIOS[Math.floor(Math.random() * STORY_SCENARIOS.length)];
}

// ----------------------------------------------------------------------------
// Loan-topic → visual intelligence
// ----------------------------------------------------------------------------

export interface LoanTopic {
  value: string;
  label: string;
  /** Concrete visual scenes the AI should choose from for this topic. */
  visuals: string[];
}

export const LOAN_TOPICS: LoanTopic[] = [
  {
    value: "general",
    label: "General / Advisory",
    visuals: [
      "an Indian business owner in a professional consultation",
      "a calm advisory meeting in a modern office",
      "a confident MSME entrepreneur reviewing documents",
    ],
  },
  {
    value: "business_loan",
    label: "Business Loan",
    visuals: [
      "a modern Indian manufacturing factory floor",
      "a confident Indian entrepreneur at their business",
      "a professional Indian office workspace",
      "a busy manufacturing or production unit",
    ],
  },
  {
    value: "working_capital",
    label: "Working Capital",
    visuals: [
      "a well-stocked Indian warehouse with inventory",
      "stacked inventory and supply chain operations",
      "cash flow and supplier payment themes in a trading business",
      "a wholesale trader managing stock",
    ],
  },
  {
    value: "home_loan",
    label: "Home Loan",
    visuals: [
      "a happy Indian family in front of their new home",
      "a modern Indian residential house",
      "house keys being handed over",
      "a family celebrating a new home",
    ],
  },
  {
    value: "loan_against_property",
    label: "Loan Against Property",
    visuals: [
      "a premium Indian residential property",
      "a modern commercial building",
      "a well-maintained property exterior",
    ],
  },
  {
    value: "professional_loan",
    label: "Professional Loans",
    visuals: [
      "an Indian doctor in a modern clinic",
      "a chartered accountant in a professional office",
      "an architect or engineer at work",
      "a clean professional clinic or office interior",
    ],
  },
  {
    value: "vehicle_loan",
    label: "Vehicle Loans",
    visuals: [
      "a premium car in a showroom",
      "a commercial truck or fleet vehicle",
      "a commercial vehicle for business use",
    ],
  },
  {
    value: "education_loan",
    label: "Education Loans",
    visuals: [
      "Indian students on a university campus",
      "a modern university building",
      "a focused student preparing to study abroad",
    ],
  },
];

// ----------------------------------------------------------------------------
// Creative template rotation
// ----------------------------------------------------------------------------

export interface CreativeTemplate {
  value: string;
  label: string;
  /** Layout direction passed into the prompt. */
  direction: string;
}

export const CREATIVE_TEMPLATES: CreativeTemplate[] = [
  { value: "hero", label: "Hero Layout", direction: "a bold hero layout: one dominant photo, a strong headline overlay and a single CTA" },
  { value: "minimal", label: "Minimal Corporate", direction: "a minimal corporate layout: lots of whitespace, a refined headline and a small accent" },
  { value: "infographic", label: "Infographic", direction: "a clean infographic layout with simple icons and 3–4 concise points" },
  { value: "comparison", label: "Comparison", direction: "a calm two-column comparison layout — a common business CHALLENGE on one side and CredUnique's GUIDED APPROACH on the other (challenge → guided approach, NOT a person's before/after success makeover). Balanced and clear" },
  { value: "checklist", label: "Checklist", direction: "a checklist layout with 3–4 ticked benefit items and clear hierarchy" },
  { value: "faq", label: "FAQ", direction: "a single-question FAQ layout: one question headline and a short, calm answer" },
  { value: "statistics", label: "Statistics", direction: "a statistics layout featuring one or two large, credible numbers with short labels" },
  { value: "customer_story", label: "Customer Story", direction: "a professional scenario layout: a realistic Indian business person in a genuine work setting and a short line about the guidance/planning process (never a guaranteed outcome, sanction or success claim)" },
  { value: "quote", label: "Quote Style", direction: "a quote-style layout with a short advisory statement and subtle branding" },
  { value: "problem_solution", label: "Problem → Solution", direction: "a problem→solution layout: a relatable problem on top and the advisory solution below" },
  { value: "timeline", label: "Timeline", direction: "a timeline layout showing a simple 3–4 step journey horizontally or vertically" },
  { value: "step_by_step", label: "Step-by-Step", direction: "a numbered step-by-step layout with 3–4 clean steps" },
];

export function pickTemplate(value: string | undefined): CreativeTemplate {
  if (value && value !== "auto") {
    const found = CREATIVE_TEMPLATES.find((t) => t.value === value);
    if (found) return found;
  }
  return CREATIVE_TEMPLATES[Math.floor(Math.random() * CREATIVE_TEMPLATES.length)];
}

export function pickCta(library: string[]): string {
  const list = library.length ? library : CTA_LIBRARY;
  return list[Math.floor(Math.random() * list.length)];
}

export function pickVisual(topicValue: string | undefined): { topic: LoanTopic; visual: string } {
  const topic = LOAN_TOPICS.find((t) => t.value === topicValue) ?? LOAN_TOPICS[0];
  const visual = topic.visuals[Math.floor(Math.random() * topic.visuals.length)];
  return { topic, visual };
}

// ----------------------------------------------------------------------------
// Platform-specific output
// ----------------------------------------------------------------------------

export interface PlatformFormat {
  value: string;
  label: string;
  /** Maps to a CREATIVE_ASPECTS value. */
  aspect: "square" | "portrait" | "landscape";
  safeMargins: string;
}

export const PLATFORM_FORMATS: PlatformFormat[] = [
  { value: "instagram_post", label: "Instagram Post (1:1)", aspect: "square", safeMargins: "keep key content within an 8% safe margin on all sides" },
  { value: "instagram_story", label: "Instagram Story (9:16)", aspect: "portrait", safeMargins: "keep headline and CTA clear of the top 14% and bottom 20% (UI safe zones)" },
  { value: "facebook_post", label: "Facebook Post", aspect: "landscape", safeMargins: "keep key content within a 10% safe margin" },
  { value: "linkedin_post", label: "LinkedIn Post", aspect: "square", safeMargins: "keep key content within an 8% safe margin, professional tone" },
  { value: "youtube_thumbnail", label: "YouTube Thumbnail", aspect: "landscape", safeMargins: "large bold headline, keep text out of the bottom-right timestamp area" },
  { value: "whatsapp_status", label: "WhatsApp Status (9:16)", aspect: "portrait", safeMargins: "keep content within a tall 9:16 safe area, generous bottom margin" },
];

export function platformByValue(value: string | undefined): PlatformFormat | undefined {
  return PLATFORM_FORMATS.find((p) => p.value === value);
}

// ----------------------------------------------------------------------------
// Prompt builder — assembles the full brand-locked image prompt
// ----------------------------------------------------------------------------

export interface BuildPromptOptions {
  brief: string;
  creativeTypeLabel: string;
  loanTopic?: string;
  template?: string;
  platform?: string;
  /** Extra brand-voice grounding from the Knowledge Base. */
  brandVoiceContext?: string;
  /**
   * Art-director corrections from the AI review pass. When a previous attempt
   * failed review (e.g. the logo overlapped the headline), the critique is fed
   * back here so the regeneration explicitly fixes those issues.
   */
  reviewFeedback?: string;
  /**
   * Lessons learned from the Director's recent approvals/rejections, so the
   * generation repeats what worked and avoids common failure reasons.
   */
  lessonsLearned?: string;
}

export function buildCreativePrompt(profile: BrandProfile, opts: BuildPromptOptions): string {
  const { topic, visual } = pickVisual(opts.loanTopic);
  const template = pickTemplate(opts.template);
  const platform = platformByValue(opts.platform);
  const cta = pickCta(profile.cta_library);
  const colors = profile.colors ?? BRAND_COLORS;
  const fonts = (profile.fonts?.length ? profile.fonts : BRAND_FONTS).join(" and ");

  // Narrative templates get a realistic, compliant business scenario instead of
  // a dramatic "before → after" success story.
  const narrativeTemplate = ["customer_story", "comparison", "problem_solution", "timeline", "step_by_step"].includes(
    template.value,
  );
  const story = narrativeTemplate ? pickStory() : null;

  // Footer line — official logo + website + optional WhatsApp/phone, all locked.
  const whatsapp = (profile.phone || "").trim();
  const footerContact = [profile.website, whatsapp].filter(Boolean).join("   ·   ");

  return [
    `Design a premium, print-quality marketing creative for CredUnique — an India-first financial advisory brand (Strategic Loan Guidance, Business Banking Solutions & Financial Advisory). It must look like it was designed by a professional marketing agency, not a generic AI image.`,
    ``,
    `BRIEF: ${opts.brief}`,
    `TOPIC: ${topic.label}. CREATIVE TYPE: ${opts.creativeTypeLabel}.`,
    platform ? `PLATFORM: ${platform.label} — ${platform.safeMargins}.` : ``,
    opts.reviewFeedback
      ? `ART-DIRECTOR CORRECTIONS (HIGHEST PRIORITY — the previous attempt was rejected, you MUST fix these): ${opts.reviewFeedback}`
      : ``,
    ``,
    `TOP BRANDING ZONE (NON-NEGOTIABLE, HIGHEST PRIORITY) — the official CredUnique logo is composited into the TOP-LEFT corner afterwards. Reserve the entire top ~18–20% of the canvas as a clean, calm, brand-safe area. RULES: (1) Do NOT place any text — no headline, no subheading, no body copy, no labels — anywhere in this top branding zone. (2) Do NOT place any icon, drawn logo, photo subject or graphic in the TOP-LEFT branding zone (roughly the top-left 28% width × top 20% height); keep it completely empty. (3) Begin ALL headline and body content strictly BELOW the reserved top branding area — never let any content ride up into or behind the logo corner.`,
    `LAYOUT — use ${template.direction}. Clean corporate layout with a strong grid, generous whitespace and high readability — a premium financial-consultancy look. Place the headline clearly below the top branding zone so nothing collides with the logo.`,
    story
      ? `STORY ANGLE — frame the narrative as a realistic professional business scenario: "${story}". Show process, planning and readiness — NEVER imply a guaranteed outcome, guaranteed approval or guaranteed financial success.`
      : ``,
    `Keep on-image TEXT MINIMAL with this hierarchy: ONE strong headline → ONE short subheading → THREE or FOUR short benefit points → ONE call-to-action ("${cta}") → ONE small disclaimer line. Never use long paragraphs; the detailed explanation belongs in the caption, not the image.`,
    ``,
    `BRAND IDENTITY (LOCKED — apply automatically every time) — official CredUnique logo, deep navy ${colors.navy} (dominant), royal blue ${colors.royalBlue} (accent), white ${colors.white}, refined gold ${colors.gold} (premium highlight only). Do NOT introduce any other colours or unrelated gradients.`,
    `TYPOGRAPHY — clean professional sans-serif in the style of ${fonts}. No decorative or script fonts. Clear hierarchy, balanced spacing, high legibility.`,
    ``,
    `PHOTOGRAPHY — feature ${visual}. ${profile.human_image_style || DEFAULT_HUMAN_IMAGE_STYLE} Use realistic Indian business visuals (MSME owners, traders, manufacturers, retail stores, doctors, pharmacies, restaurants, contractors, warehouses, offices, CAs, architects, engineers, salaried professionals or families as relevant). Avoid unrealistic AI scenes or exaggerated success imagery.`,
    `ICONS — ${profile.icon_style || DEFAULT_ICON_STYLE}`,
    `OVERALL STYLE — ${profile.layout_style || DEFAULT_LAYOUT_STYLE}`,
    profile.brand_voice ? `BRAND VOICE — ${profile.brand_voice}` : ``,
    opts.brandVoiceContext ? `BRAND CONTEXT — ${opts.brandVoiceContext}` : ``,
    opts.lessonsLearned ? `DIRECTOR'S LESSONS (apply these learnings from past reviews) — ${opts.lessonsLearned}` : ``,
    ``,
    `LOGO PLACEMENT — reserve a clean, uncluttered area in the TOP-LEFT corner for the official CredUnique logo (the real logo is composited there afterwards). Leave that corner completely empty of any drawn mark, text, photo or graphic, and ensure the headline does NOT extend into or sit behind it.`,
    `FOOTER — reserve a clean solid-navy band along the bottom for the website (${footerContact}) and the small disclaimer line. Keep it tidy and legible. Do NOT draw any logo in the footer and do NOT draw footer text yourself beyond the website/contact line.`,
    ``,
    `CRITICAL LOGO RULE (HIGHEST PRIORITY) — Do NOT draw, recreate, redesign, restyle or invent any CredUnique logo, monogram, wordmark or brand symbol anywhere on the image. The official logo is locked and added separately. Any logo you draw is wrong. Never omit the logo area and never place a fake logo.`,
    ``,
    `COMPLIANCE — CredUnique is a financial consultancy and guidance platform, NOT a lender. NEVER imply any of: ${COMPLIANCE_FORBIDDEN.join(", ")}. Always position as: ${COMPLIANCE_POSITIONING.join(", ")}. Keep any on-image text correctly spelled, legible and compliant.`,
    `DISCLAIMER (use verbatim, small, in the footer): "${profile.disclaimer || FIXED_DISCLAIMER}"`,
  ]
    .filter((l) => l !== undefined && l !== null && l !== "")
    .join("\n");
}
