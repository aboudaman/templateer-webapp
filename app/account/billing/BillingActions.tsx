"use client";

import { useState, useTransition } from "react";
import { cancelSubscriptionAction, resumeSubscriptionAction, type BillingActionState } from "./actions";

export default function BillingActions({ cancelsAtPeriodEnd, endsOn }: { cancelsAtPeriodEnd: boolean; endsOn: string | null }) {
  const [confirming, setConfirming] = useState(false);
  const [result, setResult] = useState<BillingActionState>(null);
  const [pending, start] = useTransition();

  const run = (action: () => Promise<BillingActionState>) =>
    start(async () => {
      const r = await action();
      setResult(r);
      if (r?.done) setConfirming(false);
    });

  if (cancelsAtPeriodEnd) {
    return (
      <div>
        {result?.error && <div className="error-box" role="alert">{result.error}</div>}
        <button type="button" className="submit-button" disabled={pending} onClick={() => run(resumeSubscriptionAction)}>
          {pending ? "Resuming…" : "Keep my subscription"}
        </button>
      </div>
    );
  }

  return (
    <div>
      {result?.error && <div className="error-box" role="alert">{result.error}</div>}
      {!confirming ? (
        <button type="button" className="ghost-button" onClick={() => setConfirming(true)}>
          Cancel subscription
        </button>
      ) : (
        <div className="billing-confirm" role="alertdialog" aria-label="Confirm cancellation">
          <p>
            Cancel your subscription? You keep Pro{endsOn ? ` until ${endsOn}` : " until the end of the period you paid for"}, and you won&apos;t be charged again.
          </p>
          <div className="submit-row">
            <button type="button" className="danger-button" disabled={pending} onClick={() => run(cancelSubscriptionAction)}>
              {pending ? "Cancelling…" : "Yes, cancel"}
            </button>
            <button type="button" className="ghost-button" disabled={pending} onClick={() => setConfirming(false)}>
              Keep my plan
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
