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
  Home,
  type LucideIcon,
} from "lucide-react";
import {
  VAIKUNTA_STUDIO,
  NITYA_ITEMS,
  VISHRANTI_ITEMS,
  type StudioNavItem,
} from "@/lib/studio/nav";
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
  Home,
};

export function StudioSidebar({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  // Goloka Abode is COLLAPSED BY DEFAULT on every load. So are its subgroups.
  const [golokaOpen, setGolokaOpen] = useState(false);
  const [nityaOpen, setNityaOpen] = useState(false);
  const [vishrantiOpen, setVishrantiOpen] = useState(false);

  const isActive = (to: string) =>
    to === "/studio" ? pathname === "/studio" : pathname.startsWith(to);

  const renderItem = (item: StudioNavItem, indent = false) => {
    const Icon = ICONS[item.icon] ?? LayoutDashboard;
    const active = isActive(item.to);
    return (
      <Link
        key={item.to}
        to={item.to}
        onClick={onNavigate}
        className={cn(
          "group flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors",
          indent && "ml-3",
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

  const renderSubgroup = (
    label: string,
    open: boolean,
    setOpen: (v: boolean) => void,
    items: StudioNavItem[],
  ) => (
    <div>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold uppercase tracking-wide text-sidebar-foreground/60 transition-colors hover:text-sidebar-foreground"
      >
        <ChevronDown
          className={cn("h-3.5 w-3.5 shrink-0 transition-transform", open && "rotate-180")}
        />
        <span className="flex-1 text-left">{label}</span>
      </button>
      {open && (
        <div className="mt-0.5 space-y-0.5">
          {items.map((i) => renderItem(i, true))}
        </div>
      )}
    </div>
  );

  return (
    <nav className="flex h-full flex-col gap-1 p-3">
      <div className="px-2 py-3">
        <span className="text-sm font-semibold text-sidebar-primary">CredUnique</span>
        <span className="ml-1.5 rounded bg-[var(--gold)] px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[var(--gold-foreground)]">
          Studio
        </span>
      </div>

      <div className="flex-1 space-y-1 overflow-y-auto">
        {/* Always-visible top-level: Vaikunta Studio */}
        {renderItem(VAIKUNTA_STUDIO)}

        {/* Collapsible top-level: Goloka Abode */}
        <div className="pt-2">
          <button
            type="button"
            onClick={() => setGolokaOpen((v) => !v)}
            className={cn(
              "flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors",
              "text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
            )}
          >
            <Home className="h-4 w-4 shrink-0" />
            <span className="flex-1 text-left">Goloka Abode</span>
            <ChevronDown
              className={cn(
                "h-4 w-4 shrink-0 transition-transform",
                golokaOpen && "rotate-180",
              )}
            />
          </button>
          {golokaOpen && (
            <div className="mt-1 space-y-1 border-l border-sidebar-border/50 pl-1">
              {renderSubgroup("Nitya", nityaOpen, setNityaOpen, NITYA_ITEMS)}
              {renderSubgroup("Vishranti", vishrantiOpen, setVishrantiOpen, VISHRANTI_ITEMS)}
            </div>
          )}
        </div>
      </div>
    </nav>
  );
}
