"use client";

import { computeInvoice } from "@/lib/invoice/totals";
import { formatMoney } from "@/lib/invoice/currencies";
import "./invoice.css";

/** Live subtotal, discount, tax and total for the invoice being edited — same maths as the downloaded files. */
export default function InvoiceTotals({ data }: { data: Record<string, unknown> }) {
  const t = computeInvoice(data);
  const money = (n: number) => formatMoney(n, t.currency);
  return (
    <aside className="invoice-totals" aria-label="Invoice totals">
      <dl>
        <dt>Subtotal</dt>
        <dd>{money(t.subtotal)}</dd>
        {t.discountPercent > 0 && (
          <>
            <dt>Discount ({t.discountPercent}%)</dt>
            <dd>{money(-t.discount)}</dd>
          </>
        )}
        {t.taxPercent > 0 && (
          <>
            <dt>
              {t.taxLabel} ({t.taxPercent}%)
            </dt>
            <dd>{money(t.tax)}</dd>
          </>
        )}
        <dt className="grand">Total due</dt>
        <dd className="grand">{money(t.total)}</dd>
      </dl>
      <p className="invoice-totals-hint">Discount and tax are set on the Details tab.</p>
    </aside>
  );
}
