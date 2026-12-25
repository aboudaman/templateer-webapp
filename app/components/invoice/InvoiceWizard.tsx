"use client";

import DraftProgress from "@/app/components/DraftProgress";
import { useState } from "react";
import Link from "next/link";
import { AlertCircle, CheckCircle2, Sparkles } from "lucide-react";
import { CURRENCIES } from "@/lib/invoice/currencies";
import type { InvoiceTools } from "@/lib/invoice/types";
import type { Plan } from "@/app/components/resume/JobDescriptionField";
import "@/app/components/resume/resume.css";
import "./invoice.css";

const TERMS = ["Due on receipt", "Net 7", "Net 15", "Net 30", "Net 60"];
const TAX_LABELS = ["VAT", "GST", "Sales tax", "TVA"];

interface Fields {
  fromName: string;
  fromEmail: string;
  fromPhone: string;
  fromAddress: string;
  fromTaxId: string;
  clientName: string;
  clientEmail: string;
  clientAddress: string;
  clientTaxId: string;
  work: string;
  currency: string;
  taxLabel: string;
  taxRate: string;
  paymentTerms: string;
  paymentDetails: string;
}

function localToday(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/**
 * AI-assisted invoice. Business, client, currency, tax, terms and payment
 * details are typed (or reused from a subscriber's saved details) and passed
 * through exactly; the AI only turns the description of the work into line
 * items and dates.
 */
export default function InvoiceWizard({
  templateId,
  placeholder,
  plan,
  tools,
  onDrafted,
}: {
  templateId: string;
  placeholder: string;
  plan: Plan | null;
  tools: InvoiceTools | null;
  onDrafted: (data: Record<string, unknown>) => void;
}) {
  const profile = tools?.profile ?? null;
  const defaults: Fields = {
    fromName: profile?.from.name ?? "",
    fromEmail: profile?.from.email ?? "",
    fromPhone: profile?.from.phone ?? "",
    fromAddress: profile?.from.address ?? "",
    fromTaxId: profile?.from.taxId ?? "",
    clientName: "",
    clientEmail: "",
    clientAddress: "",
    clientTaxId: "",
    work: "",
    currency: profile?.currency ?? "USD",
    taxLabel: profile?.taxLabel ?? "Tax",
    taxRate: profile && profile.taxRatePercent > 0 ? String(profile.taxRatePercent) : "",
    paymentTerms: profile?.paymentTerms ?? "",
    paymentDetails: profile?.paymentDetails ?? "",
  };
  // Anything the person has typed wins over saved details, which load a moment after the page.
  const [edits, setEdits] = useState<Partial<Fields>>({});
  const v: Fields = { ...defaults, ...edits };
  const set = (key: keyof Fields) => (value: string) => setEdits((e) => ({ ...e, [key]: value }));

  const [clientId, setClientId] = useState("");
  const [working, setWorking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const signedOut = plan?.signedIn === false;
  const canSubmit = !working && !signedOut && v.fromName.trim() && v.clientName.trim() && v.work.trim();

  function pickClient(id: string) {
    setClientId(id);
    const c = tools?.clients.find((x) => x.id === id);
    if (!c) return;
    setEdits((e) => ({ ...e, clientName: c.name, clientEmail: c.email, clientAddress: c.address }));
  }

  async function handleGenerate() {
    setWorking(true);
    setError(null);
    try {
      const res = await fetch("/api/invoice/draft", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          templateId,
          today: localToday(),
          work: v.work.trim(),
          from: {
            name: v.fromName,
            email: v.fromEmail,
            phone: v.fromPhone,
            address: v.fromAddress,
            taxId: v.fromTaxId,
            registrationNumber: profile?.from.registrationNumber ?? "",
          },
          billTo: { name: v.clientName, email: v.clientEmail, address: v.clientAddress, taxId: v.clientTaxId },
          currency: v.currency,
          taxLabel: v.taxLabel,
          taxRatePercent: v.taxRate.trim() === "" ? null : Number(v.taxRate),
          paymentTerms: v.paymentTerms,
          paymentDetails: v.paymentDetails,
        }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error || `Request failed with status ${res.status}`);
      onDrafted(body.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setWorking(false);
    }
  }

  return (
    <div className="wizard">
      {signedOut && (
        <div className="wizard-note">
          <Sparkles size={15} />
          <span>
            Asking Sophie needs an account, and you get one free draft to try it.{" "}
            <Link href={`/sign-in?callbackUrl=${encodeURIComponent(`/templates/${templateId}`)}`}>Sign in</Link> or{" "}
            <Link href="/register">create an account</Link>. You can fill the form in and preview it without one.
          </span>
        </div>
      )}

      {profile && (
        <div className="wizard-note wizard-note-ok">
          <CheckCircle2 size={15} />
          <span>Using your saved business details. Change any of them below.</span>
        </div>
      )}

      <section className="wizard-step">
        <header>
          <span className="wizard-num">1</span>
          <div>
            <h3>You and your client</h3>
            <p>Who is sending this invoice, and who is it for?</p>
          </div>
        </header>
        <div className="invoice-cols">
          <div className="invoice-col">
            <h4>Your business</h4>
            <div className="field-group">
              <label className="field-label" htmlFor="inv-from-name">Name</label>
              <input id="inv-from-name" type="text" value={v.fromName} onChange={(e) => set("fromName")(e.target.value)} placeholder="Jordan Reyes Consulting" />
            </div>
            <div className="field-group">
              <label className="field-label" htmlFor="inv-from-email">Email (optional)</label>
              <input id="inv-from-email" type="email" value={v.fromEmail} onChange={(e) => set("fromEmail")(e.target.value)} />
            </div>
            <div className="field-group">
              <label className="field-label" htmlFor="inv-from-phone">Phone (optional)</label>
              <input id="inv-from-phone" type="text" value={v.fromPhone} onChange={(e) => set("fromPhone")(e.target.value)} />
            </div>
            <div className="field-group">
              <label className="field-label" htmlFor="inv-from-address">Address (optional)</label>
              <textarea id="inv-from-address" value={v.fromAddress} onChange={(e) => set("fromAddress")(e.target.value)} />
            </div>
            <div className="field-group">
              <label className="field-label" htmlFor="inv-from-tax">Tax / VAT number (optional)</label>
              <input id="inv-from-tax" type="text" value={v.fromTaxId} onChange={(e) => set("fromTaxId")(e.target.value)} />
            </div>
          </div>

          <div className="invoice-col">
            <h4>Client</h4>
            {tools && tools.clients.length > 0 && (
              <div className="field-group">
                <label className="field-label" htmlFor="inv-client-pick">Saved clients</label>
                <select id="inv-client-pick" value={clientId} onChange={(e) => pickClient(e.target.value)}>
                  <option value="">Choose a saved client…</option>
                  {tools.clients.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div className="field-group">
              <label className="field-label" htmlFor="inv-client-name">Name</label>
              <input id="inv-client-name" type="text" value={v.clientName} onChange={(e) => set("clientName")(e.target.value)} placeholder="Nimbus Health" />
            </div>
            <div className="field-group">
              <label className="field-label" htmlFor="inv-client-email">Email (optional)</label>
              <input id="inv-client-email" type="email" value={v.clientEmail} onChange={(e) => set("clientEmail")(e.target.value)} />
            </div>
            <div className="field-group">
              <label className="field-label" htmlFor="inv-client-address">Address (optional)</label>
              <textarea id="inv-client-address" value={v.clientAddress} onChange={(e) => set("clientAddress")(e.target.value)} />
            </div>
            <div className="field-group">
              <label className="field-label" htmlFor="inv-client-tax">Tax / VAT number (optional)</label>
              <input id="inv-client-tax" type="text" value={v.clientTaxId} onChange={(e) => set("clientTaxId")(e.target.value)} />
            </div>
          </div>
        </div>
      </section>

      <section className="wizard-step">
        <header>
          <span className="wizard-num">2</span>
          <div>
            <h3>What are you billing for?</h3>
            <p>Describe the work in your own words. Include hours, rates, quantities, any discount, a PO number and dates.</p>
          </div>
        </header>
        <textarea
          value={v.work}
          onChange={(e) => set("work")(e.target.value)}
          placeholder={placeholder}
          aria-label="Describe the work you are billing for"
        />
      </section>

      <section className="wizard-step">
        <header>
          <span className="wizard-num">3</span>
          <div>
            <h3>Currency, tax and payment</h3>
            <p>These are used exactly as you enter them.</p>
          </div>
        </header>
        <div className="invoice-terms">
          <div className="field-group">
            <label className="field-label" htmlFor="inv-currency">Currency</label>
            <select id="inv-currency" value={v.currency} onChange={(e) => set("currency")(e.target.value)}>
              {CURRENCIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>
          <div className="field-group">
            <label className="field-label" htmlFor="inv-tax-label">Tax name</label>
            <input id="inv-tax-label" type="text" value={v.taxLabel} onChange={(e) => set("taxLabel")(e.target.value)} />
            <div className="chip-row">
              {TAX_LABELS.map((t) => (
                <button key={t} type="button" className="chip" onClick={() => set("taxLabel")(t)}>
                  {t}
                </button>
              ))}
            </div>
          </div>
          <div className="field-group">
            <label className="field-label" htmlFor="inv-tax-rate">Tax rate (%)</label>
            <input id="inv-tax-rate" type="number" min="0" max="100" step="0.1" value={v.taxRate} onChange={(e) => set("taxRate")(e.target.value)} placeholder="None" />
          </div>
          <div className="field-group full">
            <label className="field-label" htmlFor="inv-terms">Payment terms</label>
            <input id="inv-terms" type="text" value={v.paymentTerms} onChange={(e) => set("paymentTerms")(e.target.value)} placeholder="Net 30" />
            <div className="chip-row">
              {TERMS.map((t) => (
                <button key={t} type="button" className="chip" onClick={() => set("paymentTerms")(t)}>
                  {t}
                </button>
              ))}
            </div>
          </div>
          <div className="field-group full">
            <label className="field-label" htmlFor="inv-payment">How to pay you (optional)</label>
            <textarea id="inv-payment" className="compact" value={v.paymentDetails} onChange={(e) => set("paymentDetails")(e.target.value)} placeholder={"Bank name\nIBAN or account number\nSWIFT / BIC"} />
          </div>
        </div>
      </section>

      <div className="submit-row">
        <button className="submit-button" type="button" onClick={handleGenerate} disabled={!canSubmit}>
          <Sparkles size={16} /> {working ? "Sophie is drafting your invoice…" : "Let Sophie draft it"}
        </button>
        {working && (
          <DraftProgress
            title="Sophie is drafting your invoice"
            steps={[
              { label: "Reading your description", after: 0 },
              { label: "Filling in the line items", after: 3 },
              { label: "Checking the totals", after: 10 },
            ]}
            hint="Keep this page open."
          />
        )}
        <span className="status-text">You’ll review and edit it before downloading.</span>
      </div>

      {error && (
        <div className="error-box">
          <AlertCircle size={15} /> {error}
        </div>
      )}
    </div>
  );
}
