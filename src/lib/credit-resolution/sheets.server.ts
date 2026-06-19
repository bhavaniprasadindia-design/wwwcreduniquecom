// Server-only: appends a new credit resolution request to the configured
// Google Sheet ("Credit Resolution" tab) via Lovable's connector gateway.
// No-ops (logged) if the connector or sheet ID is not configured.
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import type { CreditResolutionRow } from "./email.server";

const GATEWAY_URL = "https://connector-gateway.lovable.dev/google_sheets/v4";
const SHEET_TAB = "Credit Resolution";

export async function appendCreditResolutionToSheet(row: CreditResolutionRow) {
  const spreadsheetId = process.env.CREDUNIQUE_LEADS_SHEET_ID;
  const apiKey = process.env.LOVABLE_API_KEY;
  const connectionApiKey = process.env.GOOGLE_SHEETS_API_KEY;

  if (!spreadsheetId || !apiKey || !connectionApiKey) {
    console.warn(
      "[credit-resolution/sheets] Google Sheets sync skipped — connector or sheet ID not configured yet.",
    );
    return;
  }

  const timestamp = new Date(row.created_at).toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    dateStyle: "medium",
    timeStyle: "short",
  });

  const overdues =
    row.has_overdues === null || row.has_overdues === undefined
      ? ""
      : row.has_overdues
        ? "Yes"
        : "No";

  const values = [
    [
      timestamp,
      row.case_reference ?? "",
      row.lead_priority ?? "",
      row.full_name,
      row.contact_number,
      row.email_address,
      row.city ?? "",
      row.occupation ?? "",
      row.employment_type ?? "",
      row.monthly_income_range ?? "",
      row.funding_objective ?? "",
      row.preferred_contact_time ?? "",
      row.credit_score_range ?? "",
      overdues,
      (row.credit_challenges ?? []).join(", "),
      row.report_path ? "Yes" : "No",
      row.utm_source ?? "",
      row.utm_medium ?? "",
      row.utm_campaign ?? "",
      row.referrer ?? "",
      row.landing_page ?? "",
      "new",
    ],
  ];

  const range = `${SHEET_TAB}!A:V`;
  const url = `${GATEWAY_URL}/spreadsheets/${spreadsheetId}/values/${range}:append?valueInputOption=USER_ENTERED`;

  const res = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "X-Connection-Api-Key": connectionApiKey,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ values }),
  });

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Sheets append failed (${res.status}): ${text}`);
  }

  await supabaseAdmin
    .from("credit_resolution_requests")
    .update({ sheet_synced_at: new Date().toISOString() })
    .eq("id", row.id);
}
