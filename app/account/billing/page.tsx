import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { isAdmin, aiDraftUsage } from "@/lib/usage";
import { getBillingOverview } from "@/lib/billing";
import BillingActions from "./BillingActions";

export const metadata: Metadata = { title: "Billing", robots: { index: false, follow: false } };

const longDate = (d: Date) => d.toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });

const INVOICE_STATUS: Record<string, string> = { paid: "Paid", open: "Open", void: "Void", uncollectible: "Uncollectible", draft: "Draft" };

export default async function BillingPage() {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) redirect("/sign-in?callbackUrl=/account/billing");

  const [overview, admin, usage] = await Promise.all([getBillingOverview(userId), isAdmin(userId), aiDraftUsage(userId)]);

  return (
    <>
      <h1 className="account-title">Billing</h1>

      <section className="account-card">
        <h2>Plan</h2>
        {admin ? (
          <p>You have an administrator account. Everything is included and nothing is billed.</p>
        ) : overview.kind === "stripe" ? (
          <>
            <dl className="account-facts">
              <dt>Plan</dt>
              <dd>Pro{overview.price ? ` · ${overview.price}` : ""}</dd>
              <dt>Status</dt>
              <dd>
                {overview.cancelsAtPeriodEnd
                  ? `Cancelled. Pro ends ${overview.periodEnd ? longDate(overview.periodEnd) : "at the end of the period"}.`
                  : overview.status === "active"
                    ? `Active${overview.periodEnd ? `. Renews ${longDate(overview.periodEnd)}.` : "."}`
                    : overview.status === "past_due"
                      ? "Payment failed. Update your payment method to keep Pro."
                      : overview.status === "canceled"
                        ? "Ended"
                        : overview.status}
              </dd>
              <dt>AI drafts</dt>
              <dd>{usage.used} of {usage.limit} used this month</dd>
            </dl>
            {(overview.status === "active" || overview.status === "past_due") && (
              <div style={{ marginTop: 18 }}>
                <BillingActions
                  cancelsAtPeriodEnd={overview.cancelsAtPeriodEnd}
                  endsOn={overview.periodEnd ? longDate(overview.periodEnd) : null}
                />
              </div>
            )}
            {overview.status === "canceled" && (
              <p style={{ marginTop: 16 }}><Link href="/pricing" className="submit-button" style={{ textDecoration: "none" }}>Subscribe again</Link></p>
            )}
          </>
        ) : overview.kind === "manual" ? (
          <p>Your Pro access was set up by us, so there is nothing to pay or cancel here. Contact us if you have a question.</p>
        ) : overview.kind === "error" ? (
          <div className="error-box">We couldn&apos;t load your billing details just now. Try again in a moment.</div>
        ) : (
          <>
            <p>You&apos;re on the Free plan. Subscribe to download your documents and ask Sophie, your AI assistant, to draft for you.</p>
            <p style={{ marginTop: 12 }}><Link href="/pricing" className="submit-button" style={{ textDecoration: "none" }}>See plans</Link></p>
          </>
        )}
      </section>

      {overview.kind === "stripe" && !admin && (
        <>
          <section className="account-card">
            <h2>Payment method</h2>
            {overview.card ? (
              <p>{overview.card.brand} ending {overview.card.last4}, expires {overview.card.expires}</p>
            ) : (
              <p>No card on file.</p>
            )}
            <form action="/api/stripe/portal" method="POST" style={{ marginTop: 14 }}>
              <button type="submit" className="ghost-button">Update payment method</button>
            </form>
            <p className="field-hint" style={{ marginTop: 10 }}>
              This opens Stripe&apos;s secure page for card details. Its Return button brings you back here.
            </p>
          </section>

          <section className="account-card">
            <h2>Invoices</h2>
            {overview.invoices.length === 0 ? (
              <p>No invoices yet.</p>
            ) : (
              <table className="billing-table">
                <thead>
                  <tr><th>Date</th><th>Number</th><th>Amount</th><th>Status</th><th></th></tr>
                </thead>
                <tbody>
                  {overview.invoices.map((inv) => (
                    <tr key={inv.id}>
                      <td>{longDate(inv.date)}</td>
                      <td>{inv.number ?? "-"}</td>
                      <td>{inv.amount}</td>
                      <td>{INVOICE_STATUS[inv.status] ?? inv.status}</td>
                      <td className="billing-links">
                        {inv.viewUrl && <a href={inv.viewUrl} target="_blank" rel="noreferrer">View</a>}
                        {inv.pdfUrl && <a href={inv.pdfUrl} target="_blank" rel="noreferrer">PDF</a>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
        </>
      )}

    </>
  );
}
