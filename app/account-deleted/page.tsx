import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Account deleted", robots: { index: false, follow: false } };

export default function AccountDeleted() {
  return (
    <main className="shell">
      <div className="masthead">
        <h1>Your account is deleted</h1>
        <p>Your data has been removed and any subscription is cancelled. We&apos;ve sent a confirmation to your email.</p>
      </div>
      <Link href="/" className="submit-button" style={{ display: "inline-block", textDecoration: "none" }}>
        Back to templates
      </Link>
    </main>
  );
}
