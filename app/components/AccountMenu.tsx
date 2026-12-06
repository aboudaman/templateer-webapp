"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ChevronDown, CreditCard, LogOut, Settings, ShieldCheck } from "lucide-react";

type Props = {
  name: string;
  email: string;
  plan: string;
  admin: boolean;
  signOutAction: () => Promise<void>;
};

function initials(name: string, email: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (email[0] ?? "?").toUpperCase();
}

export default function AccountMenu({ name, email, plan, admin, signOutAction }: Props) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (root.current && !root.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        button.current?.focus();
      }
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        const items = Array.from(root.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? []);
        if (!items.length) return;
        e.preventDefault();
        const at = items.indexOf(document.activeElement as HTMLElement);
        const next = e.key === "ArrowDown" ? (at + 1) % items.length : (at - 1 + items.length) % items.length;
        items[next].focus();
      }
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const close = () => setOpen(false);
  const label = name || email;

  return (
    <div className="account-menu" ref={root}>
      <button
        ref={button}
        type="button"
        className="account-menu-trigger"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Account menu for ${label}`}
        onClick={() => setOpen((o) => !o)}
      >
        <span className="account-avatar" aria-hidden="true">{initials(name, email)}</span>
        <span className="account-menu-name">{label}</span>
        <ChevronDown size={14} aria-hidden="true" />
      </button>

      {open && (
        <div className="account-menu-panel" role="menu" aria-label="Account">
          <div className="account-menu-head">
            <span className="account-avatar large" aria-hidden="true">{initials(name, email)}</span>
            <div>
              {name && <strong>{name}</strong>}
              <span className="account-menu-email">{email}</span>
              <span className="account-menu-plan">{plan}</span>
            </div>
          </div>
          <Link href="/account" role="menuitem" onClick={close}><Settings size={15} /> Settings</Link>
          <Link href="/account/billing" role="menuitem" onClick={close}><CreditCard size={15} /> Billing</Link>
          {admin && (
            <Link href="/admin" role="menuitem" onClick={close}><ShieldCheck size={15} /> Admin</Link>
          )}
          <form action={signOutAction} className="account-menu-signout">
            <button type="submit" role="menuitem"><LogOut size={15} /> Sign out</button>
          </form>
        </div>
      )}
    </div>
  );
}
