/**
 * PlatformWizardDialog — the guided, step-by-step onboarding assistant.
 *
 * Walks a non-developer through connecting a social platform: explains each
 * requirement, opens the exact developer-portal page, tells them which value to
 * copy, collects credentials in secure fields, then saves + live-tests in one
 * action. On success it auto-enables automatic publishing for that platform.
 *
 * The browser never receives stored credential values — only safe status.
 */
import { useEffect, useMemo, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  Loader2,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import {
  saveAndTestConnection,
  testStoredConnection,
} from "@/lib/studio/connections.functions";
import {
  type ConnectionStatus,
  type PlatformWizard,
} from "@/lib/studio/connections/platforms";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  wizard: PlatformWizard;
  status?: ConnectionStatus;
  onCompleted: () => void;
}

export function PlatformWizardDialog({ open, onOpenChange, wizard, status, onCompleted }: Props) {
  const totalSteps = wizard.steps.length;
  // The last "step" index (== totalSteps) is the credentials form.
  const [step, setStep] = useState(0);
  const [values, setValues] = useState<Record<string, string>>({});
  const [reveal, setReveal] = useState<Record<string, boolean>>({});
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null);

  const saveFn = useServerFn(saveAndTestConnection);
  const testFn = useServerFn(testStoredConnection);

  const alreadyConnected = status?.connected ?? false;

  useEffect(() => {
    if (open) {
      // Start on the credentials step if already connected (refresh/replace flow).
      setStep(alreadyConnected ? totalSteps : 0);
      setValues({});
      setReveal({});
      setResult(null);
    }
  }, [open, alreadyConnected, totalSteps]);

  const onFields = step >= totalSteps;
  const blocked = useMemo(
    () => wizard.requiresConnector && status?.connectorReady === false,
    [wizard.requiresConnector, status?.connectorReady],
  );

  const allFilled = wizard.fields.every((f) => (values[f.name]?.trim() ?? "").length > 0);

  async function handleSave() {
    setBusy(true);
    setResult(null);
    try {
      const res = await saveFn({ data: { platform: wizard.key, credentials: values } });
      if (res.ok) {
        setResult({
          ok: true,
          message: res.identity
            ? `Connected to ${res.identity}. Automatic publishing is now enabled.`
            : "Connected. Automatic publishing is now enabled.",
        });
        toast.success(`${wizard.label} connected`);
        onCompleted();
      } else {
        setResult({ ok: false, message: res.error });
      }
    } catch (e) {
      setResult({ ok: false, message: (e as Error).message });
    } finally {
      setBusy(false);
    }
  }

  async function handleRetest() {
    setBusy(true);
    setResult(null);
    try {
      const res = await testFn({ data: { platform: wizard.key } });
      if (res.ok) {
        setResult({ ok: true, message: res.identity ? `Connection healthy — ${res.identity}.` : "Connection healthy." });
        onCompleted();
      } else {
        setResult({ ok: false, message: res.error });
      }
    } catch (e) {
      setResult({ ok: false, message: (e as Error).message });
    } finally {
      setBusy(false);
    }
  }

  const currentStep = onFields ? null : wizard.steps[step];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] gap-0 overflow-hidden p-0 sm:max-w-lg">
        <DialogHeader className="border-b border-border px-6 py-4">
          <DialogTitle className="flex items-center gap-2 text-base">
            Connect {wizard.label}
          </DialogTitle>
          <DialogDescription className="text-xs">{wizard.tagline}</DialogDescription>
          {/* Progress dots */}
          <div className="mt-2 flex items-center gap-1.5">
            {Array.from({ length: totalSteps + 1 }).map((_, i) => (
              <span
                key={i}
                className={`h-1.5 flex-1 rounded-full transition-colors ${
                  i <= step ? "bg-primary" : "bg-muted"
                }`}
              />
            ))}
          </div>
        </DialogHeader>

        <div className="max-h-[55vh] overflow-y-auto px-6 py-5">
          {blocked && (
            <Alert className="mb-4">
              <AlertDescription className="text-xs">
                LinkedIn uses a managed secure connection that isn’t linked yet. Ask in chat to
                “connect LinkedIn”, then return here to finish.
              </AlertDescription>
            </Alert>
          )}

          {currentStep ? (
            <div>
              <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-primary">
                Step {step + 1} of {totalSteps}
              </p>
              <h3 className="mb-2 text-sm font-semibold text-foreground">{currentStep.title}</h3>
              <p className="text-sm leading-relaxed text-muted-foreground">{currentStep.body}</p>
              {currentStep.action && (
                <Button
                  asChild
                  variant="outline"
                  size="sm"
                  className="mt-4"
                >
                  <a href={currentStep.action.url} target="_blank" rel="noopener noreferrer">
                    {currentStep.action.label}
                    <ExternalLink className="ml-1.5 h-3.5 w-3.5" />
                  </a>
                </Button>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-start gap-2 rounded-lg bg-muted/60 p-3">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                <p className="text-xs text-muted-foreground">
                  Your credentials are encrypted (AES-256) before they’re stored and are never shown
                  in the browser. We’ll validate them instantly when you save.
                </p>
              </div>

              {wizard.fields.map((f) => {
                const isSecret = f.secret;
                const shown = reveal[f.name];
                return (
                  <div key={f.name}>
                    <Label htmlFor={`f-${f.name}`} className="text-xs">
                      {f.label}
                    </Label>
                    <div className="relative mt-1">
                      <Input
                        id={`f-${f.name}`}
                        type={isSecret && !shown ? "password" : "text"}
                        autoComplete="off"
                        placeholder={f.placeholder}
                        value={values[f.name] ?? ""}
                        onChange={(e) =>
                          setValues((v) => ({ ...v, [f.name]: e.target.value }))
                        }
                        className={isSecret ? "pr-9" : undefined}
                      />
                      {isSecret && (
                        <button
                          type="button"
                          onClick={() => setReveal((r) => ({ ...r, [f.name]: !r[f.name] }))}
                          className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                          aria-label={shown ? "Hide" : "Show"}
                        >
                          {shown ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                      )}
                    </div>
                    <p className="mt-1 text-[11px] text-muted-foreground">{f.help}</p>
                  </div>
                );
              })}

              <Separator />
              <p className="text-[11px] text-muted-foreground">{wizard.capabilityNote}</p>

              {result && (
                <Alert variant={result.ok ? "default" : "destructive"}>
                  <AlertDescription className="flex items-start gap-2 text-xs">
                    {result.ok ? (
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                    ) : (
                      <XCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    )}
                    <span>{result.message}</span>
                  </AlertDescription>
                </Alert>
              )}

              {alreadyConnected && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="w-full"
                  disabled={busy}
                  onClick={() => void handleRetest()}
                >
                  {busy ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : null}
                  Test current connection (without replacing)
                </Button>
              )}
            </div>
          )}
        </div>

        <DialogFooter className="flex-row items-center justify-between gap-2 border-t border-border px-6 py-3">
          {onFields ? (
            <>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setStep((s) => Math.max(0, s - 1))}
                disabled={busy || alreadyConnected}
              >
                <ArrowLeft className="mr-1.5 h-4 w-4" /> Back
              </Button>
              <Button size="sm" onClick={() => void handleSave()} disabled={busy || !allFilled || blocked}>
                {busy ? (
                  <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                ) : (
                  <CheckCircle2 className="mr-1.5 h-4 w-4" />
                )}
                {alreadyConnected ? "Save & re-test" : "Save & test connection"}
              </Button>
            </>
          ) : (
            <>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setStep((s) => Math.max(0, s - 1))}
                disabled={step === 0}
              >
                <ArrowLeft className="mr-1.5 h-4 w-4" /> Back
              </Button>
              <Button size="sm" onClick={() => setStep((s) => s + 1)}>
                {step === totalSteps - 1 ? "Enter credentials" : "Next"}
                <ArrowRight className="ml-1.5 h-4 w-4" />
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
