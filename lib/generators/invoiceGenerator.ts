import ExcelJS from "exceljs";
import { InvoiceData } from "../schemas/types";
import { buildPalette } from "../invoice/palette";
import { excelMoneyFormat } from "../invoice/currencies";
import { computeInvoice } from "../invoice/totals";
import { toText } from "./safe";

/**
 * Invoice workbook. Amounts, subtotal, tax and total are real Excel formulas,
 * so editing a quantity or price in the downloaded file updates every total.
 * Two looks share one layout (see lib/invoice/palette.ts): Clean (accent
 * text, hairline rules, no fills) and Formal (title band, boxes, banded rows),
 * in the brand colour chosen on the form.
 */

const LOGO_ROWS = 4;
const FONT = "Calibri";

function parseDataUrl(dataUrl: string): { base64: string; extension: "png" | "jpeg"; buffer: Buffer } | null {
  const match = /^data:image\/(png|jpe?g);base64,(.+)$/i.exec(dataUrl.trim());
  if (!match) return null;
  const extension = match[1].toLowerCase().startsWith("jpe") ? "jpeg" : "png";
  return { base64: match[2], extension, buffer: Buffer.from(match[2], "base64") };
}

/** Pixel size of a PNG or JPEG, so the logo keeps its proportions. */
function imageSize(buf: Buffer, ext: "png" | "jpeg"): { width: number; height: number } | null {
  try {
    if (ext === "png") {
      if (buf.length < 24) return null;
      return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
    }
    let i = 2;
    while (i + 9 < buf.length) {
      if (buf[i] !== 0xff) {
        i++;
        continue;
      }
      const marker = buf[i + 1];
      const isSof = marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc;
      if (isSof) return { height: buf.readUInt16BE(i + 5), width: buf.readUInt16BE(i + 7) };
      i += 2 + buf.readUInt16BE(i + 2);
    }
  } catch {
    // fall through
  }
  return null;
}

const pctFormat = (p: number) => (Number.isInteger(p) ? "0%" : "0.0#%");
const qtyFormat = (q: number, unit: string) =>
  `${Number.isInteger(q) ? "#,##0" : "#,##0.00"}${unit ? ` " ${unit.replace(/"/g, "")}"` : ""}`;

function lines(value: unknown): string[] {
  return toText(value as string)
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
}

function border(color: string): Partial<ExcelJS.Border> {
  return { style: "thin", color: { argb: color } };
}

