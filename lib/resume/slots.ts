/**
 * Suggested bullets can hold statistic slots. Each slot is one number or short value with its own input.
 * A slot brings its own surrounding words, so a bullet reads correctly whether the slot is filled or not:
 *   template: "Built SQL dashboards for senior managers{{time}}."
 *   slot:     { key: "time", fill: ", cutting reporting time by {{v}}", fallback: "" }
 */
export interface Slot {
  key: string;
  label: string; // the question for this one statistic
  hint?: string; // an example answer, number only
  unit?: string; // what the number counts, shown beside the input (for example "countries")
  fill: string; // text used when the slot has a value; contains {{v}}
  fallback: string; // text used when it is empty; may be ""
}

/** Strips a unit the person typed after the number, so "40 countries" does not become "40 countries countries". */
export function cleanValue(v: string, unit?: string): string {
  let out = v.trim();
  if (unit) {
    const u = unit.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/s$/i, "");
    if (u) out = out.replace(new RegExp(`\\s*\\b${u}(s|es)?\\b\\.?$`, "i"), "").trim();
  }
  return out;
}

export function composeSlots(template: string, slots: Slot[], values: Record<string, string>): string {
  let out = template;
  for (const s of slots) {
    const v = cleanValue(values[s.key] ?? "", s.unit);
    const piece = v ? s.fill.replace("{{v}}", v) : s.fallback;
    out = out.split(`{{${s.key}}}`).join(piece);
  }
  return out.replace(/\s+([,.;])/g, "$1").replace(/\s{2,}/g, " ").trim();
}

/** Keeps only well-formed slots whose key appears in the template. */
export function validSlots(raw: unknown, template: string): Slot[] {
  if (!Array.isArray(raw)) return [];
  const str = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");
  const seen = new Set<string>();
  const out: Slot[] = [];
  for (const r of raw as Record<string, unknown>[]) {
    const key = str(r?.key, 30).trim();
    const fill = str(r?.fill, 160);
    if (!/^[a-z][a-z0-9_]*$/i.test(key) || seen.has(key) || !template.includes(`{{${key}}}`) || !fill.includes("{{v}}")) continue;
    seen.add(key);
    out.push({ key, label: str(r.label, 200).trim() || "Which number fits?", hint: str(r.hint, 40).trim() || undefined, unit: str(r.unit, 30).trim() || undefined, fill, fallback: str(r.fallback, 160) });
    if (out.length === 4) break;
  }
  return out;
}

/** True when every {{token}} left in the template has a slot, so nothing stray reaches the resume. */
export function templateIsComplete(template: string, slots: Slot[]): boolean {
  const left = template.replace(/\{\{([a-z0-9_]+)\}\}/gi, (m, k) => (slots.some((s) => s.key === k) ? "" : m));
  return !/\{\{|\}\}/.test(left);
}
