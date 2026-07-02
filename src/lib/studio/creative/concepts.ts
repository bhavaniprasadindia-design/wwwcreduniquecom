/**
 * Creative concept catalogue (client-safe — no server imports).
 *
 * A "concept" is a distinct visual/art-direction treatment for a campaign. A
 * single campaign is generated as several concepts, each producing ONE AI
 * photograph rendered at every selected platform size. Because each concept
 * carries a unique `photoStyle`, two creatives in the same campaign never feel
 * like copies of each other.
 *
 * `photoStyle` is injected into the photo brief (photo-brief.ts) as extra
 * art-direction. `mood` steers the on-image copy wording. Brand Lock, logo,
 * compliance and disclaimer always stay intact regardless of concept.
 */

export interface CreativeConcept {
  value: string;
  label: string;
  /** Distinct art-direction line appended to the photo brief. */
  photoStyle: string;
  /** Short mood cue used to vary the on-image copy tone. */
  mood: string;
}

export const CREATIVE_CONCEPTS: CreativeConcept[] = [
  {
    value: "premium_corporate",
    label: "Premium Corporate",
    photoStyle:
      "polished premium corporate banking aesthetic — confident Indian professionals in tailored business attire, glass-walled office, navy and gold accents, crisp daylight, aspirational and trustworthy",
    mood: "confident, premium, trustworthy",
  },
  {
    value: "modern_banking_office",
    label: "Modern Banking Office",
    photoStyle:
      "a sleek modern banking / advisory office interior — clean desks, subtle brand-navy tones, an advisor and client in calm discussion, contemporary architecture, bright and professional",
    mood: "professional, calm, modern",
  },
  {
    value: "dark_luxury",
    label: "Dark Luxury",
    photoStyle:
      "dark luxury editorial mood — deep charcoal and navy tones with warm gold rim lighting, a distinguished Indian professional, cinematic low-key lighting, elegant and exclusive",
    mood: "luxurious, exclusive, elegant",
  },
  {
    value: "clean_minimal_white",
    label: "Clean Minimal White",
    photoStyle:
      "clean minimal high-key composition — soft white and light-grey palette, lots of negative space, a single subject, airy and uncluttered, gentle shadows",
    mood: "minimal, clear, calm",
  },
  {
    value: "business_meeting",
    label: "Business Meeting",
    photoStyle:
      "an authentic Indian business meeting — a small group collaborating over documents or a laptop at a conference table, engaged expressions, natural office light, credible teamwork",
    mood: "collaborative, credible, engaged",
  },
  {
    value: "customer_interaction",
    label: "Customer Interaction",
    photoStyle:
      "a warm advisor-and-customer interaction — a friendly Indian loan advisor guiding a business owner, genuine smiles, welcoming setting, human and reassuring",
    mood: "warm, human, reassuring",
  },
  {
    value: "success_story",
    label: "Success Story",
    photoStyle:
      "an aspirational Indian entrepreneur success moment — a proud business owner in their thriving shop, office or factory, natural pride, uplifting light, real and relatable",
    mood: "uplifting, proud, aspirational",
  },
  {
    value: "professional_infographic",
    label: "Professional Infographic",
    photoStyle:
      "a clean editorial backdrop suited for an infographic overlay — calm gradient or soft desk-flatlay of business tools, plenty of quiet space for graphics, no legible text or charts in the photo",
    mood: "informative, structured, clear",
  },
  {
    value: "financial_growth",
    label: "Financial Growth",
    photoStyle:
      "a subtle visual metaphor for financial growth — an Indian professional looking forward optimistically, soft upward light, a modern city or greenery hint, momentum and progress (NO legible charts or numbers)",
    mood: "optimistic, forward-looking, growth",
  },
  {
    value: "entrepreneur_lifestyle",
    label: "Entrepreneur Lifestyle",
    photoStyle:
      "an aspirational Indian entrepreneur lifestyle scene — a modern professional in a stylish workspace or cafe with a laptop, relaxed confidence, contemporary and lifestyle-driven",
    mood: "aspirational, modern, confident",
  },
  {
    value: "startup_workspace",
    label: "Startup Workspace",
    photoStyle:
      "an energetic Indian startup workspace — a young diverse team in a bright co-working space, casual-smart attire, collaborative energy, plants and natural light",
    mood: "energetic, youthful, dynamic",
  },
  {
    value: "family_home",
    label: "Family & Home",
    photoStyle:
      "a warm Indian family home-ownership scene — a happy family outside or inside a modern home, genuine warmth, soft golden-hour light, aspirational and emotional",
    mood: "warm, emotional, aspirational",
  },
  {
    value: "real_estate_premium",
    label: "Premium Real Estate",
    photoStyle:
      "a premium real-estate aesthetic — a modern upscale Indian home or apartment exterior/interior, elegant architecture, clean lines, bright inviting light, aspirational property",
    mood: "premium, aspirational, elegant",
  },
  {
    value: "executive_portrait",
    label: "Executive Portrait",
    photoStyle:
      "a striking executive portrait — a single confident Indian business leader, shallow depth of field, professional studio-style lighting, authoritative and credible",
    mood: "authoritative, credible, personal",
  },
  {
    value: "loan_consultation",
    label: "Loan Consultation",
    photoStyle:
      "a focused loan-consultation scene — an advisor reviewing paperwork with an Indian business owner across a desk, trust and attention, organised professional setting",
    mood: "trustworthy, attentive, professional",
  },
  {
    value: "growth_journey",
    label: "Growth Journey",
    photoStyle:
      "a cinematic journey-of-growth visual — an Indian professional walking confidently through a modern business district, sense of direction and progress, wide aspirational framing",
    mood: "ambitious, progressive, cinematic",
  },
  {
    value: "festive_celebration",
    label: "Festive Celebration",
    photoStyle:
      "a tasteful Indian festive celebration mood — warm diyas, marigold and gold tones, a joyful family or professional moment, elegant festive lighting (subtle, premium, not cluttered)",
    mood: "festive, warm, celebratory",
  },
  {
    value: "trust_security",
    label: "Trust & Security",
    photoStyle:
      "a calm trust-and-security visual — reassuring hands, a protective gesture or steady handshake, soft blue tones, dependable and secure feeling, understated and premium",
    mood: "secure, dependable, calm",
  },
  {
    value: "bold_promotional",
    label: "Bold Promotional",
    photoStyle:
      "a bold high-impact promotional composition — a striking single subject with strong directional lighting and rich brand-navy/gold contrast, punchy and attention-grabbing (still photorealistic, no text)",
    mood: "bold, high-energy, promotional",
  },
  {
    value: "professional_team",
    label: "Professional Team",
    photoStyle:
      "a diverse professional Indian team portrait — a confident group in a modern office, unified and approachable, natural corporate light, culture and credibility",
    mood: "unified, approachable, credible",
  },
];

const CONCEPT_MAP: Record<string, CreativeConcept> = Object.fromEntries(
  CREATIVE_CONCEPTS.map((c) => [c.value, c]),
);

/** Resolve a concept by value; returns undefined if unknown. */
export function conceptByValue(value: string | undefined | null): CreativeConcept | undefined {
  if (!value) return undefined;
  return CONCEPT_MAP[value];
}

export const CONCEPT_LABEL: Record<string, string> = Object.fromEntries(
  CREATIVE_CONCEPTS.map((c) => [c.value, c.label]),
);
