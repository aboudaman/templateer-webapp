"use client";

import { Suspense, useEffect, useState, useSyncExternalStore } from "react";
import { useSearchParams } from "next/navigation";
import Script from "next/script";
import Link from "next/link";

/**
 * Google Analytics 4 behind a cookie-consent banner.
 *
 * - Renders nothing unless NEXT_PUBLIC_GA_ID is set (e.g. G-XXXXXXXXXX), so
 *   local development and previews stay untracked and show no banner.
 * - The GA script is only loaded after the visitor clicks Accept. Declining
 *   (or ignoring the banner) means no analytics script and no analytics cookies.
 * - The choice is kept in localStorage and can be changed any time from the
 *   "Cookie settings" link in the footer.
 */

const GA_ID = process.env.NEXT_PUBLIC_GA_ID;
const STORAGE_KEY = "templateer-cookie-consent";
const OPEN_EVENT = "templateer:open-cookie-settings";

type Stored = "granted" | "denied" | "none";
type Snapshot = Stored | "unknown"; // "unknown" = server render / before hydration

const listeners = new Set<() => void>();

function readStored(): Stored {
  try {
    const v = window.localStorage.getItem(STORAGE_KEY);
    return v === "granted" || v === "denied" ? v : "none";
  } catch {
    return "none";
  }
}

