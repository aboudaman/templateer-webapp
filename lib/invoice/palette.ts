/**
 * Invoice look: two styles (Clean, Formal) in any brand colour. Shared by the
 * form, the Excel file and the PDF so all three agree.
 *   clean  — light and airy: coloured title, thin rules, no fills
 *   formal — title band in the brand colour, boxed sections, striped rows
 */
export type InvoiceStyle = "clean" | "formal";

export interface InvoiceDesign {
  style: "Clean" | "Formal";
  accentColor: string; // "#RRGGBB"
}

export const DEFAULT_ACCENT: Record<InvoiceStyle, string> = {
  clean: "#2F6FDE",
  formal: "#1B2F52",
};

export const DEFAULT_DESIGN: InvoiceDesign = { style: "Clean", accentColor: DEFAULT_ACCENT.clean };

export const ACCENT_PRESETS: Array<{ name: string; hex: string }> = [
  { name: "Blue", hex: "#2F6FDE" },
  { name: "Navy", hex: "#1B2F52" },
  { name: "Teal", hex: "#0E7490" },
  { name: "Emerald", hex: "#0F9F78" },
  { name: "Plum", hex: "#A21F6F" },
  { name: "Crimson", hex: "#B42318" },
  { name: "Slate", hex: "#334155" },
];

const HEX = /^#?([0-9a-f]{6})$/i;

export function styleOf(design: unknown): InvoiceStyle {
  const s = design && typeof design === "object" ? (design as Record<string, unknown>).style : "";
  return typeof s === "string" && /formal/i.test(s) ? "formal" : "clean";
}

/** The brand colour as six hex digits (no #), falling back to the style's default. */
export function accentOf(design: unknown): string {
  const raw = design && typeof design === "object" ? (design as Record<string, unknown>).accentColor : "";
  const m = typeof raw === "string" ? HEX.exec(raw.trim()) : null;
  return (m ? m[1] : DEFAULT_ACCENT[styleOf(design)].slice(1)).toUpperCase();
}

export interface Palette {
  style: InvoiceStyle;
  accent: string; // all values are six hex digits, no #
  onAccent: string; // text colour readable on the accent
  tint: string;
  band: string;
  rule: string;
  ink: string;
  soft: string;
}

function mix(hex: string, withHex: string, amount: number): string {
  const ch = (h: string, i: number) => parseInt(h.slice(i, i + 2), 16);
  const out = [0, 2, 4].map((i) => Math.round(ch(hex, i) * (1 - amount) + ch(withHex, i) * amount));
  return out.map((n) => n.toString(16).padStart(2, "0")).join("").toUpperCase();
}

function luminance(hex: string): number {
  const lin = (i: number) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * lin(0) + 0.7152 * lin(2) + 0.0722 * lin(4);
}

export function buildPalette(design: unknown): Palette {
  const style = styleOf(design);
  const accent = accentOf(design);
  const ink = "1B2433";
  return {
    style,
    accent,
    onAccent: luminance(accent) > 0.45 ? ink : "FFFFFF",
    tint: mix(accent, "FFFFFF", 0.9),
    band: style === "formal" ? "F4F6F9" : "FFFFFF",
    rule: style === "formal" ? "B9C2D0" : "D5DBE5",
    ink,
    soft: "6B7586",
  };
}
