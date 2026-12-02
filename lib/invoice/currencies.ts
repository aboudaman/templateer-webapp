/**
 * Currencies offered on invoices. Shared by the form (dropdown), the AI
 * wizard, the Excel generator and the PDF generator, so all agree on codes
 * and formats.
 */
export interface CurrencyInfo {
  code: string;
  label: string;
  /** Printed with the amount, e.g. "$" or "CHF ". */
  symbol: string;
  symbolAfter?: boolean;
  decimals: number;
  /** Symbol to use in the PDF when the standard PDF fonts can't draw `symbol`. */
  pdfSymbol?: string;
}

export const DEFAULT_CURRENCY = "USD";

export const CURRENCIES: CurrencyInfo[] = [
  { code: "USD", label: "USD – US dollar", symbol: "$", decimals: 2 },
  { code: "EUR", label: "EUR – Euro", symbol: "€", decimals: 2 },
  { code: "GBP", label: "GBP – Pound sterling", symbol: "£", decimals: 2 },
  { code: "CHF", label: "CHF – Swiss franc", symbol: "CHF ", decimals: 2 },
  { code: "CAD", label: "CAD – Canadian dollar", symbol: "CA$", decimals: 2 },
  { code: "AUD", label: "AUD – Australian dollar", symbol: "A$", decimals: 2 },
  { code: "JPY", label: "JPY – Japanese yen", symbol: "¥", decimals: 0 },
  { code: "INR", label: "INR – Indian rupee", symbol: "₹", decimals: 2, pdfSymbol: "INR " },
  { code: "XOF", label: "XOF – West African CFA franc", symbol: " FCFA", symbolAfter: true, decimals: 0 },
  { code: "XAF", label: "XAF – Central African CFA franc", symbol: " FCFA", symbolAfter: true, decimals: 0 },
  { code: "MAD", label: "MAD – Moroccan dirham", symbol: " MAD", symbolAfter: true, decimals: 2 },
  { code: "NGN", label: "NGN – Nigerian naira", symbol: "₦", decimals: 2, pdfSymbol: "NGN " },
  { code: "GHS", label: "GHS – Ghanaian cedi", symbol: "GH₵", decimals: 2, pdfSymbol: "GHS " },
  { code: "KES", label: "KES – Kenyan shilling", symbol: "KSh ", decimals: 2 },
  { code: "ZAR", label: "ZAR – South African rand", symbol: "R ", decimals: 2 },
  { code: "BRL", label: "BRL – Brazilian real", symbol: "R$", decimals: 2 },
  { code: "MXN", label: "MXN – Mexican peso", symbol: "MX$", decimals: 2 },
  { code: "AED", label: "AED – UAE dirham", symbol: " AED", symbolAfter: true, decimals: 2 },
];

export function findCurrency(code: unknown): CurrencyInfo {
  const wanted = typeof code === "string" ? code.trim().toUpperCase() : "";
  return CURRENCIES.find((c) => c.code === wanted) ?? CURRENCIES[0];
}

export function isKnownCurrency(code: unknown): code is string {
  return typeof code === "string" && CURRENCIES.some((c) => c.code === code.trim().toUpperCase());
}

/** Excel number format for money cells, e.g. "$"#,##0.00 */
export function excelMoneyFormat(c: CurrencyInfo): string {
  const digits = c.decimals > 0 ? `#,##0.${"0".repeat(c.decimals)}` : "#,##0";
  const sym = c.symbol.replace(/"/g, "");
  return c.symbolAfter ? `${digits}"${sym}"` : `"${sym}"${digits}`;
}

/** Plain-text money for the PDF and on-screen totals. */
export function formatMoney(amount: number, c: CurrencyInfo, forPdf = false): string {
  const sym = forPdf && c.pdfSymbol ? c.pdfSymbol : c.symbol;
  const sign = amount < 0 ? "-" : "";
  const digits = Math.abs(amount).toLocaleString("en-US", {
    minimumFractionDigits: c.decimals,
    maximumFractionDigits: c.decimals,
  });
  return c.symbolAfter ? `${sign}${digits}${sym}` : `${sign}${sym}${digits}`;
}
