import Link from "next/link";
import { Check, Sparkles } from "lucide-react";
import { FREE_AI_DRAFTS_PER_MONTH } from "@/lib/usage";

const ERROR_MESSAGES: Record<string, string> = {
  config: "Subscriptions aren't configured on this server yet.",
  stripe: "Stripe couldn't start checkout — try again in a moment.",
  "no-billing-account": "No billing account found yet — subscribe first to manage billing.",
};

export default async function PricingPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;

  return (
    <main className="shell">
      <div className="masthead">
        <h1>Pricing</h1>
        <p>Filling in forms by hand and downloading is always free. AI-assisted drafting has a light free allowance, then a simple monthly plan for unlimited use.</p>
      </div>

      {error && <div className="error-box">{ERROR_MESSAGES[error] ?? "Something went wrong."}</div>}

      <div className="pricing-grid">
        <div className="pricing-card">
          <h2>Free</h2>
          <p className="pricing-price">
            $0<span>/month</span>
          </p>
          <ul className="pricing-features">
            <li>
              <Check size={15} /> Unlimited manual form-filling
            </li>
            <li>
              <Check size={15} /> Unlimited downloads
            </li>
            <li>
              <Check size={15} /> {FREE_AI_DRAFTS_PER_MONTH} AI-assisted drafts per month
            </li>
          </ul>
        </div>

        <div className="pricing-card pricing-card-featured">
          <h2>Unlimited</h2>
          <p className="pricing-price">
            $12<span>/month</span>
          </p>
          <ul className="pricing-features">
            <li>
              <Check size={15} /> Everything in Free
            </li>
            <li>
              <Check size={15} /> Unlimited AI-assisted drafts
            </li>
            <li>
              <Check size={15} /> Cancel anytime
            </li>
          </ul>
          <form action="/api/stripe/checkout" method="POST">
            <button type="submit" className="submit-button">
              <Sparkles size={16} /> Subscribe
            </button>
          </form>
        </div>
      </div>

      <p className="field-hint" style={{ marginTop: 28 }}>
        Already subscribed? <Link href="/">Head back to the templates</Link> — your account picks up unlimited
        drafting automatically.
      </p>
    </main>
  );
}
