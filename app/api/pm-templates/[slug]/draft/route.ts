import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { getPmTemplate } from "@/lib/pm/catalog";
import { draftPmFill } from "@/lib/pm/ai";
import { checkAiDraftAllowance, logAiDraft } from "@/lib/usage";

export const runtime = "nodejs";
export const maxDuration = 60;

/** AI draft of a library template from a short description. Needs an account and counts toward the AI draft allowance. */
export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const template = getPmTemplate(slug);
  if (!template) return NextResponse.json({ error: "Template not found." }, { status: 404 });

  let prompt = "";
  try {
    const body = (await request.json()) as { prompt?: unknown };
    prompt = typeof body.prompt === "string" ? body.prompt.trim() : "";
  } catch {
    return NextResponse.json({ error: "That request could not be read." }, { status: 400 });
  }
  if (!prompt) return NextResponse.json({ error: "Describe your project first." }, { status: 400 });

  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Sign in to draft with AI. Filling the template in by hand never needs an account." }, { status: 401 });
  }
  if (!process.env.ANTHROPIC_API_KEY) {
    return NextResponse.json({ error: "AI drafting is not set up on this server yet." }, { status: 500 });
  }

  const allowanceError = await checkAiDraftAllowance(session.user.id);
  if (allowanceError) return NextResponse.json({ error: allowanceError }, { status: 402 });

  try {
    const fill = await draftPmFill(template, prompt);
    await logAiDraft(session.user.id, `pm:${template.slug}`);
    return NextResponse.json({ fill });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "The draft could not be made. Try again." }, { status: 502 });
  }
}
