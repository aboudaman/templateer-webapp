import { findCurrency, type CurrencyInfo } from "./currencies";
import type { InvoiceData } from "../schemas/types";

/**
 * The invoice arithmetic, in one place. The Excel file, the PDF and the
 * on-screen preview all use it so their numbers always agree.
 *
 *   amount   = round(quantity × unit price)           per line
 *   subtotal = sum of amounts
 *   discount = round(subtotal × discount %)           taken off before tax
 *   tax      = round(taxable subtotal × (1 − discount %) × tax %)
 *   total    = subtotal − discount + tax
 */
export interface InvoiceLine {
  description: string;
  quantity: number;
  unit: string;
  unitPrice: number;
  amount: number;
  taxable: boolean;
}

export interface InvoiceTotals {
  currency: CurrencyInfo;
  lines: InvoiceLine[];
  subtotal: number;
  discountPercent: number;
  discount: number;
  taxLabel: string;
  taxPercent: number;
  /** True when at least one line is marked not taxable (the Excel file then shows a Tax column). */
  hasExemptLines: boolean;
  tax: number;
  total: number;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

function num(value: unknown): number {
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : 0;
}
function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}
function pct(value: unknown): number {
  return Math.min(100, Math.max(0, num(value)));
}

export function isTaxable(value: unknown): boolean {
  return !/^(no|false|0|exempt)$/i.test(text(value));
}

export function computeInvoice(data: Partial<InvoiceData> | Record<string, unknown>): InvoiceTotals {
  const d = data as Record<string, unknown>;
  // Tolerate the older flat shape (fields at the top level) as well as the current `details` object.
  const details = ((d.details as Record<string, unknown>) ?? d) as Record<string, unknown>;
  const currency = findCurrency(details.currency);

  const rawLines = Array.isArray(d.lineItems) ? (d.lineItems as Array<Record<string, unknown>>) : [];
  const lines: InvoiceLine[] = rawLines
    .filter((it) => it && (text(it.description) || num(it.unitPrice) !== 0))
    .map((it) => {
      const quantity = num(it.quantity);
      const unitPrice = num(it.unitPrice);
      return {
        description: text(it.description),
        quantity,
        unit: text(it.unit),
        unitPrice,
        amount: round2(quantity * unitPrice),
        taxable: isTaxable(it.taxable),
      };
    });

  const subtotal = round2(lines.reduce((s, l) => s + l.amount, 0));
  const discountPercent = pct(details.discountPercent);
  const discount = round2(subtotal * (discountPercent / 100));
  const taxPercent = pct(details.taxRatePercent);
  const taxableSubtotal = lines.filter((l) => l.taxable).reduce((s, l) => s + l.amount, 0);
  const tax = taxPercent > 0 ? round2(taxableSubtotal * (1 - discountPercent / 100) * (taxPercent / 100)) : 0;

  return {
    currency,
    lines,
    subtotal,
    discountPercent,
    discount,
    taxLabel: text(details.taxLabel) || "Tax",
    taxPercent,
    hasExemptLines: lines.some((l) => !l.taxable),
    tax,
    total: round2(subtotal - discount + tax),
  };
}
