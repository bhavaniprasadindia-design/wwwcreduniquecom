/**
 * AI Marketing Director — client-safe constants, types and the Campaign Health
 * Score engine (pure functions, no I/O, no AI, credit-free).
 *
 * The Director is the strategist + reviewer that sits on top of the funnel:
 *   Business Objective → Director (clarify → strategy → QA) → Research →
 *   Content → Creative → Review → Publish → Results → Learn → next campaign.
 *
 * Health is NOT just performance. It blends every stage of the closed loop —
 * Strategy, Research, Content, Creative, Compliance, Publishing, Performance
 * and Learning — into one meaningful "Campaign Health Score".
 */

import { clampScore } from "./score.ts";


/* ------------------------------------------------------------------ */
/* Objectives                                                          */
/* ------------------------------------------------------------------ */

export interface DirectorObjective {
  value: string;
  label: string;
  /** lucide-react icon name */
  icon: string;
  helper: string;
  /** the success metric a director watches for this objective */
  successMetric: string;
}

export const DIRECTOR_OBJECTIVES: DirectorObjective[] = [
  {
    value: "generate_leads",
    label: "Generate Leads",
    icon: "Target",
    helper: "Drive qualified enquiries into the database and Google Sheet.",
    successMetric: "Number & quality of leads",
  },
  {
    value: "brand_awareness",
    label: "Build Brand Awareness",
    icon: "Megaphone",
    helper: "Grow reach and recognition of CredUnique as a trusted advisor.",
    successMetric: "Reach & impressions",
  },
  {
    value: "promote_product",
    label: "Promote Loan Product",
    icon: "Landmark",
    helper: "Educate and convert around a specific loan or advisory product.",
    successMetric: "Product enquiries & saves",
  },
  {
    value: "website_traffic",
    label: "Website Traffic",
    icon: "MousePointerClick",
    helper: "Send qualified visitors to a service or landing page.",
    successMetric: "Clicks & sessions",
  },
  {
    value: "whatsapp_enquiries",
    label: "WhatsApp Enquiries",
    icon: "MessageCircle",
    helper: "Open conversations directly on WhatsApp.",
    successMetric: "WhatsApp chats started",
  },
  {
    value: "event_promotion",
    label: "Event Promotion",
    icon: "CalendarDays",
    helper: "Promote a webinar, camp or consultation drive.",
    successMetric: "Registrations & attendance",
  },
  {
    value: "festival_campaign",
    label: "Festival Campaign",
    icon: "Sparkles",
    helper: "Seasonal/festival angle tied to a financial opportunity.",
    successMetric: "Engagement & seasonal leads",
  },
  {
    value: "customer_engagement",
    label: "Existing Customer Engagement",
    icon: "Users",
    helper: "Re-engage and nurture existing customers.",
    successMetric: "Repeat engagement & referrals",
  },
];

export const OBJECTIVE_LABEL: Record<string, string> = Object.fromEntries(
  DIRECTOR_OBJECTIVES.map((o) => [o.value, o.label]),
);

/* ------------------------------------------------------------------ */
/* Priority & channel                                                  */
/* ------------------------------------------------------------------ */

export type CampaignPriority = "High" | "Medium" | "Low";
export const CAMPAIGN_PRIORITIES: CampaignPriority[] = ["High", "Medium", "Low"];

export type ChannelApproach = "Organic" | "Paid" | "Both";
export const CHANNEL_APPROACHES: ChannelApproach[] = ["Organic", "Paid", "Both"];

/* ------------------------------------------------------------------ */
/* Clarifying inputs (what the Director asks before strategising)      */
/* ------------------------------------------------------------------ */

export interface CampaignInputs {
  city: string;
  audience: string;
  loanProduct: string;
  offer: string;
  channel: ChannelApproach;
  timeline: string;
  budget: string;
  notes: string;
}

export const emptyInputs = (): CampaignInputs => ({
  city: "",
  audience: "",
  loanProduct: "",
  offer: "",
  channel: "Organic",
  timeline: "",
  budget: "",
  notes: "",
});

/* ------------------------------------------------------------------ */
/* Strategy brief                                                      */
/* ------------------------------------------------------------------ */

