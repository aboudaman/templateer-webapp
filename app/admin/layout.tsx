import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/admin/auth";
import "./admin.css";

export const metadata: Metadata = {
  title: "Admin",
  robots: { index: false, follow: false },
};

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  return (
    <main className="shell shell-wide">
      <nav className="admin-nav" aria-label="Admin">
        <Link href="/admin">Users</Link>
        <Link href="/admin/messages">Messages</Link>
      </nav>
      {children}
    </main>
  );
}
