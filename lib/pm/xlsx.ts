import ExcelJS from "exceljs";
import type { Block, CfColor, PmTemplate } from "./types";
import { asCellValue, DATE_COLUMN, WIDE_COLUMN, DATE_TIME_LABEL, readableDate, type PmFill } from "./fill";
import JSZip from "jszip";
import { isStatusColumn, statusOptions } from "./status";
import { columnHint } from "./hints";
import { isPercentColumn } from "./compute";
import { DEFAULT_THEME, darken, lighten, statusColours, type PmTheme } from "./theme";

const LIGHT = "FFEEF1F7";
const RULE = "FFBFC6D4";

type Table = Extract<Block, { kind: "table" }>;

const thin = { style: "thin" as const, color: { argb: RULE } };
const boxed = { top: thin, bottom: thin, left: thin, right: thin };
const fillOf = (argb: string): ExcelJS.Fill => ({ type: "pattern", pattern: "solid", fgColor: { argb } });
const cfFill = (argb: string) => ({ type: "pattern" as const, pattern: "solid" as const, bgColor: { argb } });

function colLetter(n: number): string {
  let s = "";
  for (let x = n; x > 0; x = Math.floor((x - 1) / 26)) s = String.fromCharCode(65 + ((x - 1) % 26)) + s;
  return s;
}

/** Replaces {Column name} with a reference to that column. `cell` gives the reference for a column letter. */
function resolve(template: string, cols: string[], cell: (letter: string) => string): string {
  return template.replace(/\{([^}]+)\}/g, (_, name: string) => {
    const idx = cols.indexOf(name);
    if (idx < 0) throw new Error(`Formula refers to an unknown column: ${name}`);
    return cell(colLetter(idx + 1));
  });
}

const argb = (hex: string) => "FF" + hex.replace("#", "");

