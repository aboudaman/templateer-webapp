"use client";

import { useState } from "react";
import Link from "next/link";
import { AlertCircle, CheckCircle2, Loader2, Sparkles } from "lucide-react";
import DraftProgress from "@/app/components/DraftProgress";
import { RoleSelection } from "@/lib/resume/categories";
import { hasUsableResumeData, updateWorkspace, useWorkspace } from "@/lib/resume/workspace";
import RoleCategoryPicker from "./RoleCategoryPicker";
import JobDescriptionField, { Plan } from "./JobDescriptionField";
import ResumeUpload from "./ResumeUpload";
import "./resume.css";

const TONES = [
  { id: "professional", label: "Professional" },
  { id: "warm", label: "Warm" },
  { id: "concise", label: "Concise" },
] as const;

/**
 * AI-assisted cover letter. It reuses whatever the visitor has already given
 * us — an uploaded resume, a resume built on this site, a job description and
 * a target role — and only asks for what is missing.
 */
export default function CoverLetterWizard({
  templateId,
  placeholder,
  plan,
  role,
  onRoleChange,
  jobDescription,
  onJobDescriptionChange,
  onDrafted,
}: {
  templateId: string;
  placeholder: string;
  plan: Plan | null;
  role: RoleSelection | null;
  onRoleChange: (next: RoleSelection | null) => void;
  jobDescription: string;
  onJobDescriptionChange: (next: string) => void;
  onDrafted: (data: Record<string, unknown>) => void;
}) {
  const { resume, resumeData, jobTitle, company } = useWorkspace();
  const setCompany = (v: string) => updateWorkspace({ company: v });
  const [hiringManager, setHiringManager] = useState("");
  const [tone, setTone] = useState<(typeof TONES)[number]["id"]>("professional");
  const [notes, setNotes] = useState("");
  const [working, setWorking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const signedOut = plan?.signedIn === false;
  const builtResume = hasUsableResumeData(resumeData);
  const contact = (resumeData?.contact ?? {}) as Record<string, unknown>;
  const builtName = typeof contact.fullName === "string" ? contact.fullName : "";
  const hasBackground = Boolean(resume) || builtResume || notes.trim().length > 0;
  const canSubmit = !working && !signedOut && hasBackground;

  const reused: string[] = [];
  if (resume) reused.push(`your uploaded resume (${resume.name})`);
  else if (builtResume) reused.push(`the resume you built${builtName ? ` for ${builtName}` : ""}`);
  if (jobDescription.trim() && plan?.subscribed) reused.push("your job description");
  if (role) reused.push(`your target role (${role.title})`);

  async function handleGenerate() {
    setWorking(true);
    setError(null);
    try {
      const form = new FormData();
      form.append("templateId", templateId);
      if (jobTitle.trim()) form.append("roleTitle", jobTitle.trim());
      if (role) {
        if (!jobTitle.trim()) form.append("roleTitle", role.title);
        form.append("roleGroupId", role.groupId);
      }
      if (company.trim()) form.append("company", company.trim());
      if (hiringManager.trim()) form.append("hiringManager", hiringManager.trim());
      form.append("tone", tone);
      if (notes.trim()) form.append("notes", notes.trim());
      if (resume) form.append("resumeText", resume.text);
      else if (builtResume && resumeData) form.append("resumeData", JSON.stringify(resumeData));
      if (jobDescription.trim() && plan?.subscribed) form.append("jobDescription", jobDescription.trim());

      const res = await fetch("/api/resume/draft", { method: "POST", body: form });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error || `Request failed with status ${res.status}`);
      onDrafted(body.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setWorking(false);
    }
  }

  return (
    <div className="wizard">
      {signedOut && (
        <div className="wizard-note">
          <Sparkles size={15} />
          <span>
            Asking Sophie needs an account, and you get one free draft to try it.{" "}
            <Link href={`/sign-in?callbackUrl=${encodeURIComponent(`/templates/${templateId}`)}`}>Sign in</Link> or{" "}
            <Link href="/register">create an account</Link>. You can fill the form in and preview it without one.
          </span>
        </div>
      )}

      {reused.length > 0 && (
        <div className="wizard-note wizard-note-ok">
          <CheckCircle2 size={15} />
          <span>Using {reused.join(", ")} from earlier. Change any of it below.</span>
        </div>
      )}

      <section className="wizard-step">
        <header>
          <span className="wizard-num">1</span>
          <div>
            <h3>The job</h3>
            <p>Which role are you applying for, and where?</p>
          </div>
        </header>
        <RoleCategoryPicker value={role} onChange={onRoleChange} />
        <div className="field-grid" style={{ marginTop: 14 }}>
          <div>
            <label className="field-label" htmlFor="cl-job">Job title applied for</label>
            <input id="cl-job" type="text" value={jobTitle} onChange={(e) => updateWorkspace({ jobTitle: e.target.value })} placeholder="Senior Data Analyst" />
          </div>
          <div>
            <label className="field-label" htmlFor="cl-company">Company</label>
            <input id="cl-company" type="text" value={company} onChange={(e) => setCompany(e.target.value)} placeholder="Nimbus Health" />
          </div>
          <div>
            <label className="field-label" htmlFor="cl-manager">Hiring manager (optional)</label>
            <input id="cl-manager" type="text" value={hiringManager} onChange={(e) => setHiringManager(e.target.value)} placeholder="Jordan Lee" />
          </div>
        </div>
        <div className="tone-row" role="radiogroup" aria-label="Tone">
          {TONES.map((t) => (
            <button
              key={t.id}
              type="button"
              role="radio"
              aria-checked={tone === t.id}
              className={`chip${tone === t.id ? " chip-selected" : ""}`}
              onClick={() => setTone(t.id)}
            >
              {t.label}
            </button>
          ))}
        </div>
      </section>

      <section className="wizard-step">
        <header>
          <span className="wizard-num">2</span>
          <div>
            <h3>Your resume</h3>
            <p>
              {resume || builtResume
                ? "We already have your resume. Upload a different one to replace it."
                : "Upload your resume, or describe your experience. The letter is built from it."}
            </p>
          </div>
        </header>

        {builtResume && !resume && (
          <div className="file-chip" style={{ marginBottom: 10 }}>
            <CheckCircle2 size={15} />
            <span>
              Resume built on this site{builtName ? ` — ${builtName}` : ""}
            </span>
            <button type="button" onClick={() => updateWorkspace({ resumeData: null })} aria-label="Stop using this resume">
              ×
            </button>
          </div>
        )}
        <ResumeUpload disabled={signedOut} />

        <textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder={resume || builtResume ? "Anything to emphasise in the letter? (optional)" : placeholder}
          style={{ marginTop: 12 }}
          aria-label="Describe your background or what to emphasise"
        />
      </section>

      <section className="wizard-step">
        <header>
          <span className="wizard-num">3</span>
          <div>
            <h3>
              Job description <span className="plan-badge">Pro</span>
            </h3>
            <p>Optional. The letter speaks to this posting directly.</p>
          </div>
        </header>
        <JobDescriptionField value={jobDescription} onChange={onJobDescriptionChange} plan={plan} />
      </section>

      <div className="submit-row">
        <button className={`submit-button${working ? " working" : ""}`} type="button" onClick={handleGenerate} disabled={!canSubmit} aria-busy={working}>
          {working ? <Loader2 size={16} className="spin" /> : <Sparkles size={16} />} {working ? "Sophie is writing your letter…" : "Let Sophie write it"}
        </button>
        <span className="status-text">You’ll see the finished letter before you download it.</span>
      </div>

      {working && (
        <DraftProgress
          title="Sophie is writing your letter"
          steps={[
            { label: "Reading your resume", after: 0 },
            { label: "Writing the letter", after: 3 },
            { label: "Checking the draft", after: 14 },
          ]}
          hint="This usually takes 15 to 30 seconds. Keep this page open."
        />
      )}

      {error && (
        <div className="error-box">
          <AlertCircle size={15} /> {error}
        </div>
      )}
    </div>
  );
}
