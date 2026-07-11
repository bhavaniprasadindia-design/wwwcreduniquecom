/**
 * ONE interactive Excel (.xlsx) posting guide for a WHOLE batch (client-safe).
 *
 * The batch is ACCOUNT-CENTRIC: every checked account produced its own unique
 * creative (unique concept + on-image headline + image at its own pixel size),
 * so this sheet has exactly ONE row per generated account — not a concept ×
 * account cross-join. Each row carries the ready-to-paste caption + hashtags and
 * the exact image filename to attach.
 *
 * The sheet is interactive: a Status dropdown (Not Started / Scheduled /
 * Posted), a manual "Intended Date" and "Date Posted", conditional formatting
 * (green once Posted; red/orange when an Intended Date has passed and the row is
 * not Posted), a frozen header, an auto-filter and a Summary tab.
 *
 * Posting is 100% manual: the operator decides when to post each row, sets the
 * Status and types the real date. There is NO auto-scheduling anywhere.
 */

import ExcelJS from "exceljs";

const HEADERS = [
  "Network",
  "Account",
  "Account Handle",
  "Concept",
  "On-Image Headline",
  "Ready-to-Paste Caption",
  "Hashtags",
  "Image Filename",
  "Status",
  "Intended Date",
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
  /** Ready-to-paste caption (already tailored to the platform). */
  caption: string;
  /** Space-joined hashtag line. */
  hashtags: string;
  /** Exact image filename inside /images to attach for this row. */
  imageFilename: string;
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
   * No new image is generated and no API is called.
   */
  googleBusinessProfileUrl?: string;
}

/** Trim a social caption down to GBP's shorter format (~250 chars, whole words). */
function shortenForGbp(caption: string, max = 250): string {
  const clean = (caption ?? "").replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max);
  const lastSpace = cut.lastIndexOf(" ");
  return `${(lastSpace > 40 ? cut.slice(0, lastSpace) : cut).trim()}…`;
}

/**
 * Append a Google Business Profile reference row derived from an existing
 * generated creative — preferring the Instagram Business (square) row — so the
 * operator can post the same image + a short caption manually to GBP. Returns
 * the original rows unchanged when no URL is supplied or there is nothing to reuse.
 */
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
    hashtags: "",
    imageFilename: source.imageFilename,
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
  // Supports single-letter columns (A–Z); this sheet has ≤ 26 columns.
  return String.fromCharCode(64 + oneBasedIndex);
}

/**
 * Build the whole-batch posting guide as a real, interactive .xlsx Blob. One
 * flat "Posting Guide" sheet (one row per generated account) plus a "Summary"
 * tab. Includes a Status dropdown, manual dates, conditional formatting, frozen
 * header and auto-filter.
 */
