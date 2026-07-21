/**
 * ONE interactive Excel (.xlsx) posting guide for a WHOLE batch (client-safe).
 *
 * The batch is ACCOUNT-CENTRIC: every checked account produced its own unique
 * creative (unique concept + on-image headline + image at its own pixel size),
 * so this sheet has exactly ONE row per generated account — not a concept ×
 * account cross-join.
 *
 * Each row now carries TWO ready-to-paste "post" cells — one English, one
 * Telugu — where each cell combines the headline + caption body + hashtags so
 * the operator can copy a single cell and paste a complete post without
 * manually stitching pieces together.
 *
 * The sheet is interactive: a Status dropdown (Not Started / Scheduled /
 * Posted), a manual "Intended Date" and "Date Posted", conditional formatting
 * (green once Posted; red/orange when an Intended Date has passed and the row
 * is not Posted), a frozen header, an auto-filter and a Summary tab.
 *
 * Posting is 100% manual: the operator decides when to post each row, sets the
 * Status and types the real date. There is NO auto-scheduling anywhere.
 */

import ExcelJS from "exceljs";

const HEADERS = [
  "Network",
  "Account",
  "Status",
  "Scheduling Time",
  "Account Handle",
  "Concept",
  "Post (English)",
  "Post (Telugu)",
  "Image Filename",
  "Date Posted",
];

/** Brand navy used for the header + title band. */
const NAVY = "FF0B1B34";
/** Light gray used for banded (even) data rows. */
const BAND = "FFF3F5F8";
/** Soft green for Posted rows. */
const GREEN = "FFE3F4E6";
/** Soft red/orange for overdue rows. */
const OVERDUE = "FFFCE4E1";

export const STATUS_OPTIONS = ["Not Started", "Scheduled", "Posted"] as const;

/** One generated account = one row in the posting guide. */
export interface BatchXlsxRow {
  /** Network display name, e.g. "Facebook". */
  network: string;
  /** Account label, e.g. "Personal" / "Business" / "Square" / "Vertical" / "Status". */
  account: string;
  /** Short handle shown in the Handle column. */
  handleText: string;
  /** Clickable https URL for the handle ("" when none / not set). */
  handleUrl: string;
  /** Concept name assigned to this account. */
  concept: string;
  /** The on-image headline rendered for this account. */
  headline: string;
  /** Ready-to-paste English caption body. */
  caption: string;
  /** Ready-to-paste Telugu caption body (may be empty for older assets). */
  captionTe?: string;
  /** Space-joined hashtag line (shared across languages). */
  hashtags: string;
  /** Exact image filename inside /images to attach for this row. */
  imageFilename: string;
  /** Current publish state of this asset, shown in the Status column. */
  status?: string;
  /** ISO timestamp for a scheduled post, shown in the Scheduling Time column. */
  scheduledAt?: string | null;
}

export interface BatchXlsxInput {
  rows: BatchXlsxRow[];
  /** When this batch was generated — shown in the sheet so freshness is obvious. */
  generatedOn?: Date;
  /** Campaign name shown on the Summary tab. */
  campaignName?: string;
  /**
   * Google Business Profile posting URL (manual-posting reference only). When
   * set, one extra "Google Business Profile" reference row is appended to the
   * Posting Guide, reusing an existing account's square image + a short caption.
   */
  googleBusinessProfileUrl?: string;
}

/** Combine headline + body + hashtags into ONE ready-to-paste cell. */
function combinePost(headline: string, body: string, hashtags: string): string {
  return [headline, body, hashtags]
    .map((s) => (s ?? "").trim())
    .filter(Boolean)
    .join("\n\n");
}

/** Trim a social caption down to GBP's shorter format (~250 chars, whole words). */
function shortenForGbp(caption: string, max = 250): string {
  const clean = (caption ?? "").replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max);
  const lastSpace = cut.lastIndexOf(" ");
  return `${(lastSpace > 40 ? cut.slice(0, lastSpace) : cut).trim()}…`;
}

