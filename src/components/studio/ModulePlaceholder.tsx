import { Construction } from "lucide-react";
import { StudioPageHeader } from "@/components/studio/StudioPageHeader";

/**
 * Lightweight placeholder for modules that are scaffolded in the shell but not
 * yet implemented. Keeps the funnel navigable without consuming any AI/credit
 * resources until the module is built.
 */
export function ModulePlaceholder({
  title,
  description,
  points,
}: {
  title: string;
  description: string;
  points: string[];
}) {
  return (
    <div>
      <StudioPageHeader title={title} description={description} />
      <div className="rounded-2xl border border-dashed border-border bg-card p-8 text-center shadow-card">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-muted text-muted-foreground">
          <Construction className="h-5 w-5" />
        </div>
        <p className="text-sm font-medium text-foreground">Coming next in the build order</p>
        <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
          This module is wired into the Studio shell and will activate as it's built — keeping
          operating costs low by adding AI features only as they're used.
        </p>
        <ul className="mx-auto mt-5 max-w-md space-y-2 text-left">
          {points.map((p) => (
            <li key={p} className="flex items-start gap-2 text-sm text-muted-foreground">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--gold)]" />
              <span>{p}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
