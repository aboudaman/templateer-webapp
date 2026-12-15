"use client";

import { useState } from "react";
import { AlertCircle, CheckCircle2, Loader2, Sparkles } from "lucide-react";
import { cleanValue, composeSlots, type Slot } from "@/lib/resume/slots";

export interface SuggestedEdit {
  kind: "summary" | "bullet" | "replaceBullet" | "contact" | "skills" | "date";
  roleIndex?: number;
  bulletIndex?: number;
  field?: string;
  text: string;
}

interface Field {
  id: string;
  kind: "rewrite" | "add" | "summary" | "contact" | "skill" | "date";
  label: string;
  current?: string;
  plain?: string;
  template?: string;
  slots?: Slot[];
  hint?: string;
  prefill?: string;
  roleIndex?: number;
  bulletIndex?: number;
  field?: string;
}

type Phase = "idle" | "confirm" | "working" | "fields" | "statement" | "done";

async function post(payload: unknown) {
  const res = await fetch("/api/resume/suggest", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error || `Request failed with status ${res.status}`);
  return body;
}


/**
 * Fixes one weak point. The AI writes the suggestions, aimed at the job. The person reviews them
 * and, where they have one, adds a statistic. Without a statistic the suggestion stays generic.
 * Anything that would add experience to the resume needs the person to confirm it first.
 */
