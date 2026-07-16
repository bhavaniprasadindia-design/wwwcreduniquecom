/**
 * Studio navigation config.
 *
 * The Studio is now Creative-first. The PRIMARY group is the active creative
 * workflow. The ARCHIVED group ("Not in Active Use") keeps publishing,
 * scheduling, CRM and social modules fully functional but out of the main
 * workflow — nothing is deleted, and any item can be reactivated by moving it
 * back to `group: "primary"`.
 */
export type ModuleStatus = "active" | "soon";
export type ModuleGroup = "primary" | "archived";

export interface StudioNavItem {
  label: string;
  to: string;
  /** lucide-react icon name */
  icon: string;
  status: ModuleStatus;
  /** Which sidebar section the item belongs to. */
  group: ModuleGroup;
  description: string;
}

export const STUDIO_NAV: StudioNavItem[] = [
  // ---------------- Primary: the Creative workflow ----------------
  {
    label: "Dashboard",
    to: "/studio/dashboard",
    icon: "LayoutDashboard",
    status: "active",
    group: "primary",
    description: "Overview of the creative engine and recent campaigns.",
  },
  {
    label: "Marketing Director",
    to: "/studio/director",
    icon: "Compass",
    status: "active",
    group: "primary",
    description: "Your AI strategist. Describe a campaign and the Director shapes the objective, audience, tone and creative concepts before you generate.",
  },
  {
    label: "Trend Research",
    to: "/studio/research",
    icon: "TrendingUp",
    status: "active",
    group: "primary",
    description: "India-first research producing ranked lead-opportunity recommendations.",
  },
  {
    label: "Content Studio",
    to: "/studio/content",
    icon: "PenLine",
    status: "active",
    group: "primary",
    description: "Generate per-channel content in English & Telugu, grounded in the Knowledge Base.",
  },
  {
    label: "Creative Studio",
    to: "/studio/creative",
    icon: "Image",
    status: "active",
    group: "primary",
    description: "Describe a campaign in plain English and generate multiple on-brand creative concepts, platform creatives, captions, hashtags and CTAs — then download everything.",
  },
  {
    label: "Business Assets",
    to: "/studio/assets",
    icon: "Boxes",
    status: "active",
    group: "primary",
    description: "The single source of truth — loans, industries, cities, languages, offers and campaign types that every module reuses. Update once, and it flows everywhere.",
  },
  {
    label: "Knowledge Base",
    to: "/studio/knowledge",
    icon: "BookOpen",
    status: "active",
    group: "primary",
    description: "Services, brand voice, compliance rules, FAQs and top posts that ground every AI output.",
  },
  {
    label: "Brand Assets",
    to: "/studio/brand",
    icon: "Palette",
    status: "active",
    group: "primary",
    description: "The permanent CredUnique brand profile every AI creative follows automatically — logo, colours, fonts, voice, footer, disclaimer and CTA library.",
  },
  {
    label: "Drafts",
    to: "/studio/drafts",
    icon: "FileText",
    status: "active",
    group: "primary",
    description: "All saved posts across every status.",
  },

  // ---------------- Archived: kept, but not in the active workflow ----------------
  {
    label: "Publishing",
    to: "/studio/publishing",
    icon: "Send",
    status: "active",
    group: "archived",
    description: "Final review, then auto-publish via official APIs where connected and one-click manual handoff everywhere else — the engine detects the right route per platform.",
  },
  {
    label: "Calendar",
    to: "/studio/calendar",
    icon: "CalendarDays",
    status: "soon",
    group: "archived",
    description: "Plan posts on a month/week view with a weekly theme map and drag-to-reschedule.",
  },
  {
    label: "Settings",
    to: "/studio/settings",
    icon: "Settings2",
    status: "active",
    group: "archived",
    description: "Connect platform credentials and see which platforms publish automatically.",
  },
  {
    label: "Review & Approve",
    to: "/studio/review",
    icon: "ShieldCheck",
    status: "active",
    group: "archived",
    description: "Mandatory human approval gate before anything schedules or publishes.",
  },
  {
    label: "Reuse & Repurpose",
    to: "/studio/repurpose",
    icon: "Recycle",
    status: "soon",
    group: "archived",
    description: "Turn one article, video or infographic into many channel variants.",
  },
  {
    label: "Leads",
    to: "/studio/leads",
    icon: "Target",
    status: "active",
    group: "archived",
    description: "Manage every enquiry live from your Google Sheet — search, filter, call, WhatsApp, email and move leads through your pipeline.",
  },
  {
    label: "Marketing Intelligence",
    to: "/studio/learning",
    icon: "Brain",
    status: "active",
    group: "primary",
    description: "Learn from your own results — top topics, platforms, CTAs, formats and posting times that generate enquiries.",
  },
];
