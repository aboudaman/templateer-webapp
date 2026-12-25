import Link from "next/link";
import Logo from "@/app/components/Logo";
import { LogIn, Sparkles, UserPlus } from "lucide-react";
import { auth, signOut } from "@/lib/auth";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { users } from "@/lib/db/schema";
import { isAdmin, aiDraftUsage } from "@/lib/usage";
import AccountMenu from "@/app/components/AccountMenu";
import TourButton from "@/app/components/tour/TourButton";

export default async function Header() {
  const session = await auth();

  return (
    <header className="site-header">
      <Logo />
      <div className="site-header-right">
        <TourButton />
        {session?.user?.id ? (
          <SignedInStatus userId={session.user.id} />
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

async function SignedInStatus({ userId }: { userId: string }) {
  const [usage, admin, [person]] = await Promise.all([
    aiDraftUsage(userId),
    isAdmin(userId),
    db.select({ name: users.name, email: users.email }).from(users).where(eq(users.id, userId)).limit(1),
  ]);
  const { subscribed, used, limit } = usage;

  return (
    <div className="site-header-user">
      <span className="site-header-usage">
        {admin ? (
          <>
            <Sparkles size={13} /> Unlimited drafts from Sophie
          </>
        ) : subscribed ? (
          <>
            <Sparkles size={13} /> {used}/{limit} Sophie drafts this month
          </>
        ) : (
          <>
            <Sparkles size={13} /> {used}/{limit} free Sophie draft
          </>
        )}
      </span>

      {!subscribed && (
        <Link href="/pricing" className="ghost-button">
          <Sparkles size={14} /> Upgrade
        </Link>
      )}

      <AccountMenu
        name={person?.name ?? ""}
        email={person?.email ?? ""}
        plan={admin ? "Administrator" : subscribed ? "Pro plan" : "Free plan"}
        admin={admin}
        signOutAction={async () => {
          "use server";
          await signOut();
        }}
      />
    </div>
  );
}
