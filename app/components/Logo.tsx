import Link from "next/link";

/** Logo mark — same artwork as app/icon.svg so the favicon and header match. */
export function LogoMark({ size = 30 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="logo-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#4f46e5" />
          <stop offset="1" stopColor="#1f63e5" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="15" fill="url(#logo-g)" />
      <path d="M19 12h19l9 9v29a3 3 0 0 1-3 3H19a3 3 0 0 1-3-3V15a3 3 0 0 1 3-3z" fill="#fff" />
      <path d="M38 12l9 9h-6a3 3 0 0 1-3-3z" fill="#cfd5fb" />
      <rect x="22" y="28" width="20" height="4" rx="2" fill="#c02a83" />
      <rect x="22" y="36" width="20" height="4" rx="2" fill="#1f63e5" />
      <rect x="22" y="44" width="12" height="4" rx="2" fill="#0f9f78" />
    </svg>
  );
}

export default function Logo() {
  return (
    <Link
      href="/"
      className="site-logo"
      aria-label="Templateer home"
      style={{ display: "inline-flex", alignItems: "center", gap: 10 }}
    >
      <LogoMark />
      <span>Templateer</span>
    </Link>
  );
}
