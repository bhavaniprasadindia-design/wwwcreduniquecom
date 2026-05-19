// Server-only: appends a new lead row to the configured Google Sheet via
// Lovable's connector gateway. If the connector is not yet linked or the
// sheet ID is missing, the call no-ops (logged) instead of failing the
// submission.
import { supabaseAdmin } from "@/integrations/supabase/client.server";

const GATEWAY_URL = "https://connector-gateway.lovable.dev/google_sheets/v4";

type LeadRow = {
  id: string;
  created_at: string;
  full_name: string;
  contact_number: string;
  email_address: string;
  source_page: string | null;
};

export async function appendLeadToSheet(lead: LeadRow) {
  const spreadsheetId = process.env.CREDUNIQUE_LEADS_SHEET_ID;
  const apiKey = process.env.LOVABLE_API_KEY;
  const connectionApiKey =
    process.env.STD_GOOGLE_SHEETS_API_KEY ||
    process.env.GOOGLE_SHEETS_CONNECTION_KEY;

  if (!spreadsheetId || !apiKey || !connectionApiKey) {
    console.warn(
      "[leads/sheets] Google Sheets sync skipped — connector or sheet ID not configured yet.",
    );
    return;
  }

  const sheetName = process.env.CREDUNIQUE_LEADS_SHEET_TAB || "Leads";
  const range = `${sheetName}!A:F`;

  const timestamp = new Date(lead.created_at).toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    dateStyle: "medium",
    timeStyle: "short",
  });

  const url = `${GATEWAY_URL}/spreadsheets/${spreadsheetId}/values/${range}:append?valueInputOption=USER_ENTERED`;

  const res = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "x-connector-api-key": connectionApiKey,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      values: [
        [
          timestamp,
          lead.full_name,
          lead.contact_number,
          lead.email_address,
          lead.source_page ?? "contact",
          "new",
        ],
      ],
    }),
  });

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Sheets append failed (${res.status}): ${text}`);
  }

  await supabaseAdmin
    .from("leads")
    .update({ sheet_synced_at: new Date().toISOString() })
    .eq("id", lead.id);
}
