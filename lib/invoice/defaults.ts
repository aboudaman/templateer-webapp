import type { InvoiceTools } from "./types";

type Obj = Record<string, unknown>;

function obj(value: unknown): Obj {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Obj) : {};
}
function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

/** True while the invoice form has nothing the person typed (so saved details can safely fill it). */
function isPristine(data: Obj): boolean {
  const items = Array.isArray(data.lineItems) ? data.lineItems : [];
  const anyItem = items.some((i) => text(obj(i).description) !== "");
  return !text(obj(data.from).name) && !text(obj(data.billTo).name) && !anyItem;
}

/**
 * Fills a subscriber's saved details into an invoice form. On a blank form it
 * applies the saved business details, currency and terms; on a form that has
 * been started it only fills in a missing invoice number.
 */
export function applyInvoiceDefaults(data: Obj, tools: InvoiceTools): Obj {
  const next: Obj = { ...data };
  const details: Obj = { ...obj(data.details) };

  if (!text(details.invoiceNumber)) details.invoiceNumber = tools.nextInvoiceNumber;

  if (tools.profile && isPristine(data)) {
    const p = tools.profile;
    next.from = { ...obj(data.from), ...p.from };
    details.currency = p.currency || details.currency;
    details.paymentTerms = p.paymentTerms || details.paymentTerms;
    details.taxLabel = p.taxLabel || details.taxLabel;
    details.taxRatePercent = p.taxRatePercent ?? details.taxRatePercent;
    if (p.design) next.design = p.design;
    next.payment = { ...obj(data.payment), paymentDetails: p.paymentDetails || text(obj(data.payment).paymentDetails) };
  }

  next.details = details;
  return next;
}
