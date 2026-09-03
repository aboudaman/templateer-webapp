import ExcelJS from "exceljs";
import { RaciMatrixData } from "../schemas/types";
import { toArray, toText } from "./safe";

const LETTER_COLORS: Record<string, string> = {
  R: "FFDCE6F1",
  A: "FFF4CCCC",
  C: "FFFFF2CC",
  I: "FFE2EFDA",
};

export async function generateRaciMatrix(data: RaciMatrixData): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet("RACI Matrix");

  const roles = toArray(data.roles).map(toText);
  const tasks = toArray(data.tasks);

  sheet.mergeCells(1, 1, 1, 1 + roles.length);
  const title = sheet.getCell(1, 1);
  title.value = `RACI Matrix — ${toText(data.projectName)}`;
  title.font = { size: 16, bold: true, color: { argb: "FF1F3A5F" } };

  const headerRow = sheet.getRow(3);
  headerRow.getCell(1).value = "Task";
  roles.forEach((role, idx) => {
    headerRow.getCell(2 + idx).value = role;
  });
  headerRow.eachCell((c) => {
    c.font = { bold: true, color: { argb: "FFFFFFFF" } };
    c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1F3A5F" } };
  });

  sheet.getColumn(1).width = 36;
  roles.forEach((_, idx) => (sheet.getColumn(2 + idx).width = 14));

  tasks.forEach((task, rowOffset) => {
    const row = sheet.getRow(4 + rowOffset);
    row.getCell(1).value = toText(task?.task);
    const assignments = task?.assignments ?? {};
    roles.forEach((role, colOffset) => {
      const letter = assignments[role] ?? "";
      const c = row.getCell(2 + colOffset);
      c.value = letter;
      c.alignment = { horizontal: "center" };
      if (letter && LETTER_COLORS[letter]) {
        c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: LETTER_COLORS[letter] } };
      }
    });
  });

  const legendRow = 4 + tasks.length + 2;
  sheet.getCell(legendRow, 1).value = "R = Responsible   A = Accountable   C = Consulted   I = Informed";
  sheet.getCell(legendRow, 1).font = { italic: true, size: 10, color: { argb: "FF555555" } };

  const arrayBuffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(arrayBuffer);
}