export interface ContentMixItem {
  format: string;
  count: number;
  theme: string;
}

export interface ChecklistItem {
  question: string;
  answer: string;
}

export interface StrategyBrief {
  objective_restated: string;
  target_audience: string;
  pain_point: string;
  big_idea: string;
  platforms: string[];
  content_mix: ContentMixItem[];
  creative_style: string;
  messaging_pillars: string[];
  compliance_notes: string[];
  success_metric: string;
  director_checklist: ChecklistItem[];
  /** Director's self-assessment of the strategy (0–100). */
  strategy_score: number;
  /** Director's compliance confidence (0–100). */
  compliance_score: number;
  recommended_next_step: string;
}

/* ------------------------------------------------------------------ */
/* Stages (the closed-loop progress bar)                              */
/* ------------------------------------------------------------------ */

export type StageState = "pending" | "in_progress" | "approved" | "done";

export interface CampaignStages {
  research: StageState;
  content: StageState;
  creative: StageState;
  publishing: StageState;
  results: StageState;
  learning: StageState;
}

export const STAGE_ORDER: (keyof CampaignStages)[] = [
  "research",
  "content",
  "creative",
  "publishing",
  "results",
  "learning",
];

export const STAGE_LABEL: Record<keyof CampaignStages, string> = {
  research: "Research",
  content: "Content",
  creative: "Creative",
  publishing: "Publishing",
  results: "Results",
  learning: "Learning",
};

export const emptyStages = (): CampaignStages => ({
  research: "pending",
  content: "pending",
  creative: "pending",
  publishing: "pending",
  results: "pending",
  learning: "pending",
});

const STAGE_PROGRESS: Record<StageState, number> = {
  pending: 0,
  in_progress: 50,
  approved: 85,
  done: 100,
};

/* ------------------------------------------------------------------ */
/* Stage state machine (gating)                                       */
/* ------------------------------------------------------------------ */

const STAGE_RANK: Record<StageState, number> = {
  pending: 0,
  in_progress: 1,
  approved: 2,
  done: 3,
};

/** True when `state` has reached at least `atLeast` in the lifecycle order. */
export function stageReached(state: StageState, atLeast: StageState): boolean {
  return STAGE_RANK[state] >= STAGE_RANK[atLeast];
}

/** Director-gate readiness of a campaign's creatives (from `studio_assets`). */
export interface CreativeReadiness {
  /** Total AI/uploaded creatives linked to the campaign. */
  total: number;
  /** Creatives the Director genuinely approved (gate passed). */
  approved: number;
  /** Held or un-reviewed creatives that block sign-off. */
  needsAttention: number;
}

/**
 * Enforce the closed-loop state machine. Returns a human-readable reason when a
 * requested set of stages is invalid, or `null` when the transition is allowed.
 *
 * Rules:
 *  - Research must be APPROVED before Content can move past pending.
 *  - Creative can only be approved/done when at least one creative passed the
 *    Director gate AND none are held or awaiting manual review.
 *  - Publishing requires the Creative stage approved.
 *  - Results/Learning require Publishing started.
 */
export function stageGateError(
  next: CampaignStages,
  creatives: CreativeReadiness,
): string | null {
  if (stageReached(next.content, "in_progress") && !stageReached(next.research, "approved")) {
    return "Approve research before moving content forward.";
  }

  if (stageReached(next.creative, "approved")) {
    if (creatives.total === 0) {
      return "No creatives generated yet — generate and pass at least one before approving the Creative stage.";
    }
    if (creatives.needsAttention > 0) {
      return `${creatives.needsAttention} creative(s) are held or awaiting manual review — resolve them before approving the Creative stage.`;
    }
    if (creatives.approved === 0) {
      return "No Director-approved creatives yet — none have passed the gate.";
    }
  }

  if (stageReached(next.publishing, "in_progress") && !stageReached(next.creative, "approved")) {
    return "Approve the Creative stage before publishing.";
  }

  if (stageReached(next.results, "in_progress") && !stageReached(next.publishing, "in_progress")) {
    return "Start publishing before recording results.";
  }

  if (stageReached(next.learning, "in_progress") && !stageReached(next.results, "in_progress")) {
    return "Record results before closing the learning loop.";
  }

  return null;
}


