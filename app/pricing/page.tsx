import Link from "next/link";
import { Check, Sparkles } from "lucide-react";
import { FREE_AI_DRAFTS_TOTAL, SUBSCRIBER_AI_DRAFTS_PER_MONTH } from "@/lib/usage";
import BackLink from "@/app/components/BackLink";
import { getPlanPrice } from "@/lib/plan-price";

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
  const plan = await getPlanPrice();

  return (
    <main className="shell">
      <BackLink />
      <div className="masthead">
        <h1>Pricing</h1>
        <p>Try every template, fill it in and preview it for free. A Pro subscription lets you download your documents and ask Sophie, your AI assistant, to draft for you.</p>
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
              <Check size={15} /> Fill in and preview every template
            </li>
            <li>
              <Check size={15} /> {FREE_AI_DRAFTS_TOTAL} draft from Sophie to try it out
            </li>
          </ul>
        </div>

        <div className="pricing-card pricing-card-featured">
          <h2>Pro</h2>
          <p className="pricing-price">
            {plan.display}<span>/{plan.interval}</span>
          </p>
          <ul className="pricing-features">
            <li>
              <Check size={15} /> Download your resume, cover letter and invoice
            </li>
            <li>
              <Check size={15} /> Download all PMBOK project templates in Word and Excel
            </li>
            <li>
              <Check size={15} /> {SUBSCRIBER_AI_DRAFTS_PER_MONTH} drafts a month from Sophie, your AI assistant
            </li>
            <li>
              <Check size={15} /> ATS score breakdown and job description matching
            </li>
            <li>
              <Check size={15} /> Invoice extras: saved clients, numbering, saved business details and logo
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
        Already subscribed? <Link href="/">Head back to the templates</Link> — your account picks up Pro
        automatically.
      </p>
    </main>
  );
}
