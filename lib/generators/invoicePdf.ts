import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFImage, type PDFPage, type RGB } from "pdf-lib";
import type { InvoiceData } from "../schemas/types";
import { buildPalette } from "../invoice/palette";
import { formatMoney } from "../invoice/currencies";
import { computeInvoice } from "../invoice/totals";
import { toText } from "./safe";

/**
 * The invoice as a PDF. Same content and two looks as the Excel file
 * (Clean and Formal, in the chosen brand colour), drawn
 * with the standard PDF fonts so it needs no font files. Characters those
 * fonts can't draw (non-Latin scripts) are shown as "?" — use the Excel
 * download for those.
 */

const hex = (h: string): RGB => rgb(parseInt(h.slice(0, 2), 16) / 255, parseInt(h.slice(2, 4), 16) / 255, parseInt(h.slice(4, 6), 16) / 255);

function parseDataUrl(dataUrl: string): { bytes: Uint8Array; kind: "png" | "jpg" } | null {
  const m = /^data:image\/(png|jpe?g);base64,(.+)$/i.exec(dataUrl.trim());
  if (!m) return null;
  return { bytes: Uint8Array.from(Buffer.from(m[2], "base64")), kind: m[1].toLowerCase() === "png" ? "png" : "jpg" };
}

function qtyText(q: number, unit: string): string {
  const n = Number.isInteger(q) ? q.toLocaleString("en-US") : q.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return unit ? `${n} ${unit}` : n;
}
const pctText = (p: number) => `${Number.isInteger(p) ? p : p.toFixed(2).replace(/0+$/, "")}%`;

