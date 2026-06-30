/**
 * Studio navigation config — modular modules ordered along the lead-gen funnel:
 * Research → Plan → Create → Reuse → Review → Publish → Leads → Learn.
 * `status: "active"` modules are built; "soon" modules are placeholders that
 * plug into the same shell as they are implemented.
 */
export type ModuleStatus = "active" | "soon";

export interface StudioNavItem {
  label: string;
  to: string;
  /** lucide-react icon name */
  icon: string;
  status: ModuleStatus;
  description: string;
}

export const STUDIO_NAV: StudioNavItem[] = [
  {
    label: "Dashboard",
    to: "/studio",
    icon: "LayoutDashboard",
    status: "active",
    description: "Overview of the marketing engine and the lead-gen funnel.",
  },
  {
    label: "Knowledge Base",
    to: "/studio/knowledge",
    icon: "BookOpen",
    status: "active",
    description: "Services, brand voice, compliance rules, FAQs and top posts that ground every AI output.",
  },
  {
    label: "Business Assets",
    to: "/studio/assets",
    icon: "Boxes",
    status: "active",
    description: "The single source of truth — loans, industries, cities, languages, offers and campaign types that every module reuses. Update once, and it flows everywhere.",
  },
  {
    label: "Marketing Director",
    to: "/studio/director",
    icon: "Compass",
    status: "active",
    description: "Your AI strategist. Pick a business objective, answer a few questions, and the Director writes the strategy, drives Research → Content → Creative → Review → Publish, and scores each campaign's Health end to end.",
  },
  {
    label: "Trend Research",
    to: "/studio/research",
    icon: "TrendingUp",
    status: "active",
    description: "India-first research producing ranked lead-opportunity recommendations.",
  },
  {
    label: "Content Studio",
    to: "/studio/content",
    icon: "PenLine",
    status: "active",
    description: "Generate per-channel content in English & Telugu, grounded in the Knowledge Base.",
  },
  {
    label: "Creative Studio",
    to: "/studio/creative",
    icon: "Image",
    status: "active",
    description: "AI images, carousels and short videos, plus uploads — preview & download.",
  },
  {
    label: "Reuse & Repurpose",
    to: "/studio/repurpose",
    icon: "Recycle",
    status: "soon",
    description: "Turn one article, video or infographic into many channel variants.",
  },
  {
    label: "Calendar",
    to: "/studio/calendar",
    icon: "CalendarDays",
    status: "soon",
    description: "Plan posts on a month/week view with a weekly theme map and drag-to-reschedule.",
  },
  {
    label: "Review & Approve",
    to: "/studio/review",
    icon: "ShieldCheck",
    status: "active",
    description: "Mandatory human approval gate before anything schedules or publishes.",
  },
  {
    label: "Publishing",
    to: "/studio/publishing",
    icon: "Send",
    status: "active",
    description: "Final review, then auto-publish via official APIs where connected and one-click manual handoff everywhere else — the engine detects the right route per platform.",
  },
  {
    label: "Settings",
    to: "/studio/settings",
    icon: "Settings2",
    status: "active",
    description: "Connect platform credentials and see which platforms publish automatically.",
  },
  {
    label: "Brand Assets",
    to: "/studio/brand",
    icon: "Palette",
    status: "active",
    description: "The permanent CredUnique brand profile every AI creative follows automatically — logo, colours, fonts, voice, footer, disclaimer and CTA library.",
  },
  {
    label: "Drafts",
    to: "/studio/drafts",
    icon: "FileText",
    status: "active",
    description: "All saved posts across every status.",
  },
  {
    label: "Leads",
    to: "/studio/leads",
    icon: "Target",
    status: "active",
    description: "Manage every enquiry live from your Google Sheet — search, filter, call, WhatsApp, email and move leads through your pipeline.",
  },
  {
    label: "Marketing Intelligence",
    to: "/studio/learning",
    icon: "Brain",
    status: "active",
    description: "Learn from your own results — top topics, platforms, CTAs, formats and posting times that generate enquiries.",
  },
];
