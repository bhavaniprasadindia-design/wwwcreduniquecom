/**
 * One `content.csv` per concept folder (client-safe).
 *
 * Replaces the old three text files (CTA / hashtags / title-caption) with a
 * single spreadsheet that opens cleanly in Excel AND Google Sheets. Each row is
 * one platform+account pairing with a complete, ready-to-paste block (hook +
 * caption + CTA + hashtags in ONE cell), the matching image filename, and an
 * empty "Posted" column the operator fills in as they go — the only tracking
 * mechanism needed.
 */

import type { PublishingPackage } from "./formats";
import {
  PLATFORM_ACCOUNTS,
  csvHandle,
  type PlatformAccount,
} from "./handles";

const HEADERS = [
  "Platform",
  "Account Handle",
  "Account Type",
  "Ready-to-Paste Content",
  "Image Filename",
  "Posted",
];

/** Escape one CSV cell (quotes, commas, newlines) per RFC 4180. */
function escapeCell(value: string): string {
  const v = value ?? "";
  return /[",\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
}

function hashtagLine(pkg: PublishingPackage | null | undefined, key: string): string {
  const tags = pkg?.hashtags?.[key];
  return tags && tags.length ? tags.join(" ") : "";
}

/** Business-voice block: on-image title/hook + caption + CTA + hashtags. */
function businessBlock(pkg: PublishingPackage | null | undefined, acct: PlatformAccount): string {
  if (!pkg) return "";
  return [pkg.title, pkg.caption, pkg.cta, hashtagLine(pkg, acct.hashtagKey)]
    .map((s) => (s ?? "").trim())
    .filter(Boolean)
    .join("\n\n");
}

/** Personal-voice block: founder caption + CTA + hashtags. */
function personalBlock(
  personalCaption: string | null | undefined,
  pkg: PublishingPackage | null | undefined,
  acct: PlatformAccount,
): string {
  const body = (personalCaption ?? "").trim() || (pkg?.caption ?? "").trim();
  return [body, pkg?.cta, hashtagLine(pkg, acct.hashtagKey)]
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

export interface ConceptCsvInput {
  pkg: PublishingPackage | null | undefined;
  personalCaption: string | null | undefined;
  social: Record<string, string> | null | undefined;
  /** platform-output value → rendered image filename inside this concept folder. */
  imageByPlatform: Record<string, string>;
}

/**
 * Build the full `content.csv` text for one concept. A UTF-8 BOM is prepended
 * so Excel reads it as Unicode, and rows use CRLF for maximum compatibility.
 */
export function buildConceptCsv(input: ConceptCsvInput): string {
  const rows = PLATFORM_ACCOUNTS.map((acct) => {
    const content =
      acct.accountType === "Personal"
        ? personalBlock(input.personalCaption, input.pkg, acct)
        : businessBlock(input.pkg, acct);
    return [
      acct.platform,
      csvHandle(input.social, acct),
      acct.accountLabel,
      content,
      pickImage(acct, input.imageByPlatform),
      "", // Posted — filled in by the person posting
    ];
  });
  const lines = [HEADERS, ...rows].map((r) => r.map(escapeCell).join(","));
  return "\uFEFF" + lines.join("\r\n") + "\r\n";
}
