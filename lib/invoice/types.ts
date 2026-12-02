/** Shapes shared by the invoice API routes and the invoice UI (safe to import in client code). */

export interface SavedClient {
  id: string;
  name: string;
  email: string;
  address: string;
}

/** "Your details" a subscriber can save once and reuse on every invoice. */
export interface InvoiceProfile {
  from: { name: string; email: string; address: string; phone: string; taxId: string; registrationNumber: string };
  paymentDetails: string;
  currency: string;
  paymentTerms: string;
  taxLabel: string;
  taxRatePercent: number;
  design?: { style: "Clean" | "Formal"; accentColor: string };
}

export interface InvoiceTools {
  clients: SavedClient[];
  prefix: string;
  nextNumber: number;
  /** The next invoice number, formatted, e.g. "INV-0007". */
  nextInvoiceNumber: string;
  profile: InvoiceProfile | null;
  /** The saved logo as a data URL, if any. */
  logo: string | null;
}

export function formatInvoiceNumber(prefix: string, n: number): string {
  return `${prefix}${String(Math.max(1, Math.floor(n))).padStart(4, "0")}`;
}
