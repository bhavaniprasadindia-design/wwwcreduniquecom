import { useEffect, useState } from "react";
import { AlertTriangle, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

/**
 * Read-only surfacing of recurring Art Director rejection reasons over the last
 * 30 days. This is NOT a new AI call — it just groups the existing
 * `studio_assets.director_report` data (already logged whenever the Director
 * holds a creative) by its lowest-scoring criterion so the operator can spot a
 * repeating pattern (e.g. "5 creatives held for typography this month").
 *
 * The `director_report` column currently stores the Director's structured JSON
 * with the shape { score, criteria: { copy, layout, branding, compliance,
 * typography, whitespace, brief_match, composition, audience_fit,
 * cta_visibility, logo_placement, visual_hierarchy, platform_suitability },
 * issues: string[], ... }. We derive a `failure_category` per held asset from
 * the criterion with the lowest score.
 */

type DirectorCriteria = Record<string, number | undefined>;
interface DirectorReport {
  score?: number;
  criteria?: DirectorCriteria;
  issues?: string[];
  failure_category?: string;
}

interface Grouped {
  category: string;
  count: number;
  latestIssue?: string;
  latestAt: string;
}

const CATEGORY_LABEL: Record<string, string> = {
  copy: "Copy quality",
  layout: "Layout",
  branding: "Branding",
  compliance: "Compliance",
  typography: "Typography",
  whitespace: "Whitespace",
  brief_match: "Brief match",
  composition: "Composition",
  audience_fit: "Audience fit",
  cta_visibility: "CTA visibility",
  logo_placement: "Logo placement",
  visual_hierarchy: "Visual hierarchy",
  platform_suitability: "Platform fit",
};

function deriveFailureCategory(report: DirectorReport | null): string {
  if (!report) return "unknown";
  if (typeof report.failure_category === "string" && report.failure_category)
    return report.failure_category;
  const c = report.criteria ?? {};
  let lowestKey = "";
  let lowestScore = 101;
  for (const [k, v] of Object.entries(c)) {
    if (typeof v === "number" && v < lowestScore) {
      lowestScore = v;
      lowestKey = k;
    }
  }
  return lowestKey || "unknown";
}

export function DirectorRejectionSummary() {
  const [rows, setRows] = useState<Grouped[]>([]);
  const [loading, setLoading] = useState(true);
  const [total, setTotal] = useState(0);

  useEffect(() => {
    let active = true;
    const load = async () => {
      const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
      const { data, error } = await supabase
        .from("studio_assets")
        .select("id, director_status, director_report, created_at")
        .in("director_status", ["held", "review_unavailable"])
        .gte("created_at", since)
        .order("created_at", { ascending: false })
        .limit(200);
      if (!active) return;
      if (error) {
        setLoading(false);
        return;
      }
      const buckets = new Map<string, Grouped>();
      for (const row of data ?? []) {
        const cat = deriveFailureCategory(row.director_report as DirectorReport | null);
        const existing = buckets.get(cat);
        const issue = ((row.director_report as DirectorReport | null)?.issues ?? [])[0];
        if (existing) {
          existing.count += 1;
        } else {
          buckets.set(cat, {
            category: cat,
            count: 1,
            latestIssue: issue,
            latestAt: row.created_at as string,
          });
        }
      }
      const sorted = Array.from(buckets.values())
        .filter((r) => r.count >= 2) // "recurring" = 2+ in 30 days
        .sort((a, b) => b.count - a.count)
        .slice(0, 5);
      setRows(sorted);
      setTotal((data ?? []).length);
      setLoading(false);
    };
    void load();
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <Card className="flex items-center gap-2 p-4 text-xs text-muted-foreground">
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
        Loading rejection patterns…
      </Card>
    );
  }

  if (rows.length === 0) {
    return (
      <Card className="p-4">
        <div className="flex items-start gap-2">
          <AlertTriangle className="mt-0.5 h-4 w-4 text-muted-foreground" />
          <div>
            <h2 className="text-sm font-semibold">Director rejection patterns (last 30 days)</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              {total === 0
                ? "No creatives were held in the last 30 days. Clean run."
                : `${total} creative(s) held, but no single category repeats — no pattern to flag yet.`}
            </p>
          </div>
        </div>
      </Card>
    );
  }

  return (
    <Card className="space-y-3 p-4 sm:p-5">
      <div className="flex items-start gap-2">
        <AlertTriangle className="mt-0.5 h-4 w-4 text-amber-500" />
        <div className="flex-1">
          <h2 className="text-sm font-semibold">Director rejection patterns (last 30 days)</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Grouped from the Art Director's own hold reasons — read-only. Consider
            turning any repeating category into a "lessons learned" rule so
            future generations avoid it automatically.
          </p>
        </div>
      </div>
      <ul className="space-y-2">
        {rows.map((r) => (
          <li
            key={r.category}
            className="flex items-start gap-3 rounded-md border border-border bg-background p-3"
          >
            <Badge variant="secondary" className="shrink-0 text-[11px]">
              {r.count}×
            </Badge>
            <div className="flex-1">
              <p className="text-sm font-medium">
                {CATEGORY_LABEL[r.category] ?? r.category}
              </p>
              {r.latestIssue && (
                <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">
                  Latest: {r.latestIssue}
                </p>
              )}
            </div>
          </li>
        ))}
      </ul>
    </Card>
  );
}
