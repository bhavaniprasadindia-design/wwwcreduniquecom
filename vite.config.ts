// @lovable.dev/vite-tanstack-config already includes the following — do NOT add them manually
// or the app will break with duplicate plugins:
//   - tanstackStart, viteReact, tailwindcss, tsConfigPaths, cloudflare (build-only),
//     componentTagger (dev-only), VITE_* env injection, @ path alias, React/TanStack dedupe,
//     error logger plugins, and sandbox detection (port/host/strictPort).
// You can pass additional config via defineConfig({ vite: { ... } }) if needed.
import { defineConfig } from "@lovable.dev/vite-tanstack-config";
import { mcpPlugin } from "@lovable.dev/mcp-js/stacks/tanstack/vite";

// Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
// @cloudflare/vite-plugin builds from this — wrangler.jsonc main alone is insufficient.
export default defineConfig({
  tanstackStart: {
    server: { entry: "server" },
  },
  vite: {
    // Single plugin owns the public /mcp endpoint (+ its [.mcp] companions and
    // the /.well-known/oauth-protected-resource route). The admin-only /mcp-dev
    // endpoint is hand-authored (src/routes/mcp-dev.ts + its own metadata route)
    // because a second mcpPlugin instance would delete this one's generated
    // files (each instance prunes every banner-marked route not in its own set).
    plugins: [mcpPlugin()],
  },


});
