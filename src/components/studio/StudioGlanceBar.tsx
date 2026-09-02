/**
 * Thin Zoho-style status glance bar for Vaikunta Studio.
 *
 * Notice layer only — every "View all" simply scrolls to a card that already
 * exists further down the page. No detail views, no read-state, no sound.
 */
import { Target, AlertTriangle, CalendarClock, Clock3, Loader2 } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import type { GlanceItem, StudioGlanceCounts } from "@/lib/studio/glance.functions";

function scrollToAnchor(id: string) {
  document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
}

function GlanceButton({
  icon: Icon,
  label,
  count,
  tone,
  items,
  anchorId,
  emptyText,
  onViewAll,
}: {
  icon: typeof Target;
  label: string;
  count: number;
  tone: string;
  items: GlanceItem[];
  anchorId: string;
  emptyText: string;
  onViewAll?: (anchorId: string) => void;
}) {
  const active = count > 0;
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          title={`${label} — ${count}`}
          aria-label={`${label} — ${count}`}
          className={cn(
            "relative flex h-8 w-8 items-center justify-center rounded-md border transition-colors",
            active
              ? cn("border-transparent", tone)
              : "border-border text-muted-foreground hover:bg-muted/60",
          )}
        >
          <Icon className="h-4 w-4" />
          <span
            className={cn(
              "absolute -right-1 -top-1 min-w-[15px] rounded-full px-1 text-[9px] font-semibold leading-[15px]",
              active ? "bg-foreground text-background" : "bg-muted text-muted-foreground",
            )}
          >
            {count > 99 ? "99+" : count}
          </span>
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-72 p-3">
        <p className="mb-2 text-xs font-semibold text-foreground">
          {label} · {count}
        </p>
        {items.length === 0 ? (
          <p className="text-xs text-muted-foreground">{emptyText}</p>
        ) : (
          <ul className="space-y-1.5">
            {items.slice(0, 4).map((it) => (
              <li key={it.id} className="min-w-0">
                <p className="truncate text-xs font-medium text-foreground">{it.title}</p>
                {it.detail && (
                  <p className="truncate text-[11px] text-muted-foreground">{it.detail}</p>
                )}
              </li>
            ))}
          </ul>
        )}
        <button
          type="button"
          onClick={() => {
            if (onViewAll) {
              onViewAll(anchorId);
            } else {
              scrollToAnchor(anchorId);
            }
          }}
          className="mt-2 text-[11px] font-medium text-[var(--accent)] hover:underline"
        >
          View all →
        </button>
      </PopoverContent>
    </Popover>
  );
}

export function StudioGlanceBar({
  counts,
  stuckCount,
  stuckItems,
  campaignRunning,
  onViewAll,
}: {
  counts: StudioGlanceCounts | null;
  stuckCount: number;
  stuckItems: GlanceItem[];
  campaignRunning: boolean;
  onViewAll?: (anchorId: string) => void;
}) {
  const held = counts?.held ?? { count: 0, items: [] };
  const failed = counts?.failed ?? { count: 0, items: [] };
  const upcoming = counts?.upcoming ?? { count: 0, items: [] };

  return (
    <div className="-mt-2 flex flex-wrap items-center gap-3 rounded-lg border border-border bg-muted/20 px-3 py-2">
      <span className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
        Status
      </span>
      <GlanceButton
        icon={Target}
        label="Director held"
        count={held.count}
        tone="bg-red-100 text-red-700"
        items={held.items}
        anchorId="studio-needs-attention"
        emptyText="Nothing held by the Director."
        onViewAll={onViewAll}
      />
      <GlanceButton
        icon={AlertTriangle}
        label="Publish issues"
        count={failed.count}
        tone="bg-orange-100 text-orange-700"
        items={failed.items}
        anchorId="studio-library"
        emptyText="No failed publishes."
        onViewAll={onViewAll}
      />
      <GlanceButton
        icon={CalendarClock}
        label="Unconfirmed over 48h"
        count={stuckCount}
        tone="bg-amber-100 text-amber-800"
        items={stuckItems}
        anchorId="koshalaya-scheduled-pending"
        emptyText="Every submission is confirmed."
        onViewAll={onViewAll}
      />
      <GlanceButton
        icon={Clock3}
        label="Scheduled next 24h"
        count={upcoming.count}
        tone="bg-blue-100 text-blue-700"
        items={upcoming.items}
        anchorId="studio-library"
        emptyText="Nothing scheduled in the next 24 hours."
        onViewAll={onViewAll}
      />
      {campaignRunning && (
        <span className="ml-auto flex items-center gap-1.5 text-[11px] font-medium text-[var(--accent)]">
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[var(--accent)] opacity-75" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-[var(--accent)]" />
          </span>
          <Loader2 className="h-3 w-3 animate-spin" />
          Batch running
        </span>
      )}
    </div>
  );
}
