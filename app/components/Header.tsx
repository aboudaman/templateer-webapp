import Link from "next/link";
import Logo from "@/app/components/Logo";
import { LogIn, LogOut, Sparkles, CreditCard, UserPlus, ShieldCheck } from "lucide-react";
import { auth, signOut } from "@/lib/auth";
import { isAdmin, hasStripeBilling, aiDraftUsage } from "@/lib/usage";

export default async function Header() {
  const session = await auth();

  return (
    <header className="site-header">
      <Logo />
      <div className="site-header-right">
        {session?.user?.id ? (
          <SignedInStatus userId={session.user.id} name={session.user.name} email={session.user.email} />
        ) : (
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <Link href="/pricing" className="ghost-button">
              <Sparkles size={14} /> Pricing
            </Link>
            <Link href="/sign-in" className="ghost-button">
              <LogIn size={14} /> Sign in
            </Link>
            <Link href="/register" className="ghost-button">
              <UserPlus size={14} /> Create account
            </Link>
          </div>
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
  const [usage, admin, billing] = await Promise.all([
    aiDraftUsage(userId),
    isAdmin(userId),
    hasStripeBilling(userId),
  ]);
  const { subscribed, used, limit } = usage;

  return (
    <div className="site-header-user">
      <span className="site-header-usage">
        {admin ? (
          <>
            <Sparkles size={13} /> Unlimited AI drafts
          </>
        ) : subscribed ? (
          <>
            <Sparkles size={13} /> {used}/{limit} AI drafts this month
          </>
        ) : (
          <>
            <Sparkles size={13} /> {used}/{limit} free AI draft
          </>
        )}
      </span>

      {admin && (
        <Link href="/admin" className="ghost-button">
          <ShieldCheck size={14} /> Admin
        </Link>
      )}

      {billing ? (
        <form action="/api/stripe/portal" method="POST">
          <button type="submit" className="ghost-button">
            <CreditCard size={14} /> Manage billing
          </button>
        </form>
      ) : !subscribed ? (
        <Link href="/pricing" className="ghost-button">
          <Sparkles size={14} /> Upgrade
        </Link>
      ) : null}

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
