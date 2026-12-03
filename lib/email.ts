/**
 * Sending email through Resend. Settings (see .env.example):
 *   RESEND_API_KEY            required to send anything
 *   EMAIL_FROM                default sender, e.g.  Templateer <info@templateer.net>
 *   EMAIL_FROM_REGISTRATION   sender for sign-up emails (falls back to EMAIL_FROM)
 *   EMAIL_REPLY_TO            where customer replies go
 *   ADMIN_NOTIFY_EMAIL        where owner notices go (falls back to EMAIL_REPLY_TO)
 *
 * Sending never throws. A failed email must not break a sign-up, a payment or a webhook.
 */

export type SendResult = { ok: true } | { ok: false; error: string };

export type EmailInput = {
  to: string | string[];
  subject: string;
  html: string;
  text: string;
  /** "registration" uses EMAIL_FROM_REGISTRATION; anything else uses EMAIL_FROM. */
  sender?: "default" | "registration";
  replyTo?: string;
};

function apiKey(): string | undefined {
  return process.env.RESEND_API_KEY || process.env.AUTH_RESEND_KEY;
}

export function adminNotifyEmail(): string | undefined {
  return process.env.ADMIN_NOTIFY_EMAIL || process.env.EMAIL_REPLY_TO || undefined;
}

export async function sendEmail(input: EmailInput): Promise<SendResult> {
  const key = apiKey();
  const from =
    input.sender === "registration"
      ? process.env.EMAIL_FROM_REGISTRATION || process.env.EMAIL_FROM
      : process.env.EMAIL_FROM;
  if (!key) return { ok: false, error: "RESEND_API_KEY is not set." };
  if (!from) return { ok: false, error: "EMAIL_FROM is not set." };

  const replyTo = input.replyTo || process.env.EMAIL_REPLY_TO || undefined;
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from,
        to: Array.isArray(input.to) ? input.to : [input.to],
        subject: input.subject,
        html: input.html,
        text: input.text,
        ...(replyTo ? { reply_to: replyTo } : {}),
      }),
    });
    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      return { ok: false, error: `Resend returned ${response.status}. ${detail.slice(0, 300)}` };
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Could not reach Resend." };
  }
}
