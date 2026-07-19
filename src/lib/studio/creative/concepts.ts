/**
 * Creative Style Library (client-safe — no server imports).
 *
 * This is the CREATIVE DIRECTOR INTELLIGENCE layer that sits ON TOP of the
 * existing generation engine. It does NOT change rendering, downloads, ZIP
 * packaging, captions, hashtags or the Creative Studio workflow — it only makes
 * the Creative Director think like a real art director before an image is made.
 *
 * A "concept" is a fully art-directed visual treatment for ONE creative. Each
 * concept deliberately commits to a DIFFERENT:
 *   • photography / illustration style   • camera angle & lens
 *   • lighting                            • subject & environment
 *   • composition & visual hierarchy      • emotional feeling
 *   • colour dominance                    • graphic treatment
 *
 * Every concept belongs to a `family`. The planner uses families to enforce the
 * strict "No-Repeat Rule": within one campaign the Creative Director avoids
 * picking two concepts from the same family, so no campaign ever feels like the
 * same businessman in the same office shot five times.
 *
 * `photoStyle` (+ camera/lighting/composition) is injected into the photo brief
 * (photo-brief.ts) as strong art direction. `mood` steers the on-image copy
 * tone. Brand Lock, logo, compliance and disclaimer always stay intact.
 */

export interface CreativeConcept {
  value: string;
  label: string;
  /** Visual family — used by the No-Repeat Rule to guarantee variety. */
  family: string;
  /** Rich art-direction line appended to the photo brief. */
  photoStyle: string;
  /** Short mood cue used to vary the on-image copy tone. */
  mood: string;
  /** Distinct camera angle / lens so no two creatives share framing. */
  camera?: string;
  /** Distinct lighting design. */
  lighting?: string;
  /** Composition / visual-hierarchy idea (respecting the calm text zone). */
  composition?: string;
  /**
   * Optional accent RGB the deterministic renderer blends LIGHTLY into the navy
   * scrim/footer (≈20%) so the legibility scrim shifts subtly toward this
   * concept's colour story while staying unmistakably navy. Concepts without it
   * keep pure navy. Never a full colour swap — navy stays dominant.
   */
  scrimAccent?: readonly [number, number, number];
}

/**
 * Human-readable family labels. Keeping this list small and meaningful is what
 * powers the No-Repeat Rule — the planner spreads concept picks across families.
 */
export const CONCEPT_FAMILIES: Record<string, string> = {
  corporate: "Corporate & Office",
  portrait: "Portraits & People",
  family_home: "Family & Home",
  real_estate: "Property & Real Estate",
  lifestyle: "Lifestyle & Aspiration",
  consultation: "Advisory & Consultation",
  team: "Teams & Collaboration",
  success: "Success & Story",
  illustration: "Illustration & 3D",
  data_viz: "Data & Infographic",
  editorial: "Editorial & Print",
  industry: "Industry & MSME",
  niche: "Professional Niches",
  fintech: "Fintech & Digital",
  minimal: "Minimal & Studio",
  luxury: "Luxury Themes",
  celebration: "Celebration & Festive",
  trust: "Trust & Security",
  product: "Product & Asset",
  premium_exclusivity: "Premium Exclusivity (Dark & Gold)",
  speed_digital: "Speed & Digital Simplicity",
  protective_guidance: "Guiding Hands & Steady Support",
  festive_cultural: "Cultural & Festive Moments",
  rural_semi_urban: "Tier-2/3 & Semi-Urban India",
  carousel_narrative: "Carousel Narrative Openers",
};