/* ------------------------------------------------------------------ */
/* Campaign Health Score                                              */
/* ------------------------------------------------------------------ */

export interface HealthComponents {
  strategy: number | null;
  research: number | null;
  content: number | null;
  creative: number | null;
  compliance: number | null;
  publishing: number | null;
  performance: number | null;
  learning: number | null;
}

export type HealthLabel = "Excellent" | "Healthy" | "Needs Work" | "At Risk";

export interface HealthScore {
  overall: number;
  label: HealthLabel;
  components: HealthComponents;
}

export const HEALTH_COMPONENT_LABEL: Record<keyof HealthComponents, string> = {
  strategy: "Strategy",
  research: "Research",
  content: "Content",
  creative: "Creative",
  compliance: "Compliance",
  publishing: "Publishing",
  performance: "Performance",
  learning: "Learning",
};

export function healthLabel(overall: number): HealthLabel {
  if (overall >= 85) return "Excellent";
  if (overall >= 70) return "Healthy";
  if (overall >= 50) return "Needs Work";
  return "At Risk";
}

/** Aggregated real metrics for a campaign's published posts. */
export interface CampaignMetrics {
  reach: number;
  engagement: number;
  clicks: number;
  leads: number;
}

/**
 * Compute the Campaign Health Score from the brief, stage progress and any
 * recorded results. Components without enough signal yet are `null` and are
 * simply left out of the average, so an early-stage campaign isn't penalised
 * for stages it hasn't reached.
 */
export function computeHealth(
  brief: StrategyBrief | null,
  stages: CampaignStages,
  metrics: CampaignMetrics | null,
): HealthScore {
  const components: HealthComponents = {
    strategy: brief ? clampScore(brief.strategy_score) : null,
    research: stageScore(stages.research),
    content: stageScore(stages.content),
    creative: stageScore(stages.creative),
    compliance: brief ? clampScore(brief.compliance_score) : null,
    publishing: stageScore(stages.publishing),
    performance: performanceScore(metrics),
    learning: stages.learning === "done" ? 100 : stageScore(stages.learning),
  };

  const present = Object.values(components).filter(
    (v): v is number => v !== null,
  );
  const overall = present.length
    ? Math.round(present.reduce((a, b) => a + b, 0) / present.length)
    : 0;

  return { overall, label: healthLabel(overall), components };
}

function clamp(n: number): number {
  return clampScore(n);
}

function stageScore(state: StageState): number | null {
  // A pending stage gives no signal yet.
  return state === "pending" ? null : STAGE_PROGRESS[state];
}

function performanceScore(metrics: CampaignMetrics | null): number | null {
  if (!metrics || metrics.reach <= 0) return null;
  const engRate = metrics.engagement / Math.max(1, metrics.reach);
  const leadRate = metrics.leads / Math.max(1, metrics.reach);
  // Reasonable social benchmarks: ~3% engagement and ~1% lead rate ≈ excellent.
  const engScore = Math.min(100, (engRate / 0.03) * 70);
  const leadScore = Math.min(100, (leadRate / 0.01) * 100);
  return clamp(engScore * 0.5 + leadScore * 0.5);
}

/* ------------------------------------------------------------------ */
/* Campaign row shape                                                  */
/* ------------------------------------------------------------------ */

export interface Campaign {
  id: string;
  name: string;
  objective: string;
  priority: CampaignPriority;
  inputs: CampaignInputs;
  brief: StrategyBrief | null;
  stages: CampaignStages;
  health: HealthScore | null;
  recommendation: string | null;
  status: string;
  trend_report_id: string | null;
  created_at: string;
}

export const priorityVariant = (
  p: CampaignPriority,
): "default" | "secondary" | "outline" =>
  p === "High" ? "default" : p === "Medium" ? "secondary" : "outline";

export const stageDotClass = (state: StageState): string =>
  state === "done"
    ? "bg-emerald-500"
    : state === "approved"
      ? "bg-[var(--gold)]"
      : state === "in_progress"
        ? "bg-blue-500"
        : "bg-muted-foreground/30";