export async function buildBatchXlsx(input: BatchXlsxInput): Promise<Blob> {
  const wb = new ExcelJS.Workbook();
  wb.creator = "CredUnique Studio";
  wb.created = new Date();
  const ws = wb.addWorksheet("Posting Guide");

  // Append the Google Business Profile reference row (if a URL was supplied).
  const rows = withGoogleBusinessRow(input);

  const colCount = HEADERS.length;
  const lastColLetter = colLetter(colCount);

  ws.columns = [
    { key: "network", width: 14 },
    { key: "account", width: 12 },
    { key: "handle", width: 26 },
    { key: "concept", width: 22 },
    { key: "headline", width: 30 },
    { key: "caption", width: 70 },
    { key: "hashtags", width: 40 },
    { key: "image", width: 40 },
    { key: "status", width: 14 },
    { key: "intended", width: 16 },
    { key: "date_posted", width: 16 },
  ];

  // --- Row 1: "Generated on" band (merged across all columns) ---------------
  const genOn = input.generatedOn ?? new Date();
  ws.mergeCells(`A1:${lastColLetter}1`);
  const genCell = ws.getCell("A1");
  genCell.value = `Generated on: ${formatGeneratedOn(genOn)}`;
  genCell.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 12 };
  genCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: NAVY } };
  genCell.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
  ws.getRow(1).height = 24;

  // --- Row 2: live "X of Y posted" progress counter -------------------------
  const totalRows = input.rows.length;
  const headerRowNum = 3;
  const firstDataRow = headerRowNum + 1;
  const lastDataRow = headerRowNum + Math.max(totalRows, 0);
  const statusColLetter = colLetter(HEADERS.indexOf("Status") + 1); // "I"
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

  // --- Row 3: column headers ------------------------------------------------
  const header = ws.getRow(headerRowNum);
  HEADERS.forEach((h, i) => {
    header.getCell(i + 1).value = h;
  });
  header.font = { bold: true, color: { argb: "FFFFFFFF" } };
  header.fill = { type: "pattern", pattern: "solid", fgColor: { argb: NAVY } };
  header.alignment = { vertical: "middle" };
  header.height = 22;

  // Freeze the info band + header so they stay visible while scrolling.
  ws.views = [{ state: "frozen", ySplit: headerRowNum }];

  // --- Data rows ------------------------------------------------------------
  input.rows.forEach((r, i) => {
    const content = [r.caption, r.hashtags].map((s) => (s ?? "").trim()).filter(Boolean).join("\n\n");
    const row = ws.addRow({
      network: r.network,
      account: r.account,
      handle: r.handleText,
      concept: r.concept,
      headline: r.headline,
      caption: content,
      hashtags: r.hashtags,
      image: r.imageFilename,
      status: "Not Started",
      intended: "",
      date_posted: "",
    });
    row.alignment = { vertical: "top", wrapText: true };

    // Clickable handle — but never hyperlink a blank handle.
    if (r.handleUrl) {
      const cell = row.getCell("handle");
      cell.value = { text: r.handleText, hyperlink: r.handleUrl };
      cell.font = { color: { argb: "FF0563C1" }, underline: true };
    }

    // Light banded shading (alternating) purely for readability.
    if (i % 2 === 1) {
      row.eachCell({ includeEmpty: true }, (cell) => {
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: BAND } };
      });
    }
  });

  if (totalRows > 0) {
    const dataRange = `A${firstDataRow}:${lastColLetter}${lastDataRow}`;

    // Auto-filter across the header row.
    ws.autoFilter = `A${headerRowNum}:${lastColLetter}${headerRowNum}`;

    // Status dropdown on every data row.
    for (let r = firstDataRow; r <= lastDataRow; r++) {
      ws.getCell(`${statusColLetter}${r}`).dataValidation = {
        type: "list",
        allowBlank: true,
        formulae: [`"${STATUS_OPTIONS.join(",")}"`],
      };
    }

    const intendedColLetter = colLetter(HEADERS.indexOf("Intended Date") + 1); // "J"

    // Conditional formatting: Posted → green; overdue (intended date passed and
    // not posted) → red/orange. Formulae are relative to the first data row.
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
            `AND($${statusColLetter}${firstDataRow}<>"Posted",$${intendedColLetter}${firstDataRow}<>"",$${intendedColLetter}${firstDataRow}<TODAY())`,
          ],
          style: { fill: { type: "pattern", pattern: "solid", bgColor: { argb: OVERDUE } } },
        },
      ],
    });
  }

  // --- Summary tab ----------------------------------------------------------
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
  const networks = [...new Set(input.rows.map((r) => r.network))];
  addKV("Networks", networks.join(", ") || "—");
  addKV("Accounts", input.rows.map((r) => `${r.network} ${r.account}`).join("; ") || "—");
  sum.addRow({});
  addKV(
    "How to post",
    "Open the Posting Guide tab. Each row is one account with ready-to-paste caption + hashtags and the image filename to attach. Set the Status dropdown and type the Intended/Posted dates — rows turn green when posted and red when an intended date has passed.",
  );

  const buf = await wb.xlsx.writeBuffer();
  return new Blob([buf], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
}
