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
 */

import ExcelJS from "exceljs";
import { captionFor, personalCaptionFor, type PublishingPackage } from "./formats";
import { PLATFORM_ACCOUNTS, csvHandle, type PlatformAccount } from "./handles";

const HEADERS = [
  "Concept",
  "Platform",
  "Account Handle",
  "Account Type",
  "Ready-to-Paste Content",
  "Image Filename",
  "Posted",
];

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
}

/**
 * Build the whole-batch posting guide as a real .xlsx Blob. One flat sheet with
 * one row per (concept × platform × account).
 */
export async function buildBatchXlsx(input: BatchXlsxInput): Promise<Blob> {
  const wb = new ExcelJS.Workbook();
  wb.creator = "CredUnique Studio";
  wb.created = new Date();
  const ws = wb.addWorksheet("Posting Guide", {
    views: [{ state: "frozen", ySplit: 1 }],
  });

  ws.columns = [
    { header: HEADERS[0], key: "concept", width: 22 },
    { header: HEADERS[1], key: "platform", width: 14 },
    { header: HEADERS[2], key: "handle", width: 26 },
    { header: HEADERS[3], key: "type", width: 12 },
    { header: HEADERS[4], key: "content", width: 90 },
    { header: HEADERS[5], key: "image", width: 34 },
    { header: HEADERS[6], key: "posted", width: 10 },
  ];

  const header = ws.getRow(1);
  header.font = { bold: true, color: { argb: "FFFFFFFF" } };
  header.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FF0B1B34" },
  };
  header.alignment = { vertical: "middle" };
  header.height = 22;

  for (const c of input.concepts) {
    for (const acct of PLATFORM_ACCOUNTS) {
      const content =
        acct.accountType === "Personal"
          ? personalBlock(c.personalCaption, c.pkg, acct)
          : businessBlock(c.pkg, acct);
      const row = ws.addRow({
        concept: c.concept,
        platform: acct.platform,
        handle: csvHandle(input.social, acct),
        type: acct.accountLabel,
        content,
        image: pickImage(acct, c.imageByPlatform),
        posted: "",
      });
      row.alignment = { vertical: "top", wrapText: true };
    }
  }

  const buf = await wb.xlsx.writeBuffer();
  return new Blob([buf], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
}