export async function pmTemplateXlsx(t: PmTemplate, fill?: PmFill, theme: PmTheme = DEFAULT_THEME): Promise<Buffer> {
  const NAVY = argb(theme.accent);
  const status = (c: CfColor) => statusColours(c === "green" ? theme.good : c === "amber" ? theme.warn : theme.bad);
  const CF_STYLE: Record<CfColor, { fill: string; font: string }> = {
    green: { fill: argb(status("green").bg), font: argb(status("green").fg) },
    amber: { fill: argb(status("amber").bg), font: argb(status("amber").fg) },
    red: { fill: argb(status("red").bg), font: argb(status("red").fg) },
  };
  const GANTT = {
    bar: argb(lighten(theme.chart, 0.55)),
    done: argb(theme.chart),
    today: "FFFFF2CC",
    todayHeader: argb(darken(theme.warn, 0.1)),
  };
  const wb = new ExcelJS.Workbook();
  wb.creator = "Templateer";
  const ws = wb.addWorksheet(t.name.slice(0, 31), { views: [{ showGridLines: false }] });

  const tables = t.blocks.filter((b): b is Table => b.kind === "table");
  const widest = Math.max(6, ...tables.map((b) => b.cols.length));

  // Column widths: the widest need across every table that uses that column.
  const widths: number[] = Array.from({ length: widest }, () => 14);
  for (const b of tables) {
    b.cols.forEach((c, i) => {
      widths[i] = Math.max(widths[i], Math.min(46, c.length + 4), WIDE_COLUMN.test(c) ? 32 : 0);
    });
  }
  widths.forEach((w, i) => (ws.getColumn(i + 1).width = w));

  let r = 1;
  ws.mergeCells(r, 1, r, widest);
  const title = ws.getCell(r, 1);
  title.value = t.name;
  title.font = { size: 16, bold: true, color: { argb: NAVY } };
  ws.getRow(r).height = 26;
  r += 1;
  ws.mergeCells(r, 1, r, widest);
  ws.getCell(r, 1).value = `${t.area} management  |  ${t.group}`;
  ws.getCell(r, 1).font = { size: 10, color: { argb: "FF595959" } };
  r += 2;

  // Every conditional-format rule needs its own priority number, or Excel ignores all but one.
  let priority = 1;

  // The most recent table, so a heat map can count what is in it.
  let last: { first: number; last: number; cols: string[] } | null = null;

  for (const [bi, b] of t.blocks.entries()) {
    const v = fill?.[bi];
    if (b.kind === "fields") {
      for (const [fi, label] of b.items.entries()) {
        const l = ws.getCell(r, 1);
        l.value = label;
        l.font = { bold: true, size: 10 };
        l.fill = fillOf(LIGHT);
        l.border = boxed;
        ws.mergeCells(r, 2, r, Math.min(widest, 3));
        const typed = (v as string[] | undefined)?.[fi] ?? "";
        const target = ws.getCell(r, 2);
        target.value = (DATE_TIME_LABEL.test(label) ? readableDate(typed) : asCellValue(typed, label)) || null;
        if (DATE_COLUMN.test(label)) target.numFmt = "yyyy-mm-dd";
        target.alignment = { horizontal: "left" };
        for (let c = 2; c <= Math.min(widest, 3); c++) ws.getCell(r, c).border = boxed;
        r += 1;
      }
      r += 1;
    } else if (b.kind === "text") {
      ws.getCell(r, 1).value = b.label;
      ws.getCell(r, 1).font = { bold: true, color: { argb: NAVY } };
      r += 1;
      ws.mergeCells(r, 1, r, widest);
      const box = ws.getCell(r, 1);
      const typed = typeof v === "string" ? v : "";
      box.value = typed || b.hint;
      box.font = typed ? { size: 10 } : { italic: true, color: { argb: "FF8A93A6" }, size: 10 };
      box.alignment = { vertical: "top", wrapText: true };
      box.border = boxed;
      ws.getRow(r).height = 18 * Math.max(2, b.lines ?? 5);
      r += 2;
    } else if (b.kind === "checklist") {
      ws.getCell(r, 1).value = b.label;
      ws.getCell(r, 1).font = { bold: true, color: { argb: NAVY } };
      r += 1;
      for (const [ii, item] of b.items.entries()) ws.getCell(r++, 1).value = `${(v as boolean[] | undefined)?.[ii] ? "☒" : "☐"}  ${item}`;
      r += 1;
    } else if (b.kind === "heatmap") {
      if (!last) continue;
      const pi = last.cols.indexOf(b.probCol) + 1;
      const ii = last.cols.indexOf(b.impactCol) + 1;
      const P = `${colLetter(pi)}$${last.first}:${colLetter(pi)}$${last.last}`;
      const I = `${colLetter(ii)}$${last.first}:${colLetter(ii)}$${last.last}`;
      ws.getCell(r, 1).value = b.label;
      ws.getCell(r, 1).font = { bold: true, color: { argb: NAVY } };
      r += 1;
      const head = ws.getCell(r, 1);
      head.value = "Probability / Impact";
      head.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 10 };
      head.fill = fillOf(NAVY);
      head.border = boxed;
      for (let i = 1; i <= 5; i++) {
        const c = ws.getCell(r, 1 + i);
        c.value = i;
        c.font = { bold: true, color: { argb: "FFFFFFFF" } };
        c.fill = fillOf(NAVY);
        c.alignment = { horizontal: "center" };
        c.border = boxed;
      }
      r += 1;
      for (let p = 5; p >= 1; p--, r++) {
        const label = ws.getCell(r, 1);
        label.value = p;
        label.font = { bold: true };
        label.fill = fillOf(LIGHT);
        label.alignment = { horizontal: "center" };
        label.border = boxed;
        ws.getRow(r).height = 26;
        for (let i = 1; i <= 5; i++) {
          const c = ws.getCell(r, 1 + i);
          c.value = { formula: `COUNTIFS(${P},${p},${I},${i})` } as ExcelJS.CellFormulaValue;
          const level: CfColor = p * i >= 15 ? "red" : p * i >= 8 ? "amber" : "green";
          c.fill = fillOf(CF_STYLE[level].fill);
          c.font = { bold: true, size: 12, color: { argb: CF_STYLE[level].font } };
          c.alignment = { horizontal: "center", vertical: "middle" };
          c.border = boxed;
        }
      }
      r += 1;
    } else {
      if (b.label) {
        ws.getCell(r, 1).value = b.label;
        ws.getCell(r, 1).font = { bold: true, color: { argb: NAVY } };
        r += 1;
      }
      const headerRow = r;
      b.cols.forEach((c, i) => {
        const cell = ws.getCell(r, i + 1);
        cell.value = c;
        const hint = columnHint(t.slug, b, c);
        if (hint) cell.note = { texts: [{ text: hint, font: { size: 10 } }], margins: { insetmode: "custom", inset: [0.05, 0.05, 0.05, 0.05] } };
        cell.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 10 };
        cell.fill = fillOf(NAVY);
        cell.alignment = { vertical: "middle", wrapText: true };
        cell.border = boxed;
      });
      // Tall enough for the longest heading once it wraps in its column.
      const headLines = Math.max(
        1,
        ...b.cols.map((c, i) => Math.ceil((c.length + 1) / Math.max(4, (ws.getColumn(i + 1).width ?? 14) - 2)))
      );
      ws.getRow(r).height = Math.max(30, headLines * 14 + 8);
      r += 1;

      const data = (Array.isArray(v) ? v : []) as string[][];
      const rows = b.firstCol?.length ?? Math.max(1, data.length);
      const firstDataRow = r;
      for (let i = 0; i < rows; i++, r++) {
        b.cols.forEach((c, ci) => {
          const cell = ws.getCell(r, ci + 1);
          cell.border = boxed;
          cell.alignment = { vertical: "top", wrapText: true };
          const calc = b.calc?.[c];
          const isPct = isPercentColumn(b, c);
          if (calc) {
            cell.value = { formula: resolve(calc, b.cols, (L) => `${L}${r}`) } as ExcelJS.CellFormulaValue;
            cell.fill = fillOf(LIGHT);
          } else if (ci === 0 && b.firstCol) {
            cell.value = b.firstCol[i];
            cell.fill = fillOf(LIGHT);
          } else if (data[i]?.[ci]) {
            cell.value = asCellValue(data[i][ci], c, isPct);
          }
          if (isStatusColumn(b, c)) {
            cell.dataValidation = {
              type: "list",
              allowBlank: true,
              formulae: [`"${statusOptions(b).join(",")}"`],
              showErrorMessage: false,
            };
          }
          if (isPct) cell.numFmt = "0%";
          else if (/CPI|SPI/.test(c)) cell.numFmt = "0.00";
          else if (DATE_COLUMN.test(c) || /date/i.test(c)) cell.numFmt = "yyyy-mm-dd";
        });
      }
      const lastDataRow = r - 1;
      last = { first: firstDataRow, last: lastDataRow, cols: b.cols };

      if (b.sum?.length) {
        b.cols.forEach((c, ci) => {
          const cell = ws.getCell(r, ci + 1);
          cell.border = boxed;
          cell.font = { bold: true };
          if (ci === 0) cell.value = "Total";
          if (b.sum!.includes(c)) {
            const L = colLetter(ci + 1);
            cell.value = { formula: `SUM(${L}${firstDataRow}:${L}${lastDataRow})` } as ExcelJS.CellFormulaValue;
          }
        });
        r += 1;
      }

      // Colour rules: a cell takes a colour when its condition holds.
      b.cf?.forEach((rule) => {
        const L = colLetter(b.cols.indexOf(rule.col) + 1);
        const style = CF_STYLE[rule.color];
        ws.addConditionalFormatting({
          ref: `${L}${firstDataRow}:${L}${lastDataRow}`,
          rules: [
            {
              type: "expression",
              priority: priority++,
              formulae: [resolve(rule.when, b.cols, (c) => `$${c}${firstDataRow}`)],
              style: { fill: cfFill(style.fill), font: { color: { argb: style.font } } },
            },
          ],
        });
      });

      // Text progress bars (made with REPT in a calculated column) get the accent colour.
      b.bars?.forEach((col) => {
        const ci = b.cols.indexOf(col) + 1;
        for (let rr = firstDataRow; rr <= lastDataRow; rr++) ws.getCell(rr, ci).font = { color: { argb: GANTT.done }, size: 10 };
        ws.getColumn(ci).width = Math.max(ws.getColumn(ci).width ?? 14, 16);
      });

      if (b.gantt) {
        const g = b.gantt;
        const weeks = g.weeks ?? 26;
        const S = colLetter(b.cols.indexOf(g.start) + 1);
        const E = colLetter(b.cols.indexOf(g.end) + 1);
        const P = colLetter(b.cols.indexOf(g.progress) + 1);
        const g0 = b.cols.length + 1;
        const G0 = colLetter(g0);
        const G1 = colLetter(g0 + weeks - 1);
        const startRange = `${S}${firstDataRow}:${S}${lastDataRow}`;

        for (let k = 0; k < weeks; k++) {
          ws.getColumn(g0 + k).width = 4.6;
          const h = ws.getCell(headerRow, g0 + k);
          h.value = {
            formula:
              k === 0
                ? `IF(COUNT(${startRange})=0,"",MIN(${startRange})-WEEKDAY(MIN(${startRange}),2)+1)`
                : `IF(${colLetter(g0 + k - 1)}${headerRow}="","",${colLetter(g0 + k - 1)}${headerRow}+7)`,
          } as ExcelJS.CellFormulaValue;
          h.numFmt = "d mmm";
          h.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 8 };
          h.fill = fillOf(NAVY);
          h.alignment = { textRotation: 90, horizontal: "center", vertical: "middle" };
          h.border = boxed;
          for (let rr = firstDataRow; rr <= lastDataRow; rr++) ws.getCell(rr, g0 + k).border = boxed;
        }
        ws.getRow(headerRow).height = 40;

        const H = `${G0}$${headerRow}`;
        const s = `$${S}${firstDataRow}`;
        const e = `$${E}${firstDataRow}`;
        const p = `$${P}${firstDataRow}`;
        const inWeek = `AND(ISNUMBER(${s}),ISNUMBER(${e}),${s}<=${H}+6,${e}>=${H})`;
        ws.addConditionalFormatting({
          ref: `${G0}${firstDataRow}:${G1}${lastDataRow}`,
          rules: [
            { type: "expression", priority: priority++, formulae: [`AND(${inWeek},${H}<${s}+(${e}-${s}+1)*N(${p}))`], style: { fill: cfFill(GANTT.done) } },
            { type: "expression", priority: priority++, formulae: [inWeek], style: { fill: cfFill(GANTT.bar) } },
            { type: "expression", priority: priority++, formulae: [`AND(ISNUMBER(${H}),TODAY()>=${H},TODAY()<=${H}+6)`], style: { fill: cfFill(GANTT.today) } },
          ],
        });
        ws.addConditionalFormatting({
          ref: `${G0}${headerRow}:${G1}${headerRow}`,
          rules: [{ type: "expression", priority: priority++, formulae: [`AND(ISNUMBER(${G0}${headerRow}),TODAY()>=${G0}${headerRow},TODAY()<=${G0}${headerRow}+6)`], style: { fill: cfFill(GANTT.todayHeader) } }],
        });
      }

      if (b === tables[0]) ws.views = [{ showGridLines: false, state: "frozen", ySplit: headerRow }];
      r += 1;
    }
  }

  ws.pageSetup = { orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 0 };
  return enlargeNotes(Buffer.from(await wb.xlsx.writeBuffer()));
}

/** The library draws notes small (about 100 points wide). Make them wide enough to show a whole explanation. */
async function enlargeNotes(file: Buffer): Promise<Buffer> {
  const zip = await JSZip.loadAsync(file);
  const names = Object.keys(zip.files).filter((n) => /^xl\/drawings\/vmlDrawing\d+\.vml$/.test(n));
  if (names.length === 0) return file;
  for (const name of names) {
    const xml = await zip.file(name)!.async("string");
    const next = xml
      .replace(/width:[\d.]+pt;height:[\d.]+pt/g, "width:260pt;height:90pt")
      .replace(/<x:Anchor>([^<]*)<\/x:Anchor>/g, (_m, a: string) => {
        const [c1, dx1, r1, dy1] = a.split(",").map((v) => parseInt(v.trim(), 10));
        return `<x:Anchor>${c1}, ${dx1}, ${r1}, ${dy1}, ${c1 + 3}, 2, ${r1 + 6}, 2</x:Anchor>`;
      });
    zip.file(name, next);
  }
  return zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" });
}
