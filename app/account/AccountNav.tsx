"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Settings, CreditCard } from "lucide-react";

const ITEMS = [
  { href: "/account", label: "Settings", icon: Settings },
  { href: "/account/billing", label: "Billing", icon: CreditCard },
];

export default function AccountNav() {
  const pathname = usePathname();
  return (
    <nav className="account-nav" aria-label="Account">
      {ITEMS.map(({ href, label, icon: Icon }) => {
        const active = pathname === href;
        return (
          <Link key={href} href={href} className={active ? "active" : ""} aria-current={active ? "page" : undefined}>
            <Icon size={15} /> {label}
          </Link>
        );
      })}
    </nav>
  );
}