export async function generateInvoicePdf(data: InvoiceData, logoDataUrl?: string): Promise<Buffer> {
  const p = buildPalette(data.design);
  const formal = p.style === "formal";
  const pal = { accent: hex(p.accent), tint: hex(p.tint), band: hex(p.band), rule: hex(p.rule) };
  const INK = hex(p.ink);
  const SOFT = hex(p.soft);
  const ON_ACCENT = hex(p.onAccent);
  const flat = data as unknown as Record<string, unknown>;
  const details = (data.details ?? flat) as Record<string, unknown>;
  const payment = (data.payment ?? flat) as Record<string, unknown>;
  const t = computeInvoice(data);
  const money = (n: number) => formatMoney(n, t.currency, true);
  const hasTaxCol = t.taxPercent > 0 && t.hasExemptLines;

  const doc = await PDFDocument.create();
  const regular = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const invoiceNumber = toText(details.invoiceNumber as string).trim();
  doc.setTitle(invoiceNumber ? `Invoice ${invoiceNumber}` : "Invoice");
  doc.setCreator("Templateer");

  const letter = ["USD", "CAD", "MXN"].includes(t.currency.code);
  const PAGE_W = letter ? 612 : 595.28;
  const PAGE_H = letter ? 792 : 841.89;
  const M = 48;
  const CW = PAGE_W - M * 2;
  const RIGHT = PAGE_W - M;
  const BOTTOM = 56;

  const encodable = new Map<string, string>();
  const safe = (font: PDFFont, s: string): string => {
    let out = "";
    for (const ch of s.replace(/\t/g, " ")) {
      const key = `${font.name}|${ch}`;
      let ok = encodable.get(key);
      if (ok === undefined) {
        try {
          font.encodeText(ch);
          ok = ch;
        } catch {
          ok = "?";
        }
        encodable.set(key, ok);
      }
      out += ok;
    }
    return out;
  };
  const width = (font: PDFFont, size: number, s: string) => font.widthOfTextAtSize(safe(font, s), size);

  /** Greedy word wrap; very long words are broken by character. */
  const wrap = (font: PDFFont, size: number, text: string, maxW: number): string[] => {
    const out: string[] = [];
    for (const para of text.split(/\r?\n/)) {
      let line = "";
      for (const word of para.split(/\s+/).filter(Boolean)) {
        const trial = line ? `${line} ${word}` : word;
        if (width(font, size, trial) <= maxW) {
          line = trial;
          continue;
        }
        if (line) out.push(line);
        line = "";
        let chunk = "";
        for (const ch of word) {
          if (width(font, size, chunk + ch) > maxW && chunk) {
            out.push(chunk);
            chunk = ch;
          } else chunk += ch;
        }
        line = chunk;
      }
      out.push(line);
    }
    return out;
  };

  let page: PDFPage = doc.addPage([PAGE_W, PAGE_H]);
  let y = PAGE_H - M; // current top of free space

  const text = (s: string, x: number, yy: number, o: { font?: PDFFont; size?: number; color?: RGB; align?: "left" | "right" | "center"; w?: number } = {}) => {
    const font = o.font ?? regular;
    const size = o.size ?? 10;
    const str = safe(font, s);
    let px = x;
    if (o.align === "right") px = x - font.widthOfTextAtSize(str, size);
    if (o.align === "center") px = x + ((o.w ?? 0) - font.widthOfTextAtSize(str, size)) / 2;
    page.drawText(str, { x: px, y: yy, font, size, color: o.color ?? INK });
  };
  const rect = (x: number, yTop: number, w: number, h: number, color: RGB) =>
    page.drawRectangle({ x, y: yTop - h, width: w, height: h, color });
  const hline = (x1: number, x2: number, yy: number, color: RGB, thickness = 0.6) =>
    page.drawLine({ start: { x: x1, y: yy }, end: { x: x2, y: yy }, color, thickness });
  const boxOutline = (x: number, yTop: number, w: number, h: number, color: RGB) =>
    page.drawRectangle({ x, y: yTop - h, width: w, height: h, borderColor: color, borderWidth: 0.6 });

  const newPage = () => {
    page = doc.addPage([PAGE_W, PAGE_H]);
    y = PAGE_H - M;
  };
  const ensure = (h: number, onNewPage?: () => void) => {
    if (y - h < BOTTOM) {
      newPage();
      onNewPage?.();
    }
  };

  // ---- Logo
  const logo = logoDataUrl ? parseDataUrl(logoDataUrl) : null;
  if (logo) {
    try {
      const img: PDFImage = logo.kind === "png" ? await doc.embedPng(logo.bytes) : await doc.embedJpg(logo.bytes);
      const scale = Math.min(170 / img.width, 62 / img.height, 1.5);
      const w = img.width * scale;
      const h = img.height * scale;
      page.drawImage(img, { x: M, y: y - h, width: w, height: h });
      y -= h + 16;
    } catch {
      // A corrupt logo shouldn't stop the invoice.
    }
  }

  // ---- Title
  if (formal) {
    rect(M, y, CW, 38, pal.accent);
    text("INVOICE", M + 12, y - 26, { font: bold, size: 20, color: ON_ACCENT });
    if (invoiceNumber) text(`No. ${invoiceNumber}`, RIGHT - 12, y - 24, { font: bold, size: 12, color: ON_ACCENT, align: "right" });
    y -= 38 + 20;
  } else {
    text("INVOICE", M, y - 26, { font: bold, size: 26, color: pal.accent });
    if (invoiceNumber) text(`No. ${invoiceNumber}`, RIGHT, y - 22, { font: bold, size: 12, color: SOFT, align: "right" });
    hline(M, RIGHT, y - 36, pal.accent, 2);
    y -= 36 + 20;
  }

  // ---- From / Bill to
  const idLine = (label: string, value: unknown) => (toText(value as string).trim() ? `${label}: ${toText(value as string).trim()}` : "");
  const fromLines = [
    toText(data.from?.name),
    ...toText(data.from?.address).split(/\r?\n/),
    toText(data.from?.email),
    toText(data.from?.phone),
    idLine("Tax ID", data.from?.taxId),
    idLine("Reg. no.", data.from?.registrationNumber),
  ].map((l) => l.trim()).filter(Boolean);
  const toLines = [
    toText(data.billTo?.name),
    ...toText(data.billTo?.address).split(/\r?\n/),
    toText(data.billTo?.email),
    idLine("Tax ID", data.billTo?.taxId),
  ].map((l) => l.trim()).filter(Boolean);

  const colGap = 24;
  const colW = (CW - colGap) / 2;
  const xRight = M + colW + colGap;
  const pad = formal ? 10 : 0;
  const wrapped = (lines: string[], w: number) =>
    lines.flatMap((l, i) => wrap(i === 0 ? bold : regular, 10, l, w - pad * 2).map((s) => ({ s, first: i === 0 })));
  const fromW = wrapped(fromLines, colW);
  const toW = wrapped(toLines, colW);
  const rows = Math.max(fromW.length, toW.length, 1);
  const labelH = formal ? 18 : 14;
  const blockH = labelH + rows * 13 + (formal ? 8 : 0);
  ensure(blockH + 20);

  const drawBlock = (x: number, label: string, items: Array<{ s: string; first: boolean }>) => {
    if (formal) {
      rect(x, y, colW, labelH, pal.tint);
      boxOutline(x, y, colW, blockH, pal.rule);
      text(label, x + pad, y - 12, { font: bold, size: 9, color: pal.accent });
    } else {
      text(label, x, y - 10, { font: bold, size: 9, color: SOFT });
    }
    items.forEach((it, i) =>
      text(it.s, x + pad, y - labelH - 11 - i * 13 - (formal ? 2 : 0), { font: it.first ? bold : regular, color: it.first ? INK : SOFT })
    );
  };
  drawBlock(M, "From", fromW);
  drawBlock(xRight, "Bill to", toW);
  y -= blockH + 18;

  // ---- Dates, reference, terms
  const meta = (
    [
      ["Issue date", toText(details.issueDate as string).trim()],
      ["Due date", toText(details.dueDate as string).trim()],
      ["Reference", toText(details.reference as string).trim()],
      ["Terms", toText(details.paymentTerms as string).trim()],
      ["Currency", t.currency.code],
    ] as Array<[string, string]>
  ).filter(([, v]) => v);
  ensure(meta.length * 15 + 20);
  meta.forEach(([k, v], i) => {
    const yy = y - 11 - i * 15;
    if (formal) rect(M, yy + 11, 260, 15, pal.band);
    text(k, M + (formal ? 8 : 0), yy, { font: bold, size: 9, color: SOFT });
    text(v, M + 90, yy, { size: 10 });
  });
  y -= meta.length * 15 + 18;

  // ---- Line items
  const wTax = hasTaxCol ? 40 : 0;
  const wAmount = 92;
  const wPrice = 84;
  const wQty = 78;
  const wDesc = CW - wQty - wPrice - wAmount - wTax;
  const xQtyR = M + wDesc + wQty - 8;
  const xPriceR = M + wDesc + wQty + wPrice - 8;
  const xAmountR = M + wDesc + wQty + wPrice + wAmount - 8;
  const xTaxC = M + wDesc + wQty + wPrice + wAmount;

  const drawTableHead = () => {
    const h = 24;
    if (formal) rect(M, y, CW, h, pal.accent);
    else {
      rect(M, y, CW, h, pal.tint);
      hline(M, RIGHT, y - h, pal.accent, 1.5);
    }
    const c = formal ? ON_ACCENT : pal.accent;
    text("Description", M + 8, y - 16, { font: bold, color: c });
    text("Qty", xQtyR, y - 16, { font: bold, color: c, align: "right" });
    text("Unit price", xPriceR, y - 16, { font: bold, color: c, align: "right" });
    text("Amount", xAmountR, y - 16, { font: bold, color: c, align: "right" });
    if (hasTaxCol) text("Tax", xTaxC, y - 16, { font: bold, color: c, align: "center", w: wTax });
    y -= h;
  };
  ensure(24 + 40);
  drawTableHead();

  t.lines.forEach((line, i) => {
    const descLines = wrap(regular, 10, line.description || " ", wDesc - 16);
    const h = descLines.length * 13 + 10;
    ensure(h, drawTableHead);
    if (formal && i % 2 === 1) rect(M, y, CW, h, pal.band);
    if (formal) boxOutline(M, y, CW, h, pal.rule);
    else hline(M, RIGHT, y - h, pal.rule);
    descLines.forEach((s, k) => text(s, M + 8, y - 14 - k * 13));
    text(qtyText(line.quantity, line.unit), xQtyR, y - 14, { align: "right" });
    text(money(line.unitPrice), xPriceR, y - 14, { align: "right" });
    text(money(line.amount), xAmountR, y - 14, { align: "right" });
    if (hasTaxCol) text(line.taxable ? "Yes" : "No", xTaxC, y - 14, { align: "center", w: wTax });
    y -= h;
  });
  y -= 16;

  // ---- Totals
  const labelX = RIGHT - 110;
  const totalRows: Array<{ label: string; value: string }> = [{ label: "Subtotal", value: money(t.subtotal) }];
  if (t.discountPercent > 0) totalRows.push({ label: `Discount (${pctText(t.discountPercent)})`, value: money(-t.discount) });
  if (t.taxPercent > 0) totalRows.push({ label: `${t.taxLabel} (${pctText(t.taxPercent)})`, value: money(t.tax) });
  ensure(totalRows.length * 16 + 44);
  totalRows.forEach((row, i) => {
    const yy = y - 11 - i * 16;
    text(row.label, labelX, yy, { color: SOFT, align: "right" });
    text(row.value, RIGHT, yy, { align: "right" });
  });
  y -= totalRows.length * 16 + 6;
  const totalH = 30;
  const boxX = RIGHT - 260;
  if (formal) {
    rect(boxX, y, 260, totalH, pal.accent);
    text("Total due", labelX, y - 20, { font: bold, size: 12, color: ON_ACCENT, align: "right" });
    text(money(t.total), RIGHT - 10, y - 20, { font: bold, size: 12, color: ON_ACCENT, align: "right" });
  } else {
    hline(boxX, RIGHT, y, pal.accent, 1.5);
    text("Total due", labelX, y - 21, { font: bold, size: 13, color: pal.accent, align: "right" });
    text(money(t.total), RIGHT, y - 21, { font: bold, size: 13, color: pal.accent, align: "right" });
  }
  y -= totalH + 22;

  // ---- Payment details and notes
  const section = (heading: string, body: string) => {
    const paras = wrap(regular, 10, body.trim(), CW - pad * 2);
    if (!body.trim()) return;
    ensure(22 + 14);
    if (formal) rect(M, y, CW, 18, pal.tint);
    text(heading, M + pad, y - 12, { font: bold, size: 9, color: formal ? pal.accent : SOFT });
    y -= 18 + 4;
    for (const line of paras) {
      ensure(14);
      text(line, M + pad, y - 10);
      y -= 14;
    }
    y -= 10;
  };
  section("Payment details", toText(payment.paymentDetails as string));
  section("Notes", toText(payment.notes as string));

  // ---- Page numbers when there is more than one page
  const pages = doc.getPages();
  if (pages.length > 1) {
    pages.forEach((p, i) => {
      const label = `Page ${i + 1} of ${pages.length}`;
      p.drawText(label, { x: RIGHT - regular.widthOfTextAtSize(label, 8), y: 28, font: regular, size: 8, color: SOFT });
    });
  }

  return Buffer.from(await doc.save());
}
