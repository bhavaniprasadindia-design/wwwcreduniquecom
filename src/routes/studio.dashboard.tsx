import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  BookOpen,
  FileText,
  Target,
  ArrowRight,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { createFileRoute } from "@tanstack/react-router";
import { StudioPageHeader } from "@/components/studio/StudioPageHeader";
import { DirectorRejectionSummary } from "@/components/studio/DirectorRejectionSummary";

export const Route = createFileRoute("/studio/dashboard")({
  component: StudioDashboard,
});

const FUNNEL: { label: string; to: string }[] = [
  { label: "Research", to: "/studio/research" },
  { label: "Plan", to: "/studio/director" },
  { label: "Create", to: "/studio/content" },
  { label: "Reuse", to: "/studio/repurpose" },
  { label: "Review", to: "/studio/review" },
  { label: "Publish", to: "/studio/publishing" },
  { label: "Leads", to: "/studio/leads" },
  { label: "Learn", to: "/studio/learning" },
];

function StudioDashboard() {
  const [stats, setStats] = useState({ kb: 0, drafts: 0, leads7d: 0 });

  useEffect(() => {
    let active = true;
    const load = async () => {
      const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
      const [kb, drafts, leads] = await Promise.all([
        supabase.from("studio_knowledge_base").select("id", { count: "exact", head: true }),
        supabase.from("studio_posts").select("id", { count: "exact", head: true }),
        supabase.from("leads").select("id", { count: "exact", head: true }).gte("created_at", since),
      ]);
      if (active) {
        setStats({
          kb: kb.count ?? 0,
          drafts: drafts.count ?? 0,
          leads7d: leads.count ?? 0,
        });
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, []);

  const cards = [
    {
      label: "Knowledge Base entries",
      value: stats.kb,
      icon: BookOpen,
      to: "/studio/knowledge",
      hint: "Grounds every AI output",
    },
    {
      label: "Saved posts",
      value: stats.drafts,
      icon: FileText,
      to: "/studio/drafts",
      hint: "Drafts across all statuses",
    },
    {
      label: "Leads (last 7 days)",
      value: stats.leads7d,
      icon: Target,
      to: "/studio/leads",
      hint: "From all sources",
    },
  ];

  return (
    <div>
      <StudioPageHeader
        title="Marketing Engine"
        description="A lead-generation engine for CredUnique — research opportunities, create grounded content, review, publish, and learn from results."
      />

      {/* Funnel */}
      <div className="mb-6 rounded-2xl border border-border bg-card p-5 shadow-card">
        <p className="mb-3 text-xs font-medium uppercase tracking-wide text-muted-foreground">
          The funnel
        </p>
        <div className="flex flex-wrap items-center gap-2">
          {FUNNEL.map((step, i) => (
            <div key={step.label} className="flex items-center gap-2">
              <Link
                to={step.to}
                className="rounded-lg bg-secondary px-3 py-1.5 text-sm font-medium text-secondary-foreground transition-colors hover:bg-[var(--gold)] hover:text-background"
              >
                {step.label}
              </Link>
              {i < FUNNEL.length - 1 && (
                <ArrowRight className="h-3.5 w-3.5 text-muted-foreground" />
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Stats */}
      <div className="grid gap-4 sm:grid-cols-3">
        {cards.map((c) => (
          <Link
            key={c.label}
            to={c.to}
            className="group rounded-2xl border border-border bg-card p-5 shadow-card transition-shadow hover:shadow-elevated"
          >
            <div className="flex items-center justify-between">
              <c.icon className="h-5 w-5 text-[var(--gold)]" />
              <ArrowRight className="h-4 w-4 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" />
            </div>
            <p className="mt-3 text-2xl font-semibold text-foreground">{c.value}</p>
            <p className="text-sm font-medium text-foreground">{c.label}</p>
            <p className="text-xs text-muted-foreground">{c.hint}</p>
          </Link>
        ))}
      </div>

      <div className="mt-6">
        <DirectorRejectionSummary />
      </div>

      <div className="mt-6 rounded-2xl border border-border bg-card p-5 shadow-card">
        <h2 className="text-sm font-semibold text-foreground">Built to run on reasonable credits</h2>
        <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
          <li>• AI runs only when you trigger it — no background jobs or auto-research.</li>
          <li>• Content generation defaults to fast, low-cost models; premium models stay opt-in.</li>
          <li>• Research results are saved and reused, so you don't pay to re-fetch.</li>
          <li>• Nothing publishes automatically — a human approval gate prevents wasted runs.</li>
        </ul>
      </div>
    </div>
  );
}
