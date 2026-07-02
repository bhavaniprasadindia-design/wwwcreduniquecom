import { Award, ChevronDown } from "lucide-react";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  CRITERION_LABEL,
  DIRECTOR_PASS_THRESHOLD,
  DIRECTOR_STATUS,
  FAILURE_CATEGORY_LABEL,
  scoreColor,
  type DirectorReport,
  type ReviewCriterion,
} from "@/lib/studio/creative/report";

/**
 * Creative Director verdict panel for a single library asset.
 *
 * Renders one of three honest states — Approved / Held / Needs manual review —
 * from the asset's Director status, score and report. Never fabricates a score
 * for a creative the Director never graded (review_unavailable shows no score).
 */
export function DirectorApprovalPanel({
  score,
  status,
  report,
}: {
  score: number | null;
  status: string;
  report: DirectorReport | null;
}) {
  const unavailable = status === DIRECTOR_STATUS.REVIEW_UNAVAILABLE;
  const held = status === DIRECTOR_STATUS.HELD;
  // Don't show a fabricated 0/100 for never-reviewed creatives.
  const shown = unavailable ? null : (score ?? report?.score ?? null);
  const criteria = report?.criteria ?? {};
  const criteriaEntries = Object.entries(criteria) as [ReviewCriterion, number][];

  const headline = unavailable
    ? "Needs manual review"
    : held
      ? "Director held"
      : "Director approved";
  const toneBorder = unavailable
    ? "border-amber-200 bg-amber-50/60"
    : held
      ? "border-red-200 bg-red-50/60"
      : "border-emerald-200 bg-emerald-50/60";
  const toneIcon = unavailable
    ? "text-amber-600"
    : held
      ? "text-red-600"
      : "text-emerald-600";

  return (
    <Collapsible>
      <div className={`rounded-md border p-2 ${toneBorder}`}>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <Award className={`h-3.5 w-3.5 ${toneIcon}`} />
            <span className="text-[11px] font-semibold">{headline}</span>
          </div>
          <div className="flex items-center gap-1.5">
            {shown !== null && (
              <span className={`text-xs font-bold ${scoreColor(shown)}`}>{shown}/100</span>
            )}
            <CollapsibleTrigger asChild>
              <Button variant="ghost" size="icon" className="h-6 w-6">
                <ChevronDown className="h-3.5 w-3.5" />
              </Button>
            </CollapsibleTrigger>
          </div>
        </div>


        {report?.reasons && report.reasons.length > 0 && (
          <p className="mt-1 line-clamp-2 text-[10px] text-muted-foreground">
            {report.reasons[0]}
          </p>
        )}

        <CollapsibleContent className="mt-2 space-y-2">
          {report ? (
            <>
              {report.failure_category && (
                <div className="rounded bg-red-100/70 px-2 py-1 text-[10px] font-medium text-red-800">
                  Why it was held:{" "}
                  {FAILURE_CATEGORY_LABEL[report.failure_category] ?? report.failure_category}
                </div>
              )}
              {criteriaEntries.length > 0 && (
                <div className="grid grid-cols-2 gap-x-3 gap-y-0.5">
                  {criteriaEntries.map(([k, v]) => (
                    <div key={k} className="flex items-center justify-between text-[10px]">
                      <span className="text-muted-foreground">{CRITERION_LABEL[k] ?? k}</span>
                      <span className={`font-medium ${scoreColor(v)}`}>{v}</span>
                    </div>
                  ))}
                </div>
              )}

              {report.issues.length > 0 && (
                <div>
                  <p className="text-[10px] font-semibold text-red-700">Issues found</p>
                  <ul className="list-disc pl-3.5 text-[10px] text-muted-foreground">
                    {report.issues.map((s, i) => (
                      <li key={i}>{s}</li>
                    ))}
                  </ul>
                </div>
              )}

              {report.improvements_made.length > 0 && (
                <div>
                  <p className="text-[10px] font-semibold text-emerald-700">Improvements made</p>
                  <ul className="list-disc pl-3.5 text-[10px] text-muted-foreground">
                    {report.improvements_made.map((s, i) => (
                      <li key={i}>{s}</li>
                    ))}
                  </ul>
                </div>
              )}

              {report.reasons.length > 0 && (
                <div>
                  <p className="text-[10px] font-semibold">Reasons for verdict</p>
                  <ul className="list-disc pl-3.5 text-[10px] text-muted-foreground">
                    {report.reasons.map((s, i) => (
                      <li key={i}>{s}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="flex flex-wrap gap-1.5 pt-0.5">
                <Badge variant="outline" className="text-[9px]">
                  Brief {report.matched.brief ? "✓" : "✗"}
                </Badge>
                <Badge variant="outline" className="text-[9px]">
                  Audience {report.matched.audience ? "✓" : "✗"}
                </Badge>
                <Badge variant="outline" className="text-[9px]">
                  Platform {report.matched.platform ? "✓" : "✗"}
                </Badge>
                <Badge variant="outline" className="text-[9px]">
                  {report.attempts} attempt{report.attempts === 1 ? "" : "s"}
                </Badge>
              </div>
            </>
          ) : (
            <p className="text-[10px] text-muted-foreground">
              No Director report available for this asset.
            </p>
          )}
          <p className="text-[9px] text-muted-foreground">
            Pass threshold: {DIRECTOR_PASS_THRESHOLD}/100. You remain the final approver before
            publishing.
          </p>
        </CollapsibleContent>
      </div>
    </Collapsible>
  );
}
