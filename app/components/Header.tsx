import Link from "next/link";
import { LogIn, LogOut, Sparkles, CreditCard } from "lucide-react";
import { auth, signIn, signOut } from "@/lib/auth";
import { isActiveSubscriber, countAiDraftsThisMonth, FREE_AI_DRAFTS_PER_MONTH } from "@/lib/usage";

export default async function Header() {
  const session = await auth();

  return (
    <header className="site-header">
      <Link href="/" className="site-logo">
        Templateer
      </Link>
      <div className="site-header-right">
        {session?.user?.id ? (
          <SignedInStatus userId={session.user.id} name={session.user.name} email={session.user.email} />
        ) : (
          <form
            action={async () => {
              "use server";
              await signIn("google");
            }}
          >
            <button type="submit" className="ghost-button">
              <LogIn size={14} /> Sign in
            </button>
          </form>
        )}
      </div>
    </header>
  );
}

async function SignedInStatus({
  userId,
  name,
  email,
}: {
  userId: string;
  name?: string | null;
  email?: string | null;
}) {
  const subscribed = await isActiveSubscriber(userId);
  const used = subscribed ? 0 : await countAiDraftsThisMonth(userId);

  return (
    <div className="site-header-user">
      <span className="site-header-usage">
        {subscribed ? (
          <>
            <Sparkles size={13} /> Unlimited AI drafts
          </>
        ) : (
          <>
            <Sparkles size={13} /> {used}/{FREE_AI_DRAFTS_PER_MONTH} AI drafts this month
          </>
        )}
      </span>

      {subscribed ? (
        <form action="/api/stripe/portal" method="POST">
          <button type="submit" className="ghost-button">
            <CreditCard size={14} /> Manage billing
          </button>
        </form>
      ) : (
        <Link href="/pricing" className="ghost-button">
          <Sparkles size={14} /> Upgrade
        </Link>
      )}

      <span className="site-header-name" title={email ?? undefined}>
        {name ?? email}
      </span>

      <form
        action={async () => {
          "use server";
          await signOut();
        }}
      >
        <button type="submit" className="ghost-button">
          <LogOut size={14} /> Sign out
        </button>
      </form>
    </div>
  );
}
