/**
 * Monthly posting-ACTIVITY calendar (client-safe).
 *
 * This is a RETROSPECTIVE activity log, not a content plan. There is no
 * auto-scheduling anywhere: the operator posts rows whenever they decide and
 * types the real date into the "Date Posted" column of the downloaded batch
 * Posting Guide(s). This module reads those manually-typed dates back OUT of
 * one or more filled-in Posting Guide .xlsx files and renders a calendar grid
 * for a month showing how many things were actually posted on each date.
 *
 * No day-of-week rotation, no "which concept goes on which day" logic — every
 * number on the grid comes purely from what the user typed into "Date Posted".
 */

import ExcelJS from "exceljs";

const NAVY = "FF0B1B34";
const BAND = "FFF3F5F8";
const POSTED_FILL = "FFDFF3E4"; // soft green for days with activity
const OUTSIDE = "FFEDEFF2"; // days outside the current month

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/** Excel serial (days since 1899-12-30) → JS Date (UTC-safe, date-only). */
function excelSerialToDate(serial: number): Date | null {
  if (!Number.isFinite(serial) || serial <= 0) return null;
  const ms = Math.round((serial - 25569) * 86400 * 1000);
  const d = new Date(ms);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** Best-effort parse of a "Date Posted" cell value into a local date-only Date. */
function parseCellDate(value: unknown): Date | null {
  if (value == null || value === "") return null;
  if (value instanceof Date) {
    return new Date(value.getFullYear(), value.getMonth(), value.getDate());
  }
  if (typeof value === "number") {
    const d = excelSerialToDate(value);
    return d ? new Date(d.getFullYear(), d.getMonth(), d.getDate()) : null;
  }
  if (typeof value === "object") {
    // ExcelJS rich text / formula result shapes.
    const anyVal = value as { result?: unknown; text?: unknown };
    if (anyVal.result != null) return parseCellDate(anyVal.result);
    if (anyVal.text != null) return parseCellDate(anyVal.text);
    return null;
  }
  const raw = String(value).trim();
  if (!raw) return null;

  // dd/mm/yyyy or dd-mm-yyyy (Indian locale — day first).
  const m = raw.match(/^(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{2,4})$/);
  if (m) {
    let [, dd, mm, yy] = m;
    let year = Number(yy);
    if (year < 100) year += 2000;
    const day = Number(dd);
    const month = Number(mm);
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      const d = new Date(year, month - 1, day);
      return Number.isNaN(d.getTime()) ? null : d;
    }
  }

  const native = new Date(raw);
  if (!Number.isNaN(native.getTime())) {
    return new Date(native.getFullYear(), native.getMonth(), native.getDate());
  }
  return null;
}

