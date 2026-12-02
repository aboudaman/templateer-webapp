"use client";

import { useState, type Dispatch, type SetStateAction } from "react";
import Link from "next/link";
import { Lock, Save, Trash2 } from "lucide-react";
import type { InvoiceTools as Tools } from "@/lib/invoice/types";
import { formatInvoiceNumber } from "@/lib/invoice/types";
import type { Plan } from "@/app/components/resume/JobDescriptionField";
import { downscaleLogo } from "@/lib/invoice/logo";
import "@/app/components/resume/resume.css";
import "./invoice.css";

type Data = Record<string, unknown>;

function obj(value: unknown): Data {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Data) : {};
}
function str(value: unknown): string {
  return typeof value === "string" ? value : "";
}

async function call(url: string, method: string, body?: unknown): Promise<Data> {
  const res = await fetch(url, {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error || `Request failed with status ${res.status}`);
  return json;
}

/**
 * Saved clients, automatic invoice numbers and saved business details for
 * subscribers; a locked card for everyone else.
 */
export default function InvoiceTools({
  plan,
  tools,
  reload,
  logo,
  formData,
  setFormData,
}: {
  plan: Plan | null;
  tools: Tools | null;
  reload: () => Promise<Tools | null>;
  /** The logo currently on the invoice (saved or chosen here), or null for none. */
  logo: string | null;
  formData: Data;
  setFormData: Dispatch<SetStateAction<Data>>;
}) {
  const [clientId, setClientId] = useState("");
  const [editingNumber, setEditingNumber] = useState(false);
  const [prefixDraft, setPrefixDraft] = useState("");
  const [nextDraft, setNextDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!plan?.subscribed) {
    const signedOut = plan?.signedIn === false;
    return (
      <div className="locked-card" style={{ marginBottom: 22 }}>
        <Lock size={18} />
        <div>
          <strong>Saved clients and automatic invoice numbers</strong>
          <p>
            Keep your clients and business details, and get the next invoice number filled in for you. Included in the
            Pro plan.
          </p>
          <Link href={signedOut ? "/sign-in" : "/pricing"} className="ghost-button">
            {signedOut ? "Sign in" : "See the Pro plan"}
          </Link>
        </div>
      </div>
    );
  }
  if (!tools) return null;

  const details = obj(formData.details);
  const billTo = obj(formData.billTo);

  async function run(label: string, fn: () => Promise<void>) {
    setBusy(true);
    setError(null);
    setNote(null);
    try {
      await fn();
      setNote(label);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  function pickClient(id: string) {
    setClientId(id);
    const c = tools?.clients.find((x) => x.id === id);
    if (!c) return;
    setFormData((d) => ({ ...d, billTo: { ...obj(d.billTo), name: c.name, email: c.email, address: c.address } }));
  }

  const clientName = str(billTo.name).trim();
  const existing = tools.clients.find((c) => c.id === clientId) ?? tools.clients.find((c) => c.name.toLowerCase() === clientName.toLowerCase());

  return (
    <div className="invoice-tools">
      <h3>Invoice tools</h3>

      <div className="invoice-tools-row">
        <div className="field-group">
          <label className="field-label" htmlFor="tools-client">Saved clients</label>
          <select id="tools-client" value={clientId} onChange={(e) => pickClient(e.target.value)}>
            <option value="">{tools.clients.length ? "Choose a saved client…" : "No saved clients yet"}</option>
            {tools.clients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
        <div className="invoice-tools-actions">
          <button
            type="button"
            className="ghost-button"
            disabled={busy || !clientName}
            onClick={() =>
              run(existing ? "Client updated." : "Client saved.", async () => {
                const res = (await call("/api/invoice/clients", "POST", {
                  id: existing?.id,
                  name: clientName,
                  email: str(billTo.email),
                  address: str(billTo.address),
                })) as { client?: { id: string } };
                await reload();
                if (res.client) setClientId(res.client.id);
              })
            }
          >
            <Save size={14} /> {existing ? "Update client" : "Save this client"}
          </button>
          {clientId && (
            <button
              type="button"
              className="ghost-button danger"
              disabled={busy}
              onClick={() =>
                run("Client deleted.", async () => {
                  await call(`/api/invoice/clients?id=${encodeURIComponent(clientId)}`, "DELETE");
                  setClientId("");
                  await reload();
                })
              }
            >
              <Trash2 size={14} /> Delete
            </button>
          )}
        </div>
      </div>

      <div className="invoice-tools-row">
        {editingNumber ? (
          <div className="invoice-number-edit">
            <div className="field-group">
              <label className="field-label" htmlFor="tools-prefix">Prefix</label>
              <input id="tools-prefix" type="text" value={prefixDraft} onChange={(e) => setPrefixDraft(e.target.value)} />
            </div>
            <div className="field-group">
              <label className="field-label" htmlFor="tools-next">Next number</label>
              <input id="tools-next" type="number" min="1" value={nextDraft} onChange={(e) => setNextDraft(e.target.value)} />
            </div>
            <button
              type="button"
              className="ghost-button"
              disabled={busy}
              onClick={() =>
                run("Numbering saved.", async () => {
                  const previous = tools.nextInvoiceNumber;
                  await call("/api/invoice/settings", "PUT", { prefix: prefixDraft, nextNumber: Number(nextDraft) });
                  const fresh = await reload();
                  if (fresh && str(details.invoiceNumber).trim() === previous) {
                    setFormData((d) => ({ ...d, details: { ...obj(d.details), invoiceNumber: fresh.nextInvoiceNumber } }));
                  }
                  setEditingNumber(false);
                })
              }
            >
              Save
            </button>
            <button type="button" className="ghost-button" onClick={() => setEditingNumber(false)}>
              Cancel
            </button>
          </div>
        ) : (
          <div className="invoice-number-line">
            <span>
              Next invoice number: <strong>{formatInvoiceNumber(tools.prefix, tools.nextNumber)}</strong>
            </span>
            <button
              type="button"
              className="ghost-button"
              onClick={() => setFormData((d) => ({ ...d, details: { ...obj(d.details), invoiceNumber: tools.nextInvoiceNumber } }))}
            >
              Use it
            </button>
            <button
              type="button"
              className="ghost-button"
              onClick={() => {
                setPrefixDraft(tools.prefix);
                setNextDraft(String(tools.nextNumber));
                setEditingNumber(true);
              }}
            >
              Change numbering
            </button>
          </div>
        )}
      </div>

      <div className="invoice-tools-row">
        <div className="invoice-tools-actions">
          <button
            type="button"
            className="ghost-button"
            disabled={busy}
            onClick={() =>
              run("Your business details and logo are saved and will fill new invoices.", async () => {
                const from = obj(formData.from);
                const payment = obj(formData.payment);
                await call("/api/invoice/settings", "PUT", {
                  profile: {
                    from: {
                      name: str(from.name),
                      email: str(from.email),
                      address: str(from.address),
                      phone: str(from.phone),
                      taxId: str(from.taxId),
                      registrationNumber: str(from.registrationNumber),
                    },
                    paymentDetails: str(payment.paymentDetails),
                    currency: str(details.currency) || "USD",
                    paymentTerms: str(details.paymentTerms),
                    taxLabel: str(details.taxLabel) || "Tax",
                    taxRatePercent: Number(details.taxRatePercent) || 0,
                    design: formData.design,
                  },
                  // What you see is what is saved: a new logo replaces the old one, no logo clears it.
                  ...(logo === tools.logo ? {} : { logo: logo ? await downscaleLogo(logo) : null }),
                });
                await reload();
              })
            }
          >
            <Save size={14} /> Save my business details
          </button>
        </div>
      </div>

      {note && <p className="invoice-tools-note">{note}</p>}
      {error && <p className="invoice-tools-error">{error}</p>}
    </div>
  );
}
