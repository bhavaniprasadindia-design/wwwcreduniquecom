// Hand-authored OAuth protected-resource metadata (RFC 9728) for the admin-only
// /mcp-dev endpoint. Served at a dev-specific path so it doesn't collide with
// the public endpoint's plugin-generated /.well-known/oauth-protected-resource.
import { createFileRoute } from "@tanstack/react-router";
import { createTanStackOAuthProtectedResourceMetadataHandler } from "@lovable.dev/mcp-js/stacks/tanstack";

import mcp from "../../lib/mcp/index-dev";

export const Route = createFileRoute(
  "/.well-known/oauth-protected-resource-dev",
)({
  server: {
    handlers: {
      ANY: createTanStackOAuthProtectedResourceMetadataHandler(mcp, {
        resourcePath: "/mcp-dev",
        metadataPath: "/.well-known/oauth-protected-resource-dev",
        trustForwardedHost: true,
      }),
    },
  },
});
