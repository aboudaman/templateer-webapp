/**
 * Compares what a job description asks for with what the resume says.
 * It picks the duties and requirements out of the posting, then checks how many of
 * each one's key words appear in the resume. It is a plain word check, so it is fast
 * and free, and it is a guide rather than a verdict.
 */
export interface Requirement {
  text: string;
  status: "aligned" | "partial" | "gap";
  coverage: number; // 0..1
  missingWords: string[];
  where: string[]; // resume sections that mention it
  terms: string[]; // the words checked, as written in the posting
}

const STOP = new Set(
  "with that this have will your from they their about into over such also able must should would could including within across through ability strong good great work working team teams role roles experience years year using used use make making help helping provide ensure ensuring support supporting other more than when where which what while being been are and the for you our who has had its not but can any all per etc well new".split(" ")
);

const str = (v: unknown): string => (typeof v === "string" ? v : "");
const arr = (v: unknown): string[] => (Array.isArray(v) ? v.map(str) : []);

const stem = (w: string) => w.toLowerCase().replace(/(ing|ed|es|s)$/, "");
function words(text: string): string[] {
  return (text.toLowerCase().match(/[\p{L}][\p{L}\p{N}+#.-]{2,}/gu) ?? [])
    .map((w) => w.replace(/[.-]+$/, ""))
    .filter((w) => w.length >= 4 && !STOP.has(w));
}

export interface JobRequirement {
  text: string;
  terms: string[]; // the words that show a resume covers it
}

const CONTEXT =
  /\b(located|based) (in|at|within)\b|duty station|closing date|deadline|apply (now|by|online|here)|equal opportunit|we offer|salary|benefits|about (us|the (company|organi[sz]ation|team))|our (mission|values|vision)|is a (leading|global|non-profit)|was founded|join (us|our)|reporting line|reports? (directly )?to\b|contract (type|length)|\bgrade\b|remote|hybrid|on-?site/i;
const SECTION_GOOD = /responsib|dut(y|ies)|requir|qualif|skills|experience|what you|you will|key (tasks|results)|competenc|your role|the role|tasks|expected|education/i;
const SECTION_BAD = /about|who we are|overview|background|benefits|we offer|why join|how to apply|apply|equal|salary|location|context|organi[sz]ation/i;
const SIGNAL = /\b(experience|knowledge|ability|proficien\w*|degree|years?|skills?|expertise|understanding|familiar\w*|demonstrated|strong|fluent|certif\w*|background in)\b/i;
const VERBS = new Set(
  "build manage lead develop design implement coordinate deliver maintain support analy[sz]e prepare ensure monitor provide create plan oversee conduct drive contribute collaborate report write review establish identify execute administer advise assess automate configure deploy document evaluate facilitate improve integrate optimi[sz]e organi[sz]e produce propose research resolve test train update work liaise ensure undertake perform lead define translate communicate present maintain".split(" ")
);
const startsWithVerb = (t: string) => {
  const first = t.toLowerCase().match(/^[a-z]+/)?.[0] ?? "";
  return [...VERBS].some((v) => new RegExp(`^${v}(s|es|ing|d)?$`).test(first));
};

/** A plain-text fallback for pulling duties and requirements out of a posting. The AI version is better. */
export function extractRequirements(jd: string, limit = 8): JobRequirement[] {
  const lines = jd.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const bullet = /^([-*•·▪●◦]|\d+[.)])\s+/;
  type Item = { text: string; good: boolean };
  const items: Item[] = [];
  let sectionGood = false;
  let sectionBad = false;
  for (const line of lines) {
    const isHeading = !bullet.test(line) && line.length < 70 && (/[:：]$/.test(line) || (!/[.;]$/.test(line) && line.split(" ").length <= 6));
    if (isHeading) {
      sectionBad = SECTION_BAD.test(line) && !SECTION_GOOD.test(line);
      sectionGood = SECTION_GOOD.test(line);
      continue;
    }
    const parts = bullet.test(line) ? [line.replace(bullet, "")] : line.split(/(?<=[.;!?])\s+/);
    for (const part of parts) items.push({ text: part.trim().replace(/[.;]+$/, ""), good: sectionGood && !sectionBad });
    if (sectionBad) items.splice(items.length - parts.length, parts.length);
  }
  const keep = (i: Item) => {
    const t = i.text;
    if (t.length < 25 || t.length > 220 || t.endsWith(":")) return false;
    if (CONTEXT.test(t)) return false;
    return i.good || startsWithVerb(t) || SIGNAL.test(t);
  };
  const candidates = items.filter(keep);
  const preferred = candidates.some((c) => c.good) ? candidates.filter((c) => c.good) : candidates;
  const seen = new Set<string>();
  const out: JobRequirement[] = [];
  for (const c of preferred) {
    const key = c.text.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ text: c.text, terms: [...new Set(words(c.text))] });
    if (out.length >= limit) break;
  }
  return out;
}

