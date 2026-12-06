"use server";

import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { auth, signOut } from "@/lib/auth";
import { db } from "@/lib/db";
import { users, subscriptions } from "@/lib/db/schema";
import { verifyPassword } from "@/lib/password";
import { isAdmin, isManualCustomer } from "@/lib/usage";
import { sendEmail } from "@/lib/email";
import { accountDeletedEmail } from "@/lib/email-templates";

export type DeleteState = { error: string } | null;

/**
 * Lets a signed-in person delete their own account.
 *  - Password accounts must re-enter their password. Google-only accounts have none.
 *  - Everyone must type DELETE.
 *  - An active Stripe subscription is cancelled first. If that fails, nothing is deleted, so
 *    nobody is left paying for an account that no longer exists.
 *  - Deleting the user row removes the rest (sign-in links, usage log, saved clients and invoice
 *    settings, subscription record) through the database's cascade rules. Contact messages
 *    they sent stay, with the link to the account removed.
 */
export async function deleteAccountAction(_prev: DeleteState, formData: FormData): Promise<DeleteState> {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) redirect("/sign-in?callbackUrl=/account");

  const [user] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  if (!user) redirect("/");

  if (String(formData.get("confirm") ?? "").trim() !== "DELETE") {
    return { error: "Type DELETE in capital letters to confirm." };
  }

  if (await isAdmin(userId)) {
    return { error: "Administrator accounts can't be deleted here. Remove the admin role first." };
  }

  if (user.passwordHash) {
    const password = String(formData.get("password") ?? "");
    if (!password || !(await verifyPassword(password, user.passwordHash))) {
      return { error: "That password isn't right." };
    }
  }

  // Stop billing first.
  const [sub] = await db.select().from(subscriptions).where(eq(subscriptions.userId, userId)).limit(1);
  if (sub?.stripeSubscriptionId && !isManualCustomer(sub.stripeCustomerId) && sub.status !== "canceled") {
    try {
      const { stripe } = await import("@/lib/stripe");
      await stripe.subscriptions.cancel(sub.stripeSubscriptionId);
    } catch (err) {
      // A subscription that is already gone on Stripe's side is fine. Anything else stops the deletion.
      const code = (err as { code?: string }).code;
      if (code !== "resource_missing") {
        return { error: "We couldn't cancel your subscription just now, so your account was not deleted. Try again in a moment, or contact us." };
      }
    }
  }

  const { email, name } = user;
  await db.delete(users).where(eq(users.id, userId));

  // Confirmation to their address. Best-effort.
  await sendEmail({ to: email, sender: "registration", ...accountDeletedEmail(name) });

  await signOut({ redirectTo: "/account-deleted" });
  return null;
}
