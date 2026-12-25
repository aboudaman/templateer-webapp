import Link from "next/link";
import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Figtree } from "next/font/google";
import Header from "@/app/components/Header";
import TourHost from "@/app/components/tour/TourHost";
import Analytics, { ConversionEvents, CookieSettingsLink } from "@/app/components/Analytics";
import { Analytics as VercelAnalytics } from "@vercel/analytics/next";
import "./globals.css";

const display = Bricolage_Grotesque({ subsets: ["latin"], variable: "--nf-display", display: "swap" });
const body = Figtree({ subsets: ["latin"], variable: "--nf-body", display: "swap" });

const SITE_URL = (process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000").replace(/\/+$/, "");
const SITE_NAME = "Templateer";
const DESCRIPTION =
  "Create a professional resume, invoice, or project management document in minutes. Fill in a guided form or let Sophie, your AI assistant, draft it, then download a ready-to-send Word or Excel file.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "Templateer — Resume, invoice & project document templates",
    template: "%s | Templateer",
  },
  description: DESCRIPTION,
  applicationName: SITE_NAME,
  keywords: [
    "resume template",
    "invoice template",
    "project charter template",
    "status report template",
    "meeting minutes template",
    "RACI matrix template",
    "cover letter template",
    "Word template",
    "Excel template",
  ],
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    url: "/",
    title: "Templateer — Resume, invoice & project document templates",
    description: DESCRIPTION,
  },
  twitter: {
    card: "summary_large_image",
    title: "Templateer — Resume, invoice & project document templates",
    description: DESCRIPTION,
  },
};

export const viewport: Viewport = {
  themeColor: "#3d4fd6",
};

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: SITE_NAME,
  url: SITE_URL,
  description: DESCRIPTION,
  applicationCategory: "BusinessApplication",
  operatingSystem: "Any",
  offers: [
    { "@type": "Offer", name: "Free", price: "0", priceCurrency: "USD" },
    { "@type": "Offer", name: "Templateer Pro", price: "12", priceCurrency: "USD" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable}`}>
      <body>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
        <Header />
        {children}
        <footer
          style={{
            display: "flex",
            gap: 16,
            justifyContent: "center",
            flexWrap: "wrap",
            padding: "28px 24px 40px",
            fontSize: "0.82rem",
            color: "var(--ink-soft)",
          }}
        >
          <span>© {new Date().getFullYear()} Templateer</span>
          <Link href="/contact" style={{ color: "inherit", textDecoration: "underline" }}>
            Contact
          </Link>
          <Link href="/privacy" style={{ color: "inherit", textDecoration: "underline" }}>
            Privacy
          </Link>
          <CookieSettingsLink />
        </footer>
        <TourHost />
        <Analytics />
        <ConversionEvents />
        <VercelAnalytics />
      </body>
    </html>
  );
}
