import { askClaudeJson } from "@/lib/anthropic";
import { DATE_COLUMN, DATE_TIME_LABEL, type PmFill } from "./fill";
import { isStatusColumn, statusOptions } from "./status";
import type { Block, PmTemplate } from "./types";

type TableBlock = Extract<Block, { kind: "table" }>;

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const ISO_DATE_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;
const MAX_ROWS = 15;

/** The columns the person types in: not calculated, and not the pre-filled first column. */
function editableColumns(b: TableBlock): string[] {
  return b.cols.filter((c, i) => !b.calc?.[c] && !(i === 0 && b.firstCol));
}

function columnRule(b: TableBlock, c: string): string {
  if (isStatusColumn(b, c)) return `${c}: one of ${statusOptions(b).join(", ")}`;
  if (DATE_COLUMN.test(c)) return `${c}: YYYY-MM-DD, or "" if no date can be worked out`;
  if (/\(1 to 5\)/i.test(c)) return `${c}: a whole number from 1 to 5`;
  if (b.pct?.includes(c)) return `${c}: a percentage such as "50%"`;
  return c;
}

/** Plain-language description of what each block needs, so Claude can answer in the same order. */
function describeBlocks(t: PmTemplate): string {
  return t.blocks
    .map((b, i) => {
      if (b.kind === "fields") {
        const dated = b.items.filter((l) => DATE_COLUMN.test(l)).map((l) => `${l} must be YYYY-MM-DD or ""`);
        return `Block ${i}: an object with these keys, each a short string: ${b.items.map((l) => `"${l}"`).join(", ")}.${dated.length ? ` ${dated.join("; ")}.` : ""}`;
      }
      if (b.kind === "text") return `Block ${i}: one string for "${b.label}" (${b.hint}). Write 2 to 6 clear sentences or short lines.`;
      if (b.kind === "table") {
        const cols = editableColumns(b);
        const rows = b.firstCol
          ? `exactly ${b.firstCol.length} objects, in this order, one per row: ${b.firstCol.map((x) => `"${x}"`).join(", ")}`
          : `3 to 8 objects, one per row (fewer only if the description gives less to go on)`;
        return `Block ${i}: an array of ${rows}. Keys: ${cols.map((c) => columnRule(b, c)).join(" | ")}.${b.label ? ` The table is "${b.label}".` : ""}`;
      }
      return `Block ${i}: null.`;
    })
    .join("\n");
}

const clean = (v: unknown, max = 600) => (typeof v === "string" ? v.trim().slice(0, max) : typeof v === "number" ? String(v) : "");

function cleanCell(b: TableBlock, c: string, v: unknown): string {
  const text = clean(v, 1000);
  if (isStatusColumn(b, c)) return statusOptions(b).find((o) => o.toLowerCase() === text.toLowerCase()) ?? "";
  if (DATE_TIME_LABEL.test(c)) return ISO_DATE_TIME.test(text) ? text : "";
  if (DATE_COLUMN.test(c)) return ISO_DATE.test(text) ? text : "";
  if (/\(1 to 5\)/i.test(c)) return /^[1-5]$/.test(text) ? text : "";
  return text;
}

/** Drafts the content of a library template from a short description. Always returns a fill that matches the template. */
export async function draftPmFill(t: PmTemplate, description: string): Promise<PmFill> {
  const system = `You fill in a project management document from a person's description of their project.

The document is "${t.name}" (${t.area} management, ${t.group} process group). ${t.description}

Return ONLY a JSON array with one element per block, in order, no prose and no code fences.
${describeBlocks(t)}

Rules:
- Write the way a working project manager would: specific, concise, plain English.
- Use what the description says or clearly implies. Do not invent names, contact details, budgets or dates it gives no basis for; use "" for those.
- Every key listed must be present in every object. Use "" when you have nothing to put there.`;

  const raw = await askClaudeJson(system, description.slice(0, 4000));
  const arr = Array.isArray(raw) ? raw : [];

  return t.blocks.map((b, i): PmFill[number] => {
    const v = arr[i];
    if (b.kind === "fields") {
      const o = v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
      return b.items.map((label) => {
        const text = clean(o[label], 500);
        if (DATE_TIME_LABEL.test(label)) return ISO_DATE_TIME.test(text) ? text : "";
        if (DATE_COLUMN.test(label)) return ISO_DATE.test(text) ? text : "";
        return text;
      });
    }
    if (b.kind === "heatmap") return null;
    if (b.kind === "text") return clean(v, 8000);
    if (b.kind === "checklist") return b.items.map(() => false);
    const src = (Array.isArray(v) ? v : []).slice(0, b.firstCol?.length ?? MAX_ROWS);
    const rows = src.map((row) => {
      const o = row && typeof row === "object" && !Array.isArray(row) ? (row as Record<string, unknown>) : {};
      return b.cols.map((c, ci) => (b.calc?.[c] || (ci === 0 && b.firstCol) ? "" : cleanCell(b, c, o[c])));
    });
    const wanted = b.firstCol?.length ?? 1;
    while (rows.length < wanted) rows.push(b.cols.map(() => ""));
    return rows;
  });
}
