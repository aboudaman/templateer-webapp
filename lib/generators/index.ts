import { TemplateId } from "../schemas/types";
import { generateResume } from "./resumeGenerator";
import { generateCoverLetter } from "./coverLetterGenerator";
import { generateInvoice } from "./invoiceGenerator";
import { generateInvoicePdf } from "./invoicePdf";
import { generateProjectCharter, generateStatusReport, generateMeetingMinutes } from "./pmDocGenerator";
import { generateRaciMatrix } from "./raciGenerator";

/**
 * Assets a user supplies directly (not AI-generated) that a generator may
 * use alongside the schema data — currently just an invoice logo, but the
 * shape stays generic so a future template (e.g. a letterhead image) can
 * reuse it without another API contract change.
 */
export interface GenerateAssets {
  logoBase64?: string; // full data URL, e.g. "data:image/png;base64,..."
  format?: "pdf"; // invoices only: produce a PDF instead of the default Excel file
}

/**
 * Single entry point the API route calls once the LLM has produced
 * structured JSON matching the schema for `templateId`.
 *
 * fileExtension tells the route what Content-Type / filename suffix to use.
 */
export async function generateTemplateFile(
  templateId: TemplateId,
  data: any,
  assets: GenerateAssets = {}
): Promise<{ buffer: Buffer; fileExtension: "docx" | "xlsx" | "pdf" }> {
  switch (templateId) {
    case "resume-ats":
      return { buffer: await generateResume(data, "ats"), fileExtension: "docx" };
    case "resume-modern":
      return { buffer: await generateResume(data, "modern"), fileExtension: "docx" };
    case "cover-letter":
      return { buffer: await generateCoverLetter(data), fileExtension: "docx" };
    case "invoice":
      // The look (style and brand colour) travels with the data as data.design.
      if (assets.format === "pdf") return { buffer: await generateInvoicePdf(data, assets.logoBase64), fileExtension: "pdf" };
      return { buffer: await generateInvoice(data, assets.logoBase64), fileExtension: "xlsx" };
    case "project-charter":
      return { buffer: await generateProjectCharter(data), fileExtension: "docx" };
    case "status-report":
      return { buffer: await generateStatusReport(data), fileExtension: "docx" };
    case "meeting-minutes":
      return { buffer: await generateMeetingMinutes(data), fileExtension: "docx" };
    case "raci-matrix":
      return { buffer: await generateRaciMatrix(data), fileExtension: "xlsx" };
    default: {
      const _exhaustive: never = templateId;
      throw new Error(`Unsupported template id: ${_exhaustive}`);
    }
  }
}
