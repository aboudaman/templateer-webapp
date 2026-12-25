import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Pricing",
  description:
    "Try every resume, invoice and project template for free. Subscribe to download your documents and ask Sophie, your AI assistant, to draft for you.",
  alternates: { canonical: "/pricing" },
};

export default function PricingLayout({ children }: { children: React.ReactNode }) {
  return children;
}
