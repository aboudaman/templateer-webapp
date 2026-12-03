import Link from "next/link";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { users } from "@/lib/db/schema";
import { hashPassword, MIN_PASSWORD_LENGTH } from "@/lib/password";
import { signIn } from "@/lib/auth";
import { sendEmail } from "@/lib/email";
import { welcomeEmail } from "@/lib/email-templates";

const ERROR_MESSAGES: Record<string, string> = {
  exists: "An account with that email already exists. Try signing in instead — including with Google if you used it originally.",
  "missing-name": "Please enter your first and last name.",
  "too-short": `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`,
  mismatch: "Passwords don't match.",
  default: "Something went wrong creating your account. Try again.",
};

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; callbackUrl?: string }>;
}) {
  const { error, callbackUrl } = await searchParams;
  const redirectTo = callbackUrl ?? "/";

  async function register(formData: FormData) {
    "use server";

    const firstName = String(formData.get("firstName") ?? "").trim();
    const lastName = String(formData.get("lastName") ?? "").trim();
    const email = String(formData.get("email") ?? "").trim().toLowerCase();
    const password = String(formData.get("password") ?? "");
    const confirmPassword = String(formData.get("confirmPassword") ?? "");

    const query = new URLSearchParams({ callbackUrl: redirectTo });

    if (!firstName || !lastName) {
      redirect(`/register?${query.toString()}&error=missing-name`);
    }
    if (password.length < MIN_PASSWORD_LENGTH) {
      redirect(`/register?${query.toString()}&error=too-short`);
    }
    if (password !== confirmPassword) {
      redirect(`/register?${query.toString()}&error=mismatch`);
    }

    const name = `${firstName} ${lastName}`;
    const passwordHash = await hashPassword(password);

    try {
      await db.insert(users).values({ name, email, passwordHash });
    } catch (err) {
      // Postgres unique_violation on the email column — someone already
      // has an account with this address (password-based or otherwise).
      // Drizzle wraps the underlying pg error in a DrizzleQueryError, so
      // the real Postgres error code lives at err.cause.code, not err.code
      // — confirmed by inspecting the actual thrown error directly.
      const cause = err instanceof Error ? (err.cause as { code?: string } | undefined) : undefined;
      const isDuplicate = cause?.code === "23505";
      redirect(`/register?${query.toString()}&error=${isDuplicate ? "exists" : "default"}`);
    }

    // A welcome email. Best-effort: a failure here must not stop the sign-up.
    await sendEmail({ to: email, sender: "registration", ...welcomeEmail(name) });

    // Signed straight in after registering — no need to make them log in
    // again immediately after creating the account.
    await signIn("credentials", { email, password, redirectTo });
  }

  return (
    <main className="shell">
      <div className="masthead">
        <h1>Create an account</h1>
        <p>An account lets you use AI drafting and subscribe to download your documents. Filling in and previewing templates never requires one.</p>
      </div>

      {error && <div className="error-box">{ERROR_MESSAGES[error] ?? ERROR_MESSAGES.default}</div>}

      <form action={register}>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 16 }}>
          <div>
            <label className="field-label" htmlFor="firstName">
              First name
            </label>
            <input type="text" id="firstName" name="firstName" required autoComplete="given-name" />
          </div>
          <div>
            <label className="field-label" htmlFor="lastName">
              Last name
            </label>
            <input type="text" id="lastName" name="lastName" required autoComplete="family-name" />
          </div>
        </div>

        <label className="field-label" htmlFor="email">
          Email
        </label>
        <input type="email" id="email" name="email" required style={{ marginBottom: 16 }} />

        <label className="field-label" htmlFor="password">
          Password
        </label>
        <input
          type="password"
          id="password"
          name="password"
          required
          minLength={MIN_PASSWORD_LENGTH}
          style={{ marginBottom: 16 }}
        />

        <label className="field-label" htmlFor="confirmPassword">
          Confirm password
        </label>
        <input
          type="password"
          id="confirmPassword"
          name="confirmPassword"
          required
          minLength={MIN_PASSWORD_LENGTH}
          style={{ marginBottom: 20 }}
        />

        <button type="submit" className="submit-button">
          Create account
        </button>
      </form>

      <p className="field-hint" style={{ marginTop: 20 }}>
        We store only what is needed to run your account. See the <Link href="/privacy">privacy policy</Link>.
      </p>

      <p className="field-hint" style={{ marginTop: 12 }}>
        Already have an account? <a href={`/sign-in?callbackUrl=${encodeURIComponent(redirectTo)}`}>Sign in</a>
      </p>
    </main>
  );
}
