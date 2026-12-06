import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import Stripe from "stripe";
import { stripe } from "@/lib/stripe";
import { db } from "@/lib/db";
import { subscriptions, users } from "@/lib/db/schema";
import { sendEmail, adminNotifyEmail } from "@/lib/email";
import { subscribedEmail, cancelScheduledEmail, accessEndedEmail, adminNoticeEmail } from "@/lib/email-templates";

/**
 * Maps a Stripe subscription status onto our simplified set. Stripe has
 * more granularity (trialing, incomplete, incomplete_expired, unpaid...) —
 * we only need "does this unlock unlimited AI drafts right now."
 */
function toOurStatus(stripeStatus: Stripe.Subscription.Status): "active" | "past_due" | "canceled" {
  if (stripeStatus === "active" || stripeStatus === "trialing") return "active";
  if (stripeStatus === "past_due" || stripeStatus === "unpaid") return "past_due";
  return "canceled";
}

async function upsertFromSubscription(userId: string, sub: Stripe.Subscription) {
  const currentPeriodEnd = sub.items.data[0]?.current_period_end;
  await db
    .insert(subscriptions)
    .values({
      userId,
      stripeCustomerId: typeof sub.customer === "string" ? sub.customer : sub.customer.id,
      stripeSubscriptionId: sub.id,
      status: toOurStatus(sub.status),
      currentPeriodEnd: currentPeriodEnd ? new Date(currentPeriodEnd * 1000) : null,
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: subscriptions.userId,
      set: {
        // Also replaces the placeholder customer on a plan an admin gave before the person subscribed.
        stripeCustomerId: typeof sub.customer === "string" ? sub.customer : sub.customer.id,
        stripeSubscriptionId: sub.id,
        status: toOurStatus(sub.status),
        currentPeriodEnd: currentPeriodEnd ? new Date(currentPeriodEnd * 1000) : null,
        updatedAt: new Date(),
      },
    });
}

async function userContact(userId: string): Promise<{ email: string; name: string | null } | null> {
  const [row] = await db.select({ email: users.email, name: users.name }).from(users).where(eq(users.id, userId)).limit(1);
  return row ?? null;
}

function periodEnd(sub: Stripe.Subscription): Date | null {
  const seconds = sub.items.data[0]?.current_period_end;
  return seconds ? new Date(seconds * 1000) : null;
}

/** Tells the owner about a subscription change. Best-effort. */
async function notifyOwner(subject: string, lines: string[]) {
  const to = adminNotifyEmail();
  if (!to) return;
  const mail = adminNoticeEmail(subject, lines);
  await sendEmail({ to, ...mail });
}

export async function POST(request: NextRequest) {
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!webhookSecret) {
    return NextResponse.json({ error: "Server is missing STRIPE_WEBHOOK_SECRET." }, { status: 500 });
  }

  const signature = request.headers.get("stripe-signature");
  if (!signature) {
    return NextResponse.json({ error: "Missing stripe-signature header." }, { status: 400 });
  }

  // Signature verification requires the exact raw request body — do not
  // parse it as JSON before this point.
  const rawBody = await request.text();

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(rawBody, signature, webhookSecret);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Invalid signature";
    return NextResponse.json({ error: `Webhook signature verification failed: ${message}` }, { status: 400 });
  }

  switch (event.type) {
    case "checkout.session.completed": {
      const session = event.data.object as Stripe.Checkout.Session;
      const userId = session.metadata?.userId;
      if (userId && session.subscription) {
        const sub = await stripe.subscriptions.retrieve(
          typeof session.subscription === "string" ? session.subscription : session.subscription.id
        );
        // The account may have been deleted since checkout; there is nothing to update then.
        if (!(await userContact(userId))) break;
        await upsertFromSubscription(userId, sub);

        const person = await userContact(userId);
        if (person) {
          const mail = subscribedEmail(person.name, periodEnd(sub));
          await sendEmail({ to: person.email, ...mail });
          await notifyOwner("New subscriber", [`${person.name ?? person.email} (${person.email}) subscribed to Pro.`]);
        }
      }
      break;
    }

    case "customer.subscription.updated":
    case "customer.subscription.deleted": {
      const sub = event.data.object as Stripe.Subscription;
      const userId = sub.metadata?.userId;
      const previous = (event.data as { previous_attributes?: Record<string, unknown> }).previous_attributes;
      // True only on the event where the person actually asked to cancel, not on later updates.
      const justScheduledCancel =
        event.type === "customer.subscription.updated" &&
        sub.cancel_at_period_end === true &&
        previous?.cancel_at_period_end === false;

      let affectedUserId: string | null = userId ?? null;
      if (userId && !(await userContact(userId))) break; // account deleted: nothing to update
      if (userId) {
        await upsertFromSubscription(userId, sub);
      } else {
        // Fall back to looking up by customer id if metadata wasn't carried over.
        const customerId = typeof sub.customer === "string" ? sub.customer : sub.customer.id;
        const [existing] = await db
          .select({ userId: subscriptions.userId })
          .from(subscriptions)
          .where(eq(subscriptions.stripeCustomerId, customerId))
          .limit(1);
        if (existing) {
          await upsertFromSubscription(existing.userId, sub);
          affectedUserId = existing.userId;
        }
      }

      if (affectedUserId && (justScheduledCancel || event.type === "customer.subscription.deleted")) {
        const person = await userContact(affectedUserId);
        if (person) {
          const mail =
            event.type === "customer.subscription.deleted"
              ? accessEndedEmail(person.name)
              : cancelScheduledEmail(person.name, periodEnd(sub));
          await sendEmail({ to: person.email, ...mail });
          const ends = periodEnd(sub);
          await notifyOwner(
            event.type === "customer.subscription.deleted" ? "Subscription ended" : "Subscription cancelled",
            [`${person.name ?? person.email} (${person.email})` + (event.type === "customer.subscription.deleted" ? " no longer has Pro." : ` cancelled. Access continues until ${ends ? ends.toISOString().slice(0, 10) : "the end of the period"}.`)]
          );
        }
      }
      break;
    }

    default:
      // Ignore events we don't act on.
      break;
  }

  return NextResponse.json({ received: true });
}
