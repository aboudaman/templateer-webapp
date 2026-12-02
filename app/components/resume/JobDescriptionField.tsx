"use client";

import { useState } from "react";
import Link from "next/link";
import { FileUp, Lock } from "lucide-react";

export interface Plan {
  signedIn: boolean;
  subscribed: boolean;
  used: number;
  limit: number;
}

const MAX_BYTES = 4 * 1024 * 1024;

/** Job description input — a paid feature, shown locked for everyone else. */
export default function JobDescriptionField({
  value,
  onChange,
  plan,
}: {
  value: string;
  onChange: (next: string) => void;
  plan: Plan | null;
}) {
  const [reading, setReading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!plan?.subscribed) {
    return (
      <div className="locked-card">
        <Lock size={18} />
        <div>
          <strong>Tailor it to a job posting</strong>
          <p>
            Paste or upload a job description and your draft is written to match it. Included in the Pro plan.
          </p>
          <Link href={plan?.signedIn === false ? "/sign-in" : "/pricing"} className="ghost-button">
            {plan?.signedIn === false ? "Sign in" : "See the Pro plan"}
          </Link>
        </div>
      </div>
    );
  }

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setError(null);
    if (file.size > MAX_BYTES) {
      setError("That file is larger than 4MB. Paste the text instead.");
      return;
    }
    setReading(true);
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await fetch("/api/resume/extract", { method: "POST", body: form });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error || "We couldn't read that file.");
      onChange(body.text);
    } catch (err) {
      setError(err instanceof Error ? err.message : "We couldn't read that file.");
    } finally {
      setReading(false);
    }
  }

  return (
    <div>
      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Paste the job description here…"
        style={{ minHeight: 140 }}
        aria-label="Job description"
      />
      <div className="file-row">
        <label className="ghost-button file-button">
          <FileUp size={14} /> {reading ? "Reading…" : "Upload a file"}
          <input type="file" accept=".pdf,.docx,.txt" onChange={handleFile} hidden disabled={reading} />
        </label>
        <span className="field-hint" style={{ margin: 0 }}>PDF, Word (.docx) or text, up to 4MB.</span>
      </div>
      {error && <p className="field-hint field-error">{error}</p>}
    </div>
  );
}
