"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { subscriptions } from "@/lib/db/schema";
import { isManualCustomer } from "@/lib/usage";

export type BillingActionState = { error?: string; done?: "cancelled" | "resumed" } | null;

async function ownSubscriptionId(): Promise<string | null> {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return null;
  const [row] = await db.select().from(subscriptions).where(eq(subscriptions.userId, userId)).limit(1);
  if (!row?.stripeSubscriptionId || isManualCustomer(row.stripeCustomerId)) return null;
  return row.stripeSubscriptionId;
}

/** Stops renewal. The person keeps Pro until the end of the period they paid for. */
export async function cancelSubscriptionAction(): Promise<BillingActionState> {
  const id = await ownSubscriptionId();
  if (!id) return { error: "We couldn't find a subscription to cancel." };
  try {
    const { stripe } = await import("@/lib/stripe");
    await stripe.subscriptions.update(id, { cancel_at_period_end: true });
  } catch {
    return { error: "We couldn't cancel just now. Try again in a moment." };
  }
  revalidatePath("/account/billing");
  return { done: "cancelled" };
}

/** Undoes a scheduled cancellation while the paid period is still running. */
export async function resumeSubscriptionAction(): Promise<BillingActionState> {
  const id = await ownSubscriptionId();
  if (!id) return { error: "We couldn't find a subscription to resume." };
  try {
    const { stripe } = await import("@/lib/stripe");
    await stripe.subscriptions.update(id, { cancel_at_period_end: false });
  } catch {
    return { error: "We couldn't resume just now. Try again in a moment." };
  }
  revalidatePath("/account/billing");
  return { done: "resumed" };
}
