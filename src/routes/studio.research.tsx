import { useEffect, useMemo, useRef, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import {
  Loader2,
  Sparkles,
  Trash2,
  TrendingUp,
  Target,
  ArrowRight,
  RefreshCw,
  Star,
  Rocket,
  Zap,
  ChevronRight,
  ChevronDown,
  Archive,
  PenLine,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { runTrendResearch } from "@/lib/studio/research.functions";
import type {
  LeadRecommendation,
  StructuredResearchReport,
  ResearchParams,
} from "@/lib/studio/research.functions";
import { getContentMemory, type ContentMemory } from "@/lib/studio/memory.functions";
import { StudioPageHeader } from "@/components/studio/StudioPageHeader";
import { StudioNextStep } from "@/components/studio/StudioNextStep";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { cn } from "@/lib/utils";
import {
  ASSET_CATEGORIES,
  groupAssets,
  type AssetCategory,
  type StudioAsset,
} from "@/lib/studio/assets";

export const Route = createFileRoute("/studio/research")({
  validateSearch: (search: Record<string, unknown>) => ({
    city: typeof search.city === "string" ? search.city : undefined,
    loanProduct: typeof search.loanProduct === "string" ? search.loanProduct : undefined,
    offer: typeof search.offer === "string" ? search.offer : undefined,
    customTopic: typeof search.customTopic === "string" ? search.customTopic : undefined,
  }),
  component: TrendResearchPage,
});

interface ReportRow {
  id: string;
  title: string;
  status: string;
  is_favorite: boolean;
  recommendations: LeadRecommendation[];
  report: StructuredResearchReport;
  params: ResearchParams;
  created_at: string;
}

// The asset categories that map to research selections.
// "audience" is a separate library category used by the Marketing Director,
// not by Research, so it is excluded here.
type ResearchCat = Exclude<AssetCategory, "audience">;

const SELECT_CATS: ResearchCat[] = [
  "loan",
  "industry",
  "city",
  "language",
  "offer",
  "campaign_type",
];

const CAT_TO_PARAM: Record<ResearchCat, keyof ResearchParams> = {
  loan: "loans",
  industry: "industries",
  city: "cities",
  language: "languages",
  offer: "offers",
  campaign_type: "campaignTypes",
};

const emptySelection = (): Record<ResearchCat, string[]> => ({
  loan: [],
  industry: [],
  city: [],
  language: [],
  offer: [],
  campaign_type: [],
});

const oppVariant = (o: string) =>
  o === "High" ? "default" : o === "Medium" ? "secondary" : "outline";

function selectionToParams(
  sel: Record<ResearchCat, string[]>,
  customTopic: string,
  depth: ResearchParams["depth"],
): ResearchParams {
  return {
    loans: sel.loan,
    industries: sel.industry,
    cities: sel.city,
    languages: sel.language,
    offers: sel.offer,
    campaignTypes: sel.campaign_type,
    customTopic,
    depth,
  };
}

function paramsToSelection(p: ResearchParams): Record<ResearchCat, string[]> {
  return {
    loan: p.loans ?? [],
    industry: p.industries ?? [],
    city: p.cities ?? [],
    language: p.languages ?? [],
    offer: p.offers ?? [],
    campaign_type: p.campaignTypes ?? [],
  };
}

function TrendResearchPage() {
  const navigate = useNavigate();
  const search = Route.useSearch();
  const run = useServerFn(runTrendResearch);
  const loadMemory = useServerFn(getContentMemory);

  // Content memory (archive) — collapsed by default; only read when expanded.
  const [memory, setMemory] = useState<ContentMemory | null>(null);
  const [memoryOpen, setMemoryOpen] = useState(false);
  const [memoryLoading, setMemoryLoading] = useState(false);

  const [assets, setAssets] = useState<StudioAsset[]>([]);
  const [selection, setSelection] = useState<Record<ResearchCat, string[]>>(
    emptySelection(),
  );
  const [customTopic, setCustomTopic] = useState("");
  const [depth, setDepth] = useState<ResearchParams["depth"]>("standard");

  const [running, setRunning] = useState(false);
  const [reports, setReports] = useState<ReportRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [favOnly, setFavOnly] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(null);

  const grouped = useMemo(() => groupAssets(assets), [assets]);

  const loadAssets = async () => {
    const { data } = await supabase
      .from("studio_assets_library")
      .select("id, category, name, emoji, description, meta, sort_order, is_active, is_favorite")
      .eq("is_active", true);
    setAssets((data as StudioAsset[]) ?? []);
  };

  const load = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("studio_trend_reports")
      .select("id, title, status, is_favorite, recommendations, report, params, created_at")
      .order("created_at", { ascending: false });
    if (error) toast.error(error.message);
    const rows = (data ?? []).map((r) => ({
      id: r.id,
      title: r.title,
      status: r.status,
      is_favorite: r.is_favorite,
      recommendations: (Array.isArray(r.recommendations)
        ? r.recommendations
        : []) as unknown as LeadRecommendation[],
      report: (r.report ?? {}) as unknown as StructuredResearchReport,
      params: (r.params ?? {}) as unknown as ResearchParams,
      created_at: r.created_at,
    })) as ReportRow[];
    setReports(rows);
    setActiveId((prev) => prev ?? rows[0]?.id ?? null);
    setLoading(false);
  };

  useEffect(() => {
    void loadAssets();
    void load();
  }, []);

  // Lazily fetch the memory archive the first time the panel is expanded.
  const toggleMemory = (open: boolean) => {
    setMemoryOpen(open);
    if (open && !memory && !memoryLoading) {
      setMemoryLoading(true);
      loadMemory({ data: { days: 60 } })
        .then((m) => setMemory(m))
        .catch((e) => toast.error(e instanceof Error ? e.message : "Could not load memory"))
        .finally(() => setMemoryLoading(false));
    }
  };

  // Pre-fill the builder from Marketing Director handoff search params — once,
  // after assets have loaded so names can be matched against the asset library.
  // Mirrors onLoadIntoBuilder: it only pre-fills; it never auto-runs research.
  const prefilledRef = useRef(false);
  useEffect(() => {
    if (prefilledRef.current) return;
    if (assets.length === 0) return;
    const { city, loanProduct, offer, customTopic: ct } = search;
    if (!city && !loanProduct && !offer && !ct) return;
    prefilledRef.current = true;

    const nameIn = (cat: ResearchCat, name?: string) =>
      name && (grouped[cat] ?? []).some((a) => a.name === name) ? name : undefined;

    setSelection((s) => {
      const next = { ...s };
      const cityMatch = nameIn("city", city);
      const loanMatch = nameIn("loan", loanProduct);
      const offerMatch = nameIn("offer", offer);
      if (cityMatch) next.city = [cityMatch];
      if (loanMatch) next.loan = [loanMatch];
      if (offerMatch) next.offer = [offerMatch];
      return next;
    });
    if (ct) setCustomTopic(ct);
  }, [assets, grouped, search]);


  const toggle = (cat: ResearchCat, name: string) =>
    setSelection((s) => {
      const has = s[cat].includes(name);
      return { ...s, [cat]: has ? s[cat].filter((n) => n !== name) : [...s[cat], name] };
    });

  const clearSelection = () => {
    setSelection(emptySelection());
    setCustomTopic("");
  };

  const totalSelected =
    Object.values(selection).reduce((n, arr) => n + arr.length, 0) +
    (customTopic.trim() ? 1 : 0);

  const runWith = async (params: ResearchParams) => {
    setRunning(true);
    try {
      const report = await run({ data: params });
      toast.success("Research report ready");
      await load();
      setActiveId(report.id);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setRunning(false);
    }
  };

  const onRun = () => {
    if (totalSelected === 0) {
      toast.error("Pick at least one asset or add a custom topic.");
      return;
    }
    void runWith(selectionToParams(selection, customTopic.trim(), depth));
  };

  // One-click templates built from favorite (or first) loan assets.
  const loanTemplates = useMemo(() => {
    const loans = (grouped.loan ?? []).slice(0, 6);
    const defaultCity = (grouped.city ?? [])[0]?.name;
    return loans.map((loan) => ({
      key: loan.id,
      label: `${loan.emoji ?? ""} ${loan.name}`.trim(),
      params: {
        loans: [loan.name],
        industries: [],
        cities: defaultCity ? [defaultCity] : [],
        languages: ["English", "Telugu"],
        offers: [],
        campaignTypes: ["Lead Generation"],
        customTopic: "",
        depth: "standard" as const,
      } satisfies ResearchParams,
    }));
  }, [grouped]);

  const onRerun = (r: ReportRow) => void runWith(r.params);

  const onToggleFav = async (r: ReportRow) => {
    setReports((prev) =>
      prev.map((x) => (x.id === r.id ? { ...x, is_favorite: !x.is_favorite } : x)),
    );
    const { error } = await supabase
      .from("studio_trend_reports")
      .update({ is_favorite: !r.is_favorite })
      .eq("id", r.id);
    if (error) {
      toast.error(error.message);
      void load();
    }
  };

  const onLoadIntoBuilder = (r: ReportRow) => {
    setSelection(paramsToSelection(r.params));
    setCustomTopic(r.params.customTopic ?? "");
    setDepth(r.params.depth ?? "standard");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const onDelete = async (id: string) => {
    if (!confirm("Delete this research report?")) return;
    const { error } = await supabase.from("studio_trend_reports").delete().eq("id", id);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Report deleted");
    if (activeId === id) setActiveId(null);
    await load();
  };

  // Build the Content Studio handoff search params for a report — mirrors the
  // "Generate Campaign" button so the footer quick-links carry the same data.
  const buildCampaignSearch = (r: ReportRow, rec?: LeadRecommendation) => {
    const rep = r.report ?? ({} as StructuredResearchReport);
    const lead = rec ?? r.recommendations[0];
    const p = r.params ?? ({} as ResearchParams);

    const cta = (lead?.suggested_cta ?? rep.cta_recommendations?.[0] ?? "").slice(0, 160);
    const loanType = (p.loans ?? []).slice(0, 2).join(", ");
    const location = (p.cities ?? []).slice(0, 2).join(", ");
    const language = (p.languages ?? []).join(", ");
    const audience = (rep.target_audience ?? []).slice(0, 2).join("; ");
    // Key message = first sentence of the summary, kept short.
    const keyMessage = (rep.summary ?? "").split(/(?<=[.!?])\s/)[0]?.slice(0, 160) ?? "";
    const seoKeywords = (rep.seo_keywords ?? []).slice(0, 5).join(", ");

    // Build a concise, labeled campaign brief — essentials only.
    // The full research report stays in the Research Library (trend_report_id).
    const lines: string[] = [
      `Objective: ${rec?.title ?? r.title}`,
      loanType ? `Loan type: ${loanType}` : "",
      location ? `Location: ${location}` : "",
      audience ? `Audience: ${audience}` : "",
      keyMessage ? `Key message: ${keyMessage}` : "",
      "Tone: Advisory-first, trustworthy, plain-spoken",
      seoKeywords ? `SEO keywords: ${seoKeywords}` : "",
      language ? `Language: ${language}` : "",
      cta ? `CTA: ${cta}` : "",
    ].filter(Boolean);

    // Hard cap at the 800-char form validation limit (with safety margin).
    let notes = lines.join("\n");
    if (notes.length > 800) notes = notes.slice(0, 797).trimEnd() + "…";

    return {
      topic: rec?.title ?? r.title,
      cta: cta || undefined,
      destination_url: lead?.destination_url,
      notes: notes || undefined,
      trend_report_id: r.id,
    };
  };

  const generateCampaign = (r: ReportRow, rec?: LeadRecommendation) => {
    void navigate({
      to: "/studio/content",
      search: buildCampaignSearch(r, rec),
    });
  };


  const active = reports.find((r) => r.id === activeId) ?? null;
  const visibleReports = favOnly ? reports.filter((r) => r.is_favorite) : reports;

  return (
    <div className="space-y-6">
      <StudioPageHeader
        title="Trend Research"
        description="Pick from your Business Assets — no typing required — and get one combined, structured research report built for lead generation. Every report is saved, favoritable and re-runnable, and flows straight into the Campaign builder."
      />

      {/* Recent memory — hidden by default, internal reference only. */}
      <Collapsible
        open={memoryOpen}
        onOpenChange={toggleMemory}
        className="rounded-md border border-border bg-background"
      >
        <CollapsibleTrigger className="flex w-full items-center gap-2 p-3 text-left">
          {memoryOpen ? (
            <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" />
          ) : (
            <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
          )}
          <Archive className="h-4 w-4 shrink-0 text-muted-foreground" />
          <div>
            <p className="text-sm font-medium">Recent memory (for reference only)</p>
            <p className="text-[11px] text-muted-foreground">
              What we've already made in the last ~60 days — the generator checks this
              automatically to avoid repeating itself.
            </p>
          </div>
        </CollapsibleTrigger>
        <CollapsibleContent>
          <div className="space-y-3 border-t border-border p-3">
            {memoryLoading && (
              <p className="flex items-center gap-2 text-xs text-muted-foreground">
                <Loader2 className="h-3.5 w-3.5 animate-spin" /> Loading memory…
              </p>
            )}
            {!memoryLoading && memory && (
              <>
                {(
                  [
                    ["Topics / titles", memory.topics],
                    ["Concepts used", memory.concepts],
                    ["Headlines used", memory.headlines],
                    ["Trend reports", memory.trends],
                  ] as const
                ).map(([label, items]) => (
                  <div key={label}>
                    <p className="mb-1 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                      {label} ({items.length})
                    </p>
                    {items.length ? (
                      <div className="flex flex-wrap gap-1.5">
                        {items.slice(0, 30).map((it, i) => (
                          <Badge key={`${label}-${i}`} variant="secondary" className="text-[11px] font-normal">
                            {it}
                          </Badge>
                        ))}
                      </div>
                    ) : (
                      <p className="text-[11px] text-muted-foreground">Nothing recorded yet.</p>
                    )}
                  </div>
                ))}
              </>
            )}
          </div>
        </CollapsibleContent>
      </Collapsible>


      {/* One-click templates */}
      {loanTemplates.length > 0 && (
        <Card className="p-4 sm:p-5">
          <div className="mb-2 flex items-center gap-2">
            <Zap className="h-4 w-4 text-[var(--gold)]" />
            <Label className="text-sm font-medium">One-click research</Label>
            <span className="text-xs text-muted-foreground">
              Instant report for a loan in {(grouped.city ?? [])[0]?.name ?? "your city"} (EN + Telugu)
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {loanTemplates.map((t) => (
              <Button
                key={t.key}
                variant="outline"
                size="sm"
                disabled={running}
                onClick={() => void runWith(t.params)}
              >
                {t.label}
              </Button>
            ))}
          </div>
        </Card>
      )}

      {/* Custom builder */}
      <Card className="p-4 sm:p-5">
        <div className="mb-3 flex items-center justify-between">
          <Label className="text-sm font-medium">Build a custom research</Label>
          {totalSelected > 0 && (
            <Button variant="ghost" size="sm" onClick={clearSelection} disabled={running}>
              Clear
            </Button>
          )}
        </div>

        <div className="space-y-3">
          {SELECT_CATS.map((cat) => {
            const meta = ASSET_CATEGORIES.find((c) => c.value === cat)!;
            const items = grouped[cat] ?? [];
            if (items.length === 0) return null;
            return (
              <div key={cat}>
                <div className="mb-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  {meta.label}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {items.map((a) => {
                    const selected = selection[cat].includes(a.name);
                    return (
                      <button
                        key={a.id}
                        type="button"
                        disabled={running}
                        onClick={() => toggle(cat, a.name)}
                        className={cn(
                          "rounded-full border px-3 py-1 text-sm transition-colors",
                          selected
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-border bg-background hover:bg-muted",
                        )}
                      >
                        {a.emoji ? `${a.emoji} ` : ""}
                        {a.name}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}

          <div className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
            <div>
              <Label htmlFor="custom" className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Custom focus (optional)
              </Label>
              <Input
                id="custom"
                className="mt-1.5"
                value={customTopic}
                onChange={(e) => setCustomTopic(e.target.value)}
                placeholder="e.g. festival-season working capital for retailers"
                disabled={running}
              />
            </div>
            <div className="flex items-center gap-2">
              <div className="inline-flex rounded-lg border border-border p-0.5">
                {(["quick", "standard", "deep"] as const).map((d) => (
                  <button
                    key={d}
                    type="button"
                    disabled={running}
                    onClick={() => setDepth(d)}
                    className={cn(
                      "rounded-md px-2.5 py-1 text-xs capitalize transition-colors",
                      depth === d
                        ? "bg-primary text-primary-foreground"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {d}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="mt-4 flex items-center justify-between gap-3">
          <p className="text-xs text-muted-foreground">
            {totalSelected > 0
              ? `${totalSelected} selected · one combined report (one AI call).`
              : "Select assets above to combine them into one report."}
          </p>
          <Button onClick={onRun} disabled={running || totalSelected === 0}>
            {running ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <Sparkles className="mr-2 h-4 w-4" />
            )}
            {running ? "Researching…" : "Run research"}
          </Button>
        </div>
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
            Use a one-click template or build a custom selection to generate your first
            structured report.
          </p>
        </Card>
      ) : (
        <div className="grid gap-4 lg:grid-cols-[300px_1fr]">
          {/* Research library */}
          <div className="space-y-2">
            <div className="flex items-center justify-between px-1">
              <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Research library
              </span>
              <div className="flex items-center gap-1">
                <Button
                  variant={favOnly ? "secondary" : "ghost"}
                  size="icon"
                  className="h-7 w-7"
                  onClick={() => setFavOnly((v) => !v)}
                  title="Show favorites only"
                >
                  <Star className={cn("h-3.5 w-3.5", favOnly && "fill-[var(--gold)] text-[var(--gold)]")} />
                </Button>
                <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => void load()}>
                  <RefreshCw className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
            {visibleReports.map((r) => (
              <div
                key={r.id}
                className={cn(
                  "rounded-lg border p-3 transition-colors",
                  r.id === activeId ? "border-primary bg-primary/5" : "border-border hover:bg-muted/50",
                )}
              >
                <button onClick={() => setActiveId(r.id)} className="block w-full text-left">
                  <div className="line-clamp-2 text-sm font-medium">{r.title}</div>
                  <div className="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
                    <span>{new Date(r.created_at).toLocaleDateString()}</span>
                    {typeof r.report?.opportunity_score === "number" && (
                      <>
                        <span>·</span>
                        <span>Score {r.report.opportunity_score}</span>
                      </>
                    )}
                  </div>
                </button>
                <div className="mt-2 flex items-center gap-1">
                  <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => onToggleFav(r)} title="Favorite">
                    <Star className={cn("h-3.5 w-3.5", r.is_favorite && "fill-[var(--gold)] text-[var(--gold)]")} />
                  </Button>
                  <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => onRerun(r)} disabled={running} title="Re-run">
                    <RefreshCw className="h-3.5 w-3.5" />
                  </Button>
                  <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => onLoadIntoBuilder(r)} title="Load into builder">
                    <PenLine className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 text-destructive hover:text-destructive"
                    onClick={() => void onDelete(r.id)}
                    title="Delete"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            ))}
          </div>

          {/* Active report */}
          <div className="space-y-4">
            {active ? (
              <ReportView
                row={active}
                onGenerateCampaign={(rec) => generateCampaign(active, rec)}
              />
            ) : (
              <Card className="flex items-center justify-center py-16 text-sm text-muted-foreground">
                Select a report to view it.
              </Card>
            )}
          </div>
        </div>
      )}
      <StudioNextStep
        steps={[
          {
            to: "/studio/content",
            label: "Content Studio",
            hint: "Turn a recommendation into channel-ready content",
            // Carry the selected report's campaign data so the footer link
            // hands off the same params as the "Generate Campaign" button.
            search: active ? buildCampaignSearch(active) : undefined,
          },
          {
            to: "/studio/creative",
            label: "Creative Studio",
            hint: "Design on-brand visuals for the campaign",
            search: active ? buildCampaignSearch(active) : undefined,
          },
        ]}
      />

    </div>
  );
}

function ListSection({ title, items }: { title: string; items?: string[] }) {
  if (!items || items.length === 0) return null;
  return (
    <Card className="p-4">
      <h3 className="mb-2 text-sm font-semibold">{title}</h3>
      <ul className="space-y-1.5">
        {items.map((it, i) => (
          <li key={i} className="flex gap-2 text-sm text-muted-foreground">
            <ChevronRight className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
            <span>{it}</span>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function ChipSection({ title, items }: { title: string; items?: string[] }) {
  if (!items || items.length === 0) return null;
  return (
    <Card className="p-4">
      <h3 className="mb-2 text-sm font-semibold">{title}</h3>
      <div className="flex flex-wrap gap-1.5">
        {items.map((it, i) => (
          <Badge key={i} variant="secondary" className="font-normal">
            {it}
          </Badge>
        ))}
      </div>
    </Card>
  );
}

function ReportView({
  row,
  onGenerateCampaign,
}: {
  row: ReportRow;
  onGenerateCampaign: (rec?: LeadRecommendation) => void;
}) {
  const r = row.report ?? ({} as StructuredResearchReport);
  const score = r.opportunity_score ?? 0;
  const scoreColor =
    r.opportunity_label === "High"
      ? "text-emerald-600"
      : r.opportunity_label === "Low"
        ? "text-muted-foreground"
        : "text-amber-600";

  return (
    <>
      {/* Header + opportunity score */}
      <Card className="p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <h2 className="text-base font-semibold">{row.title}</h2>
            <p className="text-xs text-muted-foreground">
              {new Date(row.created_at).toLocaleString()}
            </p>
            {r.summary && <p className="mt-2 max-w-2xl text-sm text-muted-foreground">{r.summary}</p>}
          </div>
          <div className="flex flex-col items-center rounded-xl border border-border px-4 py-2">
            <span className="text-[10px] uppercase tracking-wide text-muted-foreground">
              Opportunity
            </span>
            <span className={cn("text-2xl font-bold leading-none", scoreColor)}>{score}</span>
            <Badge variant={oppVariant(r.opportunity_label)} className="mt-1">
              {r.opportunity_label ?? "—"}
            </Badge>
          </div>
        </div>

        {r.next_action && (
          <div className="mt-4 flex flex-col gap-3 rounded-lg bg-primary/5 p-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-2 text-sm">
              <Target className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
              <span><span className="font-medium">Next action:</span> {r.next_action}</span>
            </div>
            <Button className="shrink-0" onClick={() => onGenerateCampaign()}>
              <Rocket className="mr-2 h-4 w-4" />
              Generate Campaign
            </Button>
          </div>
        )}
      </Card>

      {/* Content ideas (lead opportunities) */}
      {row.recommendations.length > 0 && (
        <div>
          <h3 className="mb-2 px-1 text-sm font-semibold">Content ideas</h3>
          <div className="grid gap-3 sm:grid-cols-2">
            {row.recommendations.map((rec, i) => (
              <Card key={i} className="flex flex-col gap-2 p-4">
                <div className="flex items-start justify-between gap-2">
                  <h4 className="text-sm font-semibold leading-snug">{rec.title}</h4>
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
                  {rec.suggested_cta && (
                    <div className="flex items-center gap-1.5 text-xs font-medium">
                      <ArrowRight className="h-3.5 w-3.5 text-primary" />
                      <span>{rec.suggested_cta}</span>
                    </div>
                  )}
                  {rec.destination_url && (
                    <div className="truncate text-xs text-primary">{rec.destination_url}</div>
                  )}
                  <Button
                    variant="outline"
                    size="sm"
                    className="mt-1 w-full"
                    onClick={() => onGenerateCampaign(rec)}
                  >
                    <PenLine className="mr-1.5 h-3.5 w-3.5" />
                    Generate Campaign
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* Structured sections */}
      <div className="grid gap-3 md:grid-cols-2">
        <ListSection title="Market insights" items={r.market_insights} />
        <ListSection title="Target audience" items={r.target_audience} />
        <ListSection title="Search trends" items={r.search_trends} />
        <ChipSection title="SEO keywords" items={r.seo_keywords} />
        <ListSection title="Social media angles" items={r.social_media_angles} />
        <ListSection title="Telugu content ideas" items={r.telugu_content_ideas} />
        <ListSection title="Short video ideas" items={r.short_video_ideas} />
        <ListSection title="Lead magnet ideas" items={r.lead_magnet_ideas} />
        <ChipSection title="CTA recommendations" items={r.cta_recommendations} />
        <ListSection title="Competitor observations" items={r.competitor_observations} />
        <ListSection title="Banking & regulatory updates" items={r.banking_regulatory_updates} />
        <ListSection title="Seasonal opportunities" items={r.seasonal_opportunities} />
        <ListSection title="Risks & compliance notes" items={r.risks_compliance_notes} />
        <ListSection title="AI recommendations" items={r.ai_recommendations} />
      </div>

      {/* Campaign calendar */}
      {r.campaign_calendar && r.campaign_calendar.length > 0 && (
        <Card className="p-4">
          <h3 className="mb-3 text-sm font-semibold">Suggested campaign calendar</h3>
          <div className="space-y-2">
            {r.campaign_calendar.map((c, i) => (
              <div
                key={i}
                className="flex flex-col gap-1 rounded-lg border border-border p-3 sm:flex-row sm:items-center sm:gap-3"
              >
                <Badge variant="outline" className="w-fit shrink-0">{c.when || `Step ${i + 1}`}</Badge>
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-medium">{c.theme}</div>
                  <div className="text-xs text-muted-foreground">{c.action}</div>
                </div>
                {c.channel && <Badge variant="secondary" className="w-fit shrink-0">{c.channel}</Badge>}
              </div>
            ))}
          </div>
        </Card>
      )}
    </>
  );
}
