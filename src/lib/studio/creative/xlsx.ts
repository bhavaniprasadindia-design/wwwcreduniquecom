/**
 * ONE Excel (.xlsx) posting guide for a WHOLE batch (client-safe).
 *
 * Replaces the old per-concept `content.csv` files with a single real .xlsx at
 * the root of the campaign zip. Every concept lives in one flat sheet — one row
 * per (concept × platform × account) — so the operator can filter/sort by
 * Concept but only ever opens one file.
 *
 * The platform/account list is NOT hardcoded: it is pulled from PLATFORM_ACCOUNTS
 * (the accounts configured in Brand Assets), so adding a platform+accounts there
 * scales the sheet automatically with no change here. Each business row uses the
 * per-platform business caption; each personal row uses the per-platform founder
 * caption — so every row is genuinely distinct, ready-to-paste text.
 *
 * Posting is 100% manual: the operator downloads the batch and decides when to
 * post each row. When they post a row they tick "Posted" and type the real date
 * into "Date Posted". There is NO auto-scheduling / day-of-week logic anywhere.
 */

import ExcelJS from "exceljs";
import { captionFor, personalCaptionFor, type PublishingPackage } from "./formats";
import {
  PLATFORM_ACCOUNTS,
  csvHandle,
  rawHandle,
  HANDLE_NOT_SET,
  type PlatformAccount,
} from "./handles";

const HEADERS = [
  "Concept",
  "Platform",
  "Account Handle",
  "Account Type",
  "Ready-to-Paste Content",
  "Image Filename",
  "Posted",
  "Date Posted",
];

/** Brand navy used for the header + title band. */
const NAVY = "FF0B1B34";
/** Light gray used for banded (even) data rows. */
const BAND = "FFF3F5F8";

function hashtagLine(pkg: PublishingPackage | null | undefined, key: string): string {
  const tags = pkg?.hashtags?.[key];
  return tags && tags.length ? tags.join(" ") : "";
}

/** Business-voice block: on-image title/hook + per-platform caption + hashtags. */
function businessBlock(
  pkg: PublishingPackage | null | undefined,
  acct: PlatformAccount,
): string {
  if (!pkg) return "";
  const caption = captionFor(pkg, acct.hashtagKey);
  return [pkg.title, caption, hashtagLine(pkg, acct.hashtagKey)]
    .map((s) => (s ?? "").trim())
    .filter(Boolean)
    .join("\n\n");
}

/** Personal-voice block: per-platform founder caption + hashtags. */
function personalBlock(
  personal: Record<string, string> | string | null | undefined,
  pkg: PublishingPackage | null | undefined,
  acct: PlatformAccount,
): string {
  const body =
    personalCaptionFor(personal, acct.hashtagKey) || captionFor(pkg, acct.hashtagKey);
  return [body, hashtagLine(pkg, acct.hashtagKey)]
    .map((s) => (s ?? "").trim())
    .filter(Boolean)
    .join("\n\n");
}

/** Pick the image filename for a row from the available platform variants. */
function pickImage(acct: PlatformAccount, imageByPlatform: Record<string, string>): string {
  for (const p of acct.imagePref) {
    if (imageByPlatform[p]) return imageByPlatform[p];
  }
  const any = Object.values(imageByPlatform);
  return any.length ? any[0] : "";
}

/**
 * Turn a stored handle (e.g. "facebook.com/credunique" or "@handle") into a
 * clickable https URL. Returns "" for blank handles so we never hyperlink a
 * "not set" placeholder.
 */
function normalizeToUrl(raw: string): string {
  const v = (raw ?? "").trim();
  if (!v) return "";
  if (/^https?:\/\//i.test(v)) return v;
  return `https://${v.replace(/^\/+/, "")}`;
}

export interface BatchXlsxConcept {
  /** Human concept name (goes in the Concept column). */
  concept: string;
  pkg: PublishingPackage | null | undefined;
  personalCaption: Record<string, string> | string | null | undefined;
  /** platform-output value → rendered image filename inside this concept folder. */
  imageByPlatform: Record<string, string>;
}

export interface BatchXlsxInput {
  concepts: BatchXlsxConcept[];
  social: Record<string, string> | null | undefined;
  /** When this batch was generated — shown in the sheet so freshness is obvious. */
  generatedOn?: Date;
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

/**
 * Build the whole-batch posting guide as a real .xlsx Blob. One flat sheet with
 * one row per (concept × platform × account), preceded by a small info band
 * (generated-on date + live posted counter) above the frozen column headers.
 */
export async function buildBatchXlsx(input: BatchXlsxInput): Promise<Blob> {
  const wb = new ExcelJS.Workbook();
  wb.creator = "CredUnique Studio";
  wb.created = new Date();
  const ws = wb.addWorksheet("Posting Guide");

  const colCount = HEADERS.length;
  const lastColLetter = String.fromCharCode(64 + colCount); // 8 → "H"

  ws.columns = [
    { key: "concept", width: 22 },
    { key: "platform", width: 14 },
    { key: "handle", width: 26 },
    { key: "type", width: 12 },
    { key: "content", width: 90 },
    { key: "image", width: 34 },
    { key: "posted", width: 10 },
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
  // The Posted column is column G; data rows start at row 4. Count of rows is
  // known now, so the "of Y" total is fixed and "X" recalculates live in Excel.
  const totalRows = input.concepts.length * PLATFORM_ACCOUNTS.length;
  const headerRowNum = 3;
  const firstDataRow = headerRowNum + 1;
  const lastDataRow = headerRowNum + Math.max(totalRows, 0);
  const postedColLetter = String.fromCharCode(64 + HEADERS.indexOf("Posted") + 1); // "G"
  ws.mergeCells(`A2:${lastColLetter}2`);
  const counterCell = ws.getCell("A2");
  counterCell.value = {
    formula: totalRows
      ? `COUNTA(${postedColLetter}${firstDataRow}:${postedColLetter}${lastDataRow})&" of ${totalRows} posted"`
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
  let dataIndex = 0;
  for (const c of input.concepts) {
    for (const acct of PLATFORM_ACCOUNTS) {
      const content =
        acct.accountType === "Personal"
          ? personalBlock(c.personalCaption, c.pkg, acct)
          : businessBlock(c.pkg, acct);

      const handleText = csvHandle(input.social, acct);
      const handleUrl = normalizeToUrl(rawHandle(input.social, acct));

      const row = ws.addRow({
        concept: c.concept,
        platform: acct.platform,
        handle: handleText,
        type: acct.accountLabel,
        content,
        image: pickImage(acct, c.imageByPlatform),
        posted: "",
        date_posted: "",
      });
      row.alignment = { vertical: "top", wrapText: true };

      // Clickable handle — but never hyperlink a blank / "not set" placeholder.
      if (handleUrl && handleText !== HANDLE_NOT_SET) {
        const cell = row.getCell("handle");
        cell.value = { text: handleText, hyperlink: handleUrl };
        cell.font = { color: { argb: "FF0563C1" }, underline: true };
      }

      // Light banded shading (alternating) purely for readability.
      if (dataIndex % 2 === 1) {
        row.eachCell({ includeEmpty: true }, (cell) => {
          cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: BAND } };
        });
      }
      dataIndex += 1;
    }
  }

  const buf = await wb.xlsx.writeBuffer();
  return new Blob([buf], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
}
