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
    plugins: [
      // Public business endpoint at /mcp. No auth, so no OAuth metadata route
      // (the admin endpoint below owns /.well-known/oauth-protected-resource).
      mcpPlugin({ protectedResourceMetadataRoute: false }),
      // Admin-only developer endpoint at /mcp-dev. Requires Supabase OAuth
      // sign-in; each tool additionally enforces the `admin` role. restRoutes
      // is disabled so it doesn't collide with /mcp's [.mcp] companion routes.
      mcpPlugin({
        mcpEntry: "src/lib/mcp/index-dev.ts",
        path: "/mcp-dev",
        restRoutes: false,
      }),
    ],
  },

});
