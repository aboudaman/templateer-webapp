import { evaluate, type Value } from "./formula";
import { DATE_COLUMN } from "./fill";
import type { Block, CfColor } from "./types";

type Table = Extract<Block, { kind: "table" }>;

const DAY = 86_400_000;
const EXCEL_EPOCH = 25569; // 1970-01-01 as an Excel serial date

export const serialOf = (y: number, m: number, d: number) => Date.UTC(y, m - 1, d) / DAY + EXCEL_EPOCH;
export const isoOf = (serial: number) => new Date((serial - EXCEL_EPOCH) * DAY).toISOString().slice(0, 10);

export function todaySerial(): number {
  const n = new Date();
  return serialOf(n.getFullYear(), n.getMonth() + 1, n.getDate());
}

/** What Excel would hold for text the person typed: a number, a date serial, a percentage, or text. */
export function toInputValue(text: string, column: string, isPercent: boolean): Value {
  const t = text.trim();
  if (t === "") return "";
  if (DATE_COLUMN.test(column)) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(t);
    if (m) return serialOf(Number(m[1]), Number(m[2]), Number(m[3]));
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

/** A percentage column: listed in `pct`, or named like "% used". ("Weight %" is a plain number.) */
export function isPercentColumn(b: Table, column: string): boolean {
  return Boolean(b.pct?.includes(column)) || /^%/.test(column);
}

function format(v: Value, column: string, isPercent: boolean): string {
  if (v === "" || typeof v === "boolean") return typeof v === "boolean" ? String(v).toUpperCase() : "";
  if (typeof v === "string") return v;
  if (DATE_COLUMN.test(column) || /date/i.test(column)) return isoOf(v);
  if (isPercent) return `${Math.round(v * 100)}%`;
  if (/CPI|SPI/.test(column)) return v.toFixed(2);
  return String(Number(v.toFixed(2)));
}

export interface ComputedRow {
  values: Record<string, Value>;
  display: Record<string, string>;
  colour: Record<string, CfColor | undefined>;
}

export interface ComputedTable {
  rows: ComputedRow[];
  sums: Record<string, string>;
}

/** Works out calculated columns, status colours and totals the way the Excel file will. */
export function computeTable(b: Table, data: string[][], today: number): ComputedTable {
  const isPct = (c: string) => isPercentColumn(b, c);
  const count = b.firstCol?.length ?? data.length;

  const rows: ComputedRow[] = Array.from({ length: count }, (_, r) => {
    const values: Record<string, Value> = {};
    const display: Record<string, string> = {};
    const ctx = { today, get: (name: string): Value => values[name] ?? "" };

    b.cols.forEach((c, ci) => {
      const formula = b.calc?.[c];
      if (formula) {
        values[c] = evaluate(formula, ctx);
        display[c] = format(values[c], c, isPct(c));
      } else {
        const text = ci === 0 && b.firstCol ? b.firstCol[r] : (data[r]?.[ci] ?? "");
        values[c] = toInputValue(text, c, isPct(c));
        display[c] = text;
      }
    });

    const colour: Record<string, CfColor | undefined> = {};
    for (const rule of b.cf ?? []) {
      if (colour[rule.col]) continue; // the first matching rule wins, as in Excel
      if (evaluate(rule.when, ctx) === true) colour[rule.col] = rule.color;
    }
    return { values, display, colour };
  });

  const sums: Record<string, string> = {};
  for (const c of b.sum ?? []) {
    const total = rows.reduce((acc, row) => acc + (typeof row.values[c] === "number" ? (row.values[c] as number) : 0), 0);
    sums[c] = format(total, c, isPct(c));
  }
  return { rows, sums };
}

export type GanttCell = "done" | "bar" | "today" | "";

export interface GanttModel {
  heads: Array<{ label: string; today: boolean }>;
  cell(row: number, week: number): GanttCell;
}

/** The weekly Gantt grid: which weeks each task covers, how much is done, and the current week. */
export function ganttModel(b: Table, computed: ComputedTable, today: number): GanttModel | null {
  const g = b.gantt;
  if (!g) return null;
  const weeks = g.weeks ?? 26;
  const starts = computed.rows.map((r) => r.values[g.start]).filter((v): v is number => typeof v === "number");
  const first = starts.length ? Math.min(...starts) : null;
  // Weeks begin on Monday.
  const monday = first === null ? null : first - ((new Date((first - EXCEL_EPOCH) * DAY).getUTCDay() + 6) % 7);
  const weekStart = (k: number) => (monday === null ? null : monday + 7 * k);

  return {
    heads: Array.from({ length: weeks }, (_, k) => {
      const w = weekStart(k);
      return {
        label: w === null ? "" : new Date((w - EXCEL_EPOCH) * DAY).toLocaleDateString("en-US", { day: "numeric", month: "short", timeZone: "UTC" }),
        today: w !== null && today >= w && today <= w + 6,
      };
    }),
    cell(row, k) {
      const w = weekStart(k);
      if (w === null) return "";
      const s = computed.rows[row]?.values[g.start];
      const e = computed.rows[row]?.values[g.end];
      const p = computed.rows[row]?.values[g.progress];
      if (typeof s === "number" && typeof e === "number" && s <= w + 6 && e >= w) {
        return w < s + (e - s + 1) * (typeof p === "number" ? p : 0) ? "done" : "bar";
      }
      return today >= w && today <= w + 6 ? "today" : "";
    },
  };
}

/** Number of risks at each probability (rows, 5 down to 1) and impact (columns, 1 to 5). */
export function heatCounts(table: ComputedTable, probCol: string, impactCol: string): number[][] {
  return [5, 4, 3, 2, 1].map((p) =>
    [1, 2, 3, 4, 5].map((i) => table.rows.filter((r) => r.values[probCol] === p && r.values[impactCol] === i).length)
  );
}

/** A progress bar made of block characters, as drawn in the Excel file, as a share from 0 to 1. */
export function barShare(text: string): number | null {
  const filled = (text.match(/█/g) ?? []).length;
  const empty = (text.match(/░/g) ?? []).length;
  return filled + empty === 0 ? null : filled / (filled + empty);
}