function sections(data: Record<string, unknown>): Record<string, string> {
  const jobs = Array.isArray(data.experience) ? (data.experience as Record<string, unknown>[]) : [];
  return {
    Summary: str(data.summary),
    Experience: jobs.map((j) => [str(j?.title), ...arr(j?.bullets)].join(" ")).join(" "),
    Skills: arr(data.skills).join(" "),
    Certifications: arr(data.certifications).join(" "),
  };
}

export function alignItems(items: JobRequirement[], data: Record<string, unknown>): Requirement[] {
  const secs = sections(data);
  const secStems = Object.fromEntries(Object.entries(secs).map(([k, v]) => [k, new Set(words(v).map(stem))]));
  const all = new Set(Object.values(secStems).flatMap((set) => [...set]));
  return items.map(({ text, terms }) => {
    const originals = new Map<string, string>();
    for (const w of terms.flatMap((t) => words(t))) if (!originals.has(stem(w))) originals.set(stem(w), w);
    const ws = [...originals.keys()];
    const hit = ws.filter((w) => all.has(w));
    const coverage = ws.length ? hit.length / ws.length : 0;
    const where = Object.entries(secStems)
      .filter(([, set]) => ws.some((w) => set.has(w)))
      .map(([k]) => k);
    return {
      text,
      coverage,
      status: coverage >= 0.5 ? "aligned" : coverage >= 0.25 ? "partial" : "gap",
      missingWords: ws.filter((w) => !all.has(w)).map((w) => originals.get(w) ?? w).slice(0, 5),
      where,
      terms: [...originals.values()],
    } as Requirement;
  });
}

export function alignRequirements(jd: string, data: Record<string, unknown>): Requirement[] {
  return alignItems(extractRequirements(jd), data);
}

export function resumeToText(data: Record<string, unknown>): string {
  const c = (data.contact ?? {}) as Record<string, unknown>;
  const jobs = Array.isArray(data.experience) ? (data.experience as Record<string, unknown>[]) : [];
  const edu = Array.isArray(data.education) ? (data.education as Record<string, unknown>[]) : [];
  const lines = [
    [str(c.fullName), str(c.email), str(c.phone), str(c.location), str(c.linkedin), str(c.website)].filter(Boolean).join(" | "),
    str(data.summary) && `SUMMARY\n${str(data.summary)}`,
    jobs.length &&
      "EXPERIENCE\n" +
        jobs
          .map((j) => `${str(j.title)}, ${str(j.company)}${str(j.location) ? `, ${str(j.location)}` : ""} (${str(j.startDate)} to ${str(j.endDate)})\n${arr(j.bullets).map((b) => `- ${b}`).join("\n")}`)
          .join("\n\n"),
    edu.length && "EDUCATION\n" + edu.map((e) => `${str(e.degree)}, ${str(e.school)} (${str(e.graduationDate)})`).join("\n"),
    arr(data.skills).length && `SKILLS\n${arr(data.skills).join(", ")}`,
    arr(data.certifications).length && `CERTIFICATIONS\n${arr(data.certifications).join("; ")}`,
  ];
  return lines.filter(Boolean).join("\n\n");
}

/** The resume lines that mention a requirement's words, so the person can read the match for themselves. */
export function evidenceFor(data: Record<string, unknown>, terms: string[], limit = 4): { section: string; text: string }[] {
  const stems = new Set(terms.map((t) => stem(t.toLowerCase())));
  const hit = (text: string) => words(text).some((w) => stems.has(stem(w)));
  const out: { section: string; text: string }[] = [];
  const push = (section: string, text: string) => {
    if (text.trim() && hit(text) && out.length < limit) out.push({ section, text: text.trim() });
  };
  push("Summary", str(data.summary));
  const jobs = Array.isArray(data.experience) ? (data.experience as Record<string, unknown>[]) : [];
  for (const j of jobs) {
    const label = [str(j?.title), str(j?.company)].filter(Boolean).join(" at ");
    for (const b of arr(j?.bullets)) push(label || "Experience", b);
  }
  push("Skills", arr(data.skills).join(", "));
  push("Certifications", arr(data.certifications).join("; "));
  return out;
}
