import { NextRequest, NextResponse } from "next/server";
import { and, eq, gte } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { contactMessages } from "@/lib/db/schema";
import { sendEmail, adminNotifyEmail } from "@/lib/email";
import { contactEmail } from "@/lib/email-templates";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_PER_HOUR = 3;

function clean(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

/**
 * Contact form. The message is saved first, so it is never lost. If email is set up
 * (see lib/email.ts) it is also sent to CONTACT_NOTIFY_EMAIL, or to ADMIN_NOTIFY_EMAIL /
 * EMAIL_REPLY_TO if that is not set. The visitor's address is the Reply-To.
 */
export async function POST(request: NextRequest) {
  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }

  // Hidden field that real visitors never fill in. Bots do; pretend it worked.
  if (clean(body.website, 200)) return NextResponse.json({ ok: true });

  const name = clean(body.name, 100);
  const email = clean(body.email, 200).toLowerCase();
  const subject = clean(body.subject, 150).replace(/[\r\n]+/g, " ");
  const message = clean(body.message, 5000);

  if (!name) return NextResponse.json({ error: "Please enter your name." }, { status: 400 });
  if (!EMAIL.test(email)) return NextResponse.json({ error: "Please enter a valid email address." }, { status: 400 });
  if (message.length < 10) return NextResponse.json({ error: "Please write a little more in your message." }, { status: 400 });

  try {
    const since = new Date(Date.now() - 60 * 60 * 1000);
    const recent = await db
      .select({ id: contactMessages.id })
      .from(contactMessages)
      .where(and(eq(contactMessages.email, email), gte(contactMessages.createdAt, since)));
    if (recent.length >= MAX_PER_HOUR) {
      return NextResponse.json({ error: "You've sent several messages already. Please wait a little before sending another." }, { status: 429 });
    }

    const session = await auth();
    await db.insert(contactMessages).values({ userId: session?.user?.id ?? null, name, email, subject, message });
  } catch {
    return NextResponse.json({ error: "We couldn't send your message just now. Please try again in a moment." }, { status: 500 });
  }

  // Emailed to you. Best-effort: the message is already saved, so a failure is not the visitor's problem.
  const to = process.env.CONTACT_NOTIFY_EMAIL || adminNotifyEmail();
  if (to) {
    await sendEmail({ to, replyTo: email, ...contactEmail(name, email, subject, message) });
  }

  return NextResponse.json({ ok: true });
}
