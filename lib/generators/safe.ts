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
