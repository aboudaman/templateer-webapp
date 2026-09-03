import { NextRequest, NextResponse } from "next/server";
import { getTemplateMeta } from "@/lib/templateMeta";
import { generateTemplateFile } from "@/lib/generators";
import { validateDraft } from "@/lib/validateDraft";
import { TemplateId } from "@/lib/schemas/types";

const CONTENT_TYPES: Record<"docx" | "xlsx", string> = {
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
};

export async function POST(request: NextRequest) {
  let body: { templateId?: string; data?: any; logoBase64?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }

  const { templateId, data, logoBase64 } = body;

  if (!templateId || !data) {
    return NextResponse.json({ error: "Both templateId and data are required." }, { status: 400 });
  }

  const meta = getTemplateMeta(templateId);
  if (!meta) {
    return NextResponse.json({ error: `Unknown template: ${templateId}` }, { status: 400 });
  }

  const validationError = validateDraft(templateId as TemplateId, data);
  if (validationError) {
    return NextResponse.json({ error: validationError }, { status: 422 });
  }

  try {
    const result = await generateTemplateFile(templateId as TemplateId, data, { logoBase64 });
    const fileName = `${templateId}.${result.fileExtension}`;

    return new NextResponse(new Uint8Array(result.buffer), {
      status: 200,
      headers: {
        "Content-Type": CONTENT_TYPES[result.fileExtension],
        "Content-Disposition": `attachment; filename="${fileName}"`,
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to render the document from the provided data." },
      { status: 500 }
    );
  }
}
