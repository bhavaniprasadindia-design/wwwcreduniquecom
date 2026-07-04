/**
 * Build-time snapshot of the project's source code.
 *
 * Vite inlines every matched file's raw text into the bundle via
 * `import.meta.glob(..., { query: "?raw", eager: true })`, so the MCP tools
 * can serve source over HTTP without any filesystem access at runtime (the
 * Worker runtime has none).
 *
 * Only `src/**` plus a handful of root config files are included — never
 * `.env`, secrets, lockfiles, or build output. Import-safe: no env reads,
 * I/O or throws at module scope.
 */

const SRC = import.meta.glob(
  "/src/**/*.{ts,tsx,js,jsx,css,json,md,html,svg}",
  { query: "?raw", import: "default", eager: true },
) as Record<string, string>;

const ROOT = import.meta.glob(
  ["/package.json", "/vite.config.ts", "/tsconfig.json", "/README.md", "/index.html"],
  { query: "?raw", import: "default", eager: true },
) as Record<string, string>;

/** Files that would leak nothing useful or are noisy generated artifacts. */
const EXCLUDE = [/^src\/routeTree\.gen\.ts$/, /^src\/integrations\/supabase\/types\.ts$/];

function normalize(entries: Record<string, string>): [string, string][] {
  return Object.entries(entries).map(([k, v]) => [k.replace(/^\//, ""), v]);
}

/** Map of project-relative path -> file contents. */
export const CODE_FILES: Record<string, string> = Object.fromEntries(
  [...normalize(SRC), ...normalize(ROOT)].filter(
    ([path]) => !EXCLUDE.some((re) => re.test(path)),
  ),
);

/** Sorted list of every available file path. */
export const CODE_PATHS: string[] = Object.keys(CODE_FILES).sort();
