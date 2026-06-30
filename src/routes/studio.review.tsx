import { useCallback, useEffect, useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import {
  Loader2,
  ShieldCheck,
  CheckCircle2,
  XCircle,
  RotateCcw,
  Send,
  ImageIcon,
  Video,
  Hash,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { decideReview, submitForReview, type ReviewDecision } from "@/lib/studio/review.functions";
import { StudioPageHeader } from "@/components/studio/StudioPageHeader";
import { StudioNextStep } from "@/components/studio/StudioNextStep";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";

export const Route = createFileRoute("/studio/review")({
  component: ReviewPage,
});

const BUCKET = "studio-assets";

interface Variant {
  channel: string;
  language: string;
  body: string;
  hashtags?: string[];
}

interface AssetRow {
  id: string;
  asset_type: string;
  storage_path: string;
  title: string | null;
  original_name: string | null;
}

interface PostRow {
  id: string;
  title: string;
  status: string;
  platforms: string[];
  language: string;
  variants: Variant[];
  asset_ids: string[];
  review_notes: string | null;
  destination_url: string | null;
  campaign_name: string | null;
  updated_at: string;
}

const STATUS_VARIANT: Record<string, "default" | "secondary" | "outline" | "destructive"> = {
  draft: "secondary",
  pending_review: "outline",
  approved: "default",
  scheduled: "default",
  published: "default",
  rejected: "destructive",
};

function ReviewPage() {
  const [rows, setRows] = useState<PostRow[]>([]);
  const [assets, setAssets] = useState<Map<string, AssetRow>>(new Map());
  const [urls, setUrls] = useState<Map<string, string>>(new Map());
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});

  const submitFn = useServerFn(submitForReview);
  const decideFn = useServerFn(decideReview);

  const load = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("studio_posts")
      .select(
        "id, title, status, platforms, language, variants, asset_ids, review_notes, destination_url, campaign_name, updated_at",
      )
      .in("status", ["draft", "pending_review", "approved", "rejected"])
      .order("updated_at", { ascending: false });
    if (error) {
      toast.error(error.message);
      setLoading(false);
      return;
    }
    const posts = (data as unknown as PostRow[]) ?? [];
    setRows(posts);

    const assetIds = Array.from(new Set(posts.flatMap((p) => p.asset_ids ?? [])));
    if (assetIds.length > 0) {
      const { data: assetData } = await supabase
        .from("studio_assets")
        .select("id, asset_type, storage_path, title, original_name")
        .in("id", assetIds);
      const aRows = (assetData as AssetRow[]) ?? [];
      setAssets(new Map(aRows.map((a) => [a.id, a])));
      const paths = aRows.map((a) => a.storage_path);
      if (paths.length > 0) {
        const { data: signed } = await supabase.storage.from(BUCKET).createSignedUrls(paths, 3600);
        setUrls(
          new Map(
            (signed ?? [])
              .filter((s) => s.path && s.signedUrl)
              .map((s) => [s.path as string, s.signedUrl as string]),
          ),
        );
      }
    } else {
      setAssets(new Map());
      setUrls(new Map());
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const pending = useMemo(() => rows.filter((r) => r.status === "pending_review"), [rows]);
  const readyToSubmit = useMemo(
    () => rows.filter((r) => r.status === "draft" || r.status === "rejected"),
    [rows],
  );
  const decided = useMemo(
    () => rows.filter((r) => r.status === "approved" || r.status === "rejected"),
    [rows],
  );

  const submit = async (id: string) => {
    setBusy(id);
    try {
      await submitFn({ data: { id } });
      toast.success("Sent for review");
      await load();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const decide = async (id: string, decision: ReviewDecision) => {
    setBusy(id);
    try {
      await decideFn({ data: { id, decision, notes: notes[id] ?? "" } });
      toast.success(
        decision === "approve"
          ? "Approved"
          : decision === "request_changes"
            ? "Sent back for changes"
            : "Rejected",
      );
      setNotes((n) => ({ ...n, [id]: "" }));
      await load();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const renderPackage = (p: PostRow) => {
    const linked = (p.asset_ids ?? []).map((id) => assets.get(id)).filter(Boolean) as AssetRow[];
    return (
      <div className="space-y-3">
        <div className="grid gap-3 sm:grid-cols-2">
          {p.variants.map((v, i) => (
            <div key={i} className="rounded-lg border border-border bg-muted/30 p-3">
              <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
                <Badge variant="secondary" className="text-[10px]">
                  {v.channel.replace(/_/g, " ")}
                </Badge>
                <Badge variant="outline" className="text-[10px]">
                  {v.language.toUpperCase()}
                </Badge>
              </div>
              <p className="whitespace-pre-wrap text-xs text-foreground/90 line-clamp-[10]">
                {v.body}
              </p>
              {v.hashtags && v.hashtags.length > 0 && (
                <p className="mt-1.5 flex items-center gap-1 text-[10px] text-muted-foreground">
                  <Hash className="h-3 w-3" />
                  {v.hashtags.join(" ")}
                </p>
              )}
            </div>
          ))}
        </div>

        <div>
          <p className="mb-1.5 text-xs font-medium text-muted-foreground">
            Creatives ({linked.length})
          </p>
          {linked.length === 0 ? (
            <p className="text-xs text-muted-foreground">No creatives linked to this package.</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {linked.map((a) => {
                const url = urls.get(a.storage_path);
                return (
                  <div
                    key={a.id}
                    className="h-20 w-20 overflow-hidden rounded-lg border border-border bg-muted"
                    title={a.title ?? a.original_name ?? ""}
                  >
                    {a.asset_type === "video" ? (
                      url ? (
                        <video src={url} className="h-full w-full object-cover" muted />
                      ) : (
                        <div className="flex h-full items-center justify-center">
                          <Video className="h-5 w-5 text-muted-foreground" />
                        </div>
                      )
                    ) : url ? (
                      <img
                        src={url}
                        alt={a.title ?? "creative"}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center">
                        <ImageIcon className="h-5 w-5 text-muted-foreground" />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div>
      <StudioPageHeader
        title="Review & Approve"
        description="A mandatory human approval gate. Nothing schedules or publishes without your explicit approval — and approval covers the full package: content plus creatives."
      />

      {loading ? (
        <div className="flex justify-center py-16">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : (
        <div className="space-y-10">
          {/* Pending review */}
          <section>
            <div className="mb-3 flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-primary" />
              <h2 className="text-sm font-semibold text-foreground">
                Pending review ({pending.length})
              </h2>
            </div>
            {pending.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-border bg-card p-8 text-center">
                <ShieldCheck className="mx-auto mb-3 h-7 w-7 text-muted-foreground" />
                <p className="text-sm text-muted-foreground">
                  Nothing is waiting for review. Submit a draft below to start the approval flow.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {pending.map((p) => (
                  <Card key={p.id} className="p-5 shadow-card">
                    <div className="mb-3 flex flex-wrap items-center gap-2">
                      <Badge variant={STATUS_VARIANT[p.status] ?? "secondary"}>pending review</Badge>
                      <Badge variant="outline">{p.language.toUpperCase()}</Badge>
                      <span className="font-medium text-foreground">{p.title}</span>
                    </div>
                    {renderPackage(p)}
                    <div className="mt-4 space-y-2 border-t border-border pt-4">
                      <Textarea
                        placeholder="Reviewer notes (required to request changes or reject)…"
                        value={notes[p.id] ?? ""}
                        onChange={(e) => setNotes((n) => ({ ...n, [p.id]: e.target.value }))}
                        className="min-h-[60px] text-sm"
                      />
                      <div className="flex flex-wrap gap-2">
                        <Button
                          size="sm"
                          onClick={() => decide(p.id, "approve")}
                          disabled={busy === p.id}
                        >
                          {busy === p.id ? (
                            <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                          ) : (
                            <CheckCircle2 className="mr-1.5 h-4 w-4" />
                          )}
                          Approve
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => decide(p.id, "request_changes")}
                          disabled={busy === p.id}
                        >
                          <RotateCcw className="mr-1.5 h-4 w-4" />
                          Request changes
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => decide(p.id, "reject")}
                          disabled={busy === p.id}
                          className="text-destructive hover:text-destructive"
                        >
                          <XCircle className="mr-1.5 h-4 w-4" />
                          Reject
                        </Button>
                      </div>
                    </div>
                  </Card>
                ))}
              </div>
            )}
          </section>

          {/* Ready to submit */}
          {readyToSubmit.length > 0 && (
            <section>
              <h2 className="mb-3 text-sm font-semibold text-foreground">
                Ready to submit ({readyToSubmit.length})
              </h2>
              <div className="space-y-3">
                {readyToSubmit.map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between gap-4 rounded-xl border border-border bg-card p-4 shadow-card"
                  >
                    <div className="min-w-0">
                      <div className="mb-1 flex flex-wrap items-center gap-2">
                        <Badge variant={STATUS_VARIANT[p.status] ?? "secondary"}>
                          {p.status.replace("_", " ")}
                        </Badge>
                        <span className="truncate font-medium text-foreground">{p.title}</span>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {p.variants.length} variant{p.variants.length === 1 ? "" : "s"} ·{" "}
                        {(p.asset_ids ?? []).length} creative
                        {(p.asset_ids ?? []).length === 1 ? "" : "s"}
                        {p.review_notes ? ` · ${p.review_notes}` : ""}
                      </p>
                    </div>
                    <Button size="sm" onClick={() => submit(p.id)} disabled={busy === p.id}>
                      {busy === p.id ? (
                        <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                      ) : (
                        <Send className="mr-1.5 h-4 w-4" />
                      )}
                      Submit for review
                    </Button>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Recently decided */}
          {decided.length > 0 && (
            <section>
              <h2 className="mb-3 text-sm font-semibold text-foreground">Recently decided</h2>
              <div className="space-y-2">
                {decided.slice(0, 12).map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between gap-4 rounded-xl border border-border bg-card px-4 py-3"
                  >
                    <div className="min-w-0">
                      <div className="mb-0.5 flex items-center gap-2">
                        <Badge variant={STATUS_VARIANT[p.status] ?? "secondary"}>{p.status}</Badge>
                        <span className="truncate text-sm font-medium text-foreground">
                          {p.title}
                        </span>
                      </div>
                      {p.review_notes && (
                        <p className="truncate text-xs text-muted-foreground">{p.review_notes}</p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}
      <StudioNextStep
        steps={[
          { to: "/studio/publishing", label: "Publishing", hint: "Schedule or publish approved posts" },
        ]}
      />
    </div>
  );
}
