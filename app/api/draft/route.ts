import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { getTemplateMeta } from "@/lib/templateMeta";
import { fillTemplateData } from "@/lib/anthropic";
import { checkAiDraftAllowance, logAiDraft } from "@/lib/usage";

export async function POST(request: NextRequest) {
  let body: { templateId?: string; prompt?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }

  const { templateId, prompt } = body;

  if (!templateId || !prompt || !prompt.trim()) {
    return NextResponse.json(
      { error: "Both templateId and a non-empty prompt are required." },
      { status: 400 }
    );
  }

  const meta = getTemplateMeta(templateId);
  if (!meta) {
    return NextResponse.json({ error: `Unknown template: ${templateId}` }, { status: 400 });
  }

  if (!process.env.ANTHROPIC_API_KEY) {
    return NextResponse.json(
      { error: "Server is missing ANTHROPIC_API_KEY. Add it to .env.local and restart the dev server." },
      { status: 500 }
    );
  }

  // AI-assisted drafting costs money per call, so it's the one thing in the
  // app that requires an account — manual form-filling never does.
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json(
      { error: "Sign in to use AI-assisted drafting — filling the form in manually never requires an account." },
      { status: 401 }
    );
  }

  const allowanceError = await checkAiDraftAllowance(session.user.id);
  if (allowanceError) {
    return NextResponse.json({ error: allowanceError }, { status: 402 });
  }

  try {
    const data = await fillTemplateData(meta, prompt);
    await logAiDraft(session.user.id, templateId);
    return NextResponse.json({ data });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to generate content from your prompt." },
      { status: 502 }
    );
  }
}
