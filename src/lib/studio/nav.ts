/**
 * Studio navigation config.
 *
 * The Studio is now Vaikunta-first. The top-level sidebar is intentionally
 * minimal: a single "Vaikunta Studio" link (the creative workflow) and one
 * "Goloka Abode" collapsible container that holds every other module,
 * organised into two subgroups — "Nitya" (day-to-day) and "Vishranti"
 * (support / archived). Nothing is deleted; items can be reorganised by
 * editing the arrays below.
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

/** The single always-visible top-level entry (the creative workflow). */
export const VAIKUNTA_STUDIO: StudioNavItem = {
  label: "Vaikunta Studio",
  to: "/studio/creative",
  icon: "Image",
  status: "active",
  description: "The creative workflow.",
};

/** "Nitya" subgroup — active daily-use modules. */
export const NITYA_ITEMS: StudioNavItem[] = [
  { label: "Dashboard", to: "/studio/dashboard", icon: "LayoutDashboard", status: "active", description: "" },
  { label: "Marketing Director", to: "/studio/director", icon: "Compass", status: "active", description: "" },
  { label: "Trend Research", to: "/studio/research", icon: "TrendingUp", status: "active", description: "" },
  { label: "Content Studio", to: "/studio/content", icon: "PenLine", status: "active", description: "" },
  { label: "Business Assets", to: "/studio/assets", icon: "Boxes", status: "active", description: "" },
  { label: "Knowledge Base", to: "/studio/knowledge", icon: "BookOpen", status: "active", description: "" },
  { label: "Brand Assets", to: "/studio/brand", icon: "Palette", status: "active", description: "" },
  { label: "Drafts", to: "/studio/drafts", icon: "FileText", status: "active", description: "" },
];

/** "Vishranti" subgroup — support / archived modules. */
export const VISHRANTI_ITEMS: StudioNavItem[] = [
  { label: "Publishing", to: "/studio/publishing", icon: "Send", status: "active", description: "" },
  { label: "Calendar", to: "/studio/calendar", icon: "CalendarDays", status: "soon", description: "" },
  { label: "Settings", to: "/studio/settings", icon: "Settings2", status: "active", description: "" },
  { label: "Review & Approve", to: "/studio/review", icon: "ShieldCheck", status: "active", description: "" },
  { label: "Reuse & Repurpose", to: "/studio/repurpose", icon: "Recycle", status: "soon", description: "" },
  { label: "Leads", to: "/studio/leads", icon: "Target", status: "active", description: "" },
  { label: "Marketing Intelligence", to: "/studio/learning", icon: "Brain", status: "active", description: "" },
];

/** Flat list used by any legacy consumers that just want to walk every route. */
export const STUDIO_NAV: StudioNavItem[] = [
  VAIKUNTA_STUDIO,
  ...NITYA_ITEMS,
  ...VISHRANTI_ITEMS,
];