export const CREATIVE_CONCEPTS: CreativeConcept[] = [
  // ── Corporate & Office ──────────────────────────────────────────────
  {
    value: "premium_corporate",
    label: "Premium Corporate",
    family: "corporate",
    photoStyle:
      "polished premium corporate banking aesthetic — a confident Indian professional in tailored business attire inside a glass-walled office, natural varied premium office tones, aspirational and trustworthy",
    mood: "confident, premium, trustworthy",
    camera: "eye-level medium shot, 50mm, shallow depth of field",
    lighting: "crisp cool daylight through floor-to-ceiling glass",
    composition: "subject to one side of frame, city bokeh behind",
  },
  {
    value: "modern_banking_office",
    label: "Modern Banking Office",
    family: "corporate",
    photoStyle:
      "a sleek modern banking / advisory office interior — clean architecture, natural varied interior tones (warm wood, soft daylight, neutral greys), contemporary furniture, bright and professional (interior focus, people optional and small)",
    mood: "professional, calm, modern",
    camera: "wide architectural shot, 24mm, straight-on",
    lighting: "even bright ambient interior light with warm wood and neutral tones",
    composition: "leading lines of desks and glass drawing the eye inward",
    scrimAccent: [178, 128, 82], // warm wood / amber
  },
  {
    value: "neo_corporate_blue",
    label: "Neo Corporate Blue",
    family: "corporate",
    photoStyle:
      "a bold neo-corporate scene dominated by deep royal blue — a modern lobby or boardroom with strong blue architectural surfaces, sculptural and premium (minimal people)",
    mood: "modern, bold, corporate",
    camera: "low-angle hero shot, 35mm looking slightly up",
    lighting: "directional blue accent lighting with clean shadows",
    composition: "strong diagonal architecture, calm lower third",
  },
  {
    value: "business_presentation",
    label: "Business Presentation",
    family: "corporate",
    photoStyle:
      "a professional business presentation moment — a presenter at the front of a modern conference room addressing a small attentive audience, screens glowing softly (no legible text)",
    mood: "credible, authoritative, engaging",
    camera: "over-the-shoulder from the back of the room, 35mm",
    lighting: "warm spotlight on presenter, dim ambient room",
    composition: "presenter offset, audience silhouettes framing edges",
  },

  // ── Portraits & People ──────────────────────────────────────────────
  {
    value: "executive_portrait",
    label: "Executive Portrait",
    family: "portrait",
    photoStyle:
      "a striking executive portrait — a single confident Indian business leader, authoritative and credible, refined styling, studio-grade look",
    mood: "authoritative, credible, personal",
    camera: "tight portrait, 85mm, very shallow depth of field",
    lighting: "controlled studio key light with soft rim",
    composition: "face upper-third, generous dark negative space below",
  },
  {
    value: "women_entrepreneur",
    label: "Women Entrepreneur",
    family: "portrait",
    photoStyle:
      "an empowering portrait of a confident Indian woman entrepreneur in her own business — boutique, studio or small factory, proud and capable, warm and real",
    mood: "empowering, proud, warm",
    camera: "medium environmental portrait, 50mm",
    lighting: "soft window daylight wrapping the subject",
    composition: "subject right of frame, workspace context left",
  },
  {
    value: "happy_customer",
    label: "Happy Customer",
    family: "portrait",
    photoStyle:
      "a genuine candid portrait of a delighted Indian customer — authentic joyful expression, relatable everyday setting, natural and unposed",
    mood: "happy, relatable, genuine",
    camera: "candid medium close-up, 50mm",
    lighting: "natural golden daylight, gentle and flattering",
    composition: "off-centre subject, soft real-world background",
  },
  {
    value: "senior_couple_secure",
    label: "Secure Senior Couple",
    family: "portrait",
    photoStyle:
      "a warm portrait of a content senior Indian couple feeling financially secure at home — reassurance and dignity, soft domestic setting",
    mood: "secure, warm, dignified",
    camera: "gentle medium two-shot, 50mm",
    lighting: "soft warm afternoon window light",
    composition: "couple slightly left, calm airy space to the right",
  },

  // ── Family & Home ───────────────────────────────────────────────────
  {
    value: "family_home",
    label: "Family & Home",
    family: "family_home",
    photoStyle:
      "a warm Indian family home-ownership scene — a happy family together at a modern home, genuine warmth and togetherness, emotional and aspirational",
    mood: "warm, emotional, aspirational",
    camera: "relaxed wide-medium, 35mm",
    lighting: "soft golden-hour light",
    composition: "family grouped to one side, home visible behind",
  },
  {
    value: "family_keys_handover",
    label: "New Home Keys",
    family: "family_home",
    photoStyle:
      "a joyful young Indian family receiving the keys to their new home — the key handover moment on the doorstep, excitement and pride, cardboard boxes hinting at moving in (NO agents in suits, this is emotional not corporate)",
    mood: "joyful, hopeful, milestone",
    camera: "candid mid shot focused on hands and smiles, 50mm",
    lighting: "bright optimistic daylight at the entrance",
    composition: "keys as the hero detail, faces softly behind",
  },
  {
    value: "family_dream_home",
    label: "Family Dream Home",
    family: "family_home",
    photoStyle:
      "a young Indian couple standing outside their aspirational new house looking up at it with hope — the home itself is the hero, lifestyle and dreams realised",
    mood: "aspirational, hopeful, warm",
    camera: "wide establishing shot from behind the couple, 24mm",
    lighting: "clear morning light on the facade",
    composition: "couple small in foreground, house filling the frame",
  },

  // ── Property & Real Estate ──────────────────────────────────────────
  {
    value: "real_estate_premium",
    label: "Premium Real Estate",
    family: "real_estate",
    photoStyle:
      "a premium real-estate aesthetic — a modern upscale Indian home or apartment exterior with elegant architecture, clean lines, manicured surroundings, aspirational property (NO people)",
    mood: "premium, aspirational, elegant",
    camera: "architectural three-quarter exterior, 24mm",
    lighting: "varied — bright daytime, warm golden-hour, or blue-hour with interior glow (do not default to blue-hour)",
    composition: "building offset, sky negative space above",
    scrimAccent: [214, 158, 74], // warm gold (golden-hour)
  },
  {
    value: "luxury_apartment_interior",
    label: "Luxury Apartment Interior",
    family: "real_estate",
    photoStyle:
      "a luxurious modern apartment interior — designer living room, floor-to-ceiling windows, tasteful decor, calm and expensive (NO people)",
    mood: "luxurious, calm, refined",
    camera: "wide interior, 20mm, steady horizon",
    lighting: "soft daylight flooding a bright room",
    composition: "furniture leading toward a view, open lower area",
  },
  {
    value: "city_skyline",
    label: "City Skyline",
    family: "real_estate",
    photoStyle:
      "a cinematic modern Indian city skyline — gleaming towers and business district, sense of scale and ambition (NO people, NO text on buildings)",
    mood: "ambitious, expansive, modern",
    camera: "elevated wide vista, 35mm",
    lighting: "varied time of day — warm golden-hour, bright clear daytime, or dramatic dusk with city lights (do not default to dusk)",
    composition: "skyline across upper frame, calm sky/water below",
    scrimAccent: [222, 160, 66], // warm gold (golden-hour)
  },

  // ── Lifestyle & Aspiration ──────────────────────────────────────────
  {
    value: "entrepreneur_lifestyle",
    label: "Entrepreneur Lifestyle",
    family: "lifestyle",
    photoStyle:
      "an aspirational Indian entrepreneur lifestyle scene — a modern professional relaxed with a laptop in a stylish cafe or loft workspace, contemporary and lifestyle-driven",
    mood: "aspirational, modern, confident",
    camera: "lifestyle medium shot, 35mm, natural framing",
    lighting: "warm café daylight with soft bokeh",
    composition: "subject off-centre, lifestyle props scattered",
  },
  {
    value: "luxury_lifestyle",
    label: "Luxury Lifestyle",
    family: "lifestyle",
    photoStyle:
      "an elevated luxury lifestyle moment — refined Indian professional enjoying success (premium car key, upscale interior, tasteful watch), understated wealth, editorial and desirable",
    mood: "luxurious, refined, desirable",
    camera: "detail-led medium shot, 50mm",
    lighting: "warm golden rim light, glossy highlights",
    composition: "hero object foreground, lifestyle blur behind",
  },
  {
    value: "travel_freedom",
    label: "Freedom & Travel",
    family: "lifestyle",
    photoStyle:
      "an aspirational freedom scene — an Indian professional at an airport lounge or scenic viewpoint, financial freedom and possibility, open and uplifting (NO office)",
    mood: "free, uplifting, open",
    camera: "wide environmental shot, 28mm",
    lighting: "bright airy natural light",
    composition: "subject small against an expansive backdrop",
  },

  // ── Advisory & Consultation ─────────────────────────────────────────
  {
    value: "loan_consultation",
    label: "Loan Consultation",
    family: "consultation",
    photoStyle:
      "a focused loan-consultation scene — an advisor reviewing paperwork with an Indian client across a desk, trust and attention, organised professional setting",
    mood: "trustworthy, attentive, professional",
    camera: "over-the-shoulder toward the client, 50mm",
    lighting: "soft desk-side daylight",
    composition: "documents in foreground, faces engaged behind",
  },
  {
    value: "customer_interaction",
    label: "Customer Interaction",
    family: "consultation",
    photoStyle:
      "a warm advisor-and-customer interaction — a friendly Indian advisor guiding a customer with genuine smiles, welcoming and human, reassuring body language",
    mood: "warm, human, reassuring",
    camera: "medium two-shot, 50mm",
    lighting: "warm inviting interior light",
    composition: "the two figures balanced, open space between",
  },
  {
    value: "digital_consultation",
    label: "Digital Consultation",
    family: "consultation",
    photoStyle:
      "a modern remote-advisory moment — an Indian professional on a friendly video consultation from home or office, laptop screen glowing softly (no legible UI), contemporary convenience",
    mood: "convenient, modern, helpful",
    camera: "medium shot slightly to the side of the screen, 35mm",
    lighting: "soft screen glow blended with room light",
    composition: "subject engaged, calm desk surface in front",
  },

  // ── Teams & Collaboration ───────────────────────────────────────────
  {
    value: "professional_team",
    label: "Professional Team",
    family: "team",
    photoStyle:
      "a diverse professional Indian team portrait — a confident, approachable group in a modern office, culture and credibility",
    mood: "unified, approachable, credible",
    camera: "wide group shot, 35mm",
    lighting: "clean even corporate light",
    composition: "team arranged in a relaxed cluster, room to breathe",
  },
  {
    value: "team_collaboration",
    label: "Team Collaboration",
    family: "team",
    photoStyle:
      "an energetic collaboration moment — a small Indian team problem-solving around a whiteboard or table, sticky notes and ideas, dynamic teamwork (no legible text)",
    mood: "collaborative, energetic, creative",
    camera: "candid in-the-action shot, 35mm",
    lighting: "bright workshop daylight",
    composition: "activity centred, negative space at the base",
  },
  {
    value: "business_partnership",
    label: "Business Partnership",
    family: "team",
    photoStyle:
      "a confident partnership scene — two Indian professionals shaking hands or agreeing in a modern setting, mutual growth and trust between equals",
    mood: "trustworthy, mutual, professional",
    camera: "medium shot centred on the handshake, 50mm",
    lighting: "balanced natural light",
    composition: "handshake as focal anchor, faces softly framed",
  },

  // ── Success & Story ─────────────────────────────────────────────────
  {
    value: "success_story",
    label: "Success Story",
    family: "success",
    photoStyle:
      "an aspirational Indian entrepreneur success moment — a proud owner in their thriving shop, office or factory, natural pride, uplifting and real",
    mood: "uplifting, proud, aspirational",
    camera: "environmental portrait, 35mm",
    lighting: "warm uplifting natural light",
    composition: "owner in context of their thriving space",
  },
  {
    value: "growth_journey",
    label: "Growth Journey",
    family: "success",
    photoStyle:
      "a cinematic journey-of-growth visual — an Indian professional walking purposefully through a modern business district, momentum and direction, wide aspirational framing",
    mood: "ambitious, progressive, cinematic",
    camera: "tracking wide shot, 35mm, subject mid-stride",
    lighting: "backlit early-morning glow",
    composition: "subject small against an expansive city path",
  },
  {
    value: "award_recognition",
    label: "Award & Recognition",
    family: "success",
    photoStyle:
      "a celebratory recognition moment — an Indian professional receiving applause or holding a trophy/certificate at a modern event, achievement and pride (no legible text on award)",
    mood: "celebratory, proud, prestigious",
    camera: "medium shot with soft crowd bokeh, 50mm",
    lighting: "warm stage lighting with sparkle bokeh",
    composition: "subject centred-left, glowing stage behind",
  },

  // ── Real-life moments (natural, unposed, believable) ────────────────
  {
    value: "loan_approved_relief",
    label: "Loan Approved Relief",
    family: "success",
    photoStyle:
      "the authentic moment an Indian person hears genuinely good news about their loan — real relief and quiet happiness on their face (a hand over the heart, eyes softening, a spontaneous natural smile), NOT staring at a laptop or phone screen, everyday home or small-office setting, deeply human, unposed and believable",
    mood: "relief, quiet joy, human",
    camera: "candid close-medium shot on the face and hands, 50mm, shallow depth of field",
    lighting: "soft natural window light, warm and gentle",
    composition: "subject off-centre, uncluttered calm background, quiet lower third",
  },
  {
    value: "family_new_home_keys",
    label: "Family New Home Keys",
    family: "family_home",
    photoStyle:
      "a warm, natural moment of an Indian family holding the keys to their new home together — genuine unposed delight, everyday clothes, a real doorway or lived-in living room, candid and believable, NOT a glossy staged real-estate-ad look and NO agents in suits",
    mood: "warm, natural, milestone",
    camera: "relaxed candid mid shot, 35mm",
    lighting: "believable soft daylight from the doorway",
    composition: "family grouped naturally, keys visible but not forced, calm base for text",
  },
  {
    value: "documents_sorted_confidence",
    label: "Documents Sorted, Confident",
    family: "consultation",
    photoStyle:
      "a calm, confident moment of an Indian business owner and their advisor reviewing neatly organized paperwork together at a desk — relaxed posture, small nods of understanding, everything clearly in order, reassuring and in-control (NOT stressed, NOT anxious, NOT a cluttered messy desk)",
    mood: "calm, confident, in-control",
    camera: "over-the-shoulder medium shot toward the owner, 50mm",
    lighting: "even soft office daylight",
    composition: "organized documents in the foreground, engaged faces behind, quiet lower area",
  },

  // ── Illustration & 3D ───────────────────────────────────────────────
  {
    value: "flat_illustration",
    label: "Flat Illustration",
    family: "illustration",
    photoStyle:
      "a clean modern FLAT VECTOR ILLUSTRATION (not a photograph) — simple geometric shapes, friendly characters and finance icons (house, coins, growth arrow), a bright friendly multi-colour palette of coral, sky-blue and sunshine yellow, generous flat colour areas",
    mood: "friendly, clear, modern",
    camera: "flat 2D illustration, no camera perspective",
    lighting: "flat even illustrative shading",
    composition: "central motif with wide flat colour base for text",
    scrimAccent: [255, 112, 92], // coral
  },
  {
    value: "isometric_banking",
    label: "Isometric Banking",
    family: "illustration",
    photoStyle:
      "a detailed ISOMETRIC ILLUSTRATION (not a photograph) — a miniature 3D isometric world of banking (buildings, coins, tiny people, growth charts) in vivid teal and warm amber, playful yet premium",
    mood: "smart, playful, structured",
    camera: "isometric 2.5D projection",
    lighting: "soft ambient occlusion, clean edges",
    composition: "isometric scene floating on a plain field",
    scrimAccent: [18, 158, 158], // teal
  },
  {
    value: "3d_financial_render",
    label: "3D Financial Render",
    family: "illustration",
    photoStyle:
      "a glossy 3D-RENDERED illustration (not a photograph) — sculpted 3D coins, a rising bar chart, a stylised house or shield, soft-body materials, glossy emerald and rose-gold, premium studio render",
    mood: "premium, modern, tactile",
    camera: "3D render, gentle three-quarter angle",
    lighting: "soft studio HDRI with glossy reflections",
    composition: "hero 3D objects clustered, clean base for text",
    scrimAccent: [22, 178, 120], // glossy emerald
  },
  {
    value: "line_art_finance",
    label: "Elegant Line Art",
    family: "illustration",
    photoStyle:
      "an elegant thin-line ILLUSTRATION (not a photograph) — minimalist terracotta line-art of finance motifs on a soft cream field, refined and editorial, lots of empty space",
    mood: "refined, minimal, elegant",
    camera: "flat line illustration",
    lighting: "n/a — flat terracotta lines on cream",
    composition: "small line motif top area, vast calm space below",
    scrimAccent: [198, 96, 58], // terracotta
  },

  // ── Data & Infographic ──────────────────────────────────────────────
  {
    value: "professional_infographic",
    label: "Professional Infographic",
    family: "data_viz",
    photoStyle:
      "a clean editorial backdrop suited for an infographic overlay — a calm gradient or a soft desk-flatlay of business tools, plenty of quiet space for graphics, NO legible text or charts baked in",
    mood: "informative, structured, clear",
    camera: "top-down flatlay, 50mm",
    lighting: "even soft light, no harsh shadows",
    composition: "objects to the edges, empty centre for graphics",
  },
  {
    value: "financial_growth_dashboard",
    label: "Growth Dashboard",
    family: "data_viz",
    photoStyle:
      "a sleek abstract financial-growth visual — softly glowing upward-trending graph forms and geometric data shapes in optimistic emerald green and warm amber (ABSTRACT, no legible numbers or labels)",
    mood: "optimistic, data-driven, upward",
    camera: "abstract graphic composition",
    lighting: "soft glowing gradients",
    composition: "rising motif upper-right, calm dark base",
    scrimAccent: [232, 168, 48], // warm amber
  },
  {
    value: "financial_growth",
    label: "Financial Growth",
    family: "data_viz",
    photoStyle:
      "a subtle visual metaphor for financial growth — an Indian professional looking forward optimistically with a soft upward light and a hint of city or greenery, momentum and progress (NO legible charts or numbers)",
    mood: "optimistic, forward-looking, growth",
    camera: "medium shot looking past the subject, 50mm",
    lighting: "soft upward-directed light",
    composition: "subject lower-left gazing into open space",
  },

  // ── Editorial & Print ───────────────────────────────────────────────
  {
    value: "magazine_cover",
    label: "Magazine Cover",
    family: "editorial",
    photoStyle:
      "a high-fashion business MAGAZINE COVER aesthetic — a bold editorial portrait of an Indian professional with striking styling and strong colour blocking, glossy and premium (leave clean margins, NO magazine text)",
    mood: "bold, editorial, premium",
    camera: "editorial portrait, 85mm",
    lighting: "dramatic magazine studio lighting",
    composition: "subject strong to one side, bold colour field",
  },
  {
    value: "newspaper_editorial",
    label: "Newspaper Editorial",
    family: "editorial",
    photoStyle:
      "a documentary NEWSPAPER-EDITORIAL photograph — authentic reportage of Indian business life (a market trader, a shop owner at work), honest and grounded, natural imperfection",
    mood: "authentic, grounded, honest",
    camera: "reportage medium shot, 35mm",
    lighting: "available natural light, real shadows",
    composition: "candid framing, storytelling context",
  },
  {
    value: "annual_report",
    label: "Annual Report Style",
    family: "editorial",
    photoStyle:
      "a refined ANNUAL-REPORT aesthetic — a calm, confident corporate photograph with lots of white space and understated elegance, the kind used in a premium yearly report",
    mood: "credible, understated, premium",
    camera: "clean medium shot, 50mm",
    lighting: "soft even corporate light",
    composition: "subject to one edge, expansive negative space",
  },

  // ── Industry & MSME ─────────────────────────────────────────────────
  {
    value: "manufacturing_industry",
    label: "Manufacturing Industry",
    family: "industry",
    photoStyle:
      "an industrial MSME manufacturing scene — an Indian factory floor with machinery and a proud worker or owner, productive and real, blue-collar credibility",
    mood: "productive, credible, real",
    camera: "wide industrial shot, 28mm",
    lighting: "mixed industrial light with warm accents",
    composition: "machinery leading lines, figure as focal point",
  },
  {
    value: "msme_growth",
    label: "MSME Growth",
    family: "industry",
    photoStyle:
      "a thriving small-business scene — a bustling Indian retail shop, warehouse or trading counter doing brisk business, everyday enterprise and growth",
    mood: "busy, thriving, everyday",
    camera: "environmental wide-medium, 35mm",
    lighting: "natural shopfront daylight",
    composition: "active scene, calm foreground counter",
  },
  {
    value: "agriculture_finance",
    label: "Agriculture Finance",
    family: "industry",
    photoStyle:
      "an agricultural finance scene — an Indian farmer in green fields or with a tractor, warm earthy tones, dignity of rural enterprise (NO office, NO suits)",
    mood: "earthy, hopeful, hard-working",
    camera: "wide golden-field shot, 35mm",
    lighting: "warm low-sun golden light",
    composition: "farmer offset, big open sky and fields",
  },
  {
    value: "factory_visit",
    label: "Factory Visit",
    family: "industry",
    photoStyle:
      "a business-expansion factory-visit scene — professionals touring a modern warehouse or plant, growth and capacity, hard-hats optional, purposeful walkthrough",
    mood: "expanding, purposeful, industrial",
    camera: "tracking wide shot, 28mm",
    lighting: "bright warehouse skylights",
    composition: "figures mid-space, tall racking framing",
  },

  // ── Professional Niches ─────────────────────────────────────────────
  {
    value: "doctor_loan",
    label: "Doctor / Clinic",
    family: "niche",
    photoStyle:
      "a professional healthcare scene for a doctor-loan audience — a confident Indian doctor in a modern clinic or hospital corridor, clean clinical whites with brand-blue accents",
    mood: "trustworthy, clean, professional",
    camera: "medium environmental portrait, 50mm",
    lighting: "bright clean clinical daylight",
    composition: "doctor offset, calm corridor depth behind",
  },
  {
    value: "ca_office",
    label: "CA / Finance Office",
    family: "niche",
    photoStyle:
      "a chartered-accountant office scene — an Indian CA at a tidy desk with ledgers, calculator and laptop (no legible numbers), precise and credible expertise",
    mood: "precise, expert, credible",
    camera: "medium desk shot, 50mm",
    lighting: "warm focused desk lamp plus daylight",
    composition: "desk tools foreground, professional behind",
  },
  {
    value: "legal_office",
    label: "Lawyer / Legal Office",
    family: "niche",
    photoStyle:
      "a refined legal-professional scene — an Indian lawyer in a wood-panelled office with law books, dignified and authoritative, classic and trustworthy",
    mood: "authoritative, dignified, classic",
    camera: "medium portrait, 50mm",
    lighting: "warm library lamp light",
    composition: "bookshelf backdrop, subject to one side",
  },
  {
    value: "education_loan",
    label: "Education Loan",
    family: "niche",
    photoStyle:
      "an aspirational education scene — a hopeful Indian student on a modern campus or with books and a laptop, bright future and ambition, youthful and optimistic",
    mood: "hopeful, youthful, ambitious",
    camera: "medium campus shot, 35mm",
    lighting: "bright optimistic daylight",
    composition: "student offset, airy campus depth",
  },

  // ── Product & Asset ─────────────────────────────────────────────────
  {
    value: "gold_loan",
    label: "Gold Loan",
    family: "product",
    photoStyle:
      "a premium gold-loan product visual — elegant Indian gold jewellery and coins arranged on a rich dark surface, warm reflective gold, luxurious macro still-life (NO people)",
    mood: "premium, warm, valuable",
    camera: "macro still-life, 100mm, tight focus",
    lighting: "warm directional light glinting off gold",
    composition: "gold clustered to one side, dark calm space",
  },
  {
    value: "vehicle_finance",
    label: "Vehicle Finance",
    family: "product",
    photoStyle:
      "a sleek vehicle-finance visual — a shiny new car (or commercial vehicle) in a clean modern setting, aspirational ownership, glossy automotive photography (NO people)",
    mood: "aspirational, sleek, exciting",
    camera: "three-quarter hero automotive shot, 35mm",
    lighting: "studio softbox reflections along the body",
    composition: "vehicle angled across frame, clean floor below",
  },
  {
    value: "documents_ready",
    label: "Paperwork Ready",
    family: "product",
    photoStyle:
      "a calm still-life of loan readiness — neatly organised documents, a pen, glasses and a coffee cup on a clean desk, order and preparation (NO legible text on papers, NO people)",
    mood: "organised, ready, calm",
    camera: "top-down flatlay, 50mm",
    lighting: "soft even overhead light",
    composition: "items arranged to edges, clear centre space",
  },

  // ── Fintech & Digital ───────────────────────────────────────────────
  {
    value: "digital_banking",
    label: "Digital Banking",
    family: "fintech",
    photoStyle:
      "a modern digital-banking scene — hands holding a smartphone with a soft glowing finance app (no legible UI), sleek and effortless, contemporary fintech feel",
    mood: "effortless, modern, sleek",
    camera: "close product shot on the phone, 50mm",
    lighting: "cool screen glow with soft key light",
    composition: "phone hero centre-right, blurred modern backdrop",
  },
  {
    value: "ai_finance",
    label: "AI Finance",
    family: "fintech",
    photoStyle:
      "an abstract AI-finance concept — glowing neural network lines, particles and geometric data forms in futuristic electric purple and cyan, futuristic and intelligent (ABSTRACT, no text)",
    mood: "intelligent, futuristic, premium",
    camera: "abstract 3D concept composition",
    lighting: "glowing volumetric light through particles",
    composition: "energy converging off-centre, calm dark base",
    scrimAccent: [150, 84, 255], // electric purple
  },
  {
    value: "glassmorphism_fintech",
    label: "Glassmorphism Fintech",
    family: "fintech",
    photoStyle:
      "a premium GLASSMORPHISM design visual — frosted translucent glass cards and finance icons floating over a lavender-to-pink glass gradient with a soft blush glow, sleek modern UI-inspired art (no legible text)",
    mood: "sleek, premium, modern",
    camera: "flat layered graphic composition",
    lighting: "soft blurred backlight through frosted glass",
    composition: "floating glass panels upper area, clean base",
    scrimAccent: [206, 132, 224], // lavender-pink glass
  },

  // ── Minimal & Studio ────────────────────────────────────────────────
  {
    value: "clean_minimal_white",
    label: "Clean Minimal White",
    family: "minimal",
    photoStyle:
      "a clean minimal high-key composition — soft white and light-grey palette, a single simple subject, lots of negative space, airy and uncluttered",
    mood: "minimal, clear, calm",
    camera: "simple centred product/portrait, 50mm",
    lighting: "bright high-key even light, gentle shadows",
    composition: "small subject, vast white breathing room",
  },
  {
    value: "minimal_object_hero",
    label: "Minimal Object Hero",
    family: "minimal",
    photoStyle:
      "a minimalist single-object hero — one meaningful finance object (a house key, a coin stack, a tiny model house) on a plain pastel or navy studio background, bold simplicity",
    mood: "bold, simple, iconic",
    camera: "clean studio still-life, 85mm",
    lighting: "single soft key with a long clean shadow",
    composition: "object off-centre, huge empty field around it",
  },

  // ── Luxury Themes ───────────────────────────────────────────────────
  {
    value: "dark_luxury",
    label: "Dark Luxury",
    family: "luxury",
    photoStyle:
      "a dark luxury editorial mood — deep charcoal and navy tones with warm gold rim lighting, a distinguished Indian professional or refined still-life, cinematic low-key and exclusive",
    mood: "luxurious, exclusive, elegant",
    camera: "cinematic medium shot, 50mm",
    lighting: "low-key with warm gold rim light",
    composition: "subject emerging from shadow, dark calm base",
  },
  {
    value: "gold_premium_theme",
    label: "Gold Premium Theme",
    family: "luxury",
    photoStyle:
      "an opulent gold-premium abstract — flowing gold-textured accents, silk and light on a deep burgundy field, rich and celebratory luxury (ABSTRACT, no people, no text)",
    mood: "opulent, celebratory, premium",
    camera: "abstract macro texture composition",
    lighting: "warm glancing light across gold texture",
    composition: "gold sweeps through upper frame, calm below",
    scrimAccent: [150, 42, 66], // deep burgundy
  },

  // ── Celebration & Festive ───────────────────────────────────────────
  {
    value: "festive_celebration",
    label: "Festive Celebration",
    family: "celebration",
    photoStyle:
      "a tasteful Indian festive celebration mood — warm diyas, marigold and gold tones, a joyful family or professional moment, elegant festive lighting (subtle and premium, not cluttered)",
    mood: "festive, warm, celebratory",
    camera: "warm medium shot, 50mm",
    lighting: "glowing diya bokeh and warm highlights",
    composition: "celebration to one side, soft festive bokeh",
  },
  {
    value: "milestone_celebration",
    label: "Milestone Celebration",
    family: "celebration",
    photoStyle:
      "a corporate milestone celebration — a professional Indian team celebrating an achievement together, confetti or a toast, pride and momentum",
    mood: "celebratory, proud, energetic",
    camera: "candid wide-medium, 35mm",
    lighting: "bright joyful light with sparkle",
    composition: "group mid-frame, energy rising upward",
  },

  // ── Trust & Security ────────────────────────────────────────────────
  {
    value: "trust_security",
    label: "Trust & Security",
    family: "trust",
    photoStyle:
      "a calm trust-and-security visual — reassuring hands, a protective gesture or a steady handshake, soft blue tones, dependable and premium, understated",
    mood: "secure, dependable, calm",
    camera: "close gesture-led shot, 50mm",
    lighting: "soft cool even light",
    composition: "hands/gesture centred, quiet space around",
  },
  {
    value: "shield_protection",
    label: "Shield & Protection",
    family: "trust",
    photoStyle:
      "an abstract protection concept — a softly glowing shield or umbrella motif over a deep teal gradient with soft silver accents, safety and reliability (ABSTRACT, no text)",
    mood: "safe, reliable, reassuring",
    camera: "abstract 3D icon composition",
    lighting: "soft glow radiating from the motif",
    composition: "shield motif upper-centre, calm base for text",
    scrimAccent: [80, 148, 168], // deep teal-silver
  },
  // ── Premium Exclusivity (Dark & Gold) ───────────────────────────────
  {
    value: "premium_exclusivity_dark",
    label: "Premium Exclusivity Dark",
    family: "premium_exclusivity",
    photoStyle:
      "an ultra-premium dark aesthetic — a confident Indian high-net-worth professional in a deep charcoal suit against a near-black interior, restrained gold highlights on architectural detailing, luxurious and understated",
    mood: "exclusive, refined, considered",
    camera: "tight three-quarter portrait, 85mm, very shallow depth of field",
    lighting: "single soft key light with deep controlled shadows",
    composition: "subject offset right, wide negative black space left for text",
    scrimAccent: [178, 138, 62], // muted gold
  },
  {
    value: "gold_minimal_statement",
    label: "Gold Minimal Statement",
    family: "premium_exclusivity",
    photoStyle:
      "an abstract high-end minimal composition — a single brushed-gold horizontal band on a deep obsidian gradient, quiet and confident, luxury financial positioning (ABSTRACT, no text)",
    mood: "premium, minimal, statement",
    camera: "abstract flat composition",
    lighting: "soft rim glow along the gold band",
    composition: "gold band across upper third, vast calm dark base for headline",
    scrimAccent: [190, 150, 70],
  },
  {
    value: "private_wealth_desk",
    label: "Private Wealth Desk",
    family: "premium_exclusivity",
    photoStyle:
      "a private banking / wealth advisory desk moment — a distinguished Indian client and advisor across a dark walnut desk in a discreet cabin, leather chairs, brass details, moody and confidential",
    mood: "discreet, trusted, elite",
    camera: "over-the-shoulder from the client's side, 50mm",
    lighting: "warm low-key desk lamp with pooled light",
    composition: "advisor centred across the desk, dark upper frame",
    scrimAccent: [120, 90, 50],
  },

  // ── Speed & Digital Simplicity ──────────────────────────────────────
  {
    value: "instant_digital_approval",
    label: "Instant Digital Approval",
    family: "speed_digital",
    photoStyle:
      "a young Indian professional smiling while looking at a smartphone screen (screen glow only, no legible UI), bright modern cafe or co-working backdrop, energetic and effortless",
    mood: "instant, effortless, delighted",
    camera: "close-up, 50mm, phone tilted toward camera slightly",
    lighting: "bright natural window light with soft phone glow on face",
    composition: "phone and hands lower-left, headline space upper-right",
  },
  {
    value: "speed_simplicity_motion",
    label: "Speed & Simplicity",
    family: "speed_digital",
    photoStyle:
      "a dynamic phone-in-hand hero shot — an Indian entrepreneur mid-stride on a bright urban walkway, subtle motion blur in the background, phone held up naturally (screen glow only, no UI text)",
    mood: "fast, modern, in-motion",
    camera: "low three-quarter, 35mm, subtle panning blur behind",
    lighting: "clean bright daylight with soft rim highlight",
    composition: "subject right of centre, motion-blurred street left, calm sky above",
  },
  {
    value: "one_tap_fintech",
    label: "One-Tap Fintech Moment",
    family: "speed_digital",
    photoStyle:
      "a close-up of an Indian user's thumb tapping a smartphone in a clean bright environment, soft bokeh, minimal props, feels like a modern fintech product shot (screen glow only, no legible UI)",
    mood: "simple, immediate, modern",
    camera: "macro over-the-shoulder, 60mm, tight on phone and thumb",
    lighting: "bright soft box light on hand and device",
    composition: "device centred, generous calm space above for headline",
  },

  // ── Guiding Hands & Steady Support ──────────────────────────────────
  {
    value: "guiding_hands_advisory",
    label: "Guiding Hands",
    family: "protective_guidance",
    photoStyle:
      "an Indian advisor's hands gently guiding a client's hands across a document on a warm wooden desk (faces cropped out or soft-focused), signalling patient guidance and support (NOT insurance protection)",
    mood: "guiding, patient, supportive",
    camera: "top-down close-up, 50mm on hands and paper",
    lighting: "warm soft window light from the side",
    composition: "hands and document centred, calm space around the frame",
  },
  {
    value: "steady_support_walk",
    label: "Steady Support",
    family: "protective_guidance",
    photoStyle:
      "an Indian advisor walking beside a client along a bright office corridor, side-by-side and unhurried, gesturing gently as if explaining — communicates advisory support and guidance, not any guarantee",
    mood: "reassuring, side-by-side, unhurried",
    camera: "medium tracking shot from the side, 35mm",
    lighting: "even bright corridor daylight",
    composition: "two figures in mid-frame walking left-to-right, calm background",
  },
  {
    value: "advisor_shoulder_moment",
    label: "Advisor's Steady Hand",
    family: "protective_guidance",
    photoStyle:
      "a warm advisory moment — an Indian advisor placing a steady, reassuring hand near a client's shoulder while reviewing a plan on a laptop (screen glow only, no UI), sincere expressions, framed as guidance and support",
    mood: "sincere, supportive, human",
    camera: "medium two-shot, 50mm, slight over-the-shoulder",
    lighting: "soft warm interior light",
    composition: "two subjects together right-of-centre, calm neutral wall left",
  },

  // ── Cultural & Festive Moments ──────────────────────────────────────
  {
    value: "diwali_family_home",
    label: "Diwali Family Home",
    family: "festive_cultural",
    photoStyle:
      "an Indian family celebrating Diwali at home — mother and children lighting diyas near a decorated entrance with a rangoli, warm marigold and gold tones, joyful and intimate (no text, no logos on props)",
    mood: "warm, joyful, familial",
    camera: "medium wide, 35mm at diya level",
    lighting: "warm diya glow with soft ambient interior light",
    composition: "diyas and rangoli lower-frame, family softly grouped behind, calm dark upper area",
    scrimAccent: [200, 140, 60], // marigold/gold
  },
  {
    value: "akshaya_tritiya_gold",
    label: "Akshaya Tritiya Auspicious Moment",
    family: "festive_cultural",
    photoStyle:
      "an auspicious Akshaya Tritiya-style moment — an Indian couple in traditional attire admiring a small tray of gold coins and jewellery on a silk cloth in a warm home setting, culturally respectful and elegant",
    mood: "auspicious, hopeful, celebratory",
    camera: "medium close-up, 50mm, slight top-down over the tray",
    lighting: "warm golden hour indoor light",
    composition: "tray centred lower, couple softly framing it, calm silk backdrop",
    scrimAccent: [190, 150, 70],
  },
  {
    value: "ugadi_new_beginning",
    label: "Ugadi New Beginning",
    family: "festive_cultural",
    photoStyle:
      "a South Indian family sharing an Ugadi meal or exchanging blessings in a decorated home with mango leaves at the doorway, warm daylight, sincere and hopeful (no text, no logos)",
    mood: "hopeful, cultural, renewing",
    camera: "medium wide, 35mm at seated eye-level",
    lighting: "bright warm morning light through a window",
    composition: "family grouped left, decorated doorway right, calm floor area foreground",
    scrimAccent: [170, 130, 70],
  },

  // ── Tier-2/3 & Semi-Urban India ─────────────────────────────────────
  {
    value: "small_town_branch_visit",
    label: "Small Town Branch Visit",
    family: "rural_semi_urban",
    photoStyle:
      "an Indian shopkeeper from a Tier-2 town visiting a small local branch or advisory office, modest storefront visible outside, warm sincere expression, authentic non-metro setting",
    mood: "grounded, sincere, accessible",
    camera: "medium shot, 35mm at eye-level",
    lighting: "bright natural daylight through the branch window",
    composition: "client seated left, advisor implied right, calm wall space above",
  },
  {
    value: "semi_urban_family_advisory",
    label: "Semi-Urban Family Advisory",
    family: "rural_semi_urban",
    photoStyle:
      "a semi-urban Indian family sitting with an advisor at their own home — modest well-kept living room, ceiling fan, framed family photos on the wall, papers on a low table, warm and respectful",
    mood: "trusted, familial, respectful",
    camera: "wide medium, 28mm at seated level",
    lighting: "soft daylight through a window with warm indoor tones",
    composition: "family on a sofa left, advisor across a low table right, calm background",
  },
  {
    value: "farmer_entrepreneur_field",
    label: "Farmer Entrepreneur",
    family: "rural_semi_urban",
    photoStyle:
      "an Indian farmer-entrepreneur standing beside a small tractor or a modest agri-processing unit at the edge of a village, checking notes in a diary, aspirational yet clearly rural India",
    mood: "aspirational, hardworking, rooted",
    camera: "wide environmental portrait, 35mm at chest-level",
    lighting: "warm late-afternoon golden sunlight",
    composition: "subject right, fields and equipment left, calm sky upper third",
    scrimAccent: [170, 140, 90],
  },

  // ── Carousel Narrative Openers ──────────────────────────────────────
  {
    value: "opening_question_stare",
    label: "Opening Question Stare",
    family: "carousel_narrative",
    photoStyle:
      "a dramatic first-slide portrait of an Indian professional looking directly at the camera with a thoughtful, questioning expression, plain dark backdrop, cinematic and stopping-power visual (designed as slide 1 of a carousel)",
    mood: "curious, arresting, thought-provoking",
    camera: "tight portrait, 85mm, eyes exactly at the golden ratio",
    lighting: "single soft key light, controlled shadows",
    composition: "face upper-half, huge calm lower area for a bold hook headline",
  },
  {
    value: "before_and_after_moment",
    label: "Before-and-After Setup",
    family: "carousel_narrative",
    photoStyle:
      "a narrative opening frame — an Indian small-business owner mid-thought in front of their shop or office, before-scene energy, real and slightly reflective (built for slide 1 of a story-style carousel)",
    mood: "reflective, story-driven, honest",
    camera: "medium three-quarter, 50mm at eye-level",
    lighting: "soft directional daylight from one side",
    composition: "subject left of centre, calm shopfront right, generous headline space above",
  },
  {
    value: "pointing_finger_hook",
    label: "Story Hook Gesture",
    family: "carousel_narrative",
    photoStyle:
      "a dynamic hook frame — an Indian advisor mid-gesture as if starting a story, hand raised slightly toward the viewer, expressive face, plain minimal backdrop (designed as slide 1 of a carousel)",
    mood: "engaging, direct, narrative",
    camera: "medium close-up, 50mm, slight low angle for authority",
    lighting: "clean bright key light with soft fill",
    composition: "subject right, wide clean area left for slide-1 hook copy",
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

/**
 * Compose the full art-direction block for a concept — the Creative Director's
 * complete "thought" for this specific creative. Fed into the photo brief so the
 * image commits to a distinct style, camera, lighting and composition.
 */
export function buildConceptDirection(c: CreativeConcept): string {
  return [
    c.photoStyle,
    c.camera ? `Camera & framing: ${c.camera}.` : "",
    c.lighting ? `Lighting: ${c.lighting}.` : "",
    c.composition ? `Composition & hierarchy: ${c.composition}.` : "",
  ]
    .filter(Boolean)
    .join(" ");
}

export type ConceptMedium = "photo" | "illustration" | "abstract";

/**
 * Which visual medium a concept renders as. Illustration / abstract concepts
 * must NOT be constrained to "photograph only", so the photo brief adapts its
 * rules. Derived from the authored art-direction wording.
 */
export function conceptMedium(c: CreativeConcept | undefined | null): ConceptMedium {
  if (!c) return "photo";
  const s = c.photoStyle.toLowerCase();
  if (s.includes("illustration") || s.includes("glassmorphism")) return "illustration";
  if (s.includes("abstract")) return "abstract";
  return "photo";
}