export default function SuggestBox({
                                     focus,
                                     data,
                                     jobDescription,
                                     onApply,
                                     buttonLabel = "Fix with AI",
                                   }: {
  focus: { type: "duty" | "check"; text: string; label?: string; id?: string; extra?: string };
  data: Record<string, unknown>;
  jobDescription: string;
  onApply: (edits: SuggestedEdit[]) => void;
  buttonLabel?: string;
}) {
  const [phase, setPhase] = useState<Phase>("idle");
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [fields, setFields] = useState<Field[]>([]);
  const [text, setText] = useState<Record<string, string>>({});
  const [stat, setStat] = useState<Record<string, string>>({});
  const [dirty, setDirty] = useState<Record<string, boolean>>({});
  const [on, setOn] = useState<Record<string, boolean>>({});
  const [result, setResult] = useState<string | null>(null);
  const [stmt, setStmt] = useState<{ roleIndex: number; template: string; plain: string; slots: Slot[] } | null>(null);

  const jobs = Array.isArray(data.experience) ? (data.experience as Record<string, unknown>[]) : [];
  const roleName = (i?: number) => (i !== undefined && jobs[i] ? `${String(jobs[i].title ?? "")} at ${String(jobs[i].company ?? "")}` : "");

  async function prepare() {
    setPhase("working");
    setError(null);
    setNote(null);
    setResult(null);
    try {
      const body = await post({ mode: "prepare", resumeData: data, jobDescription, focus });
      const list: Field[] = body.fields ?? [];
      setFields(list);
      setText(Object.fromEntries(list.map((f) => [f.id, f.kind === "rewrite" || f.kind === "add" ? (f.template ? composeSlots(f.template, f.slots ?? [], {}) : f.plain ?? "") : f.prefill ?? ""])));
      setStat({});
      setDirty({});
      // Changes to wording you already have are on by default. New claims and skills wait for your confirmation.
      setOn(Object.fromEntries(list.map((f) => [f.id, f.kind === "rewrite" || f.kind === "summary"])));
      setNote(body.note ?? (list.length === 0 ? "Nothing here can be fixed with a suggestion. Use Edit details to change it." : null));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
      setFields([]);
    }
    setPhase("fields");
  }

  async function writeStatement() {
    setPhase("working");
    setError(null);
    try {
      const body = await post({ mode: "statement", resumeData: data, jobDescription, focus });
      setStmt(body);
      setStat({});
      setDirty({});
      setText({ s: composeSlots(body.template, body.slots ?? [], {}) });
      setPhase("statement");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
      setPhase("confirm");
    }
  }

  /** One statistic changed. Each has its own box, and the sentence is rebuilt around it. */
  function changeStat(id: string, key: string, v: string, f: { template?: string; slots?: Slot[] }) {
    const next = { ...stat, [`${id}.${key}`]: v };
    setStat(next);
    if (!dirty[id] && f.template && f.slots) {
      const values = Object.fromEntries(f.slots.map((sl) => [sl.key, next[`${id}.${sl.key}`] ?? ""]));
      setText((a) => ({ ...a, [id]: composeSlots(f.template!, f.slots!, values) }));
    }
  }

  const statInputs = (id: string, f: { template?: string; slots?: Slot[] }) =>
      f.slots && f.slots.length > 0 ? (
          <div className="suggest-stats">
            {f.slots.map((sl) => (
                <div key={sl.key} className="suggest-stat">
                  <label className="field-label" htmlFor={`${id}-${sl.key}`}>{sl.label} (optional)</label>
                  <div className="suggest-stat-row">
                    <input
                        id={`${id}-${sl.key}`}
                        type="text"
                        inputMode="decimal"
                        value={stat[`${id}.${sl.key}`] ?? ""}
                        placeholder={sl.hint ? `For example: ${cleanValue(sl.hint, sl.unit)}` : undefined}
                        onChange={(e) => changeStat(id, sl.key, e.target.value, f)}
                    />
                    {sl.unit && <span className="suggest-unit">{sl.unit}</span>}
                  </div>
                </div>
            ))}
          </div>
      ) : null;

  function apply() {
    const edits: SuggestedEdit[] = [];
    for (const f of fields) {
      const v = (text[f.id] ?? "").trim();
      if (!v) continue;
      if (f.kind === "rewrite" && on[f.id]) edits.push({ kind: "replaceBullet", roleIndex: f.roleIndex, bulletIndex: f.bulletIndex, text: v });
      else if (f.kind === "add" && on[f.id]) edits.push({ kind: "bullet", roleIndex: f.roleIndex, text: v });
      else if (f.kind === "summary" && on[f.id]) edits.push({ kind: "summary", text: v });
      else if (f.kind === "skill" && on[f.id]) edits.push({ kind: "skills", text: v });
      else if (f.kind === "contact") edits.push({ kind: "contact", field: f.field, text: v });
      else if (f.kind === "date") edits.push({ kind: "date", roleIndex: f.roleIndex, field: f.field, text: v });
    }
    if (edits.length === 0) {
      setResult("Nothing is selected, so your resume was not changed.");
      return;
    }
    onApply(edits);
    setResult(`Updated ${edits.length} ${edits.length === 1 ? "item" : "items"} on your resume.`);
    setPhase("done");
  }

  if (phase === "idle") {
    return (
        <button type="button" className="ghost-button suggest-open" onClick={focus.type === "duty" ? () => setPhase("confirm") : prepare}>
          <Sparkles size={13} /> {buttonLabel}
        </button>
    );
  }

  return (
      <div className="suggest-box">
        {phase === "working" && (
            <p className="suggest-working">
              <Loader2 size={14} className="spin" /> Writing suggestions from your resume and the job…
            </p>
        )}
        {error && (
            <div className="error-box">
              <AlertCircle size={15} /> {error}
            </div>
        )}

        {phase === "confirm" && (
            <>
              <p className="suggest-note"><strong>Do you have experience with this?</strong> {focus.text}</p>
              <p className="suggest-note">If yes, the AI writes the statement for your resume. You only add a statistic, if you have one.</p>
              <div className="suggest-actions">
                <button type="button" className="submit-button" onClick={writeStatement}>Yes, write the statement</button>
                <button type="button" className="ghost-button" onClick={() => setPhase("idle")}>No, leave it out</button>
              </div>
            </>
        )}

        {phase === "statement" && stmt && (
            <div className="suggest-edit">
              <div className="suggest-edit-head">
                <strong>Statement for your resume</strong>
                {jobs.length > 1 ? (
                    <select value={stmt.roleIndex} aria-label="Role to add it to" onChange={(e) => setStmt({ ...stmt, roleIndex: Number(e.target.value) })}>
                      {jobs.map((_, k) => (
                          <option key={k} value={k}>{roleName(k)}</option>
                      ))}
                    </select>
                ) : (
                    <span className="suggest-role">{roleName(0)}</span>
                )}
              </div>
              <textarea value={text.s ?? ""} aria-label="Statement. You can edit it." onChange={(e) => { setText({ s: e.target.value }); setDirty({ s: true }); }} />
              {statInputs("s", stmt)}
              <small>Leave a box empty and that part stays general.</small>
              <div className="suggest-actions">
                <button
                    type="button"
                    className="submit-button"
                    disabled={!(text.s ?? "").trim() || jobs.length === 0}
                    onClick={() => {
                      onApply([{ kind: "bullet", roleIndex: stmt.roleIndex, text: text.s }]);
                      setResult("Added to your resume.");
                      setPhase("done");
                    }}
                >
                  Add to resume
                </button>
                <button type="button" className="ghost-button" onClick={writeStatement}>Write another</button>
                <button type="button" className="ghost-button" onClick={() => setPhase("idle")}>Close</button>
              </div>
            </div>
        )}

        {phase === "fields" && (
            <>
              {note && <p className="suggest-note">{note}</p>}
              {fields.length > 0 && <p className="suggest-note">Review each suggestion. Edit the wording, add a statistic where you have one, and tick what you want on your resume.</p>}
              {fields.map((f) => {
                const uid = `sf-${f.id}-${focus.text.length}`;
                const bullet = f.kind === "rewrite" || f.kind === "add";
                return (
                    <div key={f.id} className={`suggest-edit${bullet || f.kind === "summary" || f.kind === "skill" ? (on[f.id] ? " suggest-on" : "") : ""}`}>
                      <strong className="suggest-label">{f.label}</strong>
                      {f.roleIndex !== undefined && <small>{roleName(f.roleIndex)}</small>}
                      {f.kind === "rewrite" && f.current && <small className="suggest-current">Now: {f.current}</small>}
                      {(bullet || f.kind === "summary") && (
                          <textarea
                              id={uid}
                              value={text[f.id] ?? ""}
                              aria-label="Suggested wording. You can edit it."
                              onChange={(e) => { setText((a) => ({ ...a, [f.id]: e.target.value })); setDirty((a) => ({ ...a, [f.id]: true })); }}
                          />
                      )}
                      {bullet && statInputs(f.id, f)}
                      {(f.kind === "skill" || f.kind === "contact" || f.kind === "date") && (
                          <input id={uid} type="text" value={text[f.id] ?? ""} aria-label={f.label} placeholder={f.hint ? `For example: ${f.hint}` : undefined} onChange={(e) => setText((a) => ({ ...a, [f.id]: e.target.value }))} />
                      )}
                      {(bullet || f.kind === "summary" || f.kind === "skill") && (
                          <label className="suggest-use">
                            <input type="checkbox" checked={Boolean(on[f.id])} onChange={(e) => setOn((a) => ({ ...a, [f.id]: e.target.checked }))} />
                            {f.kind === "add" ? "I have this experience, add it" : f.kind === "skill" ? "I have this skill, add it" : "Use this change"}
                          </label>
                      )}
                    </div>
                );
              })}
              {result && <p className="suggest-note">{result}</p>}
              <div className="suggest-actions">
                {fields.length > 0 && (
                    <button type="button" className="submit-button" onClick={apply}>
                      Apply selected
                    </button>
                )}
                <button type="button" className="ghost-button" onClick={prepare}>New suggestions</button>
                <button type="button" className="ghost-button" onClick={() => setPhase("idle")}>Close</button>
              </div>
            </>
        )}

        {phase === "done" && (
            <>
              <p className="suggest-done"><CheckCircle2 size={14} /> {result}</p>
              <div className="suggest-actions">
                <button type="button" className="ghost-button" onClick={focus.type === "duty" ? writeStatement : prepare}>{focus.type === "duty" ? "Write another" : "More suggestions"}</button>
                <button type="button" className="ghost-button" onClick={() => setPhase("idle")}>Close</button>
              </div>
            </>
        )}
      </div>
  );
}