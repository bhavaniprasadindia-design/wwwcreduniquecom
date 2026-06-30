// Server-only helpers for the Studio Leads CRM.
//
// Google Sheets is the source of truth for lead management (per project
// decision). These helpers read the configured lead sheet and write status
// changes back to it via Lovable's connector gateway. They never touch the
// public capture pipeline — capture still appends rows in
// `src/lib/leads/sheets.server.ts`.

const GATEWAY_URL = "https://connector-gateway.lovable.dev/google_sheets/v4";

export interface SheetLead {
  /** 1-based row number in the sheet — used to target status writes. */
  rowNumber: number;
  date: string;
  name: string;
  contact: string;
  email: string;
  source: string;
  status: string;
}

export interface SheetLeadsResult {
  spreadsheetId: string | null;
  tab: string | null;
  leads: SheetLead[];
  configured: boolean;
  error?: string;
}

function gatewayEnv() {
  return {
    spreadsheetId: process.env.CREDUNIQUE_LEADS_SHEET_ID ?? null,
    apiKey: process.env.LOVABLE_API_KEY ?? null,
    connectionApiKey: process.env.GOOGLE_SHEETS_API_KEY ?? null,
    preferredTab: process.env.CREDUNIQUE_LEADS_SHEET_TAB || "Sheet1",
  };
}

function isHeaderRow(row: string[]): boolean {
  const joined = row.join(" ").toLowerCase();
  return (
    joined.includes("name") ||
    joined.includes("email") ||
    joined.includes("timestamp") ||
    joined.includes("contact")
  );
}

async function fetchValues(
  spreadsheetId: string,
  apiKey: string,
  connectionApiKey: string,
  tab: string,
): Promise<{ ok: boolean; status: number; values: string[][]; text?: string }> {
  const range = `${tab}!A:F`;
  const url = `${GATEWAY_URL}/spreadsheets/${spreadsheetId}/values/${range}`;
  const res = await fetch(url, {
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "X-Connection-Api-Key": connectionApiKey,
    },
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    return { ok: false, status: res.status, values: [], text };
  }
  const body = (await res.json().catch(() => ({}))) as { values?: string[][] };
  return { ok: true, status: 200, values: body.values ?? [] };
}

/** Read all leads from the configured Google Sheet, newest first. */
export async function readLeadsFromSheet(): Promise<SheetLeadsResult> {
  const { spreadsheetId, apiKey, connectionApiKey, preferredTab } = gatewayEnv();

  if (!spreadsheetId || !apiKey || !connectionApiKey) {
    return {
      spreadsheetId,
      tab: null,
      leads: [],
      configured: false,
      error: "Google Sheets connector or sheet ID is not configured.",
    };
  }

  let tab = preferredTab;
  let result = await fetchValues(spreadsheetId, apiKey, connectionApiKey, tab);

  // Tab-name fallback, mirroring the capture pipeline.
  if (
    !result.ok &&
    result.status === 400 &&
    (result.text ?? "").includes("Unable to parse range") &&
    preferredTab !== "Sheet1"
  ) {
    tab = "Sheet1";
    result = await fetchValues(spreadsheetId, apiKey, connectionApiKey, tab);
  }

  if (!result.ok) {
    return {
      spreadsheetId,
      tab,
      leads: [],
      configured: true,
      error: `Could not read the lead sheet (${result.status}).`,
    };
  }

  const rows = result.values;
  const leads: SheetLead[] = [];

  rows.forEach((row, index) => {
    // Skip an obvious header row in position 0.
    if (index === 0 && isHeaderRow(row)) return;
    const cells = [0, 1, 2, 3, 4, 5].map((i) => (row[i] ?? "").toString().trim());
    // Ignore fully empty rows.
    if (cells.every((c) => c === "")) return;
    leads.push({
      rowNumber: index + 1, // 1-based sheet row
      date: cells[0],
      name: cells[1],
      contact: cells[2],
      email: cells[3],
      source: cells[4] || "—",
      status: (cells[5] || "new").toLowerCase(),
    });
  });

  // Newest first (sheet appends at the bottom).
  leads.reverse();

  return { spreadsheetId, tab, leads, configured: true };
}

/** Write a new status into column F of a specific sheet row. */
export async function writeLeadStatus(
  rowNumber: number,
  status: string,
): Promise<{ ok: boolean; error?: string }> {
  const { spreadsheetId, apiKey, connectionApiKey, preferredTab } = gatewayEnv();
  if (!spreadsheetId || !apiKey || !connectionApiKey) {
    return { ok: false, error: "Google Sheets connector is not configured." };
  }

  const writeTo = async (tab: string) => {
    const range = `${tab}!F${rowNumber}`;
    const url = `${GATEWAY_URL}/spreadsheets/${spreadsheetId}/values/${range}?valueInputOption=USER_ENTERED`;
    return fetch(url, {
      method: "PUT",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "X-Connection-Api-Key": connectionApiKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ values: [[status]] }),
    });
  };

  let res = await writeTo(preferredTab);
  if (!res.ok && res.status === 400 && preferredTab !== "Sheet1") {
    const text = await res.text().catch(() => "");
    if (text.includes("Unable to parse range")) {
      res = await writeTo("Sheet1");
    }
  }

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    return { ok: false, error: `Status update failed (${res.status}): ${text}` };
  }
  return { ok: true };
}
