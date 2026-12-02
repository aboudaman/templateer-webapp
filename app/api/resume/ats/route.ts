import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { isActiveSubscriber } from "@/lib/usage";
import { scoreResume } from "@/lib/resume/ats";
import { findRole, OTHER_GROUP_ID, RoleSelection } from "@/lib/resume/categories";

const MAX_BODY_CHARS = 200_000;
const MAX_JD_CHARS = 15000;

/**
 * ATS score. The score itself needs no AI, so it is cheap to run for anyone;
 * the paid part is the detail. Free users get the overall number and a count
 * of issues; subscribers also get the per-check breakdown, tips, and keyword
 * match (including against a pasted job description). Free responses never
 * contain the paid detail, so it can't be read from the network tab.
 */
export async function POST(request: NextRequest) {
  const raw = await request.text();
  if (raw.length > MAX_BODY_CHARS) {
    return NextResponse.json({ error: "That resume is too large to score." }, { status: 413 });
  }

  let body: { templateId?: string; data?: unknown; role?: RoleSelection | null; jobDescription?: string };
  try {
    body = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }
  if (!body.data || typeof body.data !== "object") {
    return NextResponse.json({ error: "Resume data is required." }, { status: 400 });
  }

  const session = await auth();
  const subscribed = session?.user?.id ? await isActiveSubscriber(session.user.id) : false;

  // Only trust a role we recognise (or a custom title with no keyword list).
  let role: RoleSelection | null = null;
  if (body.role && typeof body.role.title === "string") {
    const known = findRole(String(body.role.roleId));
    role = known
      ? { groupId: known.group.id, roleId: known.role.id, title: known.role.title }
      : { groupId: OTHER_GROUP_ID, roleId: "custom", title: body.role.title.slice(0, 120) };
  }

  const result = scoreResume({
    data: body.data as Record<string, unknown>,
    templateId: typeof body.templateId === "string" ? body.templateId : undefined,
    role,
    jobDescription: subscribed && typeof body.jobDescription === "string" ? body.jobDescription.slice(0, MAX_JD_CHARS) : undefined,
  });

  if (!subscribed) {
    return NextResponse.json({
      locked: true,
      signedIn: Boolean(session?.user?.id),
      overall: result.overall,
      label: result.label,
      issueCount: result.issueCount,
    });
  }

  return NextResponse.json({ locked: false, ...result });
}
