import {
  BorderStyle,
  Document,
  HeightRule,
  Packer,
  PageOrientation,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from "docx";
import type { Block, PmTemplate } from "./types";
import type { PmFill } from "./fill";
import { DEFAULT_THEME, withoutHash, type PmTheme } from "./theme";

const GREY = "595959";
const RULE = "BFC6D4";
const WIDE_TABLE_COLUMNS = 6;

const border = { style: BorderStyle.SINGLE, size: 4, color: RULE };
const borders = { top: border, bottom: border, left: border, right: border };

/** Wide tables switch the whole document to landscape so the columns stay readable. */
export function isLandscape(t: PmTemplate): boolean {
  return t.blocks.some((b) => b.kind === "table" && b.cols.length >= WIDE_TABLE_COLUMNS);
}

function run(text: string, opts: { bold?: boolean; italics?: boolean; color?: string; size?: number } = {}) {
  return new TextRun({ text, size: opts.size ?? 21, bold: opts.bold, italics: opts.italics, color: opts.color });
}

function heading(text: string, accent: string): Paragraph {
  return new Paragraph({ spacing: { before: 280, after: 80 }, keepNext: true, children: [run(text, { bold: true, color: accent, size: 26 })] });
}

function cell(text: string, o: { header?: boolean; width?: number; height?: number; shade?: string; accent?: string } = {}): TableCell {
  return new TableCell({
    borders,
    width: o.width ? { size: o.width, type: WidthType.PERCENTAGE } : undefined,
    shading: o.header
      ? { type: ShadingType.CLEAR, color: "auto", fill: o.accent ?? "1F3A5F" }
      : o.shade
        ? { type: ShadingType.CLEAR, color: "auto", fill: o.shade }
        : undefined,
    margins: { top: 60, bottom: 60, left: 100, right: 100 },
    children: [new Paragraph({ children: [run(text, { bold: o.header, color: o.header ? "FFFFFF" : undefined, size: 20 })] })],
  });
}

function rowOf(cells: TableCell[], height?: number): TableRow {
  return new TableRow({ cantSplit: true, height: height ? { value: height, rule: HeightRule.ATLEAST } : undefined, children: cells });
}

function fieldsTable(items: string[], values: string[] = []): Table {
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: items.map((label, i) => rowOf([cell(label, { width: 30, shade: "EEF1F7" }), cell(values[i] ?? "", { width: 70 })], 380)),
  });
}

function textBox(hint: string, lines: number, value = ""): Table {
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      new TableRow({
        cantSplit: true,
        height: { value: 300 * Math.max(2, lines), rule: HeightRule.ATLEAST },
        children: [
          new TableCell({
            borders,
            margins: { top: 80, bottom: 80, left: 120, right: 120 },
            children: value
              ? value.split(/\r?\n/).map((line) => new Paragraph({ children: [run(line)] }))
              : [new Paragraph({ children: [run(hint, { italics: true, color: "8A93A6", size: 19 })] })],
          }),
        ],
      }),
    ],
  });
}

function dataTable(b: Extract<Block, { kind: "table" }>, accent: string, data: string[][] = []): Table {
  const n = b.cols.length;
  const widths = b.cols.map((_, i) => Math.floor(100 / n) + (i === 0 ? 100 - Math.floor(100 / n) * n : 0));
  const rows = b.firstCol?.length ?? Math.max(b.rows ?? 5, data.length);
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      new TableRow({ tableHeader: true, cantSplit: true, children: b.cols.map((c, i) => cell(c, { header: true, width: widths[i], accent })) }),
      ...Array.from({ length: rows }, (_, r) =>
        rowOf(b.cols.map((_, i) => cell(i === 0 && b.firstCol ? b.firstCol[r] : (data[r]?.[i] ?? ""), { width: widths[i], shade: i === 0 && b.firstCol ? "EEF1F7" : undefined })), 420)
      ),
    ],
  });
}

function checklist(items: string[], ticked: boolean[] = []): Paragraph[] {
  return items.map(
    (item, i) => new Paragraph({ spacing: { after: 70 }, indent: { left: 200 }, children: [run(ticked[i] ? "☒  " : "☐  ", { size: 24 }), run(item)] })
  );
}

function spacer(): Paragraph {
  return new Paragraph({ spacing: { after: 60 }, children: [] });
}

export async function pmTemplateDocx(t: PmTemplate, fill?: PmFill, theme: PmTheme = DEFAULT_THEME): Promise<Buffer> {
  const NAVY = withoutHash(theme.accent);
  const children: Array<Paragraph | Table> = [
    new Paragraph({ spacing: { after: 40 }, children: [run(t.name, { bold: true, color: NAVY, size: 40 })] }),
    new Paragraph({ spacing: { after: 160 }, children: [run(`${t.area} management  |  ${t.group}`, { color: GREY, size: 19 })] }),
  ];

  t.blocks.forEach((b, i) => {
    const v = fill?.[i];
    if (b.kind === "heatmap") return; // Excel only
    if (b.kind === "fields") {
      children.push(fieldsTable(b.items, v as string[] | undefined), spacer());
    } else if (b.kind === "text") {
      children.push(heading(b.label, NAVY), textBox(b.hint, b.lines ?? 5, v as string | undefined));
    } else if (b.kind === "table") {
      if (b.label) children.push(heading(b.label, NAVY));
      children.push(dataTable(b, NAVY, v as string[][] | undefined), spacer());
    } else {
      children.push(heading(b.label, NAVY), ...checklist(b.items, v as boolean[] | undefined));
    }
  });

  const doc = new Document({
    creator: "Templateer",
    title: t.name,
    styles: { default: { document: { run: { font: "Calibri" } } } },
    sections: [
      {
        properties: {
          page: {
            size: { orientation: isLandscape(t) ? PageOrientation.LANDSCAPE : PageOrientation.PORTRAIT },
            margin: { top: 1000, bottom: 1000, left: 1000, right: 1000 },
          },
        },
        children,
      },
    ],
  });
  return Buffer.from(await Packer.toBuffer(doc));
}

