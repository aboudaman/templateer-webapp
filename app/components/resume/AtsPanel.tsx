"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AlertCircle, CheckCircle2, Gauge, Lock, TriangleAlert } from "lucide-react";
import { RoleSelection } from "@/lib/resume/categories";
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
}) {
  const [clicks, setClicks] = useState(0);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const key = `${runToken}:${clicks}`;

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
        if (!cancelled) setOutcome({ key, result: body });
      } catch (err) {
        if (!cancelled) setOutcome({ key, error: err instanceof Error ? err.message : "Couldn't calculate the score." });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [key]);

  const ran = key !== "0:0";
  const loading = ran && outcome?.key !== key;
  const current = outcome?.key === key ? outcome : null;
  const result = current?.result;

  return (
    <section className="ats-panel" aria-live="polite">
      <header className="ats-head">
        <Gauge size={18} />
        <div>
          <h3>ATS score</h3>
          <p>How well this resume is likely to read in applicant tracking systems. An estimate — every system scores differently.</p>
        </div>
        <button type="button" className="ghost-button" onClick={() => setClicks((n) => n + 1)} disabled={loading || !ready}>
          {loading ? "Scoring…" : ran ? "Re-check" : "Check ATS score"}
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
            <ScoreRing score={result.overall} label={result.label} />
            <ul className="ats-checks">
              {result.checks.map((c) => (
                <li key={c.id} className={`ats-check ats-${c.status}`}>
                  <div className="ats-check-top">
                    {c.status === "good" ? <CheckCircle2 size={15} /> : <TriangleAlert size={15} />}
                    <span>{c.label}</span>
                    <span className="ats-check-score">
                      {Math.round(c.score)}/{c.max}
                    </span>
                  </div>
                  <div className="ats-bar">
                    <i style={{ width: `${(c.score / c.max) * 100}%` }} />
                  </div>
                  <p>{c.tip}</p>
                </li>
              ))}
            </ul>
          </div>

          {result.keywords.basis !== "none" && (
            <div className="ats-keywords">
              <h4>
                Keywords {result.keywords.basis === "job-description" ? "from the job description" : "for this role"}
              </h4>
              {result.keywords.matched.length > 0 && (
                <div className="chip-row">
                  {result.keywords.matched.map((k) => (
                    <span key={k} className="kw kw-hit">{k}</span>
                  ))}
                </div>
              )}
              {result.keywords.missing.length > 0 && (
                <>
                  <p className="field-hint">Missing — add the ones that are true for you:</p>
                  <div className="chip-row">
                    {result.keywords.missing.map((k) => (
                      <span key={k} className="kw kw-miss">{k}</span>
                    ))}
                  </div>
                </>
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
