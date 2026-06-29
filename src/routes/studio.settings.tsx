import { useCallback, useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import {
  Loader2,
  Zap,
  Hand,
  CheckCircle2,
  Circle,
  KeyRound,
  History,
  RefreshCw,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { getPlatformConnections } from "@/lib/studio/publishing.functions";
import { platformMeta, type PlatformConnection } from "@/lib/studio/publishing";
import { StudioPageHeader } from "@/components/studio/StudioPageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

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
  return new Date(iso).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function SettingsPage() {
  const [connections, setConnections] = useState<PlatformConnection[]>([]);
  const [logs, setLogs] = useState<LogRow[]>([]);
  const [loading, setLoading] = useState(true);

  const connectionsFn = useServerFn(getPlatformConnections);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const list = await connectionsFn();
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
  }, [connectionsFn]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div>
      <StudioPageHeader
        title="Settings"
        description="Connect official platform credentials. The moment a platform's required secrets are present, the Marketing Engine switches it from manual handoff to fully automatic publishing — no code changes needed."
      />

      {loading ? (
        <div className="flex justify-center py-16">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : (
        <div className="space-y-10">
          {/* Platform connections */}
          <section>
            <div className="mb-3 flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-primary" />
              <h2 className="text-sm font-semibold text-foreground">Platform connections</h2>
              <Button size="sm" variant="ghost" className="ml-auto" onClick={() => void load()}>
                <RefreshCw className="mr-1.5 h-4 w-4" /> Refresh
              </Button>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              {connections.map((c) => {
                const auto = c.mode === "auto";
                return (
                  <Card key={c.key} className="p-5 shadow-card">
                    <div className="mb-3 flex items-center gap-2">
                      <span className="font-medium text-foreground">{c.label}</span>
                      <Badge variant={auto ? "default" : "outline"} className="ml-auto gap-1 text-[10px]">
                        {auto ? <Zap className="h-3 w-3" /> : <Hand className="h-3 w-3" />}
                        {auto ? "Automatic" : "Manual"}
                      </Badge>
                    </div>


                    <div className="mb-3 flex items-center gap-2 text-xs">
                      {c.autoCapable ? (
                        <span className="flex items-center gap-1 text-foreground/80">
                          <CheckCircle2 className="h-3.5 w-3.5 text-primary" /> Official API supported
                        </span>
                      ) : (
                        <span className="flex items-center gap-1 text-muted-foreground">
                          <Circle className="h-3.5 w-3.5" /> No official publishing API — manual only
                        </span>
                      )}
                    </div>

                    {c.autoCapable && (
                      <div>
                        <p className="mb-1.5 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                          Required credentials
                        </p>
                        <ul className="space-y-1">
                          {c.requiredSecrets.map((s) => (
                            <li key={s} className="flex items-center gap-2 text-xs">
                              {c.configured ? (
                                <CheckCircle2 className="h-3.5 w-3.5 text-primary" />
                              ) : (
                                <Circle className="h-3.5 w-3.5 text-muted-foreground" />
                              )}
                              <code className="rounded bg-muted px-1.5 py-0.5 text-[11px]">{s}</code>
                            </li>
                          ))}
                        </ul>
                        <p className="mt-2 text-[11px] text-muted-foreground">
                          {c.configured
                            ? "Connected — posts publish automatically."
                            : "Add these secrets in your project settings to enable automatic publishing."}
                        </p>
                      </div>
                    )}
                  </Card>
                );
              })}
            </div>
          </section>

          {/* Publishing log */}
          <section>
            <div className="mb-3 flex items-center gap-2">
              <History className="h-4 w-4 text-muted-foreground" />
              <h2 className="text-sm font-semibold text-foreground">
                Publishing log ({logs.length})
              </h2>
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
    </div>
  );
}
