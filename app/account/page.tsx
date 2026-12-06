import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { users } from "@/lib/db/schema";
import { isAdmin } from "@/lib/usage";
import ProfileForm from "./ProfileForm";
import DeleteAccountForm from "./DeleteAccountForm";

export const metadata: Metadata = { title: "Settings", robots: { index: false, follow: false } };

export default async function SettingsPage() {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) redirect("/sign-in?callbackUrl=/account");

  const [user] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  if (!user) redirect("/");
  const admin = await isAdmin(userId);

  const [firstName, ...rest] = (user.name ?? "").trim().split(/\s+/);

  return (
    <>
      <h1 className="account-title">Settings</h1>

      <section className="account-card">
        <h2>Profile</h2>
        <ProfileForm firstName={firstName ?? ""} lastName={rest.join(" ")} email={user.email} />
      </section>

      <section className="account-card account-danger">
        <h2>Delete account</h2>
        {admin ? (
          <p>Administrator accounts can&apos;t be deleted from here. Remove the admin role first.</p>
        ) : (
          <>
            <p>This permanently deletes your account and cannot be undone.</p>
            <ul>
              <li>Your sign-in, AI draft history, saved clients, invoice numbering and saved business details are removed.</li>
              <li>If you have a subscription, it is cancelled right away and you won&apos;t be charged again.</li>
              <li>Documents you downloaded stay with you. We don&apos;t keep copies.</li>
            </ul>
            <DeleteAccountForm hasPassword={Boolean(user.passwordHash)} />
          </>
        )}
      </section>
    </>
  );
}
