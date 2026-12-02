import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { getTemplateMeta } from "@/lib/templateMeta";
import { checkAiDraftAllowance, isActiveSubscriber, logAiDraft } from "@/lib/usage";
import { extractTextFromFile, ExtractError } from "@/lib/resume/extract";
import { fillCoverLetterData, fillResumeData } from "@/lib/resume/draft";
import { ROLE_GROUPS } from "@/lib/resume/categories";

const MAX_NOTES_CHARS = 8000;
const MAX_JD_CHARS = 15000;
const MAX_RESUME_CHARS = 30000;
const MAX_SHORT = 120;
const TONES = ["professional", "warm", "concise"] as const;
type Tone = (typeof TONES)[number];

/**
 * AI draft for a resume or a cover letter. Multipart form fields:
 *   templateId, roleTitle?, roleGroupId?, notes?, jobDescription? (paid),
 *   resumeText? | resumeFile?   — an existing resume, as text or a file
 *   cover letter only: company?, hiringManager?, tone?, resumeData? (JSON of a resume built on this site)
 * One request = one AI draft against the monthly allowance, however many inputs it uses.
 */
export async function POST(request: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json(
      { error: "Sign in to use AI-assisted drafting — filling the form in manually never requires an account." },
      { status: 401 }
    );
  }
  const userId = session.user.id;

  if (!process.env.ANTHROPIC_API_KEY) {
    return NextResponse.json({ error: "Server is missing ANTHROPIC_API_KEY." }, { status: 500 });
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ error: "Request must be a form submission." }, { status: 400 });
  }

  const templateId = String(form.get("templateId") ?? "");
  const template = getTemplateMeta(templateId);
  const isCoverLetter = templateId === "cover-letter";
  if (!template || !(templateId.startsWith("resume-") || isCoverLetter)) {
    return NextResponse.json({ error: "This endpoint only drafts resumes and cover letters." }, { status: 400 });
  }

  const short = (key: string) => String(form.get(key) ?? "").trim().slice(0, MAX_SHORT);
  const roleTitle = short("roleTitle");
  const roleGroupId = String(form.get("roleGroupId") ?? "");
  const roleGroup = ROLE_GROUPS.find((g) => g.id === roleGroupId)?.name;
  const notes = String(form.get("notes") ?? "").trim().slice(0, MAX_NOTES_CHARS);
  const jobDescription = String(form.get("jobDescription") ?? "").trim().slice(0, MAX_JD_CHARS);
  const resumeTextField = String(form.get("resumeText") ?? "").trim().slice(0, MAX_RESUME_CHARS);
  const resumeFileEntry = form.get("resumeFile");
  const resumeFile = resumeFileEntry instanceof File && resumeFileEntry.size > 0 ? resumeFileEntry : null;

  // A resume built on this site, passed along so a cover letter can be written from it.
  let resumeData: Record<string, unknown> | undefined;
  const resumeDataRaw = String(form.get("resumeData") ?? "");
  if (isCoverLetter && resumeDataRaw && resumeDataRaw.length <= 100_000) {
    try {
      const parsed = JSON.parse(resumeDataRaw);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) resumeData = parsed;
    } catch {
      // Ignore a malformed value; the other inputs may still be enough.
    }
  }

  if (!notes && !resumeFile && !resumeTextField && !resumeData) {
    return NextResponse.json(
      {
        error: isCoverLetter
          ? "Upload your resume or describe your experience so the letter has something to draw on."
          : "Upload your existing resume or describe your background so there is something to work from.",
      },
      { status: 400 }
    );
  }

  // Job description matching is a paid feature — enforced here, not just in the UI.
  if (jobDescription && !(await isActiveSubscriber(userId))) {
    return NextResponse.json(
      { error: "Matching to a job description is part of the Pro plan. Remove it to continue, or upgrade." },
      { status: 402 }
    );
  }

  const allowanceError = await checkAiDraftAllowance(userId);
  if (allowanceError) return NextResponse.json({ error: allowanceError }, { status: 402 });

  let existingResume: string | undefined = resumeTextField || undefined;
  if (!existingResume && resumeFile) {
    try {
      existingResume = await extractTextFromFile(resumeFile);
    } catch (err) {
      const message = err instanceof ExtractError ? err.message : "We couldn't read that file.";
      return NextResponse.json({ error: message }, { status: 422 });
    }
  }

  try {
    const data = isCoverLetter
      ? await fillCoverLetterData({
          template,
          roleTitle: roleTitle || undefined,
          company: short("company") || undefined,
          hiringManager: short("hiringManager") || undefined,
          tone: (TONES as readonly string[]).includes(short("tone")) ? (short("tone") as Tone) : "professional",
          notes: notes || undefined,
          existingResume,
          resumeData,
          jobDescription: jobDescription || undefined,
        })
      : await fillResumeData({
          template,
          roleTitle: roleTitle || undefined,
          roleGroup,
          notes: notes || undefined,
          existingResume,
          jobDescription: jobDescription || undefined,
        });
    await logAiDraft(userId, templateId);
    return NextResponse.json({ data });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to draft the document." },
      { status: 502 }
    );
  }
}
