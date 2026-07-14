// Server-only: polls the two Meta Lead Ads Google Sheets, inserts any new
// rows into the `leads` table, and fires the same email pipeline used by the
// website contact form. De-duplicated via `meta_lead_sync_state`.
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { sendLeadEmails } from "@/lib/leads/email.server";

const GATEWAY_URL = "https://connector-gateway.lovable.dev/google_sheets/v4";

interface SheetConfig {
  sheetId: string;
  source: "meta_msme" | "meta_personal_loan";
  label: string;
}

const SHEETS: SheetConfig[] = [
  {
    sheetId: "1-5kJRQVoQxUDD7ay4YJc_4E_3c2BE9HjZpe4DNbCdzY",
    source: "meta_msme",
    label: "MSME/Business Loan",
  },
  {
    sheetId: "1PddzYWd_AUcMBuhtYSAvkAsoS12aj8T8D6EiN50rVrk",
    source: "meta_personal_loan",
    label: "Personal Loan",
  },
];

// Column indices are resolved from the header row on every sync — the MSME
// and Personal Loan sheets have `email` and `phone_number` in DIFFERENT
// orders, and Meta may reorder columns at any time.
type ColKey =
  | "id"
  | "full_name"
  | "phone_number"
  | "email"
  | "campaign_name"
  | "adset_name";

type ColMap = Record<ColKey, number>;

function buildColumnMap(header: string[]): ColMap {
  const idx: Partial<Record<string, number>> = {};
  header.forEach((h, i) => {
    const key = (h ?? "").toString().trim().toLowerCase();
    if (key && idx[key] === undefined) idx[key] = i;
  });
  const need: ColKey[] = [
    "id",
    "full_name",
    "phone_number",
    "email",
    "campaign_name",
    "adset_name",
  ];
  const map: Partial<ColMap> = {};
  for (const k of need) {
    const i = idx[k];
    if (i === undefined) {
      throw new Error(`missing required column '${k}' in sheet header`);
    }
    map[k] = i;
  }
  return map as ColMap;
}

function stripPhonePrefix(raw: string): string {
  const trimmed = (raw ?? "").trim();
  return trimmed.replace(/^p:/i, "").trim();
}

