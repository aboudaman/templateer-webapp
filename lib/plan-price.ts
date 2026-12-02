export type PlanPrice = { display: string; interval: string };

const FALLBACK: PlanPrice = { display: "$12", interval: "month" };

/**
 * Reads the amount from the Stripe price named by STRIPE_PRICE_ID, so the
 * pricing page always matches what checkout will charge. Falls back to the
 * default when Stripe isn't configured or can't be reached.
 */
export async function getPlanPrice(): Promise<PlanPrice> {
    const id = process.env.STRIPE_PRICE_ID;
    if (!id || !process.env.STRIPE_SECRET_KEY) return FALLBACK;
    try {
        const { stripe } = await import("@/lib/stripe");
        const price = await stripe.prices.retrieve(id);
        if (price.unit_amount == null) return FALLBACK;
        const amount = price.unit_amount / 100;
        const display = new Intl.NumberFormat("en-US", {
            style: "currency",
            currency: price.currency.toUpperCase(),
            minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
        }).format(amount);
        return { display, interval: price.recurring?.interval ?? "month" };
    } catch {
        return FALLBACK;
    }
}