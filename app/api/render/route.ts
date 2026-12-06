import { NextRequest, NextResponse } from "next/server";
import { getTemplateMeta } from "@/lib/templateMeta";
import { generateTemplateFile } from "@/lib/generators";
import { validateDraft } from "@/lib/validateDraft";
import { TemplateId } from "@/lib/schemas/types";
import { auth } from "@/lib/auth";
import { isActiveSubscriber } from "@/lib/usage";

const CONTENT_TYPES: Record<"docx" | "xlsx" | "pdf", string> = {
  pdf: "application/pdf",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
};

export async function POST(request: NextRequest) {
  // Downloading any document is part of the Pro plan. Filling in and previewing stay free.
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Sign in and subscribe to download your document." }, { status: 401 });
  }
  if (!(await isActiveSubscriber(session.user.id))) {
    return NextResponse.json({ error: "Downloading is part of the Pro plan. Subscribe to download." }, { status: 402 });
  }

  let body: { templateId?: string; data?: any; logoBase64?: string; format?: string; blank?: boolean };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }

  const { templateId, logoBase64, format, blank } = body;
  let { data } = body;

  if (!templateId || (!data && !blank)) {
    return NextResponse.json({ error: "Both templateId and data are required." }, { status: 400 });
  }

  const meta = getTemplateMeta(templateId);
  if (!meta) {
    return NextResponse.json({ error: `Unknown template: ${templateId}` }, { status: 400 });
  }

  // A blank template is the empty starter, so it skips the "fill something in first" check.
  if (blank) data = JSON.parse(JSON.stringify(meta.emptyData));

  const validationError = blank ? null : validateDraft(templateId as TemplateId, data);
  if (validationError) {
    return NextResponse.json({ error: validationError }, { status: 422 });
  }

  try {
    const result = await generateTemplateFile(templateId as TemplateId, data, {
      logoBase64,
      // Only invoices have a PDF version; anything else keeps its normal file type.
      format: format === "pdf" && templateId === "invoice" ? "pdf" : undefined,
    });
    const fileName = `${templateId}${blank ? "-blank" : ""}.${result.fileExtension}`;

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
