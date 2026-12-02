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

/** Columns that hold dates. The page shows a date picker for them and Excel gets real dates. */
export const DATE_COLUMN =
  /^(date|start|end|start date|finish date|due date|date logged|date raised|check by|needed from|needed until|planned date|forecast date|actual date|decision date|date requested|audit date)$/i;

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
