/**
 * LLM output doesn't always match the schema exactly — a field can come back
 * missing, null, or as a single string instead of an array (especially with
 * sparse prompts that give the model little to work with). Every generator
 * loops over array fields, so a bad value there throws mid-render instead of
 * degrading gracefully. This normalizes any array field before it's used.
 */
export function toArray<T>(value: T[] | T | null | undefined): T[] {
  if (Array.isArray(value)) return value;
  if (value === null || value === undefined || value === ("" as unknown)) return [];
  return [value];
}

/** Same idea for plain string fields the model might omit entirely. */
export function toText(value: string | null | undefined): string {
  return typeof value === "string" ? value : "";
}

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** A date field: "2026-09-03" becomes "September 3, 2026". Text such as "Sept 3" or "Q4" is kept as written. */
export function toDateText(value: string | null | undefined): string {
  const t = toText(value).trim();
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(t);
  if (!m || !MONTHS[Number(m[2]) - 1]) return t;
  return `${MONTHS[Number(m[2]) - 1]} ${Number(m[3])}, ${m[1]}`;
}
