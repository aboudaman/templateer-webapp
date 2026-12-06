import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { stripe } from "@/lib/stripe";
import { db } from "@/lib/db";
import { subscriptions } from "@/lib/db/schema";
import { isManualCustomer } from "@/lib/usage";

export async function POST() {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.redirect(`${appUrl}/sign-in`, { status: 303 });
  }

  const [row] = await db
    .select({ stripeCustomerId: subscriptions.stripeCustomerId })
    .from(subscriptions)
    .where(eq(subscriptions.userId, session.user.id))
    .limit(1);

  if (!row || isManualCustomer(row.stripeCustomerId)) {
    return NextResponse.redirect(`${appUrl}/pricing?error=no-billing-account`, { status: 303 });
  }

  const portalSession = await stripe.billingPortal.sessions.create({
    customer: row.stripeCustomerId,
    return_url: `${appUrl}/account/billing`,
  });

  return NextResponse.redirect(portalSession.url, { status: 303 });
}
