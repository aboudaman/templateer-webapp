import type { PmTemplate } from "./types";
import type { PmFill } from "./fill";
import type { PmTheme } from "./theme";
import { pmTemplateDocx } from "./docx";
import { pmTemplateXlsx } from "./xlsx";

export const PM_MIME = {
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
} as const;

export async function renderPmTemplate(t: PmTemplate, fill?: PmFill, theme?: PmTheme): Promise<Buffer> {
  return t.format === "docx" ? pmTemplateDocx(t, fill, theme) : pmTemplateXlsx(t, fill, theme);
}
