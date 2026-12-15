/** Which resume sections mention a keyword. Matches the start of words, so "report" finds "reporting". */
const str = (v: unknown): string => (typeof v === "string" ? v : "");
const lines = (v: unknown): string[] => (Array.isArray(v) ? v.map(str) : []);

export function termRegex(terms: string[]): RegExp | null {
  const parts = terms
    .map((t) => t.trim())
    .filter(Boolean)
    .map((t) => (/^[\p{L}]{6,}$/u.test(t) ? t.replace(/(ing|ed|es|s)$/i, "") : t)) // match report, reports, reporting
    .sort((a, b) => b.length - a.length)
    .map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  if (parts.length === 0) return null;
  return new RegExp(`(?<![\\p{L}\\p{N}])(?:${parts.join("|")})[\\p{L}]*`, "giu");
}

export function sectionsFor(data: Record<string, unknown>, term: string): string[] {
  const re = termRegex([term]);
  if (!re) return [];
  const has = (text: string) => {
    re.lastIndex = 0;
    return re.test(text);
  };
  const out: string[] = [];
  if (has(str(data.summary))) out.push("Summary");
  const jobs = Array.isArray(data.experience) ? (data.experience as Record<string, unknown>[]) : [];
  if (jobs.some((j) => has([str(j?.title), ...lines(j?.bullets)].join(" ")))) out.push("Experience");
  if (has(lines(data.skills).join(" "))) out.push("Skills");
  if (has(lines(data.certifications).join(" "))) out.push("Certifications");
  return out;
}
