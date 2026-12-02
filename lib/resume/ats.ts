/**
 * ATS score — a transparent, rule-based estimate (no AI call, so it costs
 * nothing to run). It checks the things applicant tracking systems and
 * recruiters actually depend on: parsable structure, complete contact info,
 * strong quantified bullets, keyword coverage against the target role or a
 * pasted job description, sensible length, and consistent dates.
 *
 * It is an estimate, not a guarantee: every real ATS scores differently.
 */

import { allKeywords, keywordsForSelection, RoleSelection } from "./categories";

export interface AtsCheck {
  id: string;
  label: string;
  score: number;
  max: number;
  status: "good" | "warn" | "bad";
  tip: string;
}

export interface AtsKeywords {
  basis: "job-description" | "role" | "none";
  matched: string[];
  missing: string[];
  coverage: number; // 0..1
}

export interface AtsResult {
  overall: number; // 0..100
  label: "Strong" | "Good" | "Needs work" | "Weak";
  issueCount: number;
  checks: AtsCheck[];
  keywords: AtsKeywords;
}

type Item = Record<string, unknown>;

export interface AtsInput {
  data: Item;
  templateId?: string;
  role?: RoleSelection | null;
  jobDescription?: string;
}

// ---------- text helpers ----------

const STOPWORDS = new Set(
  (
    "a,about,above,after,again,all,also,am,an,and,any,are,as,at,be,because,been,before,being,below,between,both,but,by," +
    "can,could,did,do,does,doing,down,during,each,few,for,from,further,had,has,have,having,he,her,here,hers,him,his,how," +
    "i,if,in,into,is,it,its,just,me,more,most,my,no,nor,not,of,off,on,once,only,or,other,our,ours,out,over,own,same,she," +
    "should,so,some,such,than,that,the,their,theirs,them,then,there,these,they,this,those,through,to,too,under,until,up," +
    "very,was,we,were,what,when,where,which,while,who,whom,why,will,with,would,you,your,yours"
  ).split(",")
);

// Words that fill job postings but say nothing about skills.
const GENERIC_JD_WORDS = new Set(
  (
    "ability,able,about,applicant,applicants,apply,applying,benefits,candidate,candidates,career,company,competitive," +
    "culture,day,degree,description,duties,employer,employment,environment,equal,etc,excellent,experience,experienced," +
    "familiarity,full,good,great,help,including,include,job,join,knowledge,looking,must,need,needed,new,offer,one," +
    "opportunity,part,people,plus,position,preferred,proven,qualifications,required,requirements,responsibilities," +
    "responsible,role,salary,seeking,skills,strong,successful,team,time,understanding,use,using,want,well,work,working," +
    "hiring,hire,hires,year,years,world,across,within,ensure,provide,support,related,relevant,various,high,level,based,like,make,etc"
  ).split(",")
);

