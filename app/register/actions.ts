"use server";

import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { users } from "@/lib/db/schema";
import { hashPassword } from "@/lib/password";
import { passwordLongEnough, validEmail, MIN_PASSWORD_LENGTH } from "@/lib/password-rules";
import { headers } from "next/headers";
import { signIn } from "@/lib/auth";
import { CAPTCHA_MESSAGE, verifyTurnstile } from "@/lib/turnstile";
import { sendEmail } from "@/lib/email";
import { welcomeEmail } from "@/lib/email-templates";

export type RegisterField = "firstName" | "lastName" | "email" | "password" | "confirmPassword" | "form";
export type RegisterState = {
  errors: Partial<Record<RegisterField, string>>;
  values: { firstName: string; lastName: string; email: string };
} | null;

/** Only allow a same-site path as the place to go after registering. */
function safeRedirect(value: string): string {
  return value.startsWith("/") && !value.startsWith("//") ? value : "/";
}

/** Marks the landing page so analytics can count the sign-up once. */
function withSignedUp(path: string): string {
  const url = new URL(path, "http://local");
  url.searchParams.set("signed_up", "1");
  return url.pathname + url.search + url.hash;
}

export async function registerAction(_prev: RegisterState, formData: FormData): Promise<RegisterState> {
  const firstName = String(formData.get("firstName") ?? "").trim();
  const lastName = String(formData.get("lastName") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const confirmPassword = String(formData.get("confirmPassword") ?? "");
  const redirectTo = safeRedirect(String(formData.get("callbackUrl") ?? "/"));

  const values = { firstName, lastName, email };
  const errors: NonNullable<RegisterState>["errors"] = {};

  if (!firstName) errors.firstName = "Enter your first name.";
  if (!lastName) errors.lastName = "Enter your last name.";
  if (!validEmail(email)) errors.email = "Enter a valid email address.";
  if (!passwordLongEnough(password)) errors.password = `Use at least ${MIN_PASSWORD_LENGTH} characters.`;
  if (password !== confirmPassword) errors.confirmPassword = "Passwords don't match.";
  if (Object.keys(errors).length) return { errors, values };

  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() ?? null;
  if (!(await verifyTurnstile(formData.get("captchaToken"), ip))) {
    return { errors: { form: CAPTCHA_MESSAGE }, values };
  }

  const name = `${firstName} ${lastName}`;
  const passwordHash = await hashPassword(password);

  try {
    await db.insert(users).values({ name, email, passwordHash });
  } catch (err) {
    // Postgres unique_violation on the email column: this address already has an account.
    // Drizzle wraps the pg error, so the code is on err.cause.code.
    const cause = err instanceof Error ? (err.cause as { code?: string } | undefined) : undefined;
    if (cause?.code === "23505") {
      return { errors: { email: "An account with this email already exists. Sign in instead, including with Google if you used it before." }, values };
    }
    return { errors: { form: "Something went wrong creating your account. Try again." }, values };
  }

  // A welcome email. Best-effort: a failure here must not stop the sign-up.
  await sendEmail({ to: email, sender: "registration", ...welcomeEmail(name) });

  // Signed straight in after registering. signIn redirects, so nothing below it runs.
  const landing = withSignedUp(redirectTo);
  await signIn("credentials", { email, password, redirectTo: landing });
  redirect(landing);
}
