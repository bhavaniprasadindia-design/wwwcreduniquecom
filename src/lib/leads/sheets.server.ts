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
  notes?: string | null;
};

export async function appendLeadToSheet(lead: LeadRow) {
  const spreadsheetId = process.env.CREDUNIQUE_LEADS_SHEET_ID;
  const apiKey = process.env.LOVABLE_API_KEY;
  const connectionApiKey = process.env.GOOGLE_SHEETS_API_KEY;

  if (!spreadsheetId || !apiKey || !connectionApiKey) {
    console.warn(
      "[leads/sheets] Google Sheets sync skipped — connector or sheet ID not configured yet.",
    );
    return;
  }

  const preferredSheetName = process.env.CREDUNIQUE_LEADS_SHEET_TAB || "Sheet1";

  const timestamp = new Date(lead.created_at).toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    dateStyle: "medium",
    timeStyle: "short",
  });

  const values = [
    [
      timestamp,
      lead.full_name,
      lead.contact_number,
      lead.email_address,
      lead.source_page ?? "contact",
      "new",
      lead.notes ?? "",
    ],
  ];

  const appendToRange = async (sheetName: string) => {
    const range = `${sheetName}!A:G`;
    const url = `${GATEWAY_URL}/spreadsheets/${spreadsheetId}/values/${range}:append?valueInputOption=USER_ENTERED`;

    return fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "X-Connection-Api-Key": connectionApiKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ values }),
    });
  };

  let res = await appendToRange(preferredSheetName);
  if (!res.ok && preferredSheetName === "Leads") {
    const text = await res.text().catch(() => "");
    if (res.status === 400 && text.includes("Unable to parse range")) {
      console.warn('[leads/sheets] Preferred tab "Leads" missing, retrying with "Sheet1".');
      res = await appendToRange("Sheet1");
    } else {
      throw new Error(`Sheets append failed (${res.status}): ${text}`);
    }
  }

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Sheets append failed (${res.status}): ${text}`);
  }

  await supabaseAdmin
    .from("leads")
    .update({ sheet_synced_at: new Date().toISOString() })
    .eq("id", lead.id);
}