function tokenize(text: string): string[] {
  return (text.toLowerCase().match(/[a-z0-9][a-z0-9+#.\-/]*[a-z0-9+#]|[a-z0-9]/g) ?? []).map((t) =>
    t.replace(/^[.\-/]+|[.\-/]+$/g, "")
  );
}

function stem(word: string): string {
  let w = word;
  if (w.length > 5 && w.endsWith("ing")) w = w.slice(0, -3);
  else if (w.length > 4 && w.endsWith("ies")) w = w.slice(0, -3) + "y";
  else if (w.length > 4 && w.endsWith("ed")) w = w.slice(0, -2);
  else if (w.length > 4 && w.endsWith("es")) w = w.slice(0, -2);
  else if (w.length > 3 && w.endsWith("s")) w = w.slice(0, -1);
  return w;
}

function stemmedPhrase(text: string): string {
  return tokenize(text).map(stem).join(" ");
}

function containsPhrase(haystackStemmed: string, phrase: string): boolean {
  const p = stemmedPhrase(phrase);
  if (!p) return false;
  return ` ${haystackStemmed} `.includes(` ${p} `);
}

function str(v: unknown): string {
  return typeof v === "string" ? v.trim() : "";
}

function strArray(v: unknown): string[] {
  return Array.isArray(v) ? v.map(str).filter(Boolean) : [];
}

function items(v: unknown): Item[] {
  return Array.isArray(v) ? v.filter((x): x is Item => typeof x === "object" && x !== null) : [];
}

function resumeText(data: Item): string {
  const parts: string[] = [str(data?.summary)];
  for (const job of items(data?.experience)) {
    parts.push(str(job.title), str(job.company), ...strArray(job.bullets));
  }
  for (const ed of items(data?.education)) {
    parts.push(str(ed.degree), str(ed.school));
  }
  parts.push(...strArray(data?.skills), ...strArray(data?.certifications));
  return parts.filter(Boolean).join("\n");
}

const ACTION_VERBS = new Set(
  (
    "achieved,administered,analyzed,architected,assembled,assessed,audited,authored,automated,balanced,boosted,budgeted," +
    "built,calculated,captured,chaired,coached,collaborated,communicated,compiled,completed,conceived,conducted," +
    "configured,consolidated,constructed,consulted,coordinated,created,cut,decreased,delivered,deployed,designed," +
    "developed,devised,diagnosed,directed,documented,doubled,drafted,drove,earned,edited,educated,eliminated,enabled," +
    "engineered,enhanced,established,evaluated,executed,expanded,expedited,facilitated,forecasted,formulated,founded," +
    "generated,guided,handled,headed,hired,identified,implemented,improved,increased,initiated,inspected,installed," +
    "instructed,integrated,introduced,investigated,launched,led,leveraged,maintained,managed,mapped,mentored,migrated," +
    "modeled,monitored,negotiated,onboarded,operated,optimized,orchestrated,organized,oversaw,partnered,performed," +
    "pioneered,planned,prepared,presented,prioritized,processed,procured,produced,programmed,promoted,proposed,provided," +
    "published,raised,rebuilt,recruited,redesigned,reduced,refactored,reengineered,rendered,reorganized,repaired," +
    "replaced,reported,researched,resolved,restructured,revamped,reviewed,saved,scheduled,secured,served,shaped,shipped," +
    "simplified,sold,solved,sourced,spearheaded,standardized,streamlined,strengthened,supervised,supported,surpassed," +
    "taught,tested,trained,transformed,translated,troubleshot,unified,upgraded,validated,verified,wrote,administered," +
    "advised,advocated,answered,applied,arranged,booked,cared,cleaned,counseled,delivered,dispatched,distributed," +
    "entered,filed,greeted,helped,interviewed,kept,loaded,logged,measured,mediated,nursed,packed,screened,staffed"
  ).split(",")
);

function startsWithActionVerb(bullet: string): boolean {
  const first = tokenize(bullet.replace(/^[\s•\-*–—]+/, ""))[0];
  if (!first) return false;
  return ACTION_VERBS.has(first) || ACTION_VERBS.has(first.replace(/s$/, "")) || ACTION_VERBS.has(first + "ed");
}

function hasNumber(bullet: string): boolean {
  return /\d|%|\$|€|£/.test(bullet);
}

function wordCount(text: string): number {
  return (text.match(/\S+/g) ?? []).length;
}

function status(score: number, max: number): "good" | "warn" | "bad" {
  const r = max === 0 ? 1 : score / max;
  return r >= 0.8 ? "good" : r >= 0.5 ? "warn" : "bad";
}

function check(id: string, label: string, score: number, max: number, goodTip: string, fixTip: string): AtsCheck {
  const s = Math.round(Math.max(0, Math.min(max, score)) * 10) / 10;
  const st = status(s, max);
  return { id, label, score: s, max, status: st, tip: st === "good" ? goodTip : fixTip };
}

// ---------- keyword extraction from a job description ----------

const LEXICON = (() => {
  const map = new Map<string, string>();
  for (const k of allKeywords()) map.set(stemmedPhrase(k), k);
  return map;
})();

export function extractJobKeywords(jd: string, limit = 24): string[] {
  const tokens = tokenize(jd);
  const unigram = new Map<string, { word: string; count: number }>();
  const bigram = new Map<string, { phrase: string; count: number }>();

  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    if (t.length < 2 || STOPWORDS.has(t) || GENERIC_JD_WORDS.has(t) || /^\d+$/.test(t)) continue;
    const s = stem(t);
    const u = unigram.get(s) ?? { word: t, count: 0 };
    u.count++;
    unigram.set(s, u);

    const next = tokens[i + 1];
    if (next && next.length > 1 && !STOPWORDS.has(next) && !GENERIC_JD_WORDS.has(next) && !/^\d+$/.test(next)) {
      const key = `${s} ${stem(next)}`;
      const b = bigram.get(key) ?? { phrase: `${t} ${next}`, count: 0 };
      b.count++;
      bigram.set(key, b);
    }
  }

  const scored: Array<{ text: string; stem: string; score: number }> = [];

  // Known skills/keywords found in the posting (even once) are strong signals.
  for (const [stemmed, original] of LEXICON) {
    if (containsPhrase(stemmedPhrase(jd), original)) {
      const count = stemmedPhrase(jd).split(stemmed).length - 1;
      scored.push({ text: original, stem: stemmed, score: 6 + count });
    }
  }
  for (const [key, b] of bigram) {
    if (b.count >= 2) scored.push({ text: b.phrase, stem: key, score: 2 + b.count * 1.5 });
  }
  for (const [s, u] of unigram) {
    if (u.count >= 2 && u.word.length > 3) scored.push({ text: u.word, stem: s, score: u.count });
  }

  scored.sort((a, b) => b.score - a.score);

  const picked: Array<{ text: string; stem: string }> = [];
  for (const c of scored) {
    // Skip anything already covered by a longer picked phrase (and vice versa).
    const covered = picked.some(
      (p) => ` ${p.stem} `.includes(` ${c.stem} `) || ` ${c.stem} `.includes(` ${p.stem} `)
    );
    if (covered) continue;
    picked.push(c);
    if (picked.length >= limit) break;
  }
  return picked.map((p) => titleCaseKeyword(p.text));
}

function titleCaseKeyword(s: string): string {
  // Keep acronyms / tech spellings (SQL, C++, Node.js) as typed; capitalise plain words.
  return s
    .split(" ")
    .map((w) => (/[A-Z0-9+#.]/.test(w) && w === w.toUpperCase() ? w : w.charAt(0).toUpperCase() + w.slice(1)))
    .join(" ");
}

// ---------- the score ----------

const DATE_STYLES: Array<[string, RegExp]> = [
  ["month-name", /^(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+\d{4}$/i],
  ["numeric", /^\d{1,2}\/\d{4}$|^\d{4}-\d{2}$/],
  ["year", /^\d{4}$/],
];

function dateStyle(value: string): string | null {
  const v = value.trim();
  if (!v || /^(present|current|now|ongoing)$/i.test(v)) return "open";
  for (const [name, re] of DATE_STYLES) if (re.test(v)) return name;
  return null;
}

export function scoreResume(input: AtsInput): AtsResult {
  const { data, templateId, role } = input;
  const jd = (input.jobDescription ?? "").trim();
  const text = resumeText(data);
  const stemmedText = stemmedPhrase(text);

  const contact = (typeof data?.contact === "object" && data.contact !== null ? data.contact : {}) as Item;
  const experience = items(data?.experience).filter((j) => str(j.title) || str(j.company));
  const education = items(data?.education).filter((e) => str(e.degree) || str(e.school));
  const skills = strArray(data?.skills);
  const summary = str(data?.summary);
  const bullets = experience.flatMap((j) => strArray(j.bullets));

  const checks: AtsCheck[] = [];

  // 1. Contact info (10)
  {
    let s = 0;
    if (str(contact.fullName)) s += 2.5;
    if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(str(contact.email))) s += 2.5;
    if (str(contact.phone)) s += 2.5;
    if (str(contact.location)) s += 2.5;
    checks.push(
      check("contact", "Contact details", s, 10,
        "Name, email, phone and location are all present.",
        "Add a valid email, a phone number and your city — recruiters and ATS tools look for all four.")
    );
  }

  // 2. Sections (15)
  {
    let s = 0;
    if (summary) s += 3;
    if (experience.length) s += 6;
    if (education.length) s += 3;
    if (skills.length) s += 3;
    const missing = [!summary && "summary", !experience.length && "experience", !education.length && "education", !skills.length && "skills"].filter(Boolean);
    checks.push(
      check("sections", "Standard sections", s, 15,
        "All the sections an ATS expects are present.",
        `Add the missing section${missing.length > 1 ? "s" : ""}: ${missing.join(", ")}.`)
    );
  }

  // 3. Bullet quality — action verbs (8), numbers (9), count per role (8) → 25
  {
    const total = bullets.length;
    const verbRatio = total ? bullets.filter(startsWithActionVerb).length / total : 0;
    const numRatio = total ? bullets.filter(hasNumber).length / total : 0;
    const perRole = experience.length ? bullets.length / experience.length : 0;

    checks.push(
      check("verbs", "Action verbs", Math.min(verbRatio / 0.8, 1) * 8, 8,
        "Most bullets open with a strong action verb.",
        "Start each bullet with a verb such as Led, Built, Reduced or Managed rather than “Responsible for…”.")
    );
    checks.push(
      check("numbers", "Measurable results", Math.min(numRatio / 0.4, 1) * 9, 9,
        "Plenty of bullets include numbers, percentages or amounts.",
        "Add figures where you can — team size, percentages, volumes, money saved or time cut. Aim for about 4 in 10 bullets.")
    );
    const countScore = !experience.length ? 0 : perRole >= 3 && perRole <= 6 ? 8 : perRole >= 2 ? 5.5 : perRole >= 1 ? 3 : 0;
    checks.push(
      check("bullets", "Bullets per role", countScore, 8,
        "Each role has a healthy 3–6 bullets.",
        perRole > 6
          ? "Trim older roles to 3–6 bullets so the strongest achievements stand out."
          : "Give each role at least 3 bullets describing what you did and what it achieved.")
    );
  }

  // 4. Keywords (30)
  let keywords: AtsKeywords;
  {
    let pool: string[] = [];
    let basis: AtsKeywords["basis"] = "none";
    if (jd.length >= 80) {
      pool = extractJobKeywords(jd);
      basis = pool.length ? "job-description" : "none";
    }
    if (basis === "none") {
      pool = keywordsForSelection(role);
      if (pool.length) basis = "role";
    }

    if (basis === "none") {
      const s = Math.min(skills.length / 10, 1) * 18;
      keywords = { basis, matched: [], missing: [], coverage: 0 };
      checks.push(
        check("keywords", "Keyword match", s, 30,
          "Good range of skills listed.",
          "Pick a target role, or add a job description, to see which keywords you’re missing.")
      );
      checks[checks.length - 1].status = "warn";
    } else {
      const matched = pool.filter((k) => containsPhrase(stemmedText, k));
      const missing = pool.filter((k) => !containsPhrase(stemmedText, k));
      const coverage = matched.length / pool.length;
      const target = basis === "job-description" ? 0.6 : 0.5; // covering this share earns full marks
      keywords = { basis, matched, missing: missing.slice(0, 14), coverage };
      checks.push(
        check("keywords", basis === "job-description" ? "Job description match" : "Role keyword match",
          Math.min(coverage / target, 1) * 30, 30,
          basis === "job-description"
            ? "Your resume covers the key terms in this job description."
            : "Your resume covers the typical keywords for this role.",
          basis === "job-description"
            ? "Work the missing terms into your skills and bullets — only the ones that are true for you."
            : "Add the missing keywords that genuinely apply to you in your skills and experience bullets.")
      );
    }
  }

  // 5. Length & readability (10)
  {
    const words = wordCount(text);
    const avgBullet = bullets.length ? bullets.reduce((n, b) => n + wordCount(b), 0) / bullets.length : 0;
    const summaryWords = wordCount(summary);
    let s = 0;
    s += words >= 300 && words <= 800 ? 5 : words >= 200 && words <= 1000 ? 3 : words >= 100 ? 1.5 : 0;
    s += avgBullet >= 8 && avgBullet <= 28 ? 3 : avgBullet >= 5 && avgBullet <= 35 ? 1.5 : 0;
    s += summaryWords >= 25 && summaryWords <= 80 ? 2 : summaryWords > 0 ? 1 : 0;
    checks.push(
      check("length", "Length & readability", s, 10,
        "Length and bullet size are in the ideal range.",
        words < 300
          ? "Your resume is quite short — add detail on responsibilities and results."
          : words > 800
          ? "Your resume is long — tighten wording and cut the oldest or least relevant details."
          : "Aim for 8–28 words per bullet and a 2–3 sentence summary.")
    );
  }

  // 6. Formatting safety (10)
  {
    let s = 0;
    s += templateIdIsAts(templateId) ? 5 : 3.5;
    const styles = new Set<string>();
    let unparsable = 0;
    for (const j of experience) {
      for (const d of [str(j.startDate), str(j.endDate)]) {
        if (!d) continue;
        const st = dateStyle(d);
        if (st === null) unparsable++;
        else if (st !== "open") styles.add(st);
      }
    }
    const missingDates = experience.filter((j) => !str(j.startDate)).length;
    if (!experience.length) s += 1.5;
    else if (!unparsable && styles.size <= 1 && !missingDates) s += 5;
    else if (styles.size <= 1 && missingDates === 0) s += 3;
    else s += 1.5;
    checks.push(
      check("format", "Formatting & dates", s, 10,
        "Clean single-column layout with consistent dates.",
        !templateIdIsAts(templateId)
          ? "The Modern layout looks great to people but a few older ATS tools read it less reliably — use the ATS-friendly version when applying through a portal. Also keep dates in one format (e.g. “Mar 2021”)."
          : "Use one date format throughout (e.g. “Mar 2021”) and give every role a start date.")
    );
  }

  const overall = Math.round(checks.reduce((n, c) => n + c.score, 0));
  const label = overall >= 85 ? "Strong" : overall >= 70 ? "Good" : overall >= 50 ? "Needs work" : "Weak";
  const issueCount = checks.filter((c) => c.status !== "good").length;

  return { overall: Math.max(0, Math.min(100, overall)), label, issueCount, checks, keywords };
}

function templateIdIsAts(templateId?: string): boolean {
  return !templateId || templateId === "resume-ats";
}
