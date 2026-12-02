"use client";

import { useState } from "react";
import { FileUp, X } from "lucide-react";
import { updateWorkspace, useWorkspace } from "@/lib/resume/workspace";

const MAX_BYTES = 4 * 1024 * 1024;

/**
 * Upload an existing resume. The text is read once and kept in the shared
 * workspace, so the resume wizard and the cover letter wizard both pick it up.
 */
export default function ResumeUpload({ disabled = false }: { disabled?: boolean }) {
  const { resume } = useWorkspace();
  const [reading, setReading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setError(null);
    if (file.size > MAX_BYTES) {
      setError("That file is larger than 4MB. Try a smaller copy, or describe your background instead.");
      return;
    }
    setReading(true);
    try {
      const form = new FormData();
      form.append("file", file);
      form.append("kind", "resume");
      const res = await fetch("/api/resume/extract", { method: "POST", body: form });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error || "We couldn't read that file.");
      updateWorkspace({ resume: { name: file.name, text: body.text } });
    } catch (err) {
      setError(err instanceof Error ? err.message : "We couldn't read that file.");
    } finally {
      setReading(false);
    }
  }

  if (resume) {
    const words = resume.text.split(/\s+/).filter(Boolean).length;
    return (
      <div className="file-chip">
        <FileUp size={15} />
        <span>
          {resume.name} <span style={{ color: "var(--ink-soft)" }}>· {words} words read</span>
        </span>
        <button type="button" onClick={() => updateWorkspace({ resume: null })} aria-label="Remove uploaded resume">
          <X size={14} />
        </button>
      </div>
    );
  }

  return (
    <div>
      <div className="file-row" style={{ marginTop: 0 }}>
        <label className="ghost-button file-button" aria-disabled={disabled || reading}>
          <FileUp size={14} /> {reading ? "Reading…" : "Upload existing resume"}
          <input type="file" accept=".pdf,.docx,.txt" onChange={handleFile} hidden disabled={disabled || reading} />
        </label>
        <span className="field-hint" style={{ margin: 0 }}>PDF, Word (.docx) or text, up to 4MB.</span>
      </div>
      {error && <p className="field-hint field-error">{error}</p>}
    </div>
  );
}
