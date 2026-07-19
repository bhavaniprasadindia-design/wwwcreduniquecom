import { useEffect, useState } from "react";
import { Flower2, Check, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  applyTheme,
  readMode,
  resolveTheme,
  writeMode,
  RASA_LABEL,
  RASA_SWATCH,
  type RasaMode,
  type RasaTheme,
} from "@/lib/studio/rasa";

/**
 * Rasa theme picker — a small icon button that opens a popover with two
 * theme swatches plus an "Auto" option. Manual selection locks the theme;
 * "Auto" resumes weekly alternation.
 */
export function RasaPicker() {
  const [mode, setMode] = useState<RasaMode>("auto");

  // Apply the persisted mode on mount, and re-check auto rotation daily.
  useEffect(() => {
    const initial = readMode();
    setMode(initial);
    applyTheme(resolveTheme(initial));

    // Re-resolve every hour so a browser left open across weeks catches up.
    const id = window.setInterval(() => {
      const current = readMode();
      if (current === "auto") applyTheme(resolveTheme(current));
    }, 60 * 60 * 1000);
    return () => window.clearInterval(id);
  }, []);

  const pick = (next: RasaMode) => {
    setMode(next);
    writeMode(next);
    applyTheme(resolveTheme(next));
  };

  const activeTheme: RasaTheme = resolveTheme(mode);

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="h-8 w-8"
          title="Rasa — theme"
          aria-label="Rasa theme picker"
        >
          <Flower2 className="h-4 w-4" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-64 p-2">
        <div className="px-2 py-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Rasa
        </div>
        <button
          type="button"
          onClick={() => pick("auto")}
          className="flex w-full items-center gap-2 rounded-md px-2 py-2 text-sm hover:bg-muted"
        >
          <Sparkles className="h-4 w-4" />
          <span className="flex-1 text-left">
            Auto <span className="text-xs text-muted-foreground">(weekly rotation)</span>
          </span>
          {mode === "auto" && <Check className="h-4 w-4" />}
        </button>
        <div className="my-1 h-px bg-border" />
        {(Object.keys(RASA_LABEL) as RasaTheme[]).map((t) => {
          const sw = RASA_SWATCH[t];
          const isSelected = mode === t;
          const isActive = activeTheme === t;
          return (
            <button
              key={t}
              type="button"
              onClick={() => pick(t)}
              className="flex w-full items-center gap-2 rounded-md px-2 py-2 text-sm hover:bg-muted"
            >
              <span className="flex h-6 w-10 overflow-hidden rounded border border-border">
                <span className="h-full flex-1" style={{ background: sw.header }} />
                <span className="h-full flex-1" style={{ background: sw.accent }} />
                <span className="h-full flex-1" style={{ background: sw.bg }} />
              </span>
              <span className="flex-1 text-left">{RASA_LABEL[t]}</span>
              {isSelected ? (
                <Check className="h-4 w-4" />
              ) : mode === "auto" && isActive ? (
                <span className="text-[10px] uppercase text-muted-foreground">now</span>
              ) : null}
            </button>
          );
        })}
      </PopoverContent>
    </Popover>
  );
}
