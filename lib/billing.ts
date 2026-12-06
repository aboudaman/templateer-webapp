import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { subscriptions } from "@/lib/db/schema";
import { isManualCustomer } from "@/lib/usage";

export type BillingInvoice = {
  id: string;
  number: string | null;
  date: Date;
  amount: string;
  status: string;
  viewUrl: string | null;
  pdfUrl: string | null;
};

export type BillingOverview =
  | { kind: "none" } // never subscribed
  | { kind: "manual" } // access granted by us, nothing to manage in Stripe
  | { kind: "error" } // Stripe could not be reached
  | {
      kind: "stripe";
      status: string;
      cancelsAtPeriodEnd: boolean;
      periodEnd: Date | null;
      price: string | null;
      card: { brand: string; last4: string; expires: string } | null;
      invoices: BillingInvoice[];
    };

function money(cents: number, currency: string): string {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: currency.toUpperCase() }).format(cents / 100);
}

/** Reads what the Billing page shows, live from Stripe. */
export async function getBillingOverview(userId: string): Promise<BillingOverview> {
  const [row] = await db.select().from(subscriptions).where(eq(subscriptions.userId, userId)).limit(1);
  if (!row) return { kind: "none" };
  if (isManualCustomer(row.stripeCustomerId)) return { kind: "manual" };

  try {
    const { stripe } = await import("@/lib/stripe");

    const [sub, invoiceList] = await Promise.all([
      row.stripeSubscriptionId
        ? stripe.subscriptions.retrieve(row.stripeSubscriptionId, { expand: ["default_payment_method"] })
        : Promise.resolve(null),
      stripe.invoices.list({ customer: row.stripeCustomerId, limit: 12 }),
    ]);

    let pm = sub && typeof sub.default_payment_method === "object" ? sub.default_payment_method : null;
    if (!pm) {
      const customer = await stripe.customers.retrieve(row.stripeCustomerId, { expand: ["invoice_settings.default_payment_method"] });
      if (!customer.deleted) {
        const def = customer.invoice_settings?.default_payment_method;
        if (def && typeof def === "object") pm = def;
      }
    }
    const card = pm?.card
      ? {
          brand: pm.card.brand.charAt(0).toUpperCase() + pm.card.brand.slice(1),
          last4: pm.card.last4,
          expires: `${String(pm.card.exp_month).padStart(2, "0")}/${pm.card.exp_year}`,
        }
      : null;

    const item = sub?.items.data[0];
    const periodSeconds = item?.current_period_end;
    const price =
      item?.price.unit_amount != null
        ? `${money(item.price.unit_amount, item.price.currency)} / ${item.price.recurring?.interval ?? "month"}`
        : null;

    return {
      kind: "stripe",
      status: sub?.status ?? row.status,
      cancelsAtPeriodEnd: Boolean(sub?.cancel_at_period_end),
      periodEnd: periodSeconds ? new Date(periodSeconds * 1000) : row.currentPeriodEnd,
      price,
      card,
      invoices: invoiceList.data.map((inv) => ({
        id: inv.id ?? "",
        number: inv.number ?? null,
        date: new Date(inv.created * 1000),
        amount: money(inv.total, inv.currency),
        status: inv.status ?? "",
        viewUrl: inv.hosted_invoice_url ?? null,
        pdfUrl: inv.invoice_pdf ?? null,
      })),
    };
  } catch {
    return { kind: "error" };
  }
}
