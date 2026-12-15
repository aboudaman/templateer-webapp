"use client";

import DraftProgress from "@/app/components/DraftProgress";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AlertCircle, BookOpen, CheckCircle2, Gauge, Lock, TriangleAlert } from "lucide-react";
import { RoleSelection } from "@/lib/resume/categories";
import { sectionsFor } from "@/lib/resume/keywordMap";
import SuggestBox, { type SuggestedEdit } from "./SuggestBox";
import { alignItems, evidenceFor, extractRequirements, type JobRequirement } from "@/lib/resume/alignment";
import { termRegex } from "@/lib/resume/keywordMap";
import PreviewModal from "@/app/components/PreviewModal";
import type { AtsResult } from "@/lib/resume/ats";
import JobDescriptionField, { Plan } from "./JobDescriptionField";
import "./resume.css";

type LockedResult = { locked: true; signedIn: boolean; overall: number; label: AtsResult["label"]; issueCount: number };
type FullResult = { locked: false } & AtsResult;
type Outcome = { key: string; result?: LockedResult | FullResult; error?: string };

function tone(overall: number): "good" | "warn" | "bad" {
  return overall >= 70 ? "good" : overall >= 50 ? "warn" : "bad";
}

function ScoreRing({ score, label }: { score: number; label: string }) {
  const r = 44;
  const c = 2 * Math.PI * r;
  return (
    <div className={`ats-ring ats-${tone(score)}`} role="img" aria-label={`ATS score ${score} out of 100, ${label}`}>
      <svg viewBox="0 0 100 100" width="112" height="112">
        <circle cx="50" cy="50" r={r} className="ats-ring-track" />
        <circle
          cx="50"
          cy="50"
          r={r}
          className="ats-ring-value"
          strokeDasharray={`${(score / 100) * c} ${c}`}
          transform="rotate(-90 50 50)"
        />
      </svg>
      <div className="ats-ring-text">
        <strong>{score}</strong>
        <span>{label}</span>
      </div>
    </div>
  );
}

/**
 * ATS score for the resume currently in the form. Free users see the overall
 * number and how many things need work; the breakdown, tips, keyword match
 * and job-description matching are part of the Pro plan. `runToken`
 * lets the page trigger a check automatically (e.g. after a download).
 */
