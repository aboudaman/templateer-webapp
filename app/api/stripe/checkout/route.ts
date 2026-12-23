import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { stripe } from "@/lib/stripe";
import { db } from "@/lib/db";
import { subscriptions } from "@/lib/db/schema";
import { isManualCustomer } from "@/lib/usage";

export async function POST() {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

  // This route is hit via a plain <form method="POST"> (full page
  // navigation), not fetch — so on any problem we redirect to a page that
  // can show a message, rather than returning a raw JSON body the browser
  // would just render as text.
  const session = await auth();
  if (!session?.user?.id || !session.user.email) {
    return NextResponse.redirect(`${appUrl}/sign-in?callbackUrl=/pricing`, { status: 303 });
  }

  const priceId = process.env.STRIPE_PRICE_ID;
  if (!priceId) {
    return NextResponse.redirect(`${appUrl}/pricing?error=config`, { status: 303 });
  }

  const [existing] = await db
    .select({ stripeCustomerId: subscriptions.stripeCustomerId })
    .from(subscriptions)
    .where(eq(subscriptions.userId, session.user.id))
    .limit(1);

  // A plan given by an admin has no Stripe customer behind it, so create a real one.
  const customerId =
    (existing && !isManualCustomer(existing.stripeCustomerId) ? existing.stripeCustomerId : undefined) ??
    (
      await stripe.customers.create({
        email: session.user.email,
        metadata: { userId: session.user.id },
      })
    ).id;

  // The amount is passed back so analytics can record the purchase value. Best-effort.
  let valueParams = "";
  try {
    const price = await stripe.prices.retrieve(priceId);
    if (price.unit_amount != null) {
      valueParams = `&value=${price.unit_amount / 100}&currency=${price.currency}`;
    }
  } catch {
    // Without it the purchase is still counted, just with no value.
  }

  const checkoutSession = await stripe.checkout.sessions.create({
    mode: "subscription",
    customer: customerId,
    line_items: [{ price: priceId, quantity: 1 }],
    success_url: `${appUrl}/?upgraded=1&session_id={CHECKOUT_SESSION_ID}${valueParams}`,
    cancel_url: `${appUrl}/pricing`,
    metadata: { userId: session.user.id },
  });

  if (!checkoutSession.url) {
    return NextResponse.redirect(`${appUrl}/pricing?error=stripe`, { status: 303 });
  }

  return NextResponse.redirect(checkoutSession.url, { status: 303 });
}
