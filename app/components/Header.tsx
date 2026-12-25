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
            {admin ? (
                <span className="site-header-usage">
          <Sparkles size={13} /> Unlimited documents
        </span>
            ) : (
                <UsageMeter used={used} limit={limit} subscribed={subscribed} />
            )}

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

function UsageMeter({ used, limit, subscribed }: { used: number; limit: number; subscribed: boolean }) {
    const left = Math.max(limit - used, 0);
    const pct = limit > 0 ? Math.round((left / limit) * 100) : 0;
    const tone = left === 0 ? "empty" : pct <= 20 ? "low" : "ok";
    const label = subscribed
        ? `${left} ${left === 1 ? "document" : "documents"} left this month`
        : `${left} free ${left === 1 ? "document" : "documents"} left`;
    return (
        <span className="usage-meter" data-tone={tone}>
      <span className="usage-meter-label">
        <Sparkles size={13} /> {label}
      </span>
      <span
          className="usage-meter-track"
          role="progressbar"
          aria-label="Documents left"
          aria-valuemin={0}
          aria-valuemax={limit}
          aria-valuenow={left}
          aria-valuetext={label}
      >
        <span className="usage-meter-fill" style={{ width: `${pct}%` }} />
      </span>
    </span>
    );
}