function writeConsent(value: "granted" | "denied") {
  try {
    window.localStorage.setItem(STORAGE_KEY, value);
  } catch {
    // Storage blocked — the choice just won't persist between visits.
  }
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function clearAnalyticsCookies() {
  const hostParts = window.location.hostname.split(".");
  const domains = [window.location.hostname, "." + hostParts.slice(-2).join(".")];
  document.cookie.split(";").forEach((c) => {
    const name = c.split("=")[0].trim();
    if (name === "_ga" || name.startsWith("_ga_")) {
      domains.forEach((d) => {
        document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/; domain=${d}`;
      });
      document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/`;
    }
  });
}

export default function Analytics() {
  // Reads the saved choice from localStorage without setting state in an effect.
  const consent = useSyncExternalStore<Snapshot>(subscribe, readStored, () => "unknown");
  const [reopened, setReopened] = useState(false);

  useEffect(() => {
    // setState only happens inside the event callback, not synchronously here.
    const reopen = () => setReopened(true);
    window.addEventListener(OPEN_EVENT, reopen);
    return () => window.removeEventListener(OPEN_EVENT, reopen);
  }, []);

  if (!GA_ID) return null;

  const showBanner = consent === "none" || (consent !== "unknown" && reopened);

  function choose(value: "granted" | "denied") {
    const wasGranted = consent === "granted";
    writeConsent(value);
    setReopened(false);
    if (value === "denied" && wasGranted) {
      // The GA script is already running on this page — remove its cookies
      // and reload so it is not loaded again.
      clearAnalyticsCookies();
      window.location.reload();
    }
  }

  return (
    <>
      {consent === "granted" && (
        <>
          <Script src={`https://www.googletagmanager.com/gtag/js?id=${GA_ID}`} strategy="afterInteractive" />
          <Script id="ga4-init" strategy="afterInteractive">
            {`window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
gtag('js', new Date());
gtag('config', '${GA_ID}');`}
          </Script>
        </>
      )}

      {showBanner && (
        <div
          role="dialog"
          aria-label="Cookie consent"
          style={{
            position: "fixed",
            left: 16,
            right: 16,
            bottom: 16,
            maxWidth: 560,
            margin: "0 auto",
            zIndex: 50,
            background: "var(--surface)",
            color: "var(--ink)",
            border: "1px solid var(--rule-strong)",
            borderRadius: "var(--radius-md)",
            boxShadow: "0 12px 32px rgba(21, 22, 31, 0.18)",
            padding: "18px 20px",
          }}
        >
          <p style={{ margin: "0 0 14px", fontSize: "0.9rem", lineHeight: 1.5 }}>
            We use Google Analytics cookies to understand how Templateer is used and improve it. They are
            optional — the site works the same if you decline.{" "}
            <Link href="/privacy" style={{ color: "var(--accent-default)", fontWeight: 600 }}>
              Privacy policy
            </Link>
          </p>
          <div style={{ display: "flex", gap: 10, justifyContent: "flex-end" }}>
            <button type="button" className="ghost-button" onClick={() => choose("denied")}>
              Decline
            </button>
            <button type="button" className="submit-button" onClick={() => choose("granted")}>
              Accept
            </button>
          </div>
        </div>
      )}
    </>
  );
}

/** Footer link that reopens the banner so a visitor can change their mind. */
export function CookieSettingsLink() {
  if (!GA_ID) return null;
  return (
    <button
      type="button"
      onClick={() => window.dispatchEvent(new Event(OPEN_EVENT))}
      style={{
        background: "none",
        border: "none",
        padding: 0,
        font: "inherit",
        color: "inherit",
        textDecoration: "underline",
        cursor: "pointer",
      }}
    >
      Cookie settings
    </button>
  );
}

/**
 * Sends the two conversions Google Ads needs, once each:
 *  - sign_up  after the registration form (the app redirects with ?signed_up=1)
 *  - purchase after Stripe checkout (the app returns with ?upgraded=1&session_id=…)
 * Nothing is sent unless the visitor accepted analytics cookies, because the Google
 * tag is not loaded otherwise. The tracking parameters are removed from the address
 * bar afterwards.
 */
type Gtag = (command: "event", name: string, params: Record<string, unknown>) => void;

function sendWhenReady(name: string, params: Record<string, unknown>, onSent: () => void) {
  let tries = 0;
  const timer = window.setInterval(() => {
    const gtag = (window as unknown as { gtag?: Gtag }).gtag;
    tries += 1;
    if (gtag) {
      gtag("event", name, params);
      onSent();
      window.clearInterval(timer);
    } else if (tries >= 40) {
      window.clearInterval(timer); // the tag never loaded (declined, blocked, or slow)
    }
  }, 500);
  return () => window.clearInterval(timer);
}

function ConversionEventsInner() {
  const searchParams = useSearchParams();

  useEffect(() => {
    if (!GA_ID) return;
    const signedUp = searchParams.get("signed_up") === "1";
    const upgraded = searchParams.get("upgraded") === "1";
    if (!signedUp && !upgraded) return;

    const sessionId = searchParams.get("session_id") ?? "";
    const value = Number(searchParams.get("value"));
    const currency = (searchParams.get("currency") ?? "").toUpperCase();

    const url = new URL(window.location.href);
    ["signed_up", "upgraded", "session_id", "value", "currency"].forEach((k) => url.searchParams.delete(k));
    window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);

    if (readStored() !== "granted") return;

    const cancels: Array<() => void> = [];
    const once = (key: string, name: string, params: Record<string, unknown>) => {
      try {
        if (window.sessionStorage.getItem(key)) return;
      } catch {
        // Storage blocked: send anyway.
      }
      cancels.push(
        sendWhenReady(name, params, () => {
          try {
            window.sessionStorage.setItem(key, "1");
          } catch {
            // ignore
          }
        }),
      );
    };

    if (signedUp) once("templateer-conv:sign_up", "sign_up", { method: "email" });
    if (upgraded) {
      const params: Record<string, unknown> = { transaction_id: sessionId || undefined };
      if (Number.isFinite(value) && value > 0 && currency) {
        params.value = value;
        params.currency = currency;
      }
      once(`templateer-conv:purchase:${sessionId || "x"}`, "purchase", params);
    }
    return () => cancels.forEach((c) => c());
  }, [searchParams]);

  return null;
}

export function ConversionEvents() {
  if (!GA_ID) return null;
  return (
    <Suspense fallback={null}>
      <ConversionEventsInner />
    </Suspense>
  );
}
