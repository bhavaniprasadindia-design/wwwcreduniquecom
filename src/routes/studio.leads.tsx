import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  RefreshCw,
  ExternalLink,
  Phone,
  Mail,
  MessageCircle,
  Search,
  Loader2,
  AlertTriangle,
} from "lucide-react";
import { toast } from "sonner";
import { StudioPageHeader } from "@/components/studio/StudioPageHeader";
import { StudioNextStep } from "@/components/studio/StudioNextStep";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { listLeads, updateLeadStatus, type LeadStatus } from "@/lib/studio/leads.functions";
import type { SheetLead } from "@/lib/studio/leads.server";

export const Route = createFileRoute("/studio/leads")({
  component: LeadsPage,
});

const STATUSES: { value: LeadStatus; label: string }[] = [
  { value: "new", label: "New" },
  { value: "contacted", label: "Contacted" },
  { value: "qualified", label: "Qualified" },
  { value: "consultation", label: "Consultation" },
  { value: "won", label: "Won" },
  { value: "lost", label: "Lost" },
];

const STATUS_STYLES: Record<string, string> = {
  new: "bg-blue-500/10 text-blue-600 dark:text-blue-400",
  contacted: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
  qualified: "bg-violet-500/10 text-violet-600 dark:text-violet-400",
  consultation: "bg-cyan-500/10 text-cyan-600 dark:text-cyan-400",
  won: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
  lost: "bg-rose-500/10 text-rose-600 dark:text-rose-400",
};

function digitsOnly(s: string) {
  return s.replace(/[^\d+]/g, "");
}

