import mammoth from "mammoth";
import { extractText, getDocumentProxy } from "unpdf";

/** Vercel serverless functions reject request bodies above ~4.5MB, so stay under that. */
export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;
const MAX_TEXT_CHARS = 30_000;

export class ExtractError extends Error {}

/**
 * Pulls plain text out of an uploaded PDF, Word (.docx) or text file.
 * Throws ExtractError with a message that is safe to show to the user.
 */
export async function extractTextFromFile(file: File): Promise<string> {
  if (file.size === 0) throw new ExtractError("That file is empty.");
  if (file.size > MAX_UPLOAD_BYTES) throw new ExtractError("That file is larger than 4MB. Try a smaller file or paste the text instead.");

  const name = file.name.toLowerCase();
  const buffer = Buffer.from(await file.arrayBuffer());
  let text = "";

  try {
    if (name.endsWith(".pdf") || file.type === "application/pdf") {
      const pdf = await getDocumentProxy(new Uint8Array(buffer));
      const result = await extractText(pdf, { mergePages: true });
      text = Array.isArray(result.text) ? result.text.join("\n") : result.text;
    } else if (name.endsWith(".docx") || file.type.includes("wordprocessingml")) {
      const result = await mammoth.extractRawText({ buffer });
      text = result.value;
    } else if (name.endsWith(".txt") || name.endsWith(".md") || file.type.startsWith("text/")) {
      text = buffer.toString("utf8");
    } else if (name.endsWith(".doc")) {
      throw new ExtractError("Old .doc files aren't supported. Save it as .docx or PDF and try again.");
    } else {
      throw new ExtractError("Upload a PDF, Word (.docx) or text file.");
    }
  } catch (err) {
    if (err instanceof ExtractError) throw err;
    throw new ExtractError("We couldn't read that file. Try a different copy, or paste the text instead.");
  }

  text = text.replace(/\r/g, "").replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
  if (text.length < 40) {
    throw new ExtractError(
      "We couldn't find readable text in that file — scanned or image-only PDFs can't be read. Paste the text instead."
    );
  }
  return text.length > MAX_TEXT_CHARS ? text.slice(0, MAX_TEXT_CHARS) : text;
}