export default function AtsPanel({
  templateId,
  data,
  role,
  jobDescription,
  onJobDescriptionChange,
  plan,
  runToken,
  ready,
  showJobDescription = true,
  onAddSkill,
  onKeywords,
  onScore,
  onApplyEdit,
  editCount = 0,
  addedTerms = [],
  onRegenerate,
  regenerating = false,
  regenError = null,
}: {
  templateId: string;
  data: Record<string, unknown>;
  role: RoleSelection | null;
  jobDescription: string;
  onJobDescriptionChange: (next: string) => void;
  plan: Plan | null;
  runToken: number;
  /** False until the form has enough content to be worth scoring. */
  ready: boolean;
  /** The job description box is hidden where another part of the page already shows it. */
  showJobDescription?: boolean;
  /** Adds a missing keyword to the resume's skills. */
  onAddSkill?: (term: string) => void;
  /** Reports the matched and missing terms so the preview can highlight them. */
  onKeywords?: (k: { matched: string[]; missing: string[] } | null) => void;
  /** Reports the overall score so the page can show it beside the document. */
  onScore?: (overall: number | null) => void;
  /** Applies an AI-suggested edit to the resume. */
  onApplyEdit?: (edits: SuggestedEdit[]) => void;
  /** Edits applied since the last draft. */
  editCount?: number;
  /** Terms added to Skills since the last draft. */
  addedTerms?: string[];
  /** Redrafts the resume, working the added terms into the wording. */
  onRegenerate?: () => void;
  regenerating?: boolean;
  regenError?: string | null;
}) {
  const [clicks, setClicks] = useState(0);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const key = `${runToken}:${clicks}`;
  const [touched, setTouched] = useState<string[]>([]);
  const [compareOpen, setCompareOpen] = useState(false);
  const [changes, setChanges] = useState<{ overall: [number, number] | null; checks: Record<string, { from: number; to: number; fromStatus: string; toStatus: string; max: number }> } | null>(null);
  const shown = useRef<FullResult | null>(null);
  const [alignChanged, setAlignChanged] = useState<Record<string, [string, string]>>({});
  const prevAlign = useRef<Record<string, string>>({});
  const prevAlignPct = useRef<number | null>(null);

  // Always score what is in the form *now*, without re-running on every keystroke.
  const latest = useRef({ templateId, data, role, jobDescription });
  useEffect(() => {
    latest.current = { templateId, data, role, jobDescription };
  });

  useEffect(() => {
    if (key === "0:0") return;
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/resume/ats", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(latest.current),
        });
        const body = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(body.error || "Couldn't calculate the score.");
        if (!cancelled) {
          const before = shown.current;
          if (before && !body.locked) {
            const checks: Record<string, { from: number; to: number; fromStatus: string; toStatus: string; max: number }> = {};
            for (const c of (body as FullResult).checks) {
              const old = before.checks.find((x) => x.id === c.id);
              if (old && (Math.round(old.score) !== Math.round(c.score) || old.status !== c.status)) checks[c.id] = { from: Math.round(old.score), to: Math.round(c.score), fromStatus: old.status, toStatus: c.status, max: c.max };
            }
            const overall: [number, number] | null = before.overall !== body.overall ? [before.overall, body.overall] : null;
            setChanges(Object.keys(checks).length || overall ? { overall, checks } : null);
          }
          if (!body.locked) shown.current = body as FullResult;
          setOutcome({ key, result: body });
        }
      } catch (err) {
        if (!cancelled) setOutcome({ key, error: err instanceof Error ? err.message : "Couldn't calculate the score." });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [key]);

  useEffect(() => {
    if (!changes) return;
    const t = setTimeout(() => setChanges(null), 12000);
    return () => clearTimeout(t);
  }, [changes]);

  useEffect(() => {
    if (Object.keys(alignChanged).length === 0) return;
    const t = setTimeout(() => setAlignChanged({}), 12000);
    return () => clearTimeout(t);
  }, [alignChanged]);

  useEffect(() => {
    const r = outcome?.result;
    onScore?.(r ? r.overall : null);
    onKeywords?.(r && !r.locked && r.keywords.basis !== "none" ? { matched: r.keywords.matched, missing: r.keywords.missing } : null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [outcome]);

  // The AI reads the posting for its real duties; a plain-text pass stands in until it answers or if it fails.
  const [aiReqs, setAiReqs] = useState<{ jd: string; items: JobRequirement[] } | null>(null);
  const reqFetching = useRef<string | null>(null);
  const jdTrim = jobDescription.trim();
  const unlocked = Boolean(outcome?.result && !outcome.result.locked);
  useEffect(() => {
    if (!unlocked || jdTrim.length < 40 || aiReqs?.jd === jdTrim || reqFetching.current === jdTrim) return;
    reqFetching.current = jdTrim;
    fetch("/api/resume/requirements", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ jobDescription: jdTrim }) })
      .then((r) => (r.ok ? r.json() : null))
      .then((b) => {
        if (b && Array.isArray(b.items) && b.items.length) setAiReqs({ jd: jdTrim, items: b.items });
      })
      .catch(() => {})
      .finally(() => {
        if (reqFetching.current === jdTrim) reqFetching.current = null;
      });
  }, [unlocked, jdTrim, aiReqs?.jd]);
  const alignment = jdTrim ? alignItems(aiReqs?.jd === jdTrim ? aiReqs.items : extractRequirements(jdTrim), data) : [];
  const hasUpdates = editCount > 0 || addedTerms.length > 0;
  const alignKey = alignment.map((a) => `${a.text}=${a.status}`).join("|");
  useEffect(() => {
    const now = Object.fromEntries(alignment.map((a) => [a.text, a.status]));
    const old = prevAlign.current;
    const diff: Record<string, [string, string]> = {};
    for (const [t, st] of Object.entries(now)) if (old[t] && old[t] !== st) diff[t] = [old[t], st];
    prevAlign.current = now;
    if (Object.keys(diff).length) setAlignChanged((a) => ({ ...a, ...diff }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [alignKey]);

  const skillsNow = Array.isArray(data.skills) ? (data.skills as unknown[]).map((x) => String(x).toLowerCase()) : [];
  const ran = key !== "0:0";
  const loading = ran && outcome?.key !== key;
  const current = outcome;
  const result = current?.result;

  const firstCheck = loading && !current;
  return (
    <section className={`ats-panel${loading ? " ats-updating" : ""}`} aria-live="polite">
      {firstCheck && (
        <DraftProgress
          title="Checking your resume"
          steps={[
            { label: "Reading your resume", after: 0 },
            { label: "Matching it with the job", after: 1 },
            { label: "Scoring each check", after: 3 },
          ]}
        />
      )}
      <header className="ats-head">
        <Gauge size={18} />
        <div>
          <h3>ATS score</h3>
          <p>How well this resume is likely to read in applicant tracking systems. An estimate — every system scores differently.</p>
        </div>
        <button type="button" className="ghost-button" onClick={() => setClicks((n) => n + 1)} disabled={loading || !ready}>
          {loading ? "Updating score…" : ran ? "Re-check" : "Check ATS score"}
        </button>
      </header>

      {!ready && !result && (
        <p className="field-hint" style={{ marginTop: 14 }}>
          Fill in your details or generate a draft, then check the score.
        </p>
      )}

      {current?.error && (
        <div className="error-box">
          <AlertCircle size={15} /> {current.error}
        </div>
      )}

      {result && result.locked && (
        <div className="ats-body">
          <ScoreRing score={result.overall} label={result.label} />
          <div className="ats-locked">
            <p>
              <strong>
                {result.issueCount === 0 ? "No major issues found." : `${result.issueCount} ${result.issueCount === 1 ? "area needs" : "areas need"} work.`}
              </strong>{" "}
              The breakdown, fixes and keyword match are included in the Pro plan.
            </p>
            <div className="ats-blur" aria-hidden="true">
              <span /><span /><span /><span />
            </div>
            <Link href={result.signedIn ? "/pricing" : "/sign-in"} className="submit-button ats-cta">
              <Lock size={14} /> {result.signedIn ? "Unlock the full breakdown" : "Sign in to unlock"}
            </Link>
          </div>
        </div>
      )}

      {result && !result.locked && (
        <>
          <div className="ats-body">
            <div className="ats-ring-wrap">
              <ScoreRing score={result.overall} label={result.label} />
              {changes?.overall && (
                <span className={`ats-delta ${changes.overall[1] > changes.overall[0] ? "ats-delta-up" : "ats-delta-down"}`}>
                  {changes.overall[0]} → {changes.overall[1]} ({changes.overall[1] > changes.overall[0] ? "+" : ""}{changes.overall[1] - changes.overall[0]})
                </span>
              )}
            </div>
            <ul className="ats-checks">
              {result.checks.map((c) => (
                <li key={c.id} className={`ats-check ats-${c.status}${changes?.checks[c.id] ? " ats-changed" : ""}`}>
                  <div className="ats-check-top">
                    {c.status === "good" ? <CheckCircle2 size={15} /> : <TriangleAlert size={15} />}
                    <span>{c.label}</span>
                    {changes?.checks[c.id] && (
                      <span className={`ats-delta ${changes.checks[c.id].to >= changes.checks[c.id].from ? "ats-delta-up" : "ats-delta-down"}`}>
                        {changes.checks[c.id].fromStatus !== changes.checks[c.id].toStatus && changes.checks[c.id].toStatus === "good" ? "Now good · " : ""}
                        {changes.checks[c.id].to >= changes.checks[c.id].from ? "+" : ""}{changes.checks[c.id].to - changes.checks[c.id].from}
                      </span>
                    )}
                    <span className="ats-check-score">
                      {Math.round(c.score)}/{c.max}
                    </span>
                  </div>
                  <div className="ats-bar">
                    <i style={{ width: `${(c.score / c.max) * 100}%` }} />
                  </div>
                  <p>{c.tip}</p>
                  {(c.status !== "good" || touched.includes(c.id)) && onApplyEdit && (
                    <SuggestBox
                      focus={{ type: "check", id: c.id, label: c.label, text: c.tip, extra: c.id === "keywords" ? `Missing keywords: ${result.keywords.missing.join(", ")}` : undefined }}
                      data={data}
                      jobDescription={jobDescription}
                      buttonLabel="Fix with AI"
                      onApply={(e) => {
                        onApplyEdit(e);
                        setTouched((t) => (t.includes(c.id) ? t : [...t, c.id]));
                        setClicks((n) => n + 1);
                      }}
                    />
                  )}
                </li>
              ))}
            </ul>
          </div>

          {alignment.length > 0 && (() => {
            const aligned = alignment.filter((a) => a.status === "aligned").length;
            const partial = alignment.filter((a) => a.status === "partial").length;
            const pct = Math.round(((aligned + partial * 0.5) / alignment.length) * 100);
            const tone = pct >= 70 ? "good" : pct >= 40 ? "mid" : "low";
            return (
              <div className={`ats-align ats-align-${tone}`}>
                <h3 className="ats-section-title">Job alignment: do your duties match what the job asks for?</h3>
                <div className="ats-align-summary">
                  <strong>{aligned} of {alignment.length}</strong> responsibilities clearly covered
                  {partial > 0 && <>, {partial} partly</>}
                  {Object.keys(alignChanged).length > 0 && <span className="ats-delta ats-delta-up">Updated</span>}
                  <span className="ats-align-pct">{pct}% aligned</span>
                </div>
                <div className="ats-bar ats-bar-lg"><i style={{ width: `${pct}%` }} /></div>
                <button type="button" className="ghost-button ats-compare-open" onClick={() => setCompareOpen(true)}>
                  <BookOpen size={14} /> Read the full comparison: job vs your resume
                </button>
                <PreviewModal open={compareOpen} onClose={() => setCompareOpen(false)} title="Job comparison" heading="Job vs your resume">
                  <div className="compare">
                    <p className="field-hint">Each row is something the job asks for, next to the lines on your resume that speak to it. Matching words are highlighted.</p>
                    {alignment.map((a) => {
                      const ev = evidenceFor(data, a.terms);
                      const re = termRegex(a.terms);
                      const mark = (t: string) => {
                        if (!re) return t;
                        const out: React.ReactNode[] = [];
                        let last = 0;
                        re.lastIndex = 0;
                        for (let m = re.exec(t); m; m = re.exec(t)) {
                          if (m.index > last) out.push(t.slice(last, m.index));
                          out.push(<mark key={m.index} className="doc-term">{m[0]}</mark>);
                          last = m.index + m[0].length;
                          if (m[0].length === 0) re.lastIndex++;
                        }
                        if (last < t.length) out.push(t.slice(last));
                        return out;
                      };
                      return (
                        <div key={a.text} className={`compare-row ats-align-${a.status}`}>
                          <div className="compare-job">
                            <span className="ats-align-badge">{a.status === "aligned" ? "Covered" : a.status === "partial" ? "Partly" : "Not shown"}</span>
                            <p>{a.text}</p>
                          </div>
                          <div className="compare-resume">
                            {ev.length > 0 ? (
                              <ul>
                                {ev.map((e, i) => (
                                  <li key={i}>
                                    <small>{e.section}</small>
                                    <span>{mark(e.text)}</span>
                                  </li>
                                ))}
                              </ul>
                            ) : (
                              <p className="compare-none">Nothing on your resume speaks to this yet.</p>
                            )}
                            {a.missingWords.length > 0 && a.status !== "aligned" && <small className="compare-missing">Words from the job not found: {a.missingWords.join(", ")}</small>}
                          </div>
                        </div>
                      );
                    })}
                    {jobDescription.trim() && (
                      <details className="compare-full">
                        <summary>Read the full job description</summary>
                        <pre>{jobDescription}</pre>
                      </details>
                    )}
                  </div>
                </PreviewModal>
                <ul className="ats-align-list">
                  {alignment.map((a, i) => (
                    <li key={a.text} className={`ats-align-item ats-align-${a.status}${alignChanged[a.text] ? " ats-changed" : ""}`}>
                      <span className="ats-align-badge">{a.status === "aligned" ? "Covered" : a.status === "partial" ? "Partly" : "Not shown"}</span>
                      {alignChanged[a.text] && <span className="ats-delta ats-delta-up ats-delta-flag">Was {alignChanged[a.text][0] === "gap" ? "not shown" : alignChanged[a.text][0] === "partial" ? "partly" : "covered"}</span>}
                      <div>
                        <p>{a.text}</p>
                        <small>
                          {a.where.length > 0 ? `On your resume: ${a.where.join(", ")}.` : "Nothing on your resume speaks to this yet."}
                          {a.status !== "aligned" && a.missingWords.length > 0 && ` Missing words: ${a.missingWords.join(", ")}.`}
                        </small>
                        {(a.status !== "aligned" || touched.includes(`duty:${a.text}`)) && onApplyEdit && (
                          <SuggestBox
                            focus={{ type: "duty", text: a.text }}
                            data={data}
                            jobDescription={jobDescription}
                            buttonLabel="Improve with AI"
                            onApply={(e) => {
                              onApplyEdit(e);
                              setTouched((t) => (t.includes(`duty:${a.text}`) ? t : [...t, `duty:${a.text}`]));
                              setClicks((n) => n + 1);
                            }}
                          />
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
                <p className="field-hint">A word-for-word check of the posting against your resume. Add the points that are true for you to your experience, then regenerate.</p>
              </div>
            );
          })()}

          {result.keywords.basis !== "none" && (
            <div className="ats-keywords">
              <h3 className="ats-section-title">
                Keywords {result.keywords.basis === "job-description" ? "from the job description" : "for this role"}
              </h3>
              {result.keywords.matched.length > 0 && (
                <div className="chip-row">
                  {result.keywords.matched.map((k) => {
                    const where = sectionsFor(data, k);
                    return (
                      <span key={k} className="kw kw-hit" title={where.length ? `Found in: ${where.join(", ")}` : undefined}>
                        {k}
                        {where.length > 0 && <small> {where.join(" · ")}</small>}
                      </span>
                    );
                  })}
                </div>
              )}
              {result.keywords.missing.length > 0 && (
                <>
                  <h4 className="ats-subtitle">Missing: select the ones that are true for you to add them to your skills</h4>
                  <div className="chip-row">
                    {result.keywords.missing.map((k) => {
                      const added = skillsNow.includes(k.toLowerCase());
                      return (
                        <button
                          key={k}
                          type="button"
                          className={`kw kw-miss kw-add${added ? " kw-added" : ""}`}
                          disabled={added || !onAddSkill}
                          onClick={() => {
                            onAddSkill?.(k);
                            setClicks((n) => n + 1);
                          }}
                        >
                          {added ? "Added: " : "+ "}{k}
                        </button>
                      );
                    })}
                  </div>
                </>
              )}
              {onRegenerate && (
                <div className="ats-regen">
                  <p>
                    {!hasUpdates
                      ? "Add keywords or apply suggestions above, then regenerate to polish the wording around them."
                      : editCount > 0 && addedTerms.length === 0
                      ? `You made ${editCount} ${editCount === 1 ? "change" : "changes"} to your resume. Regenerate to polish the wording around them.`
                      : addedTerms.length > 0
                      ? `You added ${addedTerms.length} ${addedTerms.length === 1 ? "term" : "terms"} (${addedTerms.join(", ")}). Regenerate to have ${addedTerms.length === 1 ? "it" : "them"} worked into your summary and bullets.`
                      : "Regenerate to rewrite your summary and bullets around this job description."}
                  </p>
                  <button type="button" className={`submit-button${regenerating ? " working" : ""}`} onClick={onRegenerate} disabled={regenerating || !hasUpdates} aria-busy={regenerating}>
                    {regenerating ? "Regenerating your resume…" : "Regenerate resume"}
                  </button>
                  <small>Uses one AI draft. Your facts, dates and numbers are kept.</small>
                  {regenError && (
                    <div className="error-box">
                      <AlertCircle size={15} /> {regenError}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </>
      )}

      {showJobDescription && (
        <div className="ats-jd">
          <label className="field-label">Job description (optional)</label>
          <JobDescriptionField value={jobDescription} onChange={onJobDescriptionChange} plan={plan} />
        </div>
      )}
    </section>
  );
}