function withGoogleBusinessRow(input: BatchXlsxInput): BatchXlsxRow[] {
  const rows = [...input.rows];
  const url = input.googleBusinessProfileUrl?.trim();
  if (!url || rows.length === 0) return rows;

  const source =
    rows.find((r) => r.network === "Instagram" && r.account === "Business") ??
    rows.find((r) => r.network === "Instagram") ??
    rows[0];

  rows.push({
    network: "Google Business Profile",
    account: "Reference",
    handleText: url,
    handleUrl: url,
    concept: source.concept,
    headline: source.headline,
    caption: shortenForGbp(source.caption),
    captionTe: source.captionTe ? shortenForGbp(source.captionTe) : "",
    hashtags: "",
    imageFilename: source.imageFilename,
    status: "",
    scheduledAt: null,
  });
  return rows;
}


function formatGeneratedOn(d: Date): string {
  return d.toLocaleString("en-IN", {
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
}

function colLetter(oneBasedIndex: number): string {
  return String.fromCharCode(64 + oneBasedIndex);
}

export async function buildBatchXlsx(input: BatchXlsxInput): Promise<Blob> {
  const wb = new ExcelJS.Workbook();
  wb.creator = "CredUnique Studio";
  wb.created = new Date();
  const ws = wb.addWorksheet("Posting Guide");

  const rows = withGoogleBusinessRow(input);

  const colCount = HEADERS.length;
  const lastColLetter = colLetter(colCount);

  ws.columns = [
    { key: "network", width: 14 },
    { key: "account", width: 32 },
    { key: "status", width: 14 },
    { key: "scheduled", width: 20 },
    { key: "handle", width: 26 },
    { key: "concept", width: 22 },
    { key: "post_en", width: 70 },
    { key: "post_te", width: 80 },
    { key: "image", width: 40 },
    { key: "date_posted", width: 16 },
  ];

  // --- Row 1: "Generated on" band ------------------------------------------
  const genOn = input.generatedOn ?? new Date();
  ws.mergeCells(`A1:${lastColLetter}1`);
  const genCell = ws.getCell("A1");
  genCell.value = `Generated on: ${formatGeneratedOn(genOn)}`;
  genCell.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 12 };
  genCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: NAVY } };
  genCell.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
  ws.getRow(1).height = 24;

  // --- Row 2: live "X of Y posted" counter ---------------------------------
  const totalRows = rows.length;
  const headerRowNum = 3;
  const firstDataRow = headerRowNum + 1;
  const lastDataRow = headerRowNum + Math.max(totalRows, 0);
  const statusColLetter = colLetter(HEADERS.indexOf("Status") + 1);
  ws.mergeCells(`A2:${lastColLetter}2`);
  const counterCell = ws.getCell("A2");
  counterCell.value = {
    formula: totalRows
      ? `COUNTIF(${statusColLetter}${firstDataRow}:${statusColLetter}${lastDataRow},"Posted")&" of ${totalRows} posted"`
      : `"0 of 0 posted"`,
    result: `0 of ${totalRows} posted`,
  };
  counterCell.font = { bold: true, color: { argb: NAVY }, size: 11 };
  counterCell.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
  ws.getRow(2).height = 20;

  // --- Row 3: column headers -----------------------------------------------
  const header = ws.getRow(headerRowNum);
  HEADERS.forEach((h, i) => {
    header.getCell(i + 1).value = h;
  });
  header.font = { bold: true, color: { argb: "FFFFFFFF" } };
  header.fill = { type: "pattern", pattern: "solid", fgColor: { argb: NAVY } };
  header.alignment = { vertical: "middle" };
  header.height = 22;

  ws.views = [{ state: "frozen", ySplit: headerRowNum }];

  // --- Data rows -----------------------------------------------------------
  const statusLabel = (raw?: string): string => {
    const s = (raw ?? "").toLowerCase();
    if (s === "published" || s === "posted") return "Posted";
    if (s === "scheduled") return "Scheduled";
    if (s === "failed") return "Failed";
    if (s === "partial") return "Partial";
    return "Not Started";
  };
  const formatSchedule = (iso?: string | null): string => {
    if (!iso) return "";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "";
    return d.toLocaleString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    });
  };
  rows.forEach((r, i) => {
    const postEn = combinePost(r.headline, r.caption, r.hashtags);
    const postTe = combinePost(r.headline, r.captionTe ?? "", r.hashtags);
    const row = ws.addRow({
      network: r.network,
      account: r.account,
      status: statusLabel(r.status),
      scheduled: formatSchedule(r.scheduledAt),
      handle: r.handleText,
      concept: r.concept,
      post_en: postEn,
      post_te: postTe,
      image: r.imageFilename,
      date_posted: "",
    });
    row.alignment = { vertical: "top", wrapText: true };

    if (r.handleUrl) {
      const cell = row.getCell("handle");
      cell.value = { text: r.handleText, hyperlink: r.handleUrl };
      cell.font = { color: { argb: "FF0563C1" }, underline: true };
    }

    if (i % 2 === 1) {
      row.eachCell({ includeEmpty: true }, (cell) => {
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: BAND } };
      });
    }
  });

  if (totalRows > 0) {
    const dataRange = `A${firstDataRow}:${lastColLetter}${lastDataRow}`;

    ws.autoFilter = `A${headerRowNum}:${lastColLetter}${headerRowNum}`;

    for (let r = firstDataRow; r <= lastDataRow; r++) {
      ws.getCell(`${statusColLetter}${r}`).dataValidation = {
        type: "list",
        allowBlank: true,
        formulae: [`"${STATUS_OPTIONS.join(",")}"`],
      };
    }

    const scheduledColLetter = colLetter(HEADERS.indexOf("Scheduling Time") + 1);

    ws.addConditionalFormatting({
      ref: dataRange,
      rules: [
        {
          type: "expression",
          priority: 1,
          formulae: [`$${statusColLetter}${firstDataRow}="Posted"`],
          style: { fill: { type: "pattern", pattern: "solid", bgColor: { argb: GREEN } } },
        },
        {
          type: "expression",
          priority: 2,
          formulae: [
            `AND($${statusColLetter}${firstDataRow}<>"Posted",$${scheduledColLetter}${firstDataRow}<>"",DATEVALUE($${scheduledColLetter}${firstDataRow})<TODAY())`,
          ],
          style: { fill: { type: "pattern", pattern: "solid", bgColor: { argb: OVERDUE } } },
        },
      ],
    });
  }

  // --- Summary tab ---------------------------------------------------------
  const sum = wb.addWorksheet("Summary");
  sum.columns = [
    { key: "k", width: 26 },
    { key: "v", width: 60 },
  ];
  const addKV = (k: string, v: string) => {
    const row = sum.addRow({ k, v });
    row.getCell("k").font = { bold: true };
  };
  const title = sum.addRow({ k: input.campaignName || "CredUnique Batch", v: "" });
  sum.mergeCells(`A1:B1`);
  title.getCell("k").font = { bold: true, size: 14, color: { argb: "FFFFFFFF" } };
  title.getCell("k").fill = { type: "pattern", pattern: "solid", fgColor: { argb: NAVY } };
  title.height = 26;
  sum.addRow({});
  addKV("Generated", formatGeneratedOn(genOn));
  addKV("Total creatives", String(totalRows));
  const networks = [...new Set(rows.map((r) => r.network))];
  addKV("Networks", networks.join(", ") || "—");
  addKV("Accounts", rows.map((r) => `${r.network} ${r.account}`).join("; ") || "—");
  sum.addRow({});
  addKV(
    "How to post",
    "Open the Posting Guide tab. Each row is one account. Copy the Post (English) OR Post (Telugu) cell — each already includes the headline, caption body and hashtags together — and paste it as the post text. Set the Status dropdown and type the Intended/Posted dates: rows turn green when posted and red when an intended date has passed.",
  );

  const buf = await wb.xlsx.writeBuffer();
  return new Blob([buf], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
}
