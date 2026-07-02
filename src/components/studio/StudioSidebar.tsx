import { useState } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import {
  LayoutDashboard,
  BookOpen,
  Boxes,
  TrendingUp,
  PenLine,
  Image,
  Recycle,
  CalendarDays,
  ShieldCheck,
  Send,
  FileText,
  Target,
  Brain,
  Settings2,
  Palette,
  Compass,
  ChevronDown,
  Archive,
  type LucideIcon,
} from "lucide-react";
import { STUDIO_NAV, type StudioNavItem } from "@/lib/studio/nav";
import { cn } from "@/lib/utils";

const ICONS: Record<string, LucideIcon> = {
  LayoutDashboard,
  BookOpen,
  Boxes,
  TrendingUp,
  PenLine,
  Image,
  Recycle,
  CalendarDays,
  ShieldCheck,
  Send,
  FileText,
  Target,
  Brain,
  Settings2,
  Palette,
  Compass,
};

export function StudioSidebar({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  const primary = STUDIO_NAV.filter((i) => i.group === "primary");
  const archived = STUDIO_NAV.filter((i) => i.group === "archived");

  // Open the archived section automatically if the user is currently on one of
  // its routes, so navigation still makes sense; otherwise keep it collapsed.
  const onArchivedRoute = archived.some((i) =>
    i.to === "/studio" ? pathname === "/studio" : pathname.startsWith(i.to),
  );
  const [archivedOpen, setArchivedOpen] = useState(onArchivedRoute);

  const renderItem = (item: StudioNavItem) => {
    const Icon = ICONS[item.icon] ?? LayoutDashboard;
    const active =
      item.to === "/studio" ? pathname === "/studio" : pathname.startsWith(item.to);
    return (
      <Link
        key={item.to}
        to={item.to}
        onClick={onNavigate}
        className={cn(
          "group flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors",
          active
            ? "bg-sidebar-primary text-sidebar-primary-foreground"
            : "text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
        )}
      >
        <Icon className="h-4 w-4 shrink-0" />
        <span className="flex-1 truncate">{item.label}</span>
        {item.status === "soon" && (
          <span
            className={cn(
              "rounded px-1.5 py-0.5 text-[9px] font-medium uppercase tracking-wide",
              active
                ? "bg-sidebar-primary-foreground/20 text-sidebar-primary-foreground"
                : "bg-muted text-muted-foreground",
            )}
          >
            soon
          </span>
        )}
      </Link>
    );
  };

  return (
    <nav className="flex h-full flex-col gap-1 p-3">
      <div className="px-2 py-3">
        <span className="text-sm font-semibold text-sidebar-primary">CredUnique</span>
        <span className="ml-1.5 rounded bg-[var(--gold)] px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[var(--gold-foreground)]">
          Studio
        </span>
      </div>

      <div className="flex-1 space-y-0.5 overflow-y-auto">
        {primary.map(renderItem)}

        {archived.length > 0 && (
          <div className="pt-3">
            <button
              type="button"
              onClick={() => setArchivedOpen((v) => !v)}
              className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium uppercase tracking-wide text-sidebar-foreground/50 transition-colors hover:text-sidebar-foreground/80"
            >
              <Archive className="h-3.5 w-3.5 shrink-0" />
              <span className="flex-1 text-left">Not in Active Use</span>
              <ChevronDown
                className={cn(
                  "h-4 w-4 shrink-0 transition-transform",
                  archivedOpen && "rotate-180",
                )}
              />
            </button>
            {archivedOpen && (
              <div className="mt-0.5 space-y-0.5">{archived.map(renderItem)}</div>
            )}
          </div>
        )}
      </div>
    </nav>
  );
}
