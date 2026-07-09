import { useEffect, useMemo, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import {
  Loader2,
  Sparkles,
  Target,
  Megaphone,
  Landmark,
  MousePointerClick,
  MessageCircle,
  CalendarDays,
  Users,
  ArrowRight,
  ChevronRight,
  Trash2,
  Activity,
  ClipboardList,
  Search,
  PenLine,
  type LucideIcon,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import {
  generateDirectorBrief,
  updateCampaignStages,
} from "@/lib/studio/director.functions";
import {
  DIRECTOR_OBJECTIVES,
  OBJECTIVE_LABEL,
  CAMPAIGN_PRIORITIES,
  CHANNEL_APPROACHES,
  emptyInputs,
  emptyStages,
  computeHealth,
  healthLabel,
  STAGE_ORDER,
  STAGE_LABEL,
  HEALTH_COMPONENT_LABEL,
  priorityVariant,
  stageDotClass,
  stageReached,
  type Campaign,
  type CampaignInputs,
  type CampaignPriority,
  type StrategyBrief,
  type HealthScore,
  type CampaignStages,
  type StageState,
} from "@/lib/studio/director";
import { groupAssets, type StudioAsset } from "@/lib/studio/assets";
import { StudioPageHeader } from "@/components/studio/StudioPageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/studio/director")({
  component: MarketingDirectorPage,
});

const OBJ_ICONS: Record<string, LucideIcon> = {
  Target,
  Megaphone,
  Landmark,
  MousePointerClick,
  MessageCircle,
  CalendarDays,
  Sparkles,
  Users,
};

const healthColor = (overall: number) =>
  overall >= 85
    ? "text-emerald-600"
    : overall >= 70
      ? "text-blue-600"
      : overall >= 50
        ? "text-[var(--gold)]"
        : "text-destructive";

interface CampaignRow extends Campaign {}

function MarketingDirectorPage() {
  const navigate = useNavigate();
  const generate = useServerFn(generateDirectorBrief);
  const setStages = useServerFn(updateCampaignStages);

  const [assets, setAssets] = useState<StudioAsset[]>([]);
  const [campaigns, setCampaigns] = useState<CampaignRow[]>([]);
  const [loading, setLoading] = useState(true);

  // Builder state
  const [objective, setObjective] = useState<string>("");
  const [priority, setPriority] = useState<CampaignPriority>("Medium");
  const [inputs, setInputs] = useState<CampaignInputs>(emptyInputs());
  const [running, setRunning] = useState(false);

  // Active campaign (brief view)
  const [activeId, setActiveId] = useState<string | null>(null);

  const grouped = useMemo(() => groupAssets(assets), [assets]);
  const active = campaigns.find((c) => c.id === activeId) ?? null;

  const loadAssets = async () => {
    const { data } = await supabase
      .from("studio_assets_library")
      .select("id, category, name, emoji, description, meta, sort_order, is_active, is_favorite")
      .eq("is_active", true);
    setAssets((data as StudioAsset[]) ?? []);
  };

  const loadCampaigns = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("studio_campaigns")
      .select(
        "id, name, objective, priority, inputs, brief, stages, health, recommendation, status, trend_report_id, created_at",
      )
      .order("created_at", { ascending: false });
    if (error) toast.error(error.message);
    const rows = (data ?? []).map((r) => ({
      id: r.id,
      name: r.name,
      objective: r.objective,
      priority: (r.priority ?? "Medium") as CampaignPriority,
      inputs: (r.inputs ?? emptyInputs()) as unknown as CampaignInputs,
      brief: (r.brief ?? null) as unknown as StrategyBrief | null,
      stages: { ...emptyStages(), ...((r.stages ?? {}) as object) } as CampaignStages,
      health: (r.health ?? null) as unknown as HealthScore | null,
      recommendation: r.recommendation,
      status: r.status,
      trend_report_id: r.trend_report_id,
      created_at: r.created_at,
    })) as CampaignRow[];
    setCampaigns(rows);
    setLoading(false);
  };

  useEffect(() => {
    void loadAssets();
    void loadCampaigns();
  }, []);

  const onGenerate = async () => {
    if (!objective) {
      toast.error("Pick a business objective first.");
      return;
    }
    setRunning(true);
    try {
      const result = await generate({ data: { objective, priority, inputs } });
      toast.success("Strategy brief ready.");
      await loadCampaigns();
      setActiveId(result.id);
      // reset builder
      setObjective("");
      setPriority("Medium");
      setInputs(emptyInputs());
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setRunning(false);
    }
  };

  const onStage = async (
    campaignId: string,
    stage: keyof CampaignStages,
    state: StageState,
  ) => {
    try {
      await setStages({ data: { id: campaignId, stages: { [stage]: state } } });
      await loadCampaigns();
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  const onDelete = async (id: string) => {
    const { error } = await supabase.from("studio_campaigns").delete().eq("id", id);
    if (error) {
      toast.error(error.message);
      return;
    }
    if (activeId === id) setActiveId(null);
    toast.success("Campaign deleted.");
    void loadCampaigns();
  };

  const sendToResearch = async (c: CampaignRow) => {
    await onStage(c.id, "research", "in_progress");
    toast.message("Research stage opened", {
      description: "Selections pre-filled — review and run research for this campaign.",
    });
    void navigate({
      to: "/studio/research",
      search: {
        city: c.inputs.city || undefined,
        loanProduct: c.inputs.loanProduct || undefined,
        offer: c.inputs.offer || undefined,
        customTopic: c.brief?.big_idea || c.brief?.objective_restated || undefined,
      },
    });
  };

  const sendToContent = async (c: CampaignRow) => {
    await onStage(c.id, "content", "in_progress");
    void navigate({ to: "/studio/content" });
  };

  // Options from assets, by category
  const opts = (cat: "loan" | "industry" | "audience" | "city" | "offer") =>
    (grouped[cat] ?? []).map((a) => a.name);

  return (
    <div>
      <StudioPageHeader
        title="Marketing Director"
        description="Your AI strategist. Pick a business objective, answer a few questions, and the Director writes the campaign strategy, then drives Research → Content → Creative → Review → Publish — and scores the campaign's health end to end."
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        {/* ---------------- Builder ---------------- */}
        <div className="space-y-5">
          <Card className="p-5">
            <div className="mb-3 flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-secondary text-xs font-semibold">
                1
              </span>
              <h2 className="text-sm font-semibold text-foreground">
                What's the business objective?
              </h2>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {DIRECTOR_OBJECTIVES.map((o) => {
                const Icon = OBJ_ICONS[o.icon] ?? Target;
                const selected = objective === o.value;
                return (
                  <button
                    key={o.value}
                    type="button"
                    onClick={() => setObjective(o.value)}
                    className={cn(
                      "flex flex-col items-start gap-1 rounded-xl border p-3 text-left transition-colors",
                      selected
                        ? "border-[var(--gold)] bg-secondary"
                        : "border-border hover:bg-muted/50",
                    )}
                  >
                    <Icon
                      className={cn(
                        "h-4 w-4",
                        selected ? "text-[var(--gold)]" : "text-muted-foreground",
                      )}
                    />
                    <span className="text-sm font-medium leading-tight">{o.label}</span>
                    <span className="text-[11px] leading-tight text-muted-foreground">
                      {o.helper}
                    </span>
                  </button>
                );
              })}
            </div>
          </Card>

          <Card className="p-5">
            <div className="mb-3 flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-secondary text-xs font-semibold">
                2
              </span>
              <h2 className="text-sm font-semibold text-foreground">
                The Director's questions
              </h2>
            </div>

            <div className="space-y-4">
              <div>
                <Label className="text-xs">Campaign priority</Label>
                <div className="mt-1.5 flex gap-2">
                  {CAMPAIGN_PRIORITIES.map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setPriority(p)}
                      className={cn(
                        "flex-1 rounded-lg border px-3 py-1.5 text-sm font-medium transition-colors",
                        priority === p
                          ? "border-[var(--gold)] bg-secondary"
                          : "border-border hover:bg-muted/50",
                      )}
                    >
                      {p}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <AssetSelect
                  label="City / region"
                  placeholder="Any city"
                  value={inputs.city}
                  options={opts("city")}
                  onChange={(v) => setInputs((s) => ({ ...s, city: v }))}
                />
                <AssetSelect
                  label="Audience"
                  placeholder="Any audience"
                  value={inputs.audience}
                  options={opts("audience")}
                  onChange={(v) => setInputs((s) => ({ ...s, audience: v }))}
                />
                <AssetSelect
                  label="Loan / product"
                  placeholder="Any product"
                  value={inputs.loanProduct}
                  options={opts("loan")}
                  onChange={(v) => setInputs((s) => ({ ...s, loanProduct: v }))}
                />
                <AssetSelect
                  label="Offer"
                  placeholder="No offer"
                  value={inputs.offer}
                  options={opts("offer")}
                  onChange={(v) => setInputs((s) => ({ ...s, offer: v }))}
                />
              </div>

              <div>
                <Label className="text-xs">Organic or Paid?</Label>
                <div className="mt-1.5 flex gap-2">
                  {CHANNEL_APPROACHES.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setInputs((s) => ({ ...s, channel: c }))}
                      className={cn(
                        "flex-1 rounded-lg border px-3 py-1.5 text-sm font-medium transition-colors",
                        inputs.channel === c
                          ? "border-[var(--gold)] bg-secondary"
                          : "border-border hover:bg-muted/50",
                      )}
                    >
                      {c}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label className="text-xs" htmlFor="timeline">
                    Timeline
                  </Label>
                  <Input
                    id="timeline"
                    className="mt-1.5"
                    placeholder="e.g. 2 weeks"
                    value={inputs.timeline}
                    onChange={(e) =>
                      setInputs((s) => ({ ...s, timeline: e.target.value }))
                    }
                  />
                </div>
                <div>
                  <Label className="text-xs" htmlFor="budget">
                    Budget (optional)
                  </Label>
                  <Input
                    id="budget"
                    className="mt-1.5"
                    placeholder="e.g. ₹10k or organic"
                    value={inputs.budget}
                    onChange={(e) =>
                      setInputs((s) => ({ ...s, budget: e.target.value }))
                    }
                  />
                </div>
              </div>

              <div>
                <Label className="text-xs" htmlFor="notes">
                  Anything else the Director should know?
                </Label>
                <Textarea
                  id="notes"
                  className="mt-1.5"
                  rows={2}
                  placeholder="Optional context, constraints or angle ideas"
                  value={inputs.notes}
                  onChange={(e) => setInputs((s) => ({ ...s, notes: e.target.value }))}
                />
              </div>
            </div>

            <Button
              className="mt-4 w-full"
              onClick={onGenerate}
              disabled={running || !objective}
            >
              {running ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" /> Director is strategising…
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" /> Generate strategy
                </>
              )}
            </Button>
          </Card>
        </div>

        {/* ---------------- Brief / dashboard ---------------- */}
        <div className="space-y-5">
          {active ? (
            <BriefView
              campaign={active}
              onBack={() => setActiveId(null)}
              onStage={onStage}
              onResearch={() => sendToResearch(active)}
              onContent={() => sendToContent(active)}
            />
          ) : (
            <Card className="p-5">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="flex items-center gap-2 text-sm font-semibold text-foreground">
                  <Activity className="h-4 w-4 text-[var(--gold)]" /> Campaign dashboard
                </h2>
                <span className="text-xs text-muted-foreground">
                  {campaigns.length} campaign{campaigns.length === 1 ? "" : "s"}
                </span>
              </div>

              {loading ? (
                <div className="flex items-center gap-2 py-10 text-sm text-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin" /> Loading campaigns…
                </div>
              ) : campaigns.length === 0 ? (
                <div className="rounded-xl border border-dashed border-border p-8 text-center">
                  <p className="text-sm font-medium text-foreground">No campaigns yet</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Pick an objective and let the Director write your first strategy.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {campaigns.map((c) => (
                    <CampaignCard
                      key={c.id}
                      campaign={c}
                      onOpen={() => setActiveId(c.id)}
                      onDelete={() => onDelete(c.id)}
                    />
                  ))}
                </div>
              )}
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}

/* ------------------------- sub-components ------------------------- */

function AssetSelect({
  label,
  placeholder,
  value,
  options,
  onChange,
}: {
  label: string;
  placeholder: string;
  value: string;
  options: string[];
  onChange: (v: string) => void;
}) {
  const NONE = "__none__";
  return (
    <div>
      <Label className="text-xs">{label}</Label>
      <Select
        value={value || NONE}
        onValueChange={(v) => onChange(v === NONE ? "" : v)}
      >
        <SelectTrigger className="mt-1.5">
          <SelectValue placeholder={placeholder} />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={NONE}>{placeholder}</SelectItem>
          {options.map((o) => (
            <SelectItem key={o} value={o}>
              {o}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

function HealthRing({ health }: { health: HealthScore | null }) {
  const overall = health?.overall ?? 0;
  return (
    <div className="flex items-center gap-3">
      <div
        className={cn(
          "flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-full border-2",
          overall >= 85
            ? "border-emerald-500"
            : overall >= 70
              ? "border-blue-500"
              : overall >= 50
                ? "border-[var(--gold)]"
                : "border-destructive",
        )}
      >
        <span className={cn("text-lg font-bold leading-none", healthColor(overall))}>
          {overall}
        </span>
        <span className="text-[9px] text-muted-foreground">/100</span>
      </div>
      <div>
        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
          Health Score
        </p>
        <p className={cn("text-sm font-semibold", healthColor(overall))}>
          {health ? healthLabel(overall) : "—"}
        </p>
      </div>
    </div>
  );
}

function StageTrack({ stages }: { stages: CampaignStages }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {STAGE_ORDER.map((s, i) => (
        <div key={s} className="flex items-center gap-1.5">
          <span className={cn("h-2 w-2 rounded-full", stageDotClass(stages[s]))} />
          <span className="text-[11px] text-muted-foreground">{STAGE_LABEL[s]}</span>
          {i < STAGE_ORDER.length - 1 && (
            <ChevronRight className="h-3 w-3 text-muted-foreground/40" />
          )}
        </div>
      ))}
    </div>
  );
}

function CampaignCard({
  campaign,
  onOpen,
  onDelete,
}: {
  campaign: CampaignRow;
  onOpen: () => void;
  onDelete: () => void;
}) {
  return (
    <div className="rounded-xl border border-border p-4 transition-shadow hover:shadow-card">
      <div className="flex items-start justify-between gap-3">
        <button type="button" onClick={onOpen} className="min-w-0 flex-1 text-left">
          <div className="flex items-center gap-2">
            <Badge variant={priorityVariant(campaign.priority)}>
              {campaign.priority}
            </Badge>
            <span className="truncate text-sm font-semibold text-foreground">
              {campaign.name}
            </span>
          </div>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {OBJECTIVE_LABEL[campaign.objective] ?? campaign.objective}
          </p>
        </button>
        <div className="flex items-center gap-2">
          <span className={cn("text-lg font-bold", healthColor(campaign.health?.overall ?? 0))}>
            {campaign.health?.overall ?? 0}
          </span>
          <Button variant="ghost" size="icon" onClick={onDelete} aria-label="Delete campaign">
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      </div>
      <div className="mt-3">
        <StageTrack stages={campaign.stages} />
      </div>
    </div>
  );
}

function BriefView({
  campaign,
  onBack,
  onStage,
  onResearch,
  onContent,
}: {
  campaign: CampaignRow;
  onBack: () => void;
  onStage: (id: string, stage: keyof CampaignStages, state: StageState) => void;
  onResearch: () => void;
  onContent: () => void;
}) {
  const b = campaign.brief;
  const health =
    campaign.health ?? computeHealth(b, campaign.stages, null);

  return (
    <div className="space-y-5">
      <Card className="p-5">
        <button
          type="button"
          onClick={onBack}
          className="mb-3 text-xs text-muted-foreground hover:text-foreground"
        >
          ← Back to dashboard
        </button>

        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Badge variant={priorityVariant(campaign.priority)}>
                {campaign.priority}
              </Badge>
              <span className="text-xs text-muted-foreground">
                {OBJECTIVE_LABEL[campaign.objective] ?? campaign.objective}
              </span>
            </div>
            <h2 className="mt-1 text-lg font-semibold text-foreground">{campaign.name}</h2>
          </div>
          <HealthRing health={health} />
        </div>

        {/* Health components */}
        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {(Object.keys(HEALTH_COMPONENT_LABEL) as (keyof typeof HEALTH_COMPONENT_LABEL)[]).map(
            (k) => {
              const v = health.components[k];
              return (
                <div key={k} className="rounded-lg border border-border p-2">
                  <p className="text-[10px] uppercase tracking-wide text-muted-foreground">
                    {HEALTH_COMPONENT_LABEL[k]}
                  </p>
                  <p className="text-sm font-semibold text-foreground">
                    {v === null ? "—" : v}
                  </p>
                  <Progress value={v ?? 0} className="mt-1 h-1" />
                </div>
              );
            },
          )}
        </div>

        <div className="mt-4">
          <StageTrack stages={campaign.stages} />
        </div>
      </Card>

      {b && (
        <Card className="p-5">
          <h3 className="flex items-center gap-2 text-sm font-semibold text-foreground">
            <ClipboardList className="h-4 w-4 text-[var(--gold)]" /> The strategy brief
          </h3>

          <div className="mt-3 space-y-3 text-sm">
            <Field label="Objective" value={b.objective_restated} />
            <Field label="Target audience" value={b.target_audience} />
            <Field label="Pain point" value={b.pain_point} />
            <Field label="Big idea" value={b.big_idea} />
            <Field label="Creative style" value={b.creative_style} />
            <Field label="Success metric" value={b.success_metric} />

            {b.platforms.length > 0 && (
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Platforms
                </p>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {b.platforms.map((p) => (
                    <Badge key={p} variant="secondary">
                      {p}
                    </Badge>
                  ))}
                </div>
              </div>
            )}

            {b.content_mix.length > 0 && (
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Content mix
                </p>
                <ul className="mt-1 space-y-1">
                  {b.content_mix.map((m, idx) => (
                    <li key={idx} className="text-sm">
                      <span className="font-medium">
                        {m.count}× {m.format}
                      </span>
                      {m.theme && (
                        <span className="text-muted-foreground"> — {m.theme}</span>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {b.messaging_pillars.length > 0 && (
              <ListField label="Messaging pillars" items={b.messaging_pillars} />
            )}
            {b.compliance_notes.length > 0 && (
              <ListField label="Compliance notes" items={b.compliance_notes} />
            )}

            {b.director_checklist.length > 0 && (
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Director's checklist
                </p>
                <ul className="mt-1 space-y-1.5">
                  {b.director_checklist.map((c, idx) => (
                    <li key={idx} className="text-sm">
                      <span className="font-medium text-foreground">{c.question}</span>
                      <br />
                      <span className="text-muted-foreground">{c.answer}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {b.recommended_next_step && (
              <div className="rounded-lg bg-secondary p-3">
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Recommended next step
                </p>
                <p className="mt-0.5 text-sm text-foreground">{b.recommended_next_step}</p>
              </div>
            )}
          </div>

          {/* Orchestration — follows the Director's state machine */}
          {(() => {
            const researchApproved = stageReached(campaign.stages.research, "approved");
            return (
              <div className="mt-5 flex flex-wrap items-center gap-2">
                <Button onClick={onResearch}>
                  <Search className="h-4 w-4" /> Send to Research
                </Button>
                {!researchApproved && (
                  <Button
                    variant="ghost"
                    onClick={() => onStage(campaign.id, "research", "approved")}
                  >
                    ✓ Approve research
                  </Button>
                )}
                <Button variant="outline" onClick={onContent} disabled={!researchApproved}>
                  <PenLine className="h-4 w-4" /> Generate content
                </Button>
                {!researchApproved && (
                  <span className="text-xs text-muted-foreground">
                    Approve research to unlock content.
                  </span>
                )}
              </div>
            );
          })()}

        </Card>
      )}
    </div>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  if (!value) return null;
  return (
    <div>
      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
        {label}
      </p>
      <p className="mt-0.5 text-foreground">{value}</p>
    </div>
  );
}

function ListField({ label, items }: { label: string; items: string[] }) {
  return (
    <div>
      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
        {label}
      </p>
      <ul className="mt-1 space-y-1">
        {items.map((it, idx) => (
          <li key={idx} className="text-sm text-foreground">
            • {it}
          </li>
        ))}
      </ul>
    </div>
  );
}
