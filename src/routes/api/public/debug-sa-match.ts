import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/debug-sa-match")({
  server: {
    handlers: {
      GET: () => {
        const expected = "credunique-sheet-api@credunique.iam.gserviceaccount.com";
        const actual = (process.env.GOOGLE_SHEETS_SA_EMAIL ?? "").trim();
        return new Response(
          JSON.stringify({
            matches: actual === expected,
            hasValue: actual.length > 0,
            lengthDiff: actual.length - expected.length,
          }),
          { headers: { "Content-Type": "application/json" } },
        );
      },
    },
  },
});
