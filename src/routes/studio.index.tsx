import { createFileRoute, redirect } from "@tanstack/react-router";

/**
 * The Studio is Creative-first: the root /studio route redirects straight to
 * Creative Studio, which is now the default landing page after login. The
 * Dashboard still exists at /studio/dashboard.
 */
export const Route = createFileRoute("/studio/")({
  beforeLoad: () => {
    throw redirect({ to: "/studio/creative", search: {} });
  },
});
