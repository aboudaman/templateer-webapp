import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { isAdmin } from "@/lib/usage";
import { sendEmail } from "@/lib/email";
import { adminNoticeEmail } from "@/lib/email-templates";

/**
 * Admin only. Open /api/admin/test-email while signed in as an admin and a test email is sent
 * to your own address. The result says whether it worked, or what is missing.
 */
export async function GET() {
  const session = await auth();
  const userId = session?.user?.id;
  const to = session?.user?.email;
  if (!userId || !to || !(await isAdmin(userId))) {
    return NextResponse.json({ error: "Admins only." }, { status: 403 });
  }

  const configured = {
    RESEND_API_KEY: Boolean(process.env.RESEND_API_KEY || process.env.AUTH_RESEND_KEY),
    EMAIL_FROM: Boolean(process.env.EMAIL_FROM),
    EMAIL_FROM_REGISTRATION: Boolean(process.env.EMAIL_FROM_REGISTRATION),
    EMAIL_REPLY_TO: Boolean(process.env.EMAIL_REPLY_TO),
  };
  const mail = adminNoticeEmail("Templateer test email", ["If you can read this, email sending works."]);
  const result = await sendEmail({ to, ...mail });
  return NextResponse.json({ sentTo: to, configured, result }, { status: result.ok ? 200 : 502 });
}
