import type { Metadata } from "next";
import Link from "next/link";
import { auth } from "@/lib/auth";

export const metadata: Metadata = { title: "No access", robots: { index: false, follow: false } };

export default async function NoAccess() {
  const session = await auth();
  return (
    <main className="shell">
      <div className="masthead">
        <h1>No access</h1>
        <p>
          This area is for administrators only.
          {session?.user?.email ? ` You are signed in as ${session.user.email}.` : ""}
        </p>
      </div>
      <Link href="/" className="submit-button" style={{ display: "inline-block", textDecoration: "none" }}>
        Back to templates
      </Link>
    </main>
  );
}
