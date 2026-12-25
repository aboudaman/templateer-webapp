"use client";

import { useState } from "react";
import Link from "next/link";
import { AlertCircle, Loader2, Sparkles } from "lucide-react";
import DraftProgress from "@/app/components/DraftProgress";
import { RoleSelection } from "@/lib/resume/categories";
import { updateWorkspace, useWorkspace } from "@/lib/resume/workspace";
import RoleCategoryPicker from "./RoleCategoryPicker";
import JobDescriptionField, { Plan } from "./JobDescriptionField";
import ResumeUpload from "./ResumeUpload";
import "./resume.css";

/**
 * The AI-assisted resume path. In order: target role → existing resume or a
 * description → optional job description (paid) → generate a draft, which
 * lands in the review form. The role, uploaded resume and job description are
 * shared with the cover letter page.
 */
export default function ResumeWizard({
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
  const { resume, jobTitle, company } = useWorkspace();
  const [notes, setNotes] = useState("");
  const [working, setWorking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const signedOut = plan?.signedIn === false;
  const canSubmit = !working && !signedOut && (Boolean(resume) || notes.trim().length > 0);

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
      if (notes.trim()) form.append("notes", notes.trim());
      if (resume) form.append("resumeText", resume.text);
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

      <section className="wizard-step">
        <header>
          <span className="wizard-num">1</span>
          <div>
            <h3>Target role</h3>
            <p>Pick the kind of job you’re applying for. It shapes the wording and the skill suggestions.</p>
          </div>
        </header>
        <RoleCategoryPicker value={role} onChange={onRoleChange} />
      </section>

      <section className="wizard-step">
        <header>
          <span className="wizard-num">2</span>
          <div>
            <h3>Your background</h3>
            <p>Upload your current resume, describe your experience, or both.</p>
          </div>
        </header>

        <ResumeUpload disabled={signedOut} />

        <textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder={resume ? "Anything to add or emphasise? (optional)" : placeholder}
          style={{ marginTop: 12 }}
          aria-label="Describe your background"
        />
        <p className="field-hint">Names, dates and numbers you give are used exactly. Nothing is invented.</p>
      </section>

      <section className="wizard-step">
        <header>
          <span className="wizard-num">3</span>
          <div>
            <h3>
              Job description <span className="plan-badge">Pro</span>
            </h3>
            <p>Optional. Tailor the draft to a specific posting.</p>
          </div>
        </header>
        <div className="field-grid" style={{ marginBottom: 12 }}>
          <div>
            <label className="field-label" htmlFor="rw-job">Job title applied for</label>
            <input id="rw-job" type="text" value={jobTitle} onChange={(e) => updateWorkspace({ jobTitle: e.target.value })} placeholder="Senior Data Analyst" />
          </div>
          <div>
            <label className="field-label" htmlFor="rw-company">Company</label>
            <input id="rw-company" type="text" value={company} onChange={(e) => updateWorkspace({ company: e.target.value })} placeholder="Nimbus Health" />
          </div>
        </div>
        <JobDescriptionField value={jobDescription} onChange={onJobDescriptionChange} plan={plan} />
      </section>

      <div className="submit-row">
        <button className={`submit-button${working ? " working" : ""}`} type="button" onClick={handleGenerate} disabled={!canSubmit} aria-busy={working}>
          {working ? <Loader2 size={16} className="spin" /> : <Sparkles size={16} />} {working ? "Sophie is drafting your resume…" : "Let Sophie draft it"}
        </button>
        <span className="status-text">You’ll see the finished resume before you download it.</span>
      </div>

      {working && (
        <DraftProgress
          title="Sophie is drafting your resume"
          steps={[
            { label: "Reading your background", after: 0 },
            { label: jobDescription.trim() && plan?.subscribed ? "Matching it to the job description" : "Writing the sections", after: 3 },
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
