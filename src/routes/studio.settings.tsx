import { useCallback, useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  History,
  KeyRound,
  Loader2,
  Plug,
  RefreshCw,
  Settings2,
  Zap,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import {
  listPlatformConnections,
  setAutoPublish,
  disconnectPlatform,
  refreshMetaToken,
} from "@/lib/studio/connections.functions";
import {
  PLATFORM_WIZARDS,
  WIZARD_ORDER,
  tokenExpiryState,
  type ConnectionStatus,
  type WizardPlatform,
} from "@/lib/studio/connections/platforms";
import { platformMeta } from "@/lib/studio/publishing";
import { PlatformWizardDialog } from "@/components/studio/PlatformWizardDialog";
import { StudioPageHeader } from "@/components/studio/StudioPageHeader";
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
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";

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

function fmt(iso: string): string {
  return new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}

function StatusBadge({ status }: { status: ConnectionStatus }) {
  if (status.connected) {
    return (
      <Badge className="ml-auto gap-1 text-[10px]">
        <CheckCircle2 className="h-3 w-3" /> Connected
      </Badge>
    );
  }
  if (status.status === "error") {
    return (
      <Badge variant="destructive" className="ml-auto gap-1 text-[10px]">
        <AlertTriangle className="h-3 w-3" /> Needs attention
      </Badge>
    );
  }
  return (
    <Badge variant="outline" className="ml-auto gap-1 text-[10px] text-muted-foreground">
      Not connected
    </Badge>
  );
}

function SettingsPage() {
  const [connections, setConnections] = useState<ConnectionStatus[]>([]);
  const [logs, setLogs] = useState<LogRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [wizardFor, setWizardFor] = useState<WizardPlatform | null>(null);
  const [disconnectFor, setDisconnectFor] = useState<WizardPlatform | null>(null);
  const [pending, setPending] = useState<string | null>(null);

  const listFn = useServerFn(listPlatformConnections);
  const autoFn = useServerFn(setAutoPublish);
  const disconnectFn = useServerFn(disconnectPlatform);
  const refreshMetaFn = useServerFn(refreshMetaToken);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const list = await listFn();
      setConnections(list);
    } catch (e) {
      toast.error((e as Error).message);
    }
    const { data } = await supabase
      .from("studio_publish_log")
      .select("id, action, platform, status, detail, created_at")
      .order("created_at", { ascending: false })
      .limit(50);
    setLogs((data as unknown as LogRow[]) ?? []);
    setLoading(false);
  }, [listFn]);

  useEffect(() => {
    void load();
  }, [load]);

  const statusByPlatform = new Map(connections.map((c) => [c.platform, c]));

  async function toggleAuto(platform: WizardPlatform, enabled: boolean) {
    setPending(platform);
    try {
      await autoFn({ data: { platform, enabled } });
      await load();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setPending(null);
    }
  }

  async function refreshToken(platform: WizardPlatform) {
    setPending(platform);
    try {
      const res = await refreshMetaFn();
      if (res.ok) toast.success(res.message);
      else toast.error(res.message);
      await load();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setPending(null);
    }
  }

  async function confirmDisconnect() {
    if (!disconnectFor) return;
    setPending(disconnectFor);
    try {
      await disconnectFn({ data: { platform: disconnectFor } });
      toast.success("Disconnected");
      await load();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setPending(null);
      setDisconnectFor(null);
    }
  }

  const wizard = wizardFor ? PLATFORM_WIZARDS[wizardFor] : null;

  return (
    <div>
      <StudioPageHeader
        title="Connections & Settings"
        description="Connect each social platform once using the guided assistant. After a successful connection, automatic publishing turns on by itself — you’ll rarely need to touch it again."
      />

      {loading ? (
        <div className="flex justify-center py-16">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : (
        <div className="space-y-10">
          <section>
            <div className="mb-3 flex items-center gap-2">
              <Plug className="h-4 w-4 text-primary" />
              <h2 className="text-sm font-semibold text-foreground">Platform connections</h2>
              <Button size="sm" variant="ghost" className="ml-auto" onClick={() => void load()}>
                <RefreshCw className="mr-1.5 h-4 w-4" /> Refresh
              </Button>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              {WIZARD_ORDER.map((key) => {
                const cfg = PLATFORM_WIZARDS[key];
                const status = statusByPlatform.get(key);
                const connected = status?.connected ?? false;
                const expiry = tokenExpiryState(status?.tokenExpiresAt ?? null);
                const isPending = pending === key;
                return (
                  <Card key={key} className="flex flex-col p-5 shadow-card">
                    <div className="mb-2 flex items-center gap-2">
                      <span className="font-medium text-foreground">{cfg.label}</span>
                      {status ? <StatusBadge status={status} /> : (
                        <Badge variant="outline" className="ml-auto text-[10px] text-muted-foreground">
                          Not connected
                        </Badge>
                      )}
                    </div>
                    <p className="mb-3 text-xs text-muted-foreground">{cfg.tagline}</p>

                    {connected && status?.identity && (
                      <p className="mb-2 flex items-center gap-1.5 text-xs text-foreground/80">
                        <CheckCircle2 className="h-3.5 w-3.5 text-primary" />
                        {status.identity}
                      </p>
                    )}

                    {status?.status === "error" && status.lastError && (
                      <p className="mb-2 rounded-md bg-destructive/10 px-2 py-1.5 text-[11px] text-destructive">
                        {status.lastError}
                      </p>
                    )}

                    {connected && expiry === "expiring" && (
                      <p className="mb-2 flex items-center gap-1.5 text-[11px] text-amber-600 dark:text-amber-500">
                        <Clock className="h-3.5 w-3.5" /> Token expires soon — refresh it to avoid
                        interruptions.
                      </p>
                    )}
                    {connected && expiry === "expired" && (
                      <p className="mb-2 flex items-center gap-1.5 text-[11px] text-destructive">
                        <AlertTriangle className="h-3.5 w-3.5" /> Token expired — reconnect to resume
                        automatic publishing.
                      </p>
                    )}

                    {connected && (
                      <div className="mb-3 flex items-center justify-between rounded-lg bg-muted/50 px-3 py-2">
                        <span className="flex items-center gap-1.5 text-xs font-medium text-foreground">
                          <Zap className="h-3.5 w-3.5 text-primary" /> Automatic publishing
                        </span>
                        <Switch
                          checked={status?.autoPublish ?? false}
                          disabled={isPending}
                          onCheckedChange={(v) => void toggleAuto(key, v)}
                        />
                      </div>
                    )}

                    {status?.lastTestedAt && (
                      <p className="mb-3 text-[11px] text-muted-foreground">
                        Last checked {fmt(status.lastTestedAt)}
                      </p>
                    )}

                    <div className="mt-auto flex items-center gap-2">
                      <Button
                        size="sm"
                        variant={connected ? "outline" : "default"}
                        className="flex-1"
                        onClick={() => setWizardFor(key)}
                        disabled={isPending}
                      >
                        {connected ? (
                          <>
                            <Settings2 className="mr-1.5 h-4 w-4" /> Manage
                          </>
                        ) : (
                          <>
                            <KeyRound className="mr-1.5 h-4 w-4" /> Connect
                          </>
                        )}
                      </Button>
                      {connected && (key === "facebook" || key === "instagram") && (
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={isPending}
                          onClick={() => void refreshToken(key)}
                          title="Refresh the Meta token now"
                        >
                          {isPending ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <RefreshCw className="h-4 w-4" />
                          )}
                        </Button>
                      )}
                      {connected && (
                        <Button
                          size="sm"
                          variant="ghost"
                          className="text-destructive hover:text-destructive"
                          disabled={isPending}
                          onClick={() => setDisconnectFor(key)}
                        >
                          Disconnect
                        </Button>
                      )}
                    </div>
                  </Card>
                );
              })}
            </div>
          </section>

          <section>
            <div className="mb-3 flex items-center gap-2">
              <History className="h-4 w-4 text-muted-foreground" />
              <h2 className="text-sm font-semibold text-foreground">Publishing log ({logs.length})</h2>
            </div>
            {logs.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No publishing activity yet. Publish a post to see the audit trail here.
              </p>
            ) : (
              <div className="space-y-1.5">
                {logs.map((l) => (
                  <div
                    key={l.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-border bg-card px-4 py-2.5"
                  >
                    <div className="flex min-w-0 items-center gap-2">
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
                      {l.detail?.error ? (
                        <span className="truncate text-xs text-destructive">
                          {String(l.detail.error)}
                        </span>
                      ) : null}
                    </div>
                    <span className="shrink-0 text-[11px] text-muted-foreground">
                      {fmt(l.created_at)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {wizard && (
        <PlatformWizardDialog
          open={!!wizardFor}
          onOpenChange={(v) => !v && setWizardFor(null)}
          wizard={wizard}
          status={wizardFor ? statusByPlatform.get(wizardFor) : undefined}
          onCompleted={() => void load()}
        />
      )}

      <AlertDialog open={!!disconnectFor} onOpenChange={(v) => !v && setDisconnectFor(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Disconnect this platform?</AlertDialogTitle>
            <AlertDialogDescription>
              The stored credentials will be permanently removed and automatic publishing will stop
              for this platform. You can reconnect at any time with the guided assistant.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => void confirmDisconnect()}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Disconnect
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
