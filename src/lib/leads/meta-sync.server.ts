// Server-only: polls the two Meta Lead Ads Google Sheets, inserts any new
// rows into the `leads` table, and fires the same email pipeline used by the
// website contact form. De-duplicated via `meta_lead_sync_state`.
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { sendLeadEmails } from "@/lib/leads/email.server";

interface SheetConfig {
  sheetId: string;
  source:
    | "meta_msme"
    | "meta_personal_loan"
    | "meta_restructuring"
    | "meta_doctors_unsecured"
    | "meta_business_owners_unsecured"
    | "meta_partners_referral"
    | "meta_home_loan"
    | "meta_mortgage_loan";
  label: string;
  tabName?: string;
}

const SHEETS: SheetConfig[] = [
  {
    // Repurposed sheet — previously used for MSME leads; now the destination for
    // the "BusinessOwners_Unsecured_Leads_Jul2026" Meta campaign. Leads land in
    // the "Sheet2" tab (gid=1123776604) with standard Meta headers.
    sheetId: "1-5kJRQVoQxUDD7ay4YJc_4E_3c2BE9HjZpe4DNbCdzY",
    source: "meta_business_owners_unsecured",
    label: "Business Owners Unsecured Loan",
    tabName: "Sheet2",
  },
  {
    sheetId: "1PddzYWd_AUcMBuhtYSAvkAsoS12aj8T8D6EiN50rVrk",
    source: "meta_personal_loan",
    label: "Personal Loan",
  },
  {
    sheetId: "1HKN9pFKAvl9GTJ9IVXKPtozfsoktlIkybFfp63hMXQE",
    source: "meta_restructuring",
    label: "Loan Restructuring",
    tabName: "sheet3",
  },
  {
    // Doctors Instant Form ("Doctors Unsecured Loan Form 290726") after the
    // Meta account rebuild. Leads land in the "Sheet1" tab (gid=1481354471);
    // the same file also holds an archived "old one" tab (gid=0) that must
    // never be synced — hence the explicit tabName.
    sheetId: "10LfVdTZTTvbF8Eat9Sve0d7e4try-iNvZ7C4SGE5MO4",
    source: "meta_doctors_unsecured",
    label: "Doctors Unsecured Business Loan",
    tabName: "Sheet1",
  },

  {
    // Partner Referral Form (custom field: your_role_/_partner_type).
    sheetId: "1MxNSl43kZV07Nwu_ZT4vSEoK8d7PCOiJ8LX_z8s8uhc",
    source: "meta_partners_referral",
    label: "Partner Referral",
  },
  {
    // Home Loan Instant Form — single "Sheet1" tab (gid=0). Custom questions:
    // what_are_you_looking_for?, employment_type,
    // approximate_loan_amount_needed?, best_time_to_reach_you.
    sheetId: "1jVkM85MAbsvWNSZ5AHFzgn01aKOHsl1ze-ynkK3sa-8",
    source: "meta_home_loan",
    label: "Home Loan",
  },
  {
    // Mortgage Loan Instant Form — single "Sheet1" tab (gid=0). Custom questions:
    // property_type, is_the_property_fully_owned,_or_under_an_existing_loan?,
    // what's_the_funding_for?, employment_type, approximate_loan_amount_needed.
    sheetId: "1cymff518Znaz787HmPC-1QUtu3FcQ7MYy4YclBCh7dw",
    source: "meta_mortgage_loan",
    label: "Mortgage Loan",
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

/** Optional columns — captured when present, never required. */
type OptionalColKey =
  | "partner_type"
  | "looking_for"
  | "employment_type"
  | "loan_amount"
  | "best_time"
  | "property_type"
  | "property_ownership"
  | "funding_purpose";

type ColMap = Record<ColKey, number> & Partial<Record<OptionalColKey, number>>;

/** Human labels used when appending optional answers to the lead notes. */
const OPTIONAL_COLUMN_LABELS: Record<OptionalColKey, string> = {
  partner_type: "partner type",
  looking_for: "looking for",
  employment_type: "employment type",
  loan_amount: "loan amount needed",
  best_time: "best time to reach",
  property_type: "property type",
  property_ownership: "property ownership",
  funding_purpose: "funding purpose",
};

const OPTIONAL_COLUMN_ALIASES: Record<OptionalColKey, string[]> = {
  partner_type: [
    "your_role_/_partner_type",
    "your role / partner type",
    "your role partner type",
    "partner_type",
    "partner type",
    "your role",
    "role",
  ],
  looking_for: [
    "what_are_you_looking_for?",
    "what are you looking for?",
    "what are you looking for",
    "what_are_you_looking_for",
    "looking for",
    "looking_for",
  ],
  employment_type: [
    "employment_type",
    "employment type",
    "employment_type?",
    "employment type?",
    "employment",
  ],
  loan_amount: [
    "approximate_loan_amount_needed?",
    "approximate loan amount needed?",
    "approximate_loan_amount_needed",
    "approximate loan amount needed",
    "loan amount needed",
    "loan_amount_needed",
    "loan amount",
    "loan_amount",
  ],
  best_time: [
    "best_time_to_reach_you",
    "best time to reach you",
    "best_time_to_reach_you?",
    "best time to reach you?",
    "best time to reach",
    "best_time_to_reach",
  ],
  property_type: ["property_type", "property type", "property_type?", "property type?"],
  property_ownership: [
    "is_the_property_fully_owned,_or_under_an_existing_loan?",
    "is the property fully owned, or under an existing loan?",
    "is the property fully owned or under an existing loan?",
    "is the property fully owned or under an existing loan",
    "is_the_property_fully_owned_or_under_an_existing_loan",
    "property ownership",
    "property_ownership",
  ],
  funding_purpose: [
    "what's_the_funding_for?",
    "what's the funding for?",
    "whats_the_funding_for?",
    "whats the funding for?",
    "what is the funding for?",
    "what is the funding for",
    "funding purpose",
    "funding_purpose",
    "funding for",
  ],
};

const COLUMN_ALIASES: Record<ColKey, string[]> = {
  id: ["id", "lead_id", "lead id"],
  full_name: [
    "full_name",
    "full name",
    "name",
    "your name",
    "customer_name",
    "customer name",
    "applicant_name",
    "applicant name",
    "contact_name",
    "contact name",
  ],
  phone_number: [
    "phone_number",
    "phone number",
    "phone",
    "phone no",
    "phone_no",
    "mobile",
    "mobile_number",
    "mobile number",
    "mobile no",
    "mobile_no",
    "contact",
    "contact_number",
    "contact number",
    "whatsapp",
    "whatsapp number",
    "whatsapp_number",
  ],
  email: [
    "email",
    "email_address",
    "email address",
    "e-mail",
    "e mail",
    "email id",
    "email_id",
    "your email",
  ],
  campaign_name: ["campaign_name", "campaign name", "campaign"],
  adset_name: ["adset_name", "adset name", "adset", "ad_set_name", "ad set name"],
};

function normalizeHeader(h: string): string {
  // Lowercase, replace underscores/hyphens with space, collapse whitespace.
  return (h ?? "")
    .toString()
    .trim()
    .toLowerCase()
    .replace(/[_\-]+/g, " ")
    .replace(/\s+/g, " ");
}

function buildColumnMap(header: string[]): ColMap {
  const idx: Partial<Record<string, number>> = {};
  header.forEach((h, i) => {
    const key = normalizeHeader(h);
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
    const aliases = COLUMN_ALIASES[k] ?? [k];
    const i = aliases
      .map((alias) => idx[normalizeHeader(alias)])
      .find((n) => n !== undefined);
    if (i === undefined) {
      throw new Error(
        `missing required column '${k}' in sheet header (accepted: ${aliases.join(", ")}; saw: ${header.join(" | ")})`,
      );
    }
    map[k] = i;
  }
  for (const k of Object.keys(OPTIONAL_COLUMN_ALIASES) as OptionalColKey[]) {
    const i = OPTIONAL_COLUMN_ALIASES[k]
      .map((alias) => idx[normalizeHeader(alias)])
      .find((n) => n !== undefined);
    if (i !== undefined) (map as Partial<ColMap>)[k] = i;
  }
  return map as ColMap;
}


function stripPhonePrefix(raw: string): string {
  const trimmed = (raw ?? "").trim();
  return trimmed.replace(/^p:/i, "").trim();
}

// ---------------------------------------------------------------------------
// Direct Google Sheets access via service-account JWT Bearer (RFC 7523).
// We authenticate directly against Google (own 300/min per-project quota)
// instead of routing through Lovable's shared connector-gateway (1500/min
// bucket shared with every other tenant).
// ---------------------------------------------------------------------------

const SHEETS_SCOPE = "https://www.googleapis.com/auth/spreadsheets.readonly";
const TOKEN_URL = "https://oauth2.googleapis.com/token";

let cachedToken: { token: string; expiresAt: number } | null = null;

function b64urlEncode(input: ArrayBuffer | Uint8Array | string): string {
  let bytes: Uint8Array;
  if (typeof input === "string") {
    bytes = new TextEncoder().encode(input);
  } else if (input instanceof Uint8Array) {
    bytes = input;
  } else {
    bytes = new Uint8Array(input);
  }
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/=+$/g, "").replace(/\+/g, "-").replace(/\//g, "_");
}

function pemToPkcs8(pem: string): ArrayBuffer {
  const normalized = pem.replace(/\\n/g, "\n").trim();
  const body = normalized
    .replace(/-----BEGIN [^-]+-----/g, "")
    .replace(/-----END [^-]+-----/g, "")
    .replace(/\s+/g, "");
  if (!body) throw new Error("empty PEM body");
  const bin = atob(body);
  const buf = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
  return buf.buffer;
}

async function getAccessToken(): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  if (cachedToken && cachedToken.expiresAt - 60 > now) {
    return cachedToken.token;
  }

  const email = process.env.GOOGLE_SHEETS_SA_EMAIL;
  const pk = process.env.GOOGLE_SHEETS_SA_PRIVATE_KEY;
  if (!email || !pk) {
    throw new Error(
      "Google service account not configured (missing GOOGLE_SHEETS_SA_EMAIL or GOOGLE_SHEETS_SA_PRIVATE_KEY)",
    );
  }

  const header = { alg: "RS256", typ: "JWT" };
  const payload = {
    iss: email,
    scope: SHEETS_SCOPE,
    aud: TOKEN_URL,
    iat: now,
    exp: now + 3600,
  };
  const signingInput = `${b64urlEncode(JSON.stringify(header))}.${b64urlEncode(JSON.stringify(payload))}`;

  let key: CryptoKey;
  try {
    key = await crypto.subtle.importKey(
      "pkcs8",
      pemToPkcs8(pk),
      { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
      false,
      ["sign"],
    );
  } catch (err) {
    throw new Error(
      `GOOGLE_SHEETS_SA_PRIVATE_KEY appears malformed (PKCS8 import failed): ${(err as Error).message}`,
    );
  }

  const sig = await crypto.subtle.sign(
    "RSASSA-PKCS1-v1_5",
    key,
    new TextEncoder().encode(signingInput),
  );
  const jwt = `${signingInput}.${b64urlEncode(sig)}`;

  const res = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: jwt,
    }),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Google token exchange failed (${res.status}): ${text}`);
  }
  const body = (await res.json()) as { access_token?: string; expires_in?: number };
  if (!body.access_token) {
    throw new Error("Google token response missing access_token");
  }
  cachedToken = {
    token: body.access_token,
    expiresAt: now + (body.expires_in ?? 3600),
  };
  return cachedToken.token;
}

async function readSheet(sheetId: string, tabName?: string): Promise<string[][]> {
  const token = await getAccessToken();
  const range = `${tabName ? encodeURIComponent(tabName) + "!" : ""}A:Z`;
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${sheetId}/values/${range}`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    if (res.status === 403) {
      console.error(
        `[meta-sync] 403 PERMISSION_DENIED reading sheet ${sheetId} — verify the service account (${process.env.GOOGLE_SHEETS_SA_EMAIL ?? "?"}) has Viewer access to this spreadsheet. Response: ${text}`,
      );
    }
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

  const rows = await readSheet(cfg.sheetId, cfg.tabName);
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

    // Append every optional/custom-question answer present in this sheet.
    const extras: string[] = [];
    for (const k of Object.keys(OPTIONAL_COLUMN_LABELS) as OptionalColKey[]) {
      const i = COL[k];
      if (i === undefined) continue;
      const value = (row[i] ?? "").toString().trim();
      if (value) extras.push(`${OPTIONAL_COLUMN_LABELS[k]}: ${value}`);
    }

    const notes =
      `Meta Lead Ads — campaign: ${campaign || "n/a"}, adset: ${adset || "n/a"}` +
      (extras.length ? `, ${extras.join(", ")}` : "");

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
