/** The wording and layout of every email Templateer sends. Plain, inline-styled HTML for email clients. */

const BRAND = "#3d4fd6";
const INK = "#0e1630";

function escapeHtml(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function siteUrl(): string {
  return (process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000").replace(/\/+$/, "");
}

function longDate(date: Date): string {
  return date.toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" });
}

function layout(title: string, paragraphs: string[], button?: { label: string; href: string }): string {
  const body = paragraphs.map((p) => `<p style="margin:0 0 16px;font-size:16px;line-height:1.55;color:${INK}">${p}</p>`).join("");
  const cta = button
    ? `<p style="margin:24px 0 8px"><a href="${button.href}" style="display:inline-block;background:${BRAND};color:#fff;text-decoration:none;font-weight:600;padding:12px 22px;border-radius:8px">${escapeHtml(button.label)}</a></p>`
    : "";
  return `<!doctype html><html><body style="margin:0;padding:0;background:#f5f6fa">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="560" cellpadding="0" cellspacing="0" style="max-width:560px;background:#fff;border-radius:12px;font-family:Arial,Helvetica,sans-serif">
<tr><td style="padding:28px 32px 4px;font-size:18px;font-weight:700;color:${BRAND}">Templateer</td></tr>
<tr><td style="padding:8px 32px 32px"><h1 style="margin:12px 0 18px;font-size:22px;line-height:1.25;color:${INK}">${escapeHtml(title)}</h1>${body}${cta}</td></tr>
</table>
<p style="margin:16px 0 0;font-size:12px;color:#7a829c;font-family:Arial,Helvetica,sans-serif">Templateer. Reply to this email if you need help.</p>
</td></tr></table></body></html>`;
}

type Mail = { subject: string; html: string; text: string };

function firstName(name?: string | null): string {
  return (name ?? "").trim().split(/\s+/)[0] || "there";
}

export function welcomeEmail(name?: string | null): Mail {
  const hi = firstName(name);
  const home = siteUrl();
  return {
    subject: "Welcome to Templateer",
    html: layout(`Welcome, ${hi}`, [
      "Your account is ready. You can fill in and preview every resume, cover letter, invoice and project template.",
      "Subscribe when you want to download your documents and ask Sophie, your AI assistant, to draft for you.",
    ], { label: "Open Templateer", href: home }),
    text: `Welcome, ${hi}.\n\nYour account is ready. You can fill in and preview every template. Subscribe when you want to download your documents and ask Sophie, your AI assistant, to draft for you.\n\n${home}`,
  };
}

export function subscribedEmail(name: string | null | undefined, renews: Date | null): Mail {
  const hi = firstName(name);
  const when = renews ? ` Your plan renews on ${longDate(renews)}.` : "";
  const home = siteUrl();
  return {
    subject: "You're subscribed to Templateer Pro",
    html: layout(`Thanks, ${hi}. You're on Pro.`, [
      `You can now download your documents and ask Sophie, your AI assistant, to draft for you.${when}`,
      "You can manage or cancel your subscription any time from Manage billing in the header.",
    ], { label: "Start creating", href: home }),
    text: `Thanks, ${hi}. You're on Pro.\n\nYou can now download your documents and ask Sophie, your AI assistant, to draft for you.${when}\n\nManage or cancel any time from Manage billing in the header.\n\n${home}`,
  };
}

export function cancelScheduledEmail(name: string | null | undefined, endsOn: Date | null): Mail {
  const hi = firstName(name);
  const until = endsOn ? `You keep Pro until ${longDate(endsOn)}.` : "You keep Pro until the end of the period you paid for.";
  const pricing = `${siteUrl()}/pricing`;
  return {
    subject: "Your Templateer subscription is cancelled",
    html: layout(`Your subscription is cancelled, ${hi}`, [
      until,
      "You won't be charged again. If you change your mind, you can subscribe again any time.",
    ], { label: "See plans", href: pricing }),
    text: `Your subscription is cancelled, ${hi}.\n\n${until}\nYou won't be charged again. You can subscribe again any time: ${pricing}`,
  };
}

export function accessEndedEmail(name: string | null | undefined): Mail {
  const hi = firstName(name);
  const pricing = `${siteUrl()}/pricing`;
  return {
    subject: "Your Templateer Pro plan has ended",
    html: layout(`Your Pro plan has ended, ${hi}`, [
      "You can still fill in and preview every template. Downloading and asking Sophie need a subscription.",
    ], { label: "Subscribe again", href: pricing }),
    text: `Your Pro plan has ended, ${hi}.\n\nYou can still fill in and preview every template. Downloading and asking Sophie need a subscription.\n${pricing}`,
  };
}

export function accountDeletedEmail(name?: string | null): Mail {
  const hi = firstName(name);
  return {
    subject: "Your Templateer account is deleted",
    html: layout(`Your account is deleted, ${hi}`, [
      "We've removed your account and its data, and cancelled any subscription so you won't be charged again.",
      "If you didn't do this, reply to this email right away.",
    ]),
    text: `Your account is deleted, ${hi}.\n\nWe've removed your account and its data, and cancelled any subscription so you won't be charged again.\nIf you didn't do this, reply to this email right away.`,
  };
}

/** A short note to the owner. */
export function adminNoticeEmail(subject: string, lines: string[]): Mail {
  return {
    subject,
    html: layout(subject, lines.map(escapeHtml)),
    text: `${subject}\n\n${lines.join("\n")}`,
  };
}

export function contactEmail(name: string, email: string, subject: string, message: string): Mail {
  return {
    subject: `Templateer contact: ${subject || "New message"}`,
    html: layout("New contact message", [
      `<strong>From:</strong> ${escapeHtml(name)} &lt;${escapeHtml(email)}&gt;`,
      escapeHtml(message).replace(/\n/g, "<br>"),
    ]),
    text: `From: ${name} <${email}>\n\n${message}`,
  };
}
