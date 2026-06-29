import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import {
  Loader2,
  Sparkles,
  Trash2,
  TrendingUp,
  Target,
  ArrowRight,
  PenLine,
  RefreshCw,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { runTrendResearch } from "@/lib/studio/research.functions";
import type { LeadRecommendation } from "@/lib/studio/research.functions";
import { StudioPageHeader } from "@/components/studio/StudioPageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";

export const Route = createFileRoute("/studio/research")({
  component: TrendResearchPage,
});

interface ReportRow {
  id: string;
  title: string;
  source: string;
  status: string;
  recommendations: LeadRecommendation[];
  created_at: string;
}

const oppVariant = (o: string) =>
  o === "High" ? "default" : o === "Medium" ? "secondary" : "outline";

function TrendResearchPage() {
  const run = useServerFn(runTrendResearch);
  const [focus, setFocus] = useState("");
  const [running, setRunning] = useState(false);
  const [reports, setReports] = useState<ReportRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeId, setActiveId] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("studio_trend_reports")
      .select("id, title, source, status, recommendations, created_at")
      .order("created_at", { ascending: false });
    if (error) toast.error(error.message);
    const rows = (data ?? []).map((r) => ({
      ...r,
      recommendations: (Array.isArray(r.recommendations)
        ? r.recommendations
        : []) as unknown as LeadRecommendation[],
    })) as ReportRow[];
    setReports(rows);
    setActiveId((prev) => prev ?? rows[0]?.id ?? null);
    setLoading(false);
  };

  useEffect(() => {
    void load();
  }, []);

  const onRun = async () => {
    if (focus.trim().length < 2) {
      toast.error("Add a short focus first.");
      return;
    }
    setRunning(true);
    try {
      const report = await run({ data: { focus: focus.trim() } });
      toast.success(`${report.recommendations.length} lead ideas generated`);
      setFocus("");
      await load();
      setActiveId(report.id);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setRunning(false);
    }
  };

  const onDelete = async (id: string) => {
    const { error } = await supabase.from("studio_trend_reports").delete().eq("id", id);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Report deleted");
    if (activeId === id) setActiveId(null);
    await load();
  };

  const active = reports.find((r) => r.id === activeId) ?? null;

  return (
    <div className="space-y-6">
      <StudioPageHeader
        title="Trend Research"
        description="India-first research that produces ranked lead-opportunity recommendations — grounded in your Knowledge Base. Runs only when you click, and results are saved so you never pay to re-run."
      />

      {/* Run panel */}
      <Card className="p-4 sm:p-5">
        <Label htmlFor="focus" className="text-sm font-medium">
          What should we find lead opportunities for?
        </Label>
        <div className="mt-2 flex flex-col gap-2 sm:flex-row">
          <Input
            id="focus"
            value={focus}
            onChange={(e) => setFocus(e.target.value)}
            placeholder="e.g. MSME working capital for Hyderabad traders this quarter"
            onKeyDown={(e) => {
              if (e.key === "Enter" && !running) void onRun();
            }}
            disabled={running}
          />
          <Button onClick={() => void onRun()} disabled={running} className="shrink-0">
            {running ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <Sparkles className="mr-2 h-4 w-4" />
            )}
            {running ? "Researching…" : "Run research"}
          </Button>
        </div>
        <p className="mt-2 text-xs text-muted-foreground">
          Uses a low-cost model and your Knowledge Base. Add services, brand voice and destination
          URLs there for sharper, on-brand ideas.
        </p>
      </Card>

      {loading ? (
        <div className="flex items-center justify-center py-16">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : reports.length === 0 ? (
        <Card className="flex flex-col items-center justify-center gap-2 py-16 text-center">
          <TrendingUp className="h-8 w-8 text-muted-foreground" />
          <p className="text-sm font-medium">No research yet</p>
          <p className="max-w-sm text-sm text-muted-foreground">
            Run your first research above to get ranked, ready-to-use lead-opportunity ideas.
          </p>
        </Card>
      ) : (
        <div className="grid gap-4 lg:grid-cols-[280px_1fr]">
          {/* Report list */}
          <div className="space-y-2">
            <div className="flex items-center justify-between px-1">
              <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Saved research
              </span>
              <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => void load()}>
                <RefreshCw className="h-3.5 w-3.5" />
              </Button>
            </div>
            {reports.map((r) => (
              <button
                key={r.id}
                onClick={() => setActiveId(r.id)}
                className={`w-full rounded-lg border p-3 text-left transition-colors ${
                  r.id === activeId
                    ? "border-primary bg-primary/5"
                    : "border-border hover:bg-muted/50"
                }`}
              >
                <div className="line-clamp-2 text-sm font-medium">{r.title}</div>
                <div className="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
                  <span>{new Date(r.created_at).toLocaleDateString()}</span>
                  <span>·</span>
                  <span>{r.recommendations.length} ideas</span>
                </div>
              </button>
            ))}
          </div>

          {/* Active report */}
          <div className="space-y-3">
            {active ? (
              <>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="text-base font-semibold">{active.title}</h2>
                    <p className="text-xs text-muted-foreground">
                      {new Date(active.created_at).toLocaleString()}
                    </p>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-destructive hover:text-destructive"
                    onClick={() => void onDelete(active.id)}
                  >
                    <Trash2 className="mr-1.5 h-4 w-4" />
                    Delete
                  </Button>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  {active.recommendations.map((rec, i) => (
                    <Card key={i} className="flex flex-col gap-2 p-4">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-sm font-semibold leading-snug">{rec.title}</h3>
                        <Badge variant={oppVariant(rec.estimated_lead_opportunity)} className="shrink-0">
                          {rec.estimated_lead_opportunity}
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground">{rec.rationale}</p>

                      <div className="flex flex-wrap gap-1.5">
                        <Badge variant="outline">{rec.platform}</Badge>
                        <Badge variant="outline">{rec.format}</Badge>
                        <Badge variant="outline">{rec.language}</Badge>
                      </div>

                      {rec.hook && (
                        <p className="rounded-md bg-muted/60 p-2 text-xs italic">“{rec.hook}”</p>
                      )}

                      <div className="mt-auto space-y-1.5 border-t border-border pt-2">
                        <div className="flex items-center gap-1.5 text-xs">
                          <Target className="h-3.5 w-3.5 text-muted-foreground" />
                          <span className="text-muted-foreground">{rec.opportunity_reason}</span>
                        </div>
                        <div className="flex items-center gap-1.5 text-xs font-medium">
                          <ArrowRight className="h-3.5 w-3.5 text-primary" />
                          <span>{rec.suggested_cta}</span>
                        </div>
                        {rec.destination_url && (
                          <div className="truncate text-xs text-primary">{rec.destination_url}</div>
                        )}
                        <Link
                          to="/studio/content"
                          search={{
                            topic: rec.title,
                            cta: rec.suggested_cta,
                            destination_url: rec.destination_url,
                            trend_report_id: active.id,
                          }}
                          className="inline-flex items-center gap-1 pt-0.5 text-xs font-medium text-primary hover:underline"
                        >
                          <PenLine className="h-3.5 w-3.5" />
                          Generate content
                        </Link>
                      </div>
                    </Card>
                  ))}
                </div>
              </>
            ) : (
              <Card className="flex items-center justify-center py-16 text-sm text-muted-foreground">
                Select a report to view its recommendations.
              </Card>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