function dayKey(d: Date): string {
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

/**
 * Read every "Date Posted" value from one or more filled-in Posting Guide
 * workbooks. Locates the "Date Posted" column by its header text so it keeps
 * working even if column order changes.
 */
export async function readPostedDates(files: File[]): Promise<Date[]> {
  const out: Date[] = [];
  for (const file of files) {
    let wb: ExcelJS.Workbook;
    try {
      const buf = await file.arrayBuffer();
      wb = new ExcelJS.Workbook();
      await wb.xlsx.load(buf);
    } catch {
      continue; // skip anything that isn't a readable .xlsx
    }
    for (const ws of wb.worksheets) {
      // Find the header row + the "Date Posted" column within the first rows.
      let dateCol = -1;
      let headerRow = -1;
      for (let r = 1; r <= Math.min(ws.rowCount, 10) && dateCol === -1; r++) {
        const row = ws.getRow(r);
        row.eachCell({ includeEmpty: false }, (cell, colNumber) => {
          const text = String(cell.text ?? "").trim().toLowerCase();
          if (text === "date posted") {
            dateCol = colNumber;
            headerRow = r;
          }
        });
      }
      if (dateCol === -1) continue;

      for (let r = headerRow + 1; r <= ws.rowCount; r++) {
        const cell = ws.getRow(r).getCell(dateCol);
        const parsed = parseCellDate(cell.value ?? cell.text);
        if (parsed) out.push(parsed);
      }
    }
  }
  return out;
}

/**
 * Build the monthly activity-calendar .xlsx for the given month (defaults to the
 * current month). Only dates that fall inside that month are counted. Returns
 * the Blob plus a small summary for a toast.
 */
export async function buildMonthlyActivityCalendar(
  dates: Date[],
  ref: Date = new Date(),
): Promise<{ blob: Blob; totalPosts: number; activeDays: number }> {
  const year = ref.getFullYear();
  const month = ref.getMonth(); // 0-based

  // Count posts per day within this month only.
  const counts = new Map<string, number>();
  let totalPosts = 0;
  for (const d of dates) {
    if (d.getFullYear() === year && d.getMonth() === month) {
      const k = dayKey(d);
      counts.set(k, (counts.get(k) ?? 0) + 1);
      totalPosts += 1;
    }
  }
  const activeDays = counts.size;

  const monthName = new Date(year, month, 1).toLocaleString("en-IN", {
    month: "long",
    year: "numeric",
  });

  const wb = new ExcelJS.Workbook();
  wb.creator = "CredUnique Studio";
  wb.created = new Date();
  const ws = wb.addWorksheet(`${new Date(year, month, 1).toLocaleString("en-IN", { month: "short" })} ${year}`);

  for (let c = 1; c <= 7; c++) ws.getColumn(c).width = 18;

  // Title band.
  ws.mergeCells("A1:G1");
  const title = ws.getCell("A1");
  title.value = `Posting Activity — ${monthName}`;
  title.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 14 };
  title.fill = { type: "pattern", pattern: "solid", fgColor: { argb: NAVY } };
  title.alignment = { vertical: "middle", horizontal: "center" };
  ws.getRow(1).height = 28;

  // Summary band.
  ws.mergeCells("A2:G2");
  const summary = ws.getCell("A2");
  summary.value = `${totalPosts} post${totalPosts === 1 ? "" : "s"} across ${activeDays} day${activeDays === 1 ? "" : "s"} this month`;
  summary.font = { bold: true, color: { argb: NAVY }, size: 11 };
  summary.alignment = { vertical: "middle", horizontal: "center" };
  ws.getRow(2).height = 20;

  // Weekday header (Mon–Sun).
  const wkHeader = ws.getRow(3);
  WEEKDAYS.forEach((d, i) => {
    const cell = wkHeader.getCell(i + 1);
    cell.value = d;
    cell.font = { bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: NAVY } };
    cell.alignment = { vertical: "middle", horizontal: "center" };
  });
  wkHeader.height = 20;

  // Build the day grid. Week starts Monday; weekday index 0 = Mon … 6 = Sun.
  const firstOfMonth = new Date(year, month, 1);
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const jsDow = firstOfMonth.getDay(); // 0 = Sun
  const startOffset = (jsDow + 6) % 7; // Mon=0 … Sun=6

  let dataRow = 4;
  let col = startOffset; // leading blanks for days before the 1st

  const setCell = (
    row: number,
    colIdx: number,
    dayNum: number | null,
    count: number,
  ) => {
    const cell = ws.getRow(row).getCell(colIdx + 1);
    if (dayNum == null) {
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: OUTSIDE } };
      cell.value = "";
      return;
    }
    const marker = count > 0 ? `\n✓ ${count} posted` : "";
    cell.value = `${dayNum}${marker}`;
    cell.alignment = { vertical: "top", horizontal: "left", wrapText: true };
    cell.font = count > 0 ? { bold: true, color: { argb: NAVY } } : { color: { argb: "FF64748B" } };
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: count > 0 ? POSTED_FILL : BAND },
    };
    cell.border = {
      top: { style: "thin", color: { argb: "FFD5DAE0" } },
      left: { style: "thin", color: { argb: "FFD5DAE0" } },
      bottom: { style: "thin", color: { argb: "FFD5DAE0" } },
      right: { style: "thin", color: { argb: "FFD5DAE0" } },
    };
  };

  // Leading blank cells.
  for (let i = 0; i < startOffset; i++) setCell(dataRow, i, null, 0);

  for (let day = 1; day <= daysInMonth; day++) {
    const k = `${year}-${month}-${day}`;
    setCell(dataRow, col, day, counts.get(k) ?? 0);
    ws.getRow(dataRow).height = 40;
    col += 1;
    if (col > 6) {
      // Fill trailing to 7 columns already handled per-week below.
      col = 0;
      dataRow += 1;
    }
  }
  // Trailing blank cells on the last partial week.
  if (col !== 0) {
    for (let i = col; i <= 6; i++) setCell(dataRow, i, null, 0);
    ws.getRow(dataRow).height = 40;
  }

  const buf = await wb.xlsx.writeBuffer();
  const blob = new Blob([buf], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  return { blob, totalPosts, activeDays };
}
