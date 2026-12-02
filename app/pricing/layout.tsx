import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Pricing",
  description:
    "Try every resume, invoice and project template for free. Subscribe to download your documents and use AI drafting.",
  alternates: { canonical: "/pricing" },
};

export default function PricingLayout({ children }: { children: React.ReactNode }) {
  return children;
}