function LeadsPage() {
  const list = useServerFn(listLeads);
  const update = useServerFn(updateLeadStatus);
  const queryClient = useQueryClient();

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [sourceFilter, setSourceFilter] = useState<string>("all");
  const [savingRow, setSavingRow] = useState<number | null>(null);

  const { data, isLoading, isFetching, error, refetch } = useQuery({
    queryKey: ["studio", "leads"],
    queryFn: () => list(),
    staleTime: 60_000,
  });

  const leads = data?.leads ?? [];

  const sources = useMemo(() => {
    const set = new Set<string>();
    leads.forEach((l) => l.source && set.add(l.source));
    return Array.from(set).sort();
  }, [leads]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return leads.filter((l) => {
      if (statusFilter !== "all" && l.status !== statusFilter) return false;
      if (sourceFilter !== "all" && l.source !== sourceFilter) return false;
      if (!q) return true;
      return (
        l.name.toLowerCase().includes(q) ||
        l.email.toLowerCase().includes(q) ||
        l.contact.toLowerCase().includes(q)
      );
    });
  }, [leads, search, statusFilter, sourceFilter]);

  const counts = useMemo(() => {
    const c: Record<string, number> = {};
    leads.forEach((l) => {
      c[l.status] = (c[l.status] ?? 0) + 1;
    });
    return c;
  }, [leads]);

  const handleStatusChange = async (lead: SheetLead, status: LeadStatus) => {
    setSavingRow(lead.rowNumber);
    try {
      await update({ data: { rowNumber: lead.rowNumber, status } });
      // Optimistically update cache.
      queryClient.setQueryData(["studio", "leads"], (prev: typeof data) => {
        if (!prev) return prev;
        return {
          ...prev,
          leads: prev.leads.map((l) =>
            l.rowNumber === lead.rowNumber ? { ...l, status } : l,
          ),
        };
      });
      toast.success(`Marked ${lead.name || "lead"} as ${status}`);
    } catch (e) {
      toast.error((e as Error).message || "Could not update status");
    } finally {
      setSavingRow(null);
    }
  };

  const sheetUrl = data?.spreadsheetId
    ? `https://docs.google.com/spreadsheets/d/${data.spreadsheetId}/edit`
    : null;

  return (
    <div>
      <StudioPageHeader
        title="Leads"
        description="Every enquiry from your website and campaigns, read live from your Google Sheet. Search, filter, act, and move each lead through your pipeline."
        action={
          <div className="flex items-center gap-2">
            {sheetUrl && (
              <Button asChild variant="outline" size="sm">
                <a href={sheetUrl} target="_blank" rel="noreferrer">
                  <ExternalLink className="mr-1.5 h-3.5 w-3.5" />
                  Open Sheet
                </a>
              </Button>
            )}
            <Button
              variant="outline"
              size="sm"
              onClick={() => refetch()}
              disabled={isFetching}
            >
              <RefreshCw className={`mr-1.5 h-3.5 w-3.5 ${isFetching ? "animate-spin" : ""}`} />
              Refresh
            </Button>
          </div>
        }
      />

      {/* Summary chips */}
      <div className="mb-5 flex flex-wrap gap-2">
        <span className="rounded-full border border-border bg-card px-3 py-1 text-xs font-medium text-foreground">
          {leads.length} total
        </span>
        {STATUSES.map((s) => (
          <span
            key={s.value}
            className={`rounded-full px-3 py-1 text-xs font-medium ${STATUS_STYLES[s.value]}`}
          >
            {counts[s.value] ?? 0} {s.label.toLowerCase()}
          </span>
        ))}
      </div>

      {/* Filters */}
      <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, phone or email"
            className="pl-9"
          />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="sm:w-40">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            {STATUSES.map((s) => (
              <SelectItem key={s.value} value={s.value}>
                {s.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={sourceFilter} onValueChange={setSourceFilter}>
          <SelectTrigger className="sm:w-40">
            <SelectValue placeholder="Source" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All sources</SelectItem>
            {sources.map((s) => (
              <SelectItem key={s} value={s}>
                {s}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* States */}
      {isLoading ? (
        <div className="flex items-center justify-center rounded-2xl border border-border bg-card py-16">
          <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
        </div>
      ) : error ? (
        <div className="rounded-2xl border border-destructive/30 bg-destructive/5 p-6 text-sm text-destructive">
          {(error as Error).message || "Could not load leads."}
        </div>
      ) : data && !data.configured ? (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/5 p-6 text-sm">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
          <div>
            <p className="font-medium text-foreground">Google Sheet not connected</p>
            <p className="mt-1 text-muted-foreground">
              {data.error ?? "Connect the Google Sheets connector to manage leads here."}
            </p>
          </div>
        </div>
      ) : data?.error ? (
        <div className="rounded-2xl border border-destructive/30 bg-destructive/5 p-6 text-sm text-destructive">
          {data.error}
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-card py-16 text-center text-sm text-muted-foreground">
          {leads.length === 0 ? "No leads yet." : "No leads match your filters."}
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-card">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <th className="px-4 py-3 font-medium">Date</th>
                  <th className="px-4 py-3 font-medium">Name</th>
                  <th className="px-4 py-3 font-medium">Contact</th>
                  <th className="px-4 py-3 font-medium">Source</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((lead) => {
                  const phone = digitsOnly(lead.contact);
                  return (
                    <tr
                      key={lead.rowNumber}
                      className="border-b border-border/60 last:border-0 hover:bg-muted/30"
                    >
                      <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">
                        {lead.date || "—"}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-foreground">{lead.name || "—"}</div>
                        <div className="text-xs text-muted-foreground">{lead.email || ""}</div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">
                        {lead.contact || "—"}
                      </td>
                      <td className="px-4 py-3">
                        <span className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
                          {lead.source}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <Select
                          value={STATUSES.some((s) => s.value === lead.status) ? lead.status : "new"}
                          onValueChange={(v) => handleStatusChange(lead, v as LeadStatus)}
                          disabled={savingRow === lead.rowNumber}
                        >
                          <SelectTrigger className="h-8 w-36">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {STATUSES.map((s) => (
                              <SelectItem key={s.value} value={s.value}>
                                {s.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1">
                          {phone && (
                            <>
                              <Button asChild variant="ghost" size="icon" className="h-8 w-8">
                                <a href={`tel:${phone}`} title="Call">
                                  <Phone className="h-4 w-4" />
                                </a>
                              </Button>
                              <Button asChild variant="ghost" size="icon" className="h-8 w-8">
                                <a
                                  href={`https://wa.me/${phone.replace(/^\+/, "")}`}
                                  target="_blank"
                                  rel="noreferrer"
                                  title="WhatsApp"
                                >
                                  <MessageCircle className="h-4 w-4" />
                                </a>
                              </Button>
                            </>
                          )}
                          {lead.email && (
                            <Button asChild variant="ghost" size="icon" className="h-8 w-8">
                              <a href={`mailto:${lead.email}`} title="Email">
                                <Mail className="h-4 w-4" />
                              </a>
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <StudioNextStep
        steps={[
          {
            to: "/studio/learning",
            label: "Marketing Intelligence",
            hint: "See which topics & channels generate these leads",
          },
          {
            to: "/studio/research",
            label: "Trend Research",
            hint: "Plan the next lead-generating campaign",
          },
        ]}
      />
    </div>
  );
}