async function readSheet(sheetId: string): Promise<string[][]> {
  const apiKey = process.env.LOVABLE_API_KEY;
  const connectionApiKey = process.env.GOOGLE_SHEETS_API_KEY;
  if (!apiKey || !connectionApiKey) {
    throw new Error("Google Sheets connector not configured");
  }
  const url = `${GATEWAY_URL}/spreadsheets/${sheetId}/values/A:P`;
  const res = await fetch(url, {
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "X-Connection-Api-Key": connectionApiKey,
    },
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Sheets read failed (${res.status}): ${text}`);
  }
  const body = (await res.json().catch(() => ({}))) as { values?: string[][] };
  return body.values ?? [];
}

interface SyncResult {
  source: string;
  processed: number;
  skipped: number;
  failed: number;
  new: number;
}

async function syncSheet(cfg: SheetConfig): Promise<SyncResult> {
  const result: SyncResult = {
    source: cfg.source,
    processed: 0,
    skipped: 0,
    failed: 0,
    new: 0,
  };

  const rows = await readSheet(cfg.sheetId);
  if (rows.length <= 1) {
    console.log(`[meta-sync] ${cfg.source}: sheet empty (or header only)`);
    return result;
  }

  let COL: ColMap;
  try {
    COL = buildColumnMap(rows[0] ?? []);
  } catch (err) {
    console.error(`[meta-sync] ${cfg.source}: header map failed`, err);
    throw err;
  }

  // Collect meta lead ids from rows (skip header at index 0).
  const dataRows = rows.slice(1);
  const metaIds = dataRows
    .map((r) => (r[COL.id] ?? "").toString().trim())
    .filter((id) => id.length > 0);

  if (metaIds.length === 0) {
    console.log(`[meta-sync] ${cfg.source}: no data rows`);
    return result;
  }

  // Fetch already-processed ids in one query.
  const { data: existing, error: existErr } = await supabaseAdmin
    .from("meta_lead_sync_state" as any)
    .select("meta_lead_id")
    .in("meta_lead_id", metaIds);
  if (existErr) {
    throw new Error(`sync-state lookup failed: ${existErr.message}`);
  }
  const processed = new Set(
    ((existing ?? []) as unknown as { meta_lead_id: string }[]).map((r) => r.meta_lead_id),
  );

  const newRows = dataRows.filter((r) => {
    const id = (r[COL.id] ?? "").toString().trim();
    return id && !processed.has(id);
  });

  result.new = newRows.length;
  if (newRows.length === 0) {
    console.log(`[meta-sync] ${cfg.source}: 0 new rows`);
    return result;
  }

  console.log(`[meta-sync] ${cfg.source}: found ${newRows.length} new row(s)`);

  for (const row of newRows) {
    const metaId = (row[COL.id] ?? "").toString().trim();
    const fullName = (row[COL.full_name] ?? "").toString().trim();
    const phone = stripPhonePrefix((row[COL.phone_number] ?? "").toString());
    const email = (row[COL.email] ?? "").toString().trim();
    const campaign = (row[COL.campaign_name] ?? "").toString().trim();
    const adset = (row[COL.adset_name] ?? "").toString().trim();

    if (!fullName || !phone || !email) {
      console.warn(
        `[meta-sync] ${cfg.source}: skipping malformed row ${metaId} (name/phone/email missing)`,
      );
      result.skipped += 1;
      // Record as processed to avoid infinite retry of a permanently broken row.
      await supabaseAdmin
        .from("meta_lead_sync_state" as any)
        .upsert(
          { meta_lead_id: metaId, source_sheet: cfg.source, lead_id: null },
          { onConflict: "meta_lead_id" },
        );
      continue;
    }

    const notes = `Meta Lead Ads — campaign: ${campaign || "n/a"}, adset: ${adset || "n/a"}`;

    const { data: lead, error: insertErr } = await supabaseAdmin
      .from("leads")
      .insert({
        full_name: fullName,
        contact_number: phone,
        email_address: email,
        source_page: cfg.source,
        notes,
        lead_source: "meta_lead_ads",
      })
      .select(
        "id, created_at, full_name, contact_number, email_address, source_page, notes",
      )
      .single();

    if (insertErr || !lead) {
      console.error(
        `[meta-sync] ${cfg.source}: insert failed for ${metaId}`,
        insertErr,
      );
      result.failed += 1;
      // Do NOT mark processed — retry on next run.
      continue;
    }

    const { error: stateErr } = await supabaseAdmin
      .from("meta_lead_sync_state" as any)
      .insert({
        meta_lead_id: metaId,
        source_sheet: cfg.source,
        lead_id: lead.id,
      });
    if (stateErr) {
      console.error(
        `[meta-sync] ${cfg.source}: state insert failed for ${metaId}`,
        stateErr,
      );
      // Continue — email still fires; next run will just re-detect if state row missing.
    }

    try {
      await sendLeadEmails(lead);
    } catch (err) {
      console.error(
        `[meta-sync] ${cfg.source}: email dispatch failed for lead ${lead.id}`,
        err,
      );
    }

    result.processed += 1;
  }

  console.log(
    `[meta-sync] ${cfg.source}: done — processed=${result.processed} skipped=${result.skipped} failed=${result.failed}`,
  );
  return result;
}

export async function syncMetaLeadSheets() {
  const results: SyncResult[] = [];
  for (const cfg of SHEETS) {
    try {
      results.push(await syncSheet(cfg));
    } catch (err) {
      console.error(`[meta-sync] ${cfg.source}: run failed`, err);
      results.push({
        source: cfg.source,
        processed: 0,
        skipped: 0,
        failed: 0,
        new: 0,
      });
    }
  }
  return { ranAt: new Date().toISOString(), results };
}
