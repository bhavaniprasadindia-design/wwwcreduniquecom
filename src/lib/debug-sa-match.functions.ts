import { createServerFn } from "@tanstack/react-start";

export const checkSaEmailMatch = createServerFn({ method: "GET" }).handler(async () => {
  const expected = "credunique-sheet-api@credunique.iam.gserviceaccount.com";
  const actual = (process.env.GOOGLE_SHEETS_SA_EMAIL ?? "").trim();
  return {
    matches: actual === expected,
    hasValue: actual.length > 0,
    lengthDiff: actual.length - expected.length,
  };
});
