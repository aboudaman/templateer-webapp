"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { Check, Loader2 } from "lucide-react";

export interface ProgressStep {
  label: string;
  /** Seconds after the start at which this step is shown as the current one. */
  after: number;
}

/**
 * Shown while a draft or file is being made. The work happens in one request, so the steps
 * are paced by time rather than by real progress; the last one stays current until the work ends.
 */
export default function DraftProgress({ title, steps, hint }: { title: string; steps: ProgressStep[]; hint?: string }) {
  const [seconds, setSeconds] = useState(0);
  // False while the page is built on the server, true in the browser.
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );

  useEffect(() => {
    const started = Date.now();
    const id = window.setInterval(() => setSeconds(Math.floor((Date.now() - started) / 1000)), 1000);
    return () => window.clearInterval(id);
  }, []);

  let current = 0;
  steps.forEach((s, i) => {
    if (seconds >= s.after) current = i;
  });

  const card = (
    <div className="working-overlay">
    <div className="draft-progress" role="status" aria-live="polite">
      <div className="draft-progress-head">
        <strong>{title}</strong>
        <span aria-hidden="true">{seconds}s</span>
      </div>
      <div className="draft-progress-bar" aria-hidden="true">
        <i />
      </div>
      <ol className="draft-progress-steps">
        {steps.map((s, i) => (
          <li key={s.label} className={i < current ? "done" : i === current ? "active" : ""} aria-current={i === current ? "step" : undefined}>
            {i < current ? <Check size={14} /> : i === current ? <Loader2 size={14} className="spin" /> : <span className="dot" />}
            {s.label}
          </li>
        ))}
      </ol>
      {hint && <p className="draft-progress-hint">{hint}</p>}
    </div>
    </div>
  );
  // Rendered on the body so no parent layout can clip or offset it.
  return mounted ? createPortal(card, document.body) : null;
}