export async function generateInvoice(data: InvoiceData, logoDataUrl?: string): Promise<Buffer> {
  const p = buildPalette(data.design);
  const formal = p.style === "formal";
  const argb = (hex: string) => `FF${hex}`;
  const pal = {
    accent: argb(p.accent),
    onAccent: argb(p.onAccent),
    tint: argb(p.tint),
    band: argb(p.band),
    rule: argb(p.rule),
    ink: argb(p.ink),
    soft: argb(p.soft),
  };

  // Tolerate the older flat shape (invoiceNumber at the top level) as well as the current one.
  const flat = data as unknown as Record<string, unknown>;
  const details = (data.details ?? flat) as Record<string, unknown>;
  const payment = (data.payment ?? flat) as Record<string, unknown>;
  const t = computeInvoice(data);
  const money = excelMoneyFormat(t.currency);
  const hasTaxCol = t.taxPercent > 0 && t.hasExemptLines;
  const cols = hasTaxCol ? 5 : 4; // A description, B qty, C unit price, D amount, (E tax)

  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Templateer";
  const sheet = workbook.addWorksheet("Invoice", {
    views: [{ showGridLines: false }],
    pageSetup: {
      paperSize: (["USD", "CAD", "MXN"].includes(t.currency.code) ? 1 : 9) as ExcelJS.PaperSize, // Letter or A4
      orientation: "portrait",
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      margins: { left: 0.6, right: 0.6, top: 0.7, bottom: 0.7, header: 0.3, footer: 0.3 },
    },
  });
  sheet.columns = [{ width: 44 }, { width: 14 }, { width: 16 }, { width: 18 }, ...(hasTaxCol ? [{ width: 8 }] : [])];

  const base = { name: FONT, size: 11, color: { argb: pal.ink } };
  const fill = (argb: string): ExcelJS.Fill => ({ type: "pattern", pattern: "solid", fgColor: { argb } });
  const indent = formal ? 1 : 0;

  let r = 1;

  // ---- Logo (above the title, proportions preserved)
  const logo = logoDataUrl ? parseDataUrl(logoDataUrl) : null;
  if (logo) {
    const size = imageSize(logo.buffer, logo.extension);
    const maxW = 170;
    const maxH = 66;
    let w = maxW;
    let h = maxH;
    if (size && size.width > 0 && size.height > 0) {
      const scale = Math.min(maxW / size.width, maxH / size.height, 1.5);
      w = Math.round(size.width * scale);
      h = Math.round(size.height * scale);
    }
    const imageId = workbook.addImage({ base64: logo.base64, extension: logo.extension });
    sheet.addImage(imageId, { tl: { col: 0.05, row: 0.15 }, ext: { width: w, height: h } });
    for (let i = 1; i <= LOGO_ROWS; i++) sheet.getRow(i).height = 18;
    r += LOGO_ROWS;
  }

  // ---- Title row
  const titleRow = r;
  sheet.getRow(titleRow).height = formal ? 38 : 40;
  sheet.mergeCells(titleRow, 1, titleRow, 2);
  const title = sheet.getCell(titleRow, 1);
  title.value = "INVOICE";
  title.alignment = { vertical: "middle", indent };
  title.font = formal
    ? { name: FONT, size: 22, bold: true, color: { argb: pal.onAccent } }
    : { name: FONT, size: 28, bold: true, color: { argb: pal.accent } };

  sheet.mergeCells(titleRow, 3, titleRow, cols);
  const numberCell = sheet.getCell(titleRow, 3);
  const invoiceNumber = toText(details.invoiceNumber as string).trim();
  numberCell.value = invoiceNumber ? `No. ${invoiceNumber}` : "";
  numberCell.alignment = { horizontal: "right", vertical: "middle", indent };
  numberCell.font = formal
    ? { name: FONT, size: 13, bold: true, color: { argb: pal.onAccent } }
    : { name: FONT, size: 13, bold: true, color: { argb: pal.soft } };

  for (let c = 1; c <= cols; c++) {
    const cell = sheet.getCell(titleRow, c);
    if (formal) cell.fill = fill(pal.accent);
    else cell.border = { bottom: { style: "medium", color: { argb: pal.accent } } };
  }
  r = titleRow + 2;

  // ---- From / Bill to
  const idLine = (label: string, value: unknown) => (toText(value as string).trim() ? `${label}: ${toText(value as string).trim()}` : "");
  const fromLines = [
    toText(data.from?.name),
    ...lines(data.from?.address),
    toText(data.from?.email),
    toText(data.from?.phone),
    idLine("Tax ID", data.from?.taxId),
    idLine("Reg. no.", data.from?.registrationNumber),
  ].filter(Boolean);
  const toLines = [
    toText(data.billTo?.name),
    ...lines(data.billTo?.address),
    toText(data.billTo?.email),
    idLine("Tax ID", data.billTo?.taxId),
  ].filter(Boolean);
  const blockRows = Math.max(fromLines.length, toLines.length, 1);

  const labelRow = r;
  const label = (row: number, col: number, text: string, span?: [number, number]) => {
    if (span) sheet.mergeCells(row, span[0], row, span[1]);
    const c = sheet.getCell(row, col);
    c.value = text;
    c.font = { name: FONT, size: 10, bold: true, color: { argb: formal ? pal.accent : pal.soft } };
    c.alignment = { vertical: "middle", indent };
  };
  label(labelRow, 1, "From");
  label(labelRow, 3, "Bill to", [3, cols]);
  if (formal) {
    for (let c = 1; c <= cols; c++) sheet.getCell(labelRow, c).fill = fill(pal.tint);
    sheet.getRow(labelRow).height = 20;
  }

  for (let i = 0; i < blockRows; i++) {
    const row = labelRow + 1 + i;
    sheet.mergeCells(row, 3, row, cols);
    const a = sheet.getCell(row, 1);
    const b = sheet.getCell(row, 3);
    a.value = fromLines[i] ?? "";
    b.value = toLines[i] ?? "";
    for (const cell of [a, b]) {
      cell.font = i === 0 ? { ...base, bold: true } : { ...base, color: { argb: pal.soft } };
      cell.alignment = { vertical: "middle", indent };
    }
  }
  const blockEnd = labelRow + blockRows;
  if (formal) {
    // Box the two sides.
    for (let row = labelRow; row <= blockEnd; row++) {
      const top = row === labelRow ? { top: border(pal.rule) } : {};
      const bottom = row === blockEnd ? { bottom: border(pal.rule) } : {};
      sheet.getCell(row, 1).border = { left: border(pal.rule), ...top, ...bottom };
      sheet.getCell(row, 2).border = { right: border(pal.rule), ...top, ...bottom };
      sheet.getCell(row, 3).border = { left: border(pal.rule), ...top, ...bottom };
      sheet.getCell(row, cols).border = { right: border(pal.rule), ...top, ...bottom };
    }
  }
  r = blockEnd + 2;

  // ---- Dates, reference and terms
  const meta = (
    [
      ["Issue date", toText(details.issueDate as string).trim()],
      ["Due date", toText(details.dueDate as string).trim()],
      ["Reference", toText(details.reference as string).trim()],
      ["Terms", toText(details.paymentTerms as string).trim()],
      ["Currency", t.currency.code],
    ] as Array<[string, string]>
  ).filter(([, v]) => v);
  const metaStart = r;
  meta.forEach(([k, v], i) => {
    const row = metaStart + i;
    const kc = sheet.getCell(row, 1);
    kc.value = k;
    kc.font = { name: FONT, size: 10, bold: true, color: { argb: pal.soft } };
    kc.alignment = { indent };
    sheet.mergeCells(row, 2, row, 3);
    const vc = sheet.getCell(row, 2);
    vc.value = v;
    vc.font = base;
    vc.alignment = { horizontal: "left" };
    if (formal) for (let c = 1; c <= 3; c++) sheet.getCell(row, c).fill = fill(pal.band);
  });
  r = metaStart + meta.length + (meta.length ? 1 : 0);

  // ---- Line items
  const headRow = r;
  sheet.getRow(headRow).height = 24;
  const heads = ["Description", "Qty", "Unit price", "Amount", ...(hasTaxCol ? ["Tax"] : [])];
  heads.forEach((text, i) => {
    const cell = sheet.getCell(headRow, i + 1);
    cell.value = text;
    cell.alignment = {
      vertical: "middle",
      horizontal: i === 0 ? "left" : i === 4 ? "center" : "right",
      indent: i === 0 || i === 3 ? 1 : 0,
    };
    if (formal) {
      cell.font = { name: FONT, size: 11, bold: true, color: { argb: pal.onAccent } };
      cell.fill = fill(pal.accent);
    } else {
      cell.font = { name: FONT, size: 11, bold: true, color: { argb: pal.accent } };
      cell.fill = fill(pal.tint);
      cell.border = { bottom: { style: "medium", color: { argb: pal.accent } } };
    }
  });

  const firstItem = headRow + 1;
  t.lines.forEach((line, i) => {
    const row = firstItem + i;
    sheet.getCell(row, 1).value = line.description;
    sheet.getCell(row, 2).value = line.quantity;
    sheet.getCell(row, 3).value = line.unitPrice;
    sheet.getCell(row, 4).value = { formula: `ROUND(B${row}*C${row},2)`, result: line.amount };
    if (hasTaxCol) sheet.getCell(row, 5).value = line.taxable ? "Yes" : "No";

    sheet.getCell(row, 1).alignment = { wrapText: true, vertical: "top", indent: 1 };
    sheet.getCell(row, 2).alignment = { vertical: "top", horizontal: "right" };
    sheet.getCell(row, 3).alignment = { vertical: "top", horizontal: "right" };
    sheet.getCell(row, 4).alignment = { vertical: "top", horizontal: "right", indent: 1 };
    if (hasTaxCol) sheet.getCell(row, 5).alignment = { vertical: "top", horizontal: "center" };
    sheet.getCell(row, 2).numFmt = qtyFormat(line.quantity, line.unit);
    sheet.getCell(row, 3).numFmt = money;
    sheet.getCell(row, 4).numFmt = money;
    sheet.getRow(row).height = Math.max(20, Math.ceil(line.description.length / 48) * 16 + 4);

    for (let c = 1; c <= cols; c++) {
      const cell = sheet.getCell(row, c);
      cell.font = base;
      if (formal) {
        cell.border = { top: border(pal.rule), bottom: border(pal.rule), left: border(pal.rule), right: border(pal.rule) };
        if (i % 2 === 1) cell.fill = fill(pal.band);
      } else {
        cell.border = { bottom: border(pal.rule) };
      }
    }
  });
  const lastItem = Math.max(firstItem, firstItem + t.lines.length - 1);
  if (t.lines.length === 0) {
    // Keep the formulas below valid even with no billable rows.
    sheet.getCell(firstItem, 4).value = 0;
    sheet.getCell(firstItem, 4).numFmt = money;
  }
  r = lastItem + 2;

  // ---- Totals (labels in C, values in D; discount and tax rates sit in C so they can be edited)
  const plainRight = (row: number, col: number, color = pal.soft) => {
    const c = sheet.getCell(row, col);
    c.font = { ...base, color: { argb: color } };
    c.alignment = { horizontal: "right" };
    return c;
  };
  const valueCell = (row: number) => {
    const c = sheet.getCell(row, 4);
    c.numFmt = money;
    c.font = base;
    c.alignment = { horizontal: "right", indent: 1 };
    return c;
  };
  const rateRow = (row: number, labelText: string, percent: number) => {
    sheet.mergeCells(row, 1, row, 2);
    const l = sheet.getCell(row, 1);
    l.value = labelText;
    l.font = { ...base, color: { argb: pal.soft } };
    l.alignment = { horizontal: "right" };
    const rc = plainRight(row, 3);
    rc.value = percent / 100;
    rc.numFmt = pctFormat(percent);
  };

  const subtotalRow = r;
  plainRight(subtotalRow, 3).value = "Subtotal";
  valueCell(subtotalRow).value = { formula: `SUM(D${firstItem}:D${lastItem})`, result: t.subtotal };
  r++;

  let discountRow = 0;
  if (t.discountPercent > 0) {
    discountRow = r;
    rateRow(discountRow, "Discount", t.discountPercent);
    valueCell(discountRow).value = { formula: `-ROUND(D${subtotalRow}*C${discountRow},2)`, result: -t.discount };
    r++;
  }

  let taxRow = 0;
  if (t.taxPercent > 0) {
    taxRow = r;
    rateRow(taxRow, t.taxLabel, t.taxPercent);
    const factor = discountRow ? `(1-C${discountRow})` : "1";
    const formula = hasTaxCol
      ? `ROUND(SUMIF(E${firstItem}:E${lastItem},"Yes",D${firstItem}:D${lastItem})*${factor}*C${taxRow},2)`
      : `ROUND((D${subtotalRow}${discountRow ? `+D${discountRow}` : ""})*C${taxRow},2)`;
    valueCell(taxRow).value = { formula, result: t.tax };
    r++;
  }

  const totalRow = r;
  sheet.getRow(totalRow).height = 28;
  const totalLabel = sheet.getCell(totalRow, 3);
  totalLabel.value = "Total due";
  totalLabel.alignment = { horizontal: "right", vertical: "middle" };
  const totalValue = sheet.getCell(totalRow, 4);
  totalValue.value = {
    formula: `D${subtotalRow}${discountRow ? `+D${discountRow}` : ""}${taxRow ? `+D${taxRow}` : ""}`,
    result: t.total,
  };
  totalValue.numFmt = money;
  totalValue.alignment = { horizontal: "right", vertical: "middle", indent: 1 };
  for (const cell of [totalLabel, totalValue]) {
    if (formal) {
      cell.font = { name: FONT, size: 13, bold: true, color: { argb: pal.onAccent } };
      cell.fill = fill(pal.accent);
    } else {
      cell.font = { name: FONT, size: 14, bold: true, color: { argb: pal.accent } };
      cell.border = { top: { style: "medium", color: { argb: pal.accent } } };
    }
  }
  r = totalRow + 2;

  // ---- Payment details and notes
  const section = (heading: string, text: string) => {
    const paras = lines(text);
    if (!paras.length) return;
    sheet.mergeCells(r, 1, r, cols);
    const h = sheet.getCell(r, 1);
    h.value = heading;
    h.font = { name: FONT, size: 10, bold: true, color: { argb: formal ? pal.accent : pal.soft } };
    h.alignment = { indent, vertical: "middle" };
    if (formal) for (let c = 1; c <= cols; c++) sheet.getCell(r, c).fill = fill(pal.tint);
    sheet.getRow(r).height = 20;
    r++;
    for (const para of paras) {
      sheet.mergeCells(r, 1, r, cols);
      const cell = sheet.getCell(r, 1);
      cell.value = para;
      cell.font = base;
      cell.alignment = { wrapText: true, vertical: "top", indent };
      sheet.getRow(r).height = Math.max(18, Math.ceil(para.length / 95) * 16 + 2);
      r++;
    }
    r++;
  };
  section("Payment details", toText(payment.paymentDetails as string));
  section("Notes", toText(payment.notes as string));

  sheet.pageSetup.printArea = `A1:${hasTaxCol ? "E" : "D"}${Math.max(r - 1, totalRow)}`;

  const arrayBuffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(arrayBuffer);
}
