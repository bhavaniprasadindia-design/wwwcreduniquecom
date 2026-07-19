/**
 * Rasa — a tiny theme system that swaps a few CSS variables at :root.
 *
 * Two themes only. Default is "auto": alternates weekly using ISO week
 * number. Manual selection locks the choice until the user picks "Auto"
 * again. Preference persists in localStorage per browser.
 */

export type RasaTheme = "saffron" | "peacock";
export type RasaMode = "auto" | RasaTheme;

const STORAGE_KEY = "rasa.mode.v1";

export const RASA_LABEL: Record<RasaTheme, string> = {
  saffron: "Saffron + Indigo",
  peacock: "Peacock Feather",
};

export const RASA_SWATCH: Record<RasaTheme, { header: string; accent: string; bg: string }> = {
  saffron: { header: "#1E3A5F", accent: "#D97706", bg: "#FAF7F0" },
  peacock: { header: "#0F5257", accent: "#B8722B", bg: "#FAF7F0" },
};

/** ISO week number — used to alternate themes weekly in auto mode. */
function isoWeek(date = new Date()): number {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const day = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
}

export function currentAutoTheme(now = new Date()): RasaTheme {
  return isoWeek(now) % 2 === 0 ? "peacock" : "saffron";
}

export function readMode(): RasaMode {
  if (typeof window === "undefined") return "auto";
  const raw = window.localStorage.getItem(STORAGE_KEY);
  if (raw === "saffron" || raw === "peacock" || raw === "auto") return raw;
  return "auto";
}

export function writeMode(mode: RasaMode): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(STORAGE_KEY, mode);
}

export function resolveTheme(mode: RasaMode): RasaTheme {
  return mode === "auto" ? currentAutoTheme() : mode;
}

/**
 * Apply a theme by patching a handful of CSS custom properties on :root.
 * Only palette swaps — no structural changes.
 */
export function applyTheme(theme: RasaTheme): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.setAttribute("data-rasa", theme);

  if (theme === "saffron") {
    // Deep indigo headers/sidebar/primary + saffron accent + ivory bg.
    root.style.setProperty("--primary", "#1E3A5F");
    root.style.setProperty("--primary-foreground", "#FFFFFF");
    root.style.setProperty("--primary-soft", "#274a76");
    root.style.setProperty("--accent", "#D97706");
    root.style.setProperty("--accent-foreground", "#FFFFFF");
    root.style.setProperty("--ring", "#D97706");
    root.style.setProperty("--background", "#FAF7F0");
    root.style.setProperty("--secondary", "#F3EEDF");
    root.style.setProperty("--muted", "#EFE9D8");
    root.style.setProperty("--sidebar", "#1E3A5F");
    root.style.setProperty("--sidebar-foreground", "#F5EFDD");
    root.style.setProperty("--sidebar-primary", "#D97706");
    root.style.setProperty("--sidebar-primary-foreground", "#FFFFFF");
    root.style.setProperty("--sidebar-accent", "#274a76");
    root.style.setProperty("--sidebar-accent-foreground", "#FFFFFF");
    root.style.setProperty("--sidebar-border", "#274a76");
    root.style.setProperty("--gold", "#D97706");
    root.style.setProperty("--gold-foreground", "#FFFFFF");
  } else {
    // Deep peacock teal headers/sidebar + warm copper accent + ivory bg.
    root.style.setProperty("--primary", "#0F5257");
    root.style.setProperty("--primary-foreground", "#FFFFFF");
    root.style.setProperty("--primary-soft", "#186B70");
    root.style.setProperty("--accent", "#B8722B");
    root.style.setProperty("--accent-foreground", "#FFFFFF");
    root.style.setProperty("--ring", "#B8722B");
    root.style.setProperty("--background", "#FAF7F0");
    root.style.setProperty("--secondary", "#EFE9DA");
    root.style.setProperty("--muted", "#EAE2CE");
    root.style.setProperty("--sidebar", "#0F5257");
    root.style.setProperty("--sidebar-foreground", "#F1EAD6");
    root.style.setProperty("--sidebar-primary", "#B8722B");
    root.style.setProperty("--sidebar-primary-foreground", "#FFFFFF");
    root.style.setProperty("--sidebar-accent", "#186B70");
    root.style.setProperty("--sidebar-accent-foreground", "#FFFFFF");
    root.style.setProperty("--sidebar-border", "#186B70");
    root.style.setProperty("--gold", "#B8722B");
    root.style.setProperty("--gold-foreground", "#FFFFFF");
  }
}
