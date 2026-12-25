import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthError } from "next-auth";
import { signIn } from "@/lib/auth";

const ERROR_MESSAGES: Record<string, string> = {
  AccessDenied: "Sign-in was cancelled. You can try again below, or fill in a form manually — no account needed.",
  Configuration: "Something's misconfigured on the server. Try again shortly, or use a form manually in the meantime.",
  Verification: "That sign-in link has expired or already been used. Request a new one below.",
  CredentialsSignin: "That email or password isn't right. Try again, or create an account if you haven't yet.",
  Default: "Something went wrong signing in. Try again, or fill in a form manually — no account needed.",
};

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ callbackUrl?: string; error?: string; checkEmail?: string }>;
}) {
  const { callbackUrl, error, checkEmail } = await searchParams;
  const redirectTo = callbackUrl ?? "/";
  const emailLinkEnabled = Boolean(process.env.AUTH_RESEND_KEY);

  if (checkEmail) {
    return (
      <main className="shell">
        <div className="masthead">
          <h1>Check your email</h1>
          <p>We sent a sign-in link. Click it to finish signing in — you can close this tab.</p>
        </div>
      </main>
    );
  }

  return (
    <main className="shell">
      <div className="masthead">
        <h1>Sign in</h1>
        <p>Sign in to ask Sophie, your AI assistant, or to subscribe and download your documents.</p>
      </div>

      {error && <div className="error-box">{ERROR_MESSAGES[error] ?? ERROR_MESSAGES.Default}</div>}

      <div className="submit-row" style={{ flexDirection: "column", alignItems: "stretch", gap: 10 }}>
        <form
          action={async () => {
            "use server";
            await signIn("google", { redirectTo });
          }}
        >
          <button type="submit" className="submit-button" style={{ width: "100%", justifyContent: "center" }}>
            Continue with Google
          </button>
        </form>
      </div>

      <p className="field-hint" style={{ marginTop: 24, marginBottom: 8 }}>
        Or with your email and password:
      </p>
      <form
        action={async (formData) => {
          "use server";
          try {
            await signIn("credentials", { ...Object.fromEntries(formData), redirectTo });
          } catch (err) {
            // Wrong email/password: send them back with a readable message.
            // Anything else (including the redirect signIn throws on success)
            // must be rethrown so Next.js can handle it.
            if (err instanceof AuthError) {
              redirect(`/sign-in?error=CredentialsSignin&callbackUrl=${encodeURIComponent(redirectTo)}`);
            }
            throw err;
          }
        }}
      >
        <input type="email" name="email" placeholder="you@example.com" required style={{ marginBottom: 10 }} />
        <input type="password" name="password" placeholder="Password" required style={{ marginBottom: 12 }} />
        <button type="submit" className="ghost-button">
          Sign in
        </button>
      </form>
      <p className="field-hint" style={{ marginTop: 10 }}>
        No account yet? <Link href={`/register?callbackUrl=${encodeURIComponent(redirectTo)}`}>Create one</Link>
      </p>

      {emailLinkEnabled && (
        <>
          <p className="field-hint" style={{ marginTop: 24, marginBottom: 8 }}>
            Or get a sign-in link by email instead:
          </p>
          <form
            action={async (formData) => {
              "use server";
              await signIn("resend", formData, { redirectTo });
            }}
          >
            <input type="email" name="email" placeholder="you@example.com" required style={{ marginBottom: 12 }} />
            <button type="submit" className="ghost-button">
              Send me a sign-in link
            </button>
          </form>
        </>
      )}
    </main>
  );
}
