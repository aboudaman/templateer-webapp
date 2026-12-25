import Link from "next/link";
import RegisterForm from "./RegisterForm";

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ callbackUrl?: string }>;
}) {
  const { callbackUrl } = await searchParams;
  const redirectTo = callbackUrl ?? "/";

  return (
    <main className="shell">
      <div className="masthead">
        <h1>Create an account</h1>
        <p>An account lets you ask Sophie, your AI assistant, and subscribe to download your documents. Filling in and previewing templates never requires one.</p>
      </div>

      <RegisterForm callbackUrl={redirectTo} />

      <p className="field-hint" style={{ marginTop: 20 }}>
        We store only what is needed to run your account. See the <Link href="/privacy">privacy policy</Link>.
      </p>

      <p className="field-hint" style={{ marginTop: 12 }}>
        Already have an account? <a href={`/sign-in?callbackUrl=${encodeURIComponent(redirectTo)}`}>Sign in</a>
      </p>
    </main>
  );
}
