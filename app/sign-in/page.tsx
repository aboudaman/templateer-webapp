import { signIn } from "@/lib/auth";

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ callbackUrl?: string }>;
}) {
  const { callbackUrl } = await searchParams;

  return (
    <main className="shell">
      <div className="masthead">
        <h1>Sign in</h1>
        <p>Sign in to use AI-assisted drafting. Filling forms in manually never requires an account.</p>
      </div>
      <form
        action={async () => {
          "use server";
          await signIn("google", { redirectTo: callbackUrl ?? "/" });
        }}
      >
        <button type="submit" className="submit-button">
          Continue with Google
        </button>
      </form>
    </main>
  );
}
