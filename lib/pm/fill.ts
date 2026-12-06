import type { PmTemplate } from "./types";

/**
 * What a person typed into a template, one entry per block (same order as template.blocks):
 * fields -> one string per field, text -> a string, table -> rows of cells, checklist -> ticked or not.
 */
export type PmFill = Array<string[] | string | string[][] | boolean[] | null>;

const MAX_ROWS = 200;
const MAX_CELL = 1000;
const MAX_TEXT = 8000;

const str = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");

/** Turns untrusted request data into a PmFill that matches the template exactly. */
export function sanitizeFill(template: PmTemplate, raw: unknown): PmFill {
  const input = Array.isArray(raw) ? raw : [];
  return template.blocks.map((b, i): PmFill[number] => {
    const v = input[i];
    if (b.kind === "fields") {
      return b.items.map((_, k) => str(Array.isArray(v) ? v[k] : "", 500));
    }
    if (b.kind === "heatmap") return null;
    if (b.kind === "text") return str(v, MAX_TEXT);
    if (b.kind === "checklist") return b.items.map((_, k) => Array.isArray(v) && v[k] === true);
    // table
    const rows = (Array.isArray(v) ? v : [])
      .slice(0, MAX_ROWS)
      .map((row) => b.cols.map((_, c) => str(Array.isArray(row) ? row[c] : "", MAX_CELL)));
    while (rows.length && rows[rows.length - 1].every((c) => c === "")) rows.pop();
    return rows;
  });
}

/**
 * Labels that hold a date: "Date", "Due date", "Date raised", "Start", "End" and so on.
 * The page shows a calendar picker for them and Excel gets real dates.
 * "Date and time" is a separate case (see DATE_TIME_LABEL).
 */
export const DATE_COLUMN = /^(?!.*\band time\b)(?:.*\bdate\b.*|start|end|finish|due|updated on|check by|needed from|needed until)$/i;

/** A label that holds a date and a time of day. */
export const DATE_TIME_LABEL = /\bdate and time\b/i;

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "2026-12-03" becomes "3 Dec 2026" and "2026-12-03T14:30" becomes "3 Dec 2026, 14:30". Anything else is returned as typed. */
export function readableDate(text: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}:\d{2}))?$/.exec(text.trim());
  if (!m) return text;
  const month = MONTHS[Number(m[2]) - 1];
  if (!month) return text;
  return `${Number(m[3])} ${month} ${m[1]}${m[4] ? `, ${m[4]}` : ""}`;
}

/** What a header field or table cell shows in a Word file: dates in words, everything else as typed. */
export function displayValue(text: string, label: string): string {
  return DATE_COLUMN.test(label) || DATE_TIME_LABEL.test(label) ? readableDate(text) : text;
}

/** A typed number becomes a real number, and a picked date a real date, so Excel formulas can use them. */
export function asCellValue(text: string, column = "", isPercent = false): string | number | Date {
  const t = text.trim();
  if (DATE_COLUMN.test(column)) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(t);
    if (m) return new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  }
  if (isPercent) {
    const m = /^(-?\d+(?:\.\d+)?)\s*%?$/.exec(t);
    if (m) {
      const n = Number(m[1]);
      return t.endsWith("%") || n > 1 ? n / 100 : n;
    }
  }
  return /^-?\d+(\.\d+)?$/.test(t) ? Number(t) : text;
}

/** Columns that hold sentences rather than a word or a number. Wider in Excel, and a growing text box on the page. */
export const WIDE_COLUMN = /description|requirement|risk|issue|lesson|action|notes|finding|activity|decision|strategy|criteria|name|context|expectation|response|resolution|recommendation|basis|work package|stakeholder|item|criterion|mitigation|contingency|trigger|plan|rationale|reason|comment|benefit|cause|impact on|justification|deliverable|objective|scope|assumption|constraint/i;

/** Short identifiers, scores and choices that stay a one-line box even when the label contains a wide word. */
const NARROW_COLUMN = /\b(id|no|score|rating|rank|owner|category|type|level)\b|\(\d|\bstrategy$/i;

/** True when a table column should be a multi-line text box on the page. */
export function isLongTextColumn(column: string): boolean {
  return WIDE_COLUMN.test(column) && !NARROW_COLUMN.test(column) && !DATE_COLUMN.test(column);
}
