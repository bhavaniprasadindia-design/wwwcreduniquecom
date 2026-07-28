/**
 * Message-direction option lists for the AI Campaign Plan.
 *
 * These drive COPY TONE only — no visual/photo direction. They live in the
 * in-memory CampaignPlan for a single Haribol → Srishti session.
 */

export interface MessageOption {
  value: string;
  label: string;
}

export const ANGLE_OPTIONS: MessageOption[] = [
  { value: "pain_based", label: "Pain-based" },
  { value: "goal_based", label: "Goal-based" },
  { value: "dream_based", label: "Dream-based" },
  { value: "present_position_based", label: "Present position-based" },
  { value: "growth_based", label: "Growth-based" },
  { value: "comparison_relief_based", label: "Comparison/relief-based" },
  { value: "relationship_seeker", label: "Relationship-seeker" },
  { value: "convenience_seeker", label: "Convenience-seeker" },
  { value: "necessity_based", label: "Necessity-based" },
  { value: "legacy_family_based", label: "Legacy/family-based" },
];

export const VOICE_OPTIONS: MessageOption[] = [
  { value: "expert", label: "Expert" },
  { value: "experienced", label: "Experienced" },
  { value: "professional", label: "Professional" },
  { value: "trusted_advisor", label: "Trusted Advisor" },
  { value: "insider", label: "Insider" },
  { value: "problem_solver", label: "Problem-Solver" },
  { value: "guide", label: "Guide" },
  { value: "reliable", label: "Reliable" },
  { value: "specialist", label: "Specialist" },
  { value: "approachable_human", label: "Approachable/Human" },
  { value: "credible_established", label: "Credible/Established" },
  { value: "personal_touch", label: "Personal Touch" },
];

export const PERSONA_OPTIONS: MessageOption[] = [
  { value: "salaried_professional", label: "Salaried Professional" },
  { value: "self_employed_business_owner", label: "Self-Employed/Business Owner" },
  { value: "doctor_healthcare", label: "Doctor/Healthcare Professional" },
  { value: "trader_kirana_msme", label: "Trader/Kirana/MSME Owner" },
  { value: "farmer_agri_entrepreneur", label: "Farmer/Agri-Entrepreneur" },
  { value: "first_time_borrower", label: "First-Time Borrower" },
  { value: "ca_legal_professional", label: "CA/Legal Professional" },
  { value: "retiree_senior_citizen", label: "Retiree/Senior Citizen" },
  { value: "nri", label: "NRI" },
];

export const OCCASION_OPTIONS: MessageOption[] = [
  { value: "none", label: "None (evergreen)" },
  { value: "diwali", label: "Diwali" },
  { value: "holi", label: "Holi" },
  { value: "ugadi", label: "Ugadi" },
  { value: "sankranti_pongal", label: "Sankranti/Pongal" },
  { value: "akshaya_tritiya", label: "Akshaya Tritiya" },
  { value: "raksha_bandhan", label: "Raksha Bandhan" },
  { value: "ganesh_chaturthi", label: "Ganesh Chaturthi" },
  { value: "navratri_dussehra", label: "Navratri/Dussehra" },
  { value: "karva_chauth", label: "Karva Chauth" },
  { value: "dhanteras", label: "Dhanteras" },
  { value: "onam", label: "Onam" },
  { value: "vishu", label: "Vishu" },
  { value: "financial_year_end", label: "Financial Year-End (Mar-Apr)" },
  { value: "wedding_season", label: "Wedding Season (Nov-Feb)" },
  { value: "new_academic_year", label: "New Academic Year (Jun-Jul)" },
];

export function messageOptionByValue(
  list: MessageOption[],
  value: string | undefined | null,
): MessageOption | undefined {
  if (!value) return undefined;
  return list.find((o) => o.value === value);
}

/** Label lookup with a graceful passthrough when the value is unknown. */
export function messageOptionLabel(list: MessageOption[], value: string): string {
  return messageOptionByValue(list, value)?.label ?? value;
}

/** Snap arbitrary AI output onto a valid option value, else the given default. */
export function snapMessageOption(
  list: MessageOption[],
  v: unknown,
  fallback: string,
): string {
  if (typeof v === "string") {
    const s = v.trim().toLowerCase();
    const exact = list.find((o) => o.value.toLowerCase() === s);
    if (exact) return exact.value;
    const byLabel = list.find((o) => o.label.toLowerCase() === s);
    if (byLabel) return byLabel.value;
    const partial = list.find(
      (o) => s.includes(o.value.replace(/_/g, " ")) || s.includes(o.label.toLowerCase()),
    );
    if (partial) return partial.value;
  }
  return fallback;
}

export const DEFAULT_ANGLE = "pain_based";
export const DEFAULT_VOICE = "trusted_advisor";
export const DEFAULT_PERSONA = "self_employed_business_owner";
export const DEFAULT_OCCASION = "none";
