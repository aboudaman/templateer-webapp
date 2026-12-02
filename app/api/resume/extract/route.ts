import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { isActiveSubscriber } from "@/lib/usage";
import { extractTextFromFile, ExtractError } from "@/lib/resume/extract";

/**
 * Reads an uploaded file into text. Form fields: `file`, and `kind`:
 *  - "resume": any signed-in user (the text is used for AI drafting, which has its own monthly limit)
 *  - "jd" (default): a job description — subscriber-only, as job description matching is a paid feature
 */
export async function POST(request: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Sign in to upload a file." }, { status: 401 });
  }

  let file: File | null = null;
  let kind = "jd";
  try {
    const form = await request.formData();
    const f = form.get("file");
    file = f instanceof File ? f : null;
    kind = form.get("kind") === "resume" ? "resume" : "jd";
  } catch {
    return NextResponse.json({ error: "Upload a file to read." }, { status: 400 });
  }
  if (!file) return NextResponse.json({ error: "Upload a file to read." }, { status: 400 });

  if (kind === "jd" && !(await isActiveSubscriber(session.user.id))) {
    return NextResponse.json({ error: "Job description matching is part of the Pro plan." }, { status: 402 });
  }

  try {
    return NextResponse.json({ text: await extractTextFromFile(file) });
  } catch (err) {
    const message = err instanceof ExtractError ? err.message : "We couldn't read that file.";
    return NextResponse.json({ error: message }, { status: 422 });
  }
}
