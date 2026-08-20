import { useCallback, useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ExternalLink,
  History,
  Images,
  Loader2,
  Trash2,
  Users,
  Zap,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import {
  getBlotatoStatus,
  listBlotatoAccountsFn,
} from "@/lib/studio/publishers/blotato.functions";
import { getWebsiteGallery, type GalleryImage } from "@/lib/studio/gallery.functions";
import { platformMeta } from "@/lib/studio/publishing";
import { StudioPageHeader } from "@/components/studio/StudioPageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

export const Route = createFileRoute("/studio/settings")({
  component: SettingsPage,
});

interface LogRow {
  id: string;
  action: string;
  platform: string | null;
  status: string | null;
  detail: Record<string, unknown> | null;
  created_at: string;
}

interface BlotatoAccountRow {
  id: string;
  platform: string;
  fullname: string | null;
  username: string | null;
}

function fmt(iso: string): string {
  return new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}

function BlotatoCard({ configured }: { configured: boolean }) {
  return (
    <Card className="p-5 shadow-card">
      <div className="mb-3 flex items-center gap-2">
        <Zap className="h-4 w-4 text-primary" />
        <h2 className="text-sm font-semibold text-foreground">Blotato</h2>
        {configured ? (
          <Badge className="ml-auto gap-1 text-[10px]">
            <CheckCircle2 className="h-3 w-3" /> Connected
          </Badge>
        ) : (
          <Badge variant="destructive" className="ml-auto gap-1 text-[10px]">
            <AlertTriangle className="h-3 w-3" /> Not connected
          </Badge>
        )}
      </div>
      <p className="text-xs text-muted-foreground">
        Blotato is the unified social publishing API that handles publish &amp; schedule for every
        approved creative. Social accounts (Facebook Page, Instagram, LinkedIn, X, YouTube,
        Pinterest) are connected inside Blotato&rsquo;s own dashboard — this app reads the list
        from there and routes each approved creative to the right account at publish time.
      </p>
      {!configured && (
        <div className="mt-3 rounded-md border border-dashed border-border bg-muted/40 px-3 py-2 text-[11px] text-muted-foreground">
          Waiting on <code className="rounded bg-background px-1">BLOTATO_API_KEY</code> in Project Settings → Secrets.
        </div>
      )}
    </Card>
  );
}

function accountLabel(platform: string): string {
  try {
    const meta = platformMeta(platform);
    if (meta?.label) return meta.label;
  } catch {
    /* fall through */
  }
  return platform.charAt(0).toUpperCase() + platform.slice(1);
}

function ConnectedAccountsCard() {
  const listFn = useServerFn(listBlotatoAccountsFn);
  const [loading, setLoading] = useState(true);
  const [accounts, setAccounts] = useState<BlotatoAccountRow[] | null>(null);
  const [configured, setConfigured] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const r = await listFn();
      setConfigured(r.configured);
      setAccounts((r.accounts ?? []) as BlotatoAccountRow[]);
    } catch (e) {
      setError((e as Error).message);
      setAccounts([]);
    } finally {
      setLoading(false);
    }
  }, [listFn]);

  useEffect(() => {
    void load();
  }, [load]);

  if (!loading && !configured) return null;

  return (
    <Card className="p-5 shadow-card">
      <div className="mb-3 flex items-center gap-2">
        <Users className="h-4 w-4 text-primary" />
        <h2 className="text-sm font-semibold text-foreground">Connected social accounts</h2>
        <a
          href="https://my.blotato.com/social-accounts"
          target="_blank"
          rel="noreferrer"
          className="ml-auto inline-flex items-center gap-1 text-[11px] font-medium text-primary hover:underline"
        >
          Manage in Blotato <ExternalLink className="h-3 w-3" />
        </a>
      </div>

      {loading ? (
        <div className="flex justify-center py-6">
          <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
        </div>
      ) : error ? (
        <div className="flex items-center justify-between gap-3 rounded-md bg-destructive/10 px-3 py-2 text-xs text-destructive">
          <span>{error}</span>
          <Button size="sm" variant="outline" onClick={() => void load()}>
            Retry
          </Button>
        </div>
      ) : (accounts?.length ?? 0) === 0 ? (
        <p className="text-xs text-muted-foreground">
          No social accounts connected in Blotato yet. Connect them at{" "}
          <a
            href="https://my.blotato.com/social-accounts"
            target="_blank"
            rel="noreferrer"
            className="text-primary hover:underline"
          >
            my.blotato.com → Social Accounts
          </a>
          .
        </p>
      ) : (
        <ul className="divide-y divide-border">
          {accounts!.map((a) => (
            <li key={a.id} className="flex items-center gap-3 py-2.5">
              <Badge variant="secondary" className="text-[10px] capitalize">
                {accountLabel(a.platform)}
              </Badge>
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-medium text-foreground">
                  {a.fullname ?? a.username ?? `Account ${a.id}`}
                </div>
                {a.username && a.fullname && (
                  <div className="truncate text-[11px] text-muted-foreground">@{a.username}</div>
                )}
              </div>
              <code className="shrink-0 rounded bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">
                {a.id}
              </code>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function WebsiteGalleryCard() {
  const getGalleryFn = useServerFn(getWebsiteGallery);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [images, setImages] = useState<GalleryImage[] | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const rows = await getGalleryFn();
      setImages(rows);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, [getGalleryFn]);

  useEffect(() => {
    if (open && images === null) void load();
  }, [open, images, load]);

  const toggle = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const onDelete = async () => {
    const ids = Array.from(selected);
    if (!ids.length) return;
    setBusy(true);
    try {
      const { error } = await supabase
        .from("studio_website_gallery")
        .delete()
        .in("asset_id", ids);
      if (error) throw new Error(error.message);
      toast.success(
        ids.length === 1
          ? "Removed from Website Gallery"
          : `Removed ${ids.length} images from Website Gallery`,
      );
      setSelected(new Set());
      setConfirmOpen(false);
      setImages(null);
      await load();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const count = images?.length ?? 0;
  const allSelected = count > 0 && images!.every((i) => selected.has(i.id));
  const toggleAll = () => {
    if (allSelected) setSelected(new Set());
    else setSelected(new Set(images!.map((i) => i.id)));
  };

  return (
    <Card className="p-0">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center gap-2 px-4 py-3 text-left text-sm font-medium text-foreground transition-colors hover:bg-muted/30"
      >
        <ChevronDown
          className={`h-4 w-4 transition-transform ${open ? "rotate-180" : ""}`}
        />
        <Images className="h-4 w-4 text-muted-foreground" />
        <span>Website Gallery</span>
        <span className="text-xs font-normal text-muted-foreground">
          — images featured in the homepage rotation
          {count > 0 ? ` (${count}/10)` : ""}
        </span>
      </button>
      {open && (
        <div className="border-t border-border p-4 sm:p-5">
          {loading ? (
            <div className="flex justify-center py-6">
              <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
            </div>
          ) : !images || images.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No images in the Website Gallery yet. In Creative Studio, approve
              a clean creative and click <span className="font-medium">Move to Website Gallery</span>.
            </p>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <label className="flex items-center gap-2 text-xs text-muted-foreground">
                  <input
                    type="checkbox"
                    className="h-4 w-4 cursor-pointer"
                    checked={allSelected}
                    onChange={toggleAll}
                  />
                  Select all
                </label>
                <Button
                  size="sm"
                  variant="destructive"
                  disabled={selected.size === 0 || busy}
                  onClick={() => setConfirmOpen(true)}
                  className="gap-1"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Remove from gallery{selected.size > 0 ? ` (${selected.size})` : ""}
                </Button>
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
                {images.map((img) => {
                  const checked = selected.has(img.id);
                  return (
                    <label
                      key={img.id}
                      className={`relative block aspect-square cursor-pointer overflow-hidden rounded-lg border-2 ${checked ? "border-primary" : "border-transparent"}`}
                    >
                      <input
                        type="checkbox"
                        className="absolute left-2 top-2 z-10 h-4 w-4 cursor-pointer"
                        checked={checked}
                        onChange={() => toggle(img.id)}
                      />
                      <img
                        src={img.url}
                        alt={img.title ?? "Gallery image"}
                        loading="lazy"
                        className="h-full w-full object-cover"
                      />
                    </label>
                  );
                })}
              </div>
              <p className="text-[11px] text-muted-foreground">
                Removing an image only takes it out of the homepage rotation — the
                underlying creative stays in your asset library.
              </p>
            </div>
          )}
        </div>
      )}
      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              Remove {selected.size} image{selected.size === 1 ? "" : "s"} from the Website Gallery?
            </AlertDialogTitle>
            <AlertDialogDescription>
              This only removes {selected.size === 1 ? "it" : "them"} from the
              homepage rotation. The original creative
              {selected.size === 1 ? " stays" : "s stay"} in your asset library.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={busy}
              onClick={(e) => {
                e.preventDefault();
                void onDelete();
              }}
            >
              {busy ? "Removing…" : "Remove"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
}

function SettingsPage() {
  const [logs, setLogs] = useState<LogRow[]>([]);
  const [logsOpen, setLogsOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [blotatoConfigured, setBlotatoConfigured] = useState(false);

  const blotatoStatusFn = useServerFn(getBlotatoStatus);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await blotatoStatusFn();
      setBlotatoConfigured(!!r.configured);
    } catch {
      setBlotatoConfigured(false);
    }
    try {
      const { data } = await supabase
        .from("studio_publish_log")
        .select("id, action, platform, status, detail, created_at")
        .order("created_at", { ascending: false })
        .limit(50);
      setLogs((data as unknown as LogRow[]) ?? []);
    } catch (e) {
      toast.error((e as Error).message);
    }
    setLoading(false);
  }, [blotatoStatusFn]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div>
      <StudioPageHeader
        title="Connections & Settings"
        description="Publishing runs through Blotato. Social accounts (Facebook Page, Instagram, LinkedIn, X, YouTube, Pinterest) are connected inside Blotato's dashboard; this page mirrors what's live so you can confirm what each approved creative will publish to."
      />

      {loading ? (
        <div className="flex justify-center py-16">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : (
        <div className="space-y-10">
          <BlotatoCard configured={blotatoConfigured} />
          {blotatoConfigured && <ConnectedAccountsCard />}
          <WebsiteGalleryCard />

          <Card className="p-0">
            <button
              type="button"
              onClick={() => setLogsOpen((v) => !v)}
              className="flex w-full items-center gap-2 px-4 py-3 text-left text-sm font-medium text-foreground transition-colors hover:bg-muted/30"
            >
              <ChevronDown className={`h-4 w-4 transition-transform ${logsOpen ? "rotate-180" : ""}`} />
              <History className="h-4 w-4 text-muted-foreground" />
              <span>Publishing log</span>
              <span className="text-xs font-normal text-muted-foreground">
                ({logs.length}) — audit trail of every publish attempt
              </span>
            </button>
            {logsOpen && (
              <div className="border-t border-border p-4 sm:p-5">
                {logs.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    No publishing activity yet. Publish a post to see the audit trail here.
                  </p>
                ) : (
                  <div className="space-y-1.5">
                    {logs.map((l) => {
                      const outcome =
                        typeof l.detail?.status === "string"
                          ? l.detail.status
                          : l.status;
                      const outcomeLabel: Record<string, string> = {
                        published: "Published",
                        failed: "Failed",
                        still_pending: "Still queued",
                        check_error: "Check error",
                        error: "Failed",
                        accepted: "Accepted",
                      };
                      const outcomeVariant: Record<string, "default" | "destructive" | "secondary" | "outline"> = {
                        published: "default",
                        failed: "destructive",
                        still_pending: "outline",
                        check_error: "destructive",
                        error: "destructive",
                        accepted: "secondary",
                      };
                      const publicUrl =
                        typeof l.detail?.public_url === "string"
                          ? l.detail.public_url
                          : null;
                      const errorMsg =
                        typeof l.detail?.error === "string"
                          ? l.detail.error
                          : null;
                      return (
                        <div
                          key={l.id}
                          className="flex items-center justify-between gap-3 rounded-xl border border-border bg-card px-4 py-2.5"
                        >
                          <div className="flex min-w-0 flex-1 items-center gap-2">
                            <Badge
                              variant={l.status === "error" ? "destructive" : "secondary"}
                              className="text-[10px]"
                            >
                              {l.action}
                            </Badge>
                            {l.platform && (
                              <span className="text-xs font-medium text-foreground">
                                {platformMeta(l.platform).label}
                              </span>
                            )}
                            {outcome && outcome !== "accepted" && (
                              <Badge
                                variant={outcomeVariant[outcome] ?? "outline"}
                                className="text-[10px]"
                              >
                                {outcomeLabel[outcome] ?? outcome}
                              </Badge>
                            )}
                            {publicUrl ? (
                              <a
                                href={publicUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="truncate text-xs text-primary hover:underline"
                                title={publicUrl}
                              >
                                {publicUrl.replace(/^https?:\/\//, "").slice(0, 45)}
                              </a>
                            ) : errorMsg ? (
                              <span className="truncate text-xs text-destructive" title={errorMsg}>
                                {errorMsg}
                              </span>
                            ) : null}
                          </div>
                          <span className="shrink-0 text-[11px] text-muted-foreground">
                            {fmt(l.created_at)}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </Card>
        </div>
      )}
    </div>
  );
}
