/**
 * Colours a person can choose. The defaults follow common project-reporting practice:
 * a navy accent for headings and table headers, and the familiar green, amber and red
 * (RAG) for status. The PMBOK Guide doesn't prescribe exact colours; RAG is the convention.
 */
export interface PmTheme {
  accent: string; // headings and table headers
  chart: string; // progress bars and the Gantt chart
  good: string; // on track, done, low risk
  warn: string; // watch, medium risk
  bad: string; // late, over budget, high risk
}

export const DEFAULT_THEME: PmTheme = {
  accent: "#1F3A5F",
  chart: "#2F6FDE",
  good: "#2E9E5B",
  warn: "#F2A900",
  bad: "#D64545",
};

/** Status colours that stay distinguishable for people with red-green colour blindness (Okabe-Ito). */
export const COLOUR_BLIND_STATUS = { good: "#0072B2", warn: "#F0E442", bad: "#D55E00" } as const;

const HEX = /^#[0-9a-f]{6}$/i;

export function sanitizeTheme(raw: unknown): PmTheme {
  const r = (raw && typeof raw === "object" ? raw : {}) as Partial<Record<keyof PmTheme, unknown>>;
  const pick = (k: keyof PmTheme) => (typeof r[k] === "string" && HEX.test(r[k] as string) ? (r[k] as string).toUpperCase() : DEFAULT_THEME[k]);
  return { accent: pick("accent"), chart: pick("chart"), good: pick("good"), warn: pick("warn"), bad: pick("bad") };
}

function rgb(hex: string): [number, number, number] {
  return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number];
}
const toHex = (c: number[]) => "#" + c.map((x) => Math.round(Math.max(0, Math.min(255, x))).toString(16).padStart(2, "0")).join("").toUpperCase();

/** Moves a colour toward white (amount 0 to 1). */
export function lighten(hex: string, amount: number): string {
  return toHex(rgb(hex).map((c) => c + (255 - c) * amount));
}
/** Moves a colour toward black (amount 0 to 1). */
export function darken(hex: string, amount: number): string {
  return toHex(rgb(hex).map((c) => c * (1 - amount)));
}

/** Soft background and readable text colour for a status cell. */
export function statusColours(hex: string): { bg: string; fg: string } {
  return { bg: lighten(hex, 0.78), fg: darken(hex, 0.55) };
}

export const withoutHash = (hex: string) => hex.replace("#", "");
