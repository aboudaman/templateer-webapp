import ExcelJS from "exceljs";
import { InvoiceData, InvoiceStyle } from "../schemas/types";
import { toArray } from "./safe";

const ACCENT: Record<InvoiceStyle, string> = {
  freelancer: "FF2E5C8A",
  business: "FF1F3A5F",
};

const LOGO_ROW_RESERVE = 5; // rows reserved at the top when a logo is supplied

function parseDataUrl(dataUrl: string): { base64: string; extension: "png" | "jpeg" } | null {
  const match = /^data:image\/(png|jpe?g);base64,(.+)$/i.exec(dataUrl.trim());
  if (!match) return null;
  const extension = match[1].toLowerCase().startsWith("jpe") ? "jpeg" : "png";
  return { base64: match[2], extension };
}

export async function generateInvoice(
  data: InvoiceData,
  style: InvoiceStyle,
  logoDataUrl?: string
): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet("Invoice");
  const accent = ACCENT[style];

  sheet.columns = [{ width: 32 }, { width: 12 }, { width: 14 }, { width: 14 }];

  const logo = logoDataUrl ? parseDataUrl(logoDataUrl) : null;
  const top = logo ? LOGO_ROW_RESERVE : 0;

  if (logo) {
    const imageId = workbook.addImage({ base64: logo.base64, extension: logo.extension });
    // Anchored in the reclaimed space above the title, left-aligned.
    sheet.addImage(imageId, {
      tl: { col: 0, row: 0.1 },
      ext: { width: 140, height: 60 },
    });
  }

  // Header
  sheet.mergeCells(1 + top, 1, 1 + top, 4);
  const title = sheet.getCell(1 + top, 1);
  title.value = "INVOICE";
  title.font = { size: 24, bold: true, color: { argb: accent } };

  sheet.getCell(3 + top, 1).value = "From";
  sheet.getCell(3 + top, 1).font = { bold: true };
  sheet.getCell(4 + top, 1).value = data.from?.name ?? "";
  sheet.getCell(5 + top, 1).value = data.from?.address ?? "";
  sheet.getCell(6 + top, 1).value = data.from?.email ?? "";

  sheet.getCell(3 + top, 3).value = "Bill To";
  sheet.getCell(3 + top, 3).font = { bold: true };
  sheet.getCell(4 + top, 3).value = data.billTo?.name ?? "";
  sheet.getCell(5 + top, 3).value = data.billTo?.address ?? "";
  sheet.getCell(6 + top, 3).value = data.billTo?.email ?? "";

  sheet.getCell(8 + top, 1).value = "Invoice #";
  sheet.getCell(8 + top, 2).value = data.invoiceNumber ?? "";
  sheet.getCell(9 + top, 1).value = "Issue Date";
  sheet.getCell(9 + top, 2).value = data.issueDate ?? "";
  sheet.getCell(10 + top, 1).value = "Due Date";
  sheet.getCell(10 + top, 2).value = data.dueDate ?? "";
  if (data.paymentTerms) {
    sheet.getCell(11 + top, 1).value = "Terms";
    sheet.getCell(11 + top, 2).value = data.paymentTerms;
  }
  [8, 9, 10, 11].forEach((r) => (sheet.getCell(r + top, 1).font = { bold: true }));

  // Line items table
  const lineItemsHeaderRow = 13 + top;
  const headerRow = sheet.getRow(lineItemsHeaderRow);
  headerRow.values = ["Description", "Qty", "Unit Price", "Amount"];
  headerRow.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: accent } };
  });

  let rowIndex = lineItemsHeaderRow + 1;
  let subtotal = 0;
  for (const item of toArray(data.lineItems)) {
    const quantity = typeof item.quantity === "number" ? item.quantity : 0;
    const unitPrice = typeof item.unitPrice === "number" ? item.unitPrice : 0;
    const amount = quantity * unitPrice;
    subtotal += amount;
    const row = sheet.getRow(rowIndex);
    row.values = [item.description ?? "", quantity, unitPrice, amount];
    row.getCell(3).numFmt = "$#,##0.00";
    row.getCell(4).numFmt = "$#,##0.00";
    rowIndex++;
  }

  rowIndex += 1;
  sheet.getCell(rowIndex, 3).value = "Subtotal";
  sheet.getCell(rowIndex, 3).font = { bold: true };
  sheet.getCell(rowIndex, 4).value = subtotal;
  sheet.getCell(rowIndex, 4).numFmt = "$#,##0.00";

  let total = subtotal;
  if (data.taxRatePercent) {
    rowIndex++;
    const tax = subtotal * (data.taxRatePercent / 100);
    total += tax;
    sheet.getCell(rowIndex, 3).value = `Tax (${data.taxRatePercent}%)`;
    sheet.getCell(rowIndex, 4).value = tax;
    sheet.getCell(rowIndex, 4).numFmt = "$#,##0.00";
  }

  rowIndex++;
  sheet.getCell(rowIndex, 3).value = "Total Due";
  sheet.getCell(rowIndex, 3).font = { bold: true, size: 13 };
  sheet.getCell(rowIndex, 4).value = total;
  sheet.getCell(rowIndex, 4).font = { bold: true, size: 13 };
  sheet.getCell(rowIndex, 4).numFmt = "$#,##0.00";

  if (data.notes) {
    rowIndex += 2;
    sheet.getCell(rowIndex, 1).value = "Notes";
    sheet.getCell(rowIndex, 1).font = { bold: true };
    rowIndex++;
    sheet.getCell(rowIndex, 1).value = data.notes;
  }

  const arrayBuffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(arrayBuffer);
}
