"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  Sparkles, PenLine, Download, RotateCcw, Eye,
  CheckCircle2, AlertCircle, Loader2, FileText, Gauge,
} from "lucide-react";
import { TEMPLATE_META, TemplateMeta } from "@/lib/templateMeta";
import { validateDraft } from "@/lib/validateDraft";
import { TemplateId } from "@/lib/schemas/types";
import SchemaForm from "@/app/components/SchemaForm";
import RaciForm from "@/app/components/RaciForm";
import DraftProgress from "@/app/components/DraftProgress";
import PreviewModal from "@/app/components/PreviewModal";
import TemplateOutline from "@/app/components/TemplateOutline";
import DocumentPreview, { BlankDocument, hasBlankDocument } from "@/app/components/DocumentPreview";
import ProtectedContent from "@/app/components/ProtectedContent";
import { CATEGORY_ICONS } from "@/app/components/fieldIcons";
import BackLink from "@/app/components/BackLink";
import ResumeWizard from "@/app/components/resume/ResumeWizard";
import CoverLetterWizard from "@/app/components/resume/CoverLetterWizard";
import AtsPanel from "@/app/components/resume/AtsPanel";
import type { Plan } from "@/app/components/resume/JobDescriptionField";
import { keywordsForSelection, RoleSelection } from "@/lib/resume/categories";
import { updateWorkspace, useWorkspace } from "@/lib/resume/workspace";
import { resumeToText } from "@/lib/resume/alignment";
import InvoiceWizard from "@/app/components/invoice/InvoiceWizard";
import InvoiceTools from "@/app/components/invoice/InvoiceTools";
import InvoiceTotals from "@/app/components/invoice/InvoiceTotals";
import InvoiceLook from "@/app/components/invoice/InvoiceLook";
import type { InvoiceDesign } from "@/lib/invoice/palette";
import { useInvoiceTools } from "@/lib/invoice/useInvoiceTools";
import { applyInvoiceDefaults } from "@/lib/invoice/defaults";
import type { InvoiceTools as InvoiceToolsData } from "@/lib/invoice/types";

const CATEGORY_COLOR: Record<TemplateMeta["category"], string> = {
  Resume: "var(--accent-resume)",
  Invoice: "var(--accent-invoice)",
  "PM docs": "var(--accent-pm)",
};

type Mode = "describe" | "manual" | "document" | "score";
type Status = "idle" | "working" | "error";
type RenderStatus = "idle" | "rendering" | "done" | "error";

const MAX_LOGO_BYTES = 2 * 1024 * 1024; // 2MB

function cloneEmptyData(template: TemplateMeta): Record<string, unknown> {
  return JSON.parse(JSON.stringify(template.emptyData));
}

async function draftFromPrompt(templateId: string, prompt: string): Promise<Record<string, unknown>> {
  const response = await fetch("/api/draft", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ templateId, prompt }),
  });
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(body.error || `Request failed with status ${response.status}`);
  }
  const body = await response.json();
  return body.data;
}

async function renderAndDownload(
  templateId: string,
  fileExtension: string,
  data: Record<string, unknown>,
  logoBase64?: string,
  format?: "pdf",
  blank?: boolean
): Promise<void> {
  const response = await fetch("/api/render", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ templateId, ...(blank ? { blank: true } : { data }), ...(logoBase64 ? { logoBase64 } : {}), ...(format ? { format } : {}) }),
  });
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(body.error || `Request failed with status ${response.status}`);
  }
  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${templateId}${blank ? "-blank" : ""}.${format ?? fileExtension}`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export default function TemplateDetailPage() {
  const params = useParams<{ id: string }>();
  const template = TEMPLATE_META.find((t) => t.id === params.id);

  const isPMDoc = template?.category === "PM docs";
  const isInvoice = template?.category === "Invoice";
  // Resumes (not cover letters) get the role picker, upload, job description and ATS score.
  const isResume = Boolean(template?.id.startsWith("resume-"));
  const isCoverLetter = template?.id === "cover-letter";
  const CategoryIcon = template ? CATEGORY_ICONS[template.category] : null;

  // Resumes, cover letters and PM docs open in "Describe with AI". Invoices are structured data,
  // so they open on the form; the AI draft is one click away.
  const [mode, setMode] = useState<Mode>(isInvoice ? "manual" : "describe");
  const [previewOpen, setPreviewOpen] = useState(false);

  const [formData, setFormData] = useState<Record<string, unknown>>(() =>
    template ? cloneEmptyData(template) : {}
  );

  const [promptText, setPromptText] = useState("");
  const [promptStatus, setPromptStatus] = useState<Status>("idle");
  const [promptError, setPromptError] = useState<string | null>(null);

  const [renderStatus, setRenderStatus] = useState<RenderStatus>("idle");
  const [renderError, setRenderError] = useState<string | null>(null);

  // undefined = use the saved logo (if any); null = no logo; a string = a logo chosen on this page.
  const [logoDataUrl, setLogoDataUrl] = useState<string | null | undefined>(undefined);
  const [logoError, setLogoError] = useState<string | null>(null);

  // Resume-only state
  const [plan, setPlan] = useState<Plan | null>(null);
  // Role, job description and an uploaded resume are shared with the cover letter page.
  const { role, jobDescription, jobTitle } = useWorkspace();
  const setRole = (next: RoleSelection | null) => updateWorkspace({ role: next });
  const setJobDescription = (next: string) => updateWorkspace({ jobDescription: next });
  const [atsRunToken, setAtsRunToken] = useState(0);
  const [aiDraftReady, setAiDraftReady] = useState(false);
  const [editCount, setEditCount] = useState(0);
  const [regenDone, setRegenDone] = useState(false);
  const [atsScore, setAtsScore] = useState<number | null>(null);
  const [scoreSeen, setScoreSeen] = useState(false);
  const [barPulse, setBarPulse] = useState(false);
  const [flashField, setFlashField] = useState(false);
  const [skipRegen, setSkipRegen] = useState(false);
  const [needTouched, setNeedTouched] = useState<Record<string, boolean>>({});
  const [addedTerms, setAddedTerms] = useState<string[]>([]);
  const [regenerating, setRegenerating] = useState(false);
  const [regenError, setRegenError] = useState<string | null>(null);
  const [keywordMap, setKeywordMap] = useState<{ matched: string[]; missing: string[] } | null>(null);

  const needsPlan = true; // downloads depend on the plan for every template
  const planLoaded = plan !== null;
  const canDownload = plan?.subscribed === true;

  useEffect(() => {
    if (!needsPlan) return;
    let cancelled = false;
    fetch("/api/plan")
      .then((r) => r.json())
      .then((p: Plan) => {
        if (!cancelled) setPlan(p);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [needsPlan]);

  // Saved clients, numbering and business details (Pro plan). Fills a blank form once they load.
  const applyToolDefaults = useCallback(
    (t: InvoiceToolsData) => setFormData((prev) => applyInvoiceDefaults(prev, t)),
    []
  );
  const { tools: invoiceTools, reload: reloadInvoiceTools } = useInvoiceTools(
    isInvoice && Boolean(plan?.subscribed),
    applyToolDefaults
  );
  const savedLogo = invoiceTools?.logo ?? null;
  const effectiveLogo = logoDataUrl === undefined ? savedLogo : logoDataUrl;

  const skillSuggestions = useMemo(
    () => (isResume && role ? { skills: keywordsForSelection(role) } : undefined),
    [isResume, role]
  );

  if (!template) {
    return (
      <main className="shell">
        <BackLink />
        <p>No template found for &ldquo;{params.id}&rdquo;.</p>
      </main>
    );
  }

  // Send the person to the field that stops the download, instead of only showing an error.
  function showProblem(problem: string) {
    setRenderError(problem);
    setRenderStatus("error");
    setMode("document");
    const missingName = /name/i.test(problem);
    setTimeout(() => {
      const el = missingName ? document.getElementById("need-fullName") : document.getElementById("document-pane");
      if (!el) return;
      el.scrollIntoView({ behavior: "smooth", block: "center" });
      if (missingName) {
        (el as HTMLInputElement).focus({ preventScroll: true });
        setFlashField(true);
        setTimeout(() => setFlashField(false), 2500);
      }
    }, 120);
  }

  async function handleDescribeSubmit() {
    if (!promptText.trim() || !template) return;
    setPromptStatus("working");
    setPromptError(null);
    try {
      const data = await draftFromPrompt(template.id, promptText);
      setFormData(data);

      if (isPMDoc) {
        // PM docs generate straight from the description — no review form needed.
        const validationError = validateDraft(template.id as TemplateId, data);
        if (validationError) {
          throw new Error(`${validationError} (try adding more detail to your description)`);
        }
        if (canDownload) {
          await renderAndDownload(template.id, template.fileExtension, data);
          setPromptStatus("idle");
        } else {
          // Without a subscription they can still review the draft, but not download it.
          setPromptStatus("idle");
          setAiDraftReady(true);
          setRenderStatus("idle");
          setRenderError(null);
          setMode("document");
        }
      } else {
        // Resume/Invoice: hand off to the manual view so they can review/edit before downloading.
        setPromptStatus("idle");
        setAiDraftReady(true);
        setMode(isInvoice ? "manual" : "document");
      }
    } catch (err) {
      setPromptError(err instanceof Error ? err.message : "Something went wrong.");
      setPromptStatus("error");
    }
  }

  async function handleFormDownload(format?: "pdf") {
    if (!template) return;
    const validationError = validateDraft(template.id as TemplateId, formData);
    if (validationError) {
      showProblem(validationError);
      return;
    }
    setRenderStatus("rendering");
    setRenderError(null);
    try {
      await renderAndDownload(
        template.id,
        template.fileExtension,
        formData,
        isInvoice && effectiveLogo ? effectiveLogo : undefined,
        format
      );
      setRenderStatus("done");
      if (isInvoice && plan?.subscribed) {
        const details = (formData.details ?? {}) as Record<string, unknown>;
        const number = typeof details.invoiceNumber === "string" ? details.invoiceNumber.trim() : "";
        if (number) {
          // Move the saved numbering on; a failure here must not affect the download.
          fetch("/api/invoice/number", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ invoiceNumber: number }),
          })
            .then(() => reloadInvoiceTools())
            .catch(() => {});
        }
      }
      if (isResume) {
        setAtsRunToken((n) => n + 1); // score the resume that was just generated
        updateWorkspace({ resumeData: formData }); // available to the cover letter
      }
    } catch (err) {
      setRenderError(err instanceof Error ? err.message : "Something went wrong.");
      setRenderStatus("error");
    }
  }

  async function handleBlankDownload() {
    setRenderStatus("rendering");
    setRenderError(null);
    try {
      await renderAndDownload(template!.id, template!.fileExtension, {}, undefined, undefined, true);
      setRenderStatus("done");
    } catch (err) {
      setRenderError(err instanceof Error ? err.message : "Something went wrong.");
      setRenderStatus("error");
    }
  }

  function handleLogoSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    setLogoError(null);
    if (!file) return;
    if (!["image/png", "image/jpeg"].includes(file.type)) {
      setLogoError("Logo must be a PNG or JPEG image.");
      return;
    }
    if (file.size > MAX_LOGO_BYTES) {
      setLogoError("Logo must be smaller than 2MB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setLogoDataUrl(reader.result as string);
    reader.onerror = () => setLogoError("Couldn't read that file — try a different image.");
    reader.readAsDataURL(file);
  }

  function handleResetForm() {
    const blank = cloneEmptyData(template!);
    if (isInvoice) blank.design = formData.design; // keep the chosen style and colour
    setFormData(isInvoice && invoiceTools ? applyInvoiceDefaults(blank, invoiceTools) : blank);
    setLogoDataUrl(undefined); // back to the saved logo, if there is one
    setRenderStatus("idle");
    setRenderError(null);
  }

  function handleWizardDrafted(data: Record<string, unknown>) {
    const drafted = isInvoice ? { ...data, design: formData.design } : data; // an AI draft keeps the chosen look
    setFormData(isInvoice && invoiceTools ? applyInvoiceDefaults(drafted, invoiceTools) : drafted);
    setAiDraftReady(true);
    setScoreSeen(false);
    setSkipRegen(false);
    setBarPulse(true);
    setTimeout(() => setBarPulse(false), 12000);
    if (isResume) {
      setAtsRunToken((n) => n + 1); // score the AI draft straight away
      updateWorkspace({ resumeData: data }); // available to the cover letter
    }
    setRenderStatus("idle");
    setRenderError(null);
    setMode(isInvoice ? "manual" : "document");
    if (!isInvoice) setTimeout(() => document.querySelector(".mode-row, .preview-row")?.scrollIntoView({ behavior: "smooth", block: "start" }), 150);
  }

  async function handleRegenerate() {
    if (!template) return;
    setRegenerating(true);
    setRegenError(null);
    setRegenDone(false);
    try {
      const form = new FormData();
      form.append("templateId", template.id);
      const title = jobTitle.trim() || role?.title;
      if (title) form.append("roleTitle", title);
      if (role) form.append("roleGroupId", role.groupId);
      form.append("resumeText", resumeToText(formData));
      form.append(
        "notes",
        "This is the candidate's current resume. Keep every fact, employer, date and number exactly as written. Rewrite the summary and bullets so they speak to the job description." +
          (addedTerms.length ? ` The candidate confirmed these skills are true for them, so work them into the summary and bullets where they fit, and keep them in Skills: ${addedTerms.join(", ")}.` : "")
      );
      if (jobDescription.trim() && plan?.subscribed) form.append("jobDescription", jobDescription.trim());
      const res = await fetch("/api/resume/draft", { method: "POST", body: form });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error || `Request failed with status ${res.status}`);
      setFormData(body.data);
      updateWorkspace({ resumeData: body.data });
      setAddedTerms([]);
      setEditCount(0);
      setAtsRunToken((n) => n + 1);
      setMode("document");
      setRegenDone(true);
      // Take the person to the download button once the new version is on screen.
      setTimeout(() => {
        const el = document.getElementById("download-section");
        el?.scrollIntoView({ behavior: "smooth", block: "center" });
        el?.querySelector<HTMLElement>("button, a")?.focus({ preventScroll: true });
      }, 150);
    } catch (err) {
      setRegenError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setRegenerating(false);
    }
  }

  function switchMode(next: Mode) {
    setMode(next);
    if (next === "score") setScoreSeen(true);
    setPromptError(null);
    setRenderError(null);
  }

  const atsPanel = isResume ? (
        <AtsPanel
          templateId={template.id}
          data={formData}
          role={role}
          jobDescription={jobDescription}
          onJobDescriptionChange={setJobDescription}
          showJobDescription={mode !== "describe"}
          ready={validateDraft(template.id as TemplateId, formData) === null}
          plan={plan}
          runToken={atsRunToken}
          onKeywords={setKeywordMap}
          onScore={setAtsScore}
          editCount={editCount}
          onApplyEdit={(edits) => {
            const next: Record<string, unknown> = { ...formData };
            const jobs = Array.isArray(formData.experience) ? (formData.experience as Record<string, unknown>[]).map((j): Record<string, unknown> & { bullets: string[] } => ({ ...j, bullets: Array.isArray(j.bullets) ? [...(j.bullets as string[])] : [] })) : [];
            const contact = { ...((formData.contact ?? {}) as Record<string, unknown>) };
            let skills = Array.isArray(formData.skills) ? [...(formData.skills as string[])] : [];
            let changed = 0;
            for (const edit of edits) {
              const text = edit.text.trim();
              if (!text) continue;
              const r = Math.min(Math.max(edit.roleIndex ?? 0, 0), jobs.length - 1);
              if (edit.kind === "summary") next.summary = text;
              else if (edit.kind === "bullet" && r >= 0) (jobs[r].bullets as string[]).push(text);
              else if (edit.kind === "replaceBullet" && r >= 0 && edit.bulletIndex !== undefined && edit.bulletIndex < (jobs[r].bullets as string[]).length) (jobs[r].bullets as string[])[edit.bulletIndex] = text;
              else if (edit.kind === "contact" && edit.field) contact[edit.field] = text;
              else if (edit.kind === "date" && r >= 0 && (edit.field === "startDate" || edit.field === "endDate")) jobs[r][edit.field] = text;
              else if (edit.kind === "skills") {
                const add = text.split(",").map((x) => x.trim()).filter((x) => x && !skills.some((k) => k.toLowerCase() === x.toLowerCase()));
                skills = [...skills, ...add];
              } else continue;
              changed++;
            }
            if (!changed) return;
            next.experience = jobs;
            next.contact = contact;
            next.skills = skills;
            setFormData(next);
            setEditCount((n) => n + changed);
            setRegenDone(false);
            updateWorkspace({ resumeData: next });
            setRenderStatus("idle");
          }}
          addedTerms={addedTerms}
          onRegenerate={handleRegenerate}
          regenerating={regenerating}
          regenError={regenError}
          onAddSkill={(term) => {
            const skills = Array.isArray(formData.skills) ? (formData.skills as string[]) : [];
            if (skills.some((x) => String(x).toLowerCase() === term.toLowerCase())) return;
            const next = { ...formData, skills: [...skills, term] };
            setFormData(next);
            setAddedTerms((a) => [...a, term]);
            setRegenDone(false);
            updateWorkspace({ resumeData: next });
            setRenderStatus("idle");
          }}
        />
  ) : null;

  const toneOf = (n: number) => (n >= 70 ? "tone-good" : n >= 50 ? "tone-warn" : "tone-bad");
  const isEmptyDeep = (v: unknown): boolean =>
    typeof v === "string" ? !v.trim() : Array.isArray(v) ? v.every(isEmptyDeep) : v && typeof v === "object" ? Object.values(v as object).every(isEmptyDeep) : true;
  const isBlank = !isInvoice && isEmptyDeep(formData);
  const pendingRegen = isResume && !regenerating && (editCount > 0 || addedTerms.length > 0) && !skipRegen;
  const blockReason = regenerating
    ? "Your resume is being regenerated. Download will be available in a moment."
    : isBlank
    ? "There is nothing to download yet. Fill in your details or generate a draft first."
    : pendingRegen
    ? "You changed your resume. Regenerate it to include the changes, then download."
    : null;
  const goRegenerate = () => {
    switchMode("score");
    setTimeout(() => document.querySelector(".ats-regen")?.scrollIntoView({ behavior: "smooth", block: "center" }), 200);
  };

  const documentPane = isBlank ? (
    <div id="document-pane" className="empty-doc">
      <h3>There is no document yet</h3>
      <p>Your document appears here once you fill in your details or generate a draft.</p>
      <div className="preview-actions">
        <button type="button" className="submit-button" onClick={() => switchMode("describe")}>
          <Sparkles size={16} /> Describe it and let Sophie draft it
        </button>
        <button type="button" className="ghost-button" onClick={() => switchMode("manual")}>
          <PenLine size={14} /> Fill it in manually
        </button>
      </div>
    </div>
  ) : (
    <div id="document-pane">
      {aiDraftReady && (
        <section className="next-steps" aria-label="Check your draft">
          <h3><CheckCircle2 size={18} /> Your draft is ready. Check it before you download.</h3>
          <ol>
            <li>
              <strong>Read your document below.</strong> Sophie, your AI assistant, wrote it from what you gave her, so check the facts, dates and wording.{" "}
              <button type="button" className="link-button" onClick={() => switchMode("manual")}>Change details</button>
            </li>
            {isResume && (
              <li>
                <strong>Improve your ATS score.</strong> See how well it will read in applicant tracking systems and how closely it matches the job. Fix weak points there and the score updates.{" "}
                <button type="button" className="link-button" onClick={() => switchMode("score")}>
                  Open ATS score &amp; job match{atsScore !== null ? ` (now ${atsScore})` : ""}
                </button>
              </li>
            )}
            <li><strong>Download</strong> your file with the <strong>Download {template.fileExtension === "xlsx" ? "Excel" : "Word"} file</strong> button in the bar at the bottom of the screen (or under the document).</li>
          </ol>
        </section>
      )}
          {regenDone && (
            <div className="success-box" style={{ marginTop: 0, marginBottom: 20 }}>
              <CheckCircle2 size={15} /> Your resume was regenerated. Check it here, then download.
            </div>
          )}
          {(isResume || template.id === "cover-letter") && (() => {
            const contact = (formData.contact ?? {}) as Record<string, unknown>;
            const val = (k: string) => String(k === "fullName" ? contact.fullName ?? "" : formData[k] ?? "");
            const setVal = (k: string, v: string) => {
              setNeedTouched((t) => ({ ...t, [k]: true }));
              const next = k === "fullName" ? { ...formData, contact: { ...contact, fullName: v } } : { ...formData, [k]: v };
              setFormData(next);
              updateWorkspace({ resumeData: next });
              setRenderError(null);
              setRenderStatus("idle");
            };
            const wanted = [
              { k: "fullName", label: "Your name", placeholder: "Ada Lovelace" },
              ...(template.id === "cover-letter"
                ? [
                    { k: "companyName", label: "Company you are applying to", placeholder: "Nimbus Health" },
                    { k: "jobTitle", label: "Job title", placeholder: "Senior Data Analyst" },
                  ]
                : []),
            ].filter((w) => !val(w.k).trim() || needTouched[w.k]);
            if (wanted.length === 0) return null;
            return (
              <div className={`preview-needed${flashField ? " need-flash" : ""}`}>
                <strong>Needed before downloading</strong>
                <div className="field-grid">
                  {wanted.map((w) => (
                    <div key={w.k}>
                      <label className="field-label" htmlFor={`need-${w.k}`}>{w.label}</label>
                      <input id={`need-${w.k}`} type="text" value={val(w.k)} placeholder={w.placeholder} onChange={(e) => setVal(w.k, e.target.value)} />
                    </div>
                  ))}
                </div>
              </div>
            );
          })()}
          <ProtectedContent active={!canDownload}>
            <DocumentPreview template={template} data={formData} highlight={isResume ? keywordMap?.matched : undefined} />
          </ProtectedContent>
          <div className="preview-actions" id="download-section">
            {canDownload || !planLoaded ? (
              <button
                type="button"
                className={`submit-button${renderStatus === "rendering" ? " working" : ""}`}
                onClick={() => handleFormDownload(isInvoice ? "pdf" : undefined)}
                disabled={renderStatus === "rendering" || !planLoaded || Boolean(blockReason)}
              >
                {renderStatus === "rendering" ? <Loader2 size={16} className="spin" /> : <Download size={16} />}{" "}
                {renderStatus === "rendering"
                  ? "Preparing your file…"
                  : isInvoice
                  ? "Download PDF"
                  : `Download ${template.fileExtension === "xlsx" ? "Excel" : "Word"} file`}
              </button>
            ) : (
              <Link
                className="submit-button"
                href={plan?.signedIn ? "/pricing" : `/sign-in?callbackUrl=${encodeURIComponent(`/templates/${template.id}`)}`}
              >
                <Sparkles size={16} /> {plan?.signedIn ? "Subscribe to download" : "Sign in to subscribe"}
              </Link>
            )}
            <button type="button" className="ghost-button" onClick={() => switchMode("manual")}>
              <PenLine size={14} /> Change details
            </button>
          </div>
          {pendingRegen && (
            <div className="regen-block">
              <AlertCircle size={15} /> {blockReason}{" "}
              <button type="button" className="link-button" onClick={goRegenerate}>Go to Regenerate</button>
              {regenError && (
                <>
                  {" · "}
                  <button type="button" className="link-button" onClick={() => setSkipRegen(true)}>Download without regenerating</button>
                </>
              )}
            </div>
          )}
          {planLoaded && !canDownload && (
            <p className="field-hint">Everything here is free to fill in and preview. Downloading is part of the Pro plan.</p>
          )}
          {renderStatus === "done" && (
            <div className="success-box">
              <CheckCircle2 size={15} /> Done. Your file has downloaded.
            </div>
          )}
          {renderStatus === "error" && renderError && (
            <div className="error-box">
              <AlertCircle size={15} /> {renderError}
            </div>
          )}
    </div>
  );

  return (
    <main className={`shell shell-wide${!isInvoice && mode !== "describe" ? " has-action-bar" : ""}`} style={{ "--page-accent": CATEGORY_COLOR[template.category] } as React.CSSProperties}>
      <BackLink />

      <div className="detail-header">
        <h1>{template.name}</h1>
        <span className="tag" style={{ background: CATEGORY_COLOR[template.category] }}>
          {CategoryIcon && <CategoryIcon size={13} />} {template.category === "PM docs" ? "Project Management Templates" : template.category}
        </span>
      </div>
      <p className="detail-desc">{template.description}</p>

      <div className="preview-row">
      <div className="mode-switch" role="tablist" aria-label="Input mode" data-tour="tabs">
        <button
          type="button"
          role="tab"
          aria-selected={mode === "describe"}
          data-tour="tab-describe"
          className={`mode-option${mode === "describe" ? " mode-active" : ""}`}
          style={isInvoice ? { order: 2 } : undefined}
          onClick={() => switchMode("describe")}
        >
          <Sparkles size={15} /> Ask Sophie
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === "manual"}
          data-tour="tab-manual"
          className={`mode-option${mode === "manual" ? " mode-active" : ""}`}
          onClick={() => switchMode("manual")}
        >
          <PenLine size={15} /> Fill in manually
        </button>
        {!isInvoice && (
          <button
            type="button"
            role="tab"
            aria-selected={mode === "document"}
          data-tour="tab-document"
            className={`mode-option${mode === "document" ? " mode-active" : ""}`}
            onClick={() => switchMode("document")}
          >
            <FileText size={15} /> Your document
          </button>
        )}
        {isResume && (
          <button
            type="button"
            role="tab"
            aria-selected={mode === "score"}
          data-tour="tab-score"
            className={`mode-option${mode === "score" ? " mode-active" : ""}`}
            onClick={() => switchMode("score")}
          >
            <Gauge size={15} /> ATS score &amp; job match
            {atsScore !== null && <span className={`tab-score ${toneOf(atsScore)}`}>{atsScore}</span>}
            {aiDraftReady && !scoreSeen && <span className="tab-hint">Improve</span>}
          </button>
        )}
      </div>
      <button type="button" className="ghost-button" onClick={() => setPreviewOpen(true)} data-tour="preview-blank">
        <Eye size={14} /> Preview blank template
      </button>
      {canDownload ? (
        <button type="button" className="ghost-button" onClick={handleBlankDownload} disabled={renderStatus === "rendering"}>
          <Download size={14} /> Download blank template
        </button>
      ) : (
        <Link className="ghost-button" href={plan?.signedIn ? "/pricing" : `/sign-in?callbackUrl=${encodeURIComponent(`/templates/${template.id}`)}`}>
          <Download size={14} /> Download blank template
        </Link>
      )}
      </div>

      <PreviewModal open={previewOpen} onClose={() => setPreviewOpen(false)} title={template.name}>
        <ProtectedContent>
          {hasBlankDocument(template) ? <BlankDocument template={template} /> : <TemplateOutline template={template} />}
        </ProtectedContent>
      </PreviewModal>

      {mode === "describe" && isResume && (
        <ResumeWizard
          templateId={template.id}
          placeholder={template.placeholder}
          plan={plan}
          role={role}
          onRoleChange={setRole}
          jobDescription={jobDescription}
          onJobDescriptionChange={setJobDescription}
          onDrafted={handleWizardDrafted}
        />
      )}

      {mode === "describe" && isCoverLetter && (
        <CoverLetterWizard
          templateId={template.id}
          placeholder={template.placeholder}
          plan={plan}
          role={role}
          onRoleChange={setRole}
          jobDescription={jobDescription}
          onJobDescriptionChange={setJobDescription}
          onDrafted={handleWizardDrafted}
        />
      )}

      {mode === "describe" && isInvoice && (
        <InvoiceWizard
          templateId={template.id}
          placeholder={template.placeholder}
          plan={plan}
          tools={invoiceTools}
          onDrafted={handleWizardDrafted}
        />
      )}

      {mode === "describe" && !isResume && !isCoverLetter && !isInvoice && (
        <>
          <label className="field-label" htmlFor="describe-prompt">
            {isPMDoc
              ? "Describe the project and what this document should cover"
              : "Describe what you need"}
          </label>
          <textarea
            id="describe-prompt"
            value={promptText}
            onChange={(e) => setPromptText(e.target.value)}
            placeholder={template.placeholder}
            disabled={promptStatus === "working"}
          />
          <p className="field-hint">
            {isPMDoc
              ? "This template follows standard PMBOK-style sections. Give the details and it generates directly — no form to fill in."
              : "Be as specific as you can — names, dates, and numbers you mention will be used exactly. You'll land on the form afterward to review or fix anything."}
          </p>

          <div className="submit-row">
            <button
              className="submit-button"
              onClick={handleDescribeSubmit}
              disabled={promptStatus === "working" || !promptText.trim()}
            >
              <Download size={16} />
              {promptStatus === "working"
                ? "Sophie is writing…"
                : isPMDoc
                ? "Let Sophie draft it"
                : "Let Sophie fill the form"}
            </button>
          </div>

          {promptStatus === "working" && (
            <DraftProgress
              title={isPMDoc ? "Sophie is writing your document" : "Sophie is drafting"}
              steps={
                isPMDoc
                  ? [
                      { label: "Reading your description", after: 0 },
                      { label: "Writing the sections", after: 3 },
                      { label: "Checking the draft", after: 14 },
                      { label: canDownload ? `Building your ${template.fileExtension === "xlsx" ? "Excel" : "Word"} file` : "Preparing your draft for review", after: 18 },
                    ]
                  : [
                      { label: "Reading your description", after: 0 },
                      { label: "Filling in the form", after: 3 },
                      { label: "Checking the draft", after: 14 },
                    ]
              }
              hint="This usually takes 15 to 30 seconds. Keep this page open."
            />
          )}

          {promptStatus === "error" && promptError && (
            <div className="error-box">
              <AlertCircle size={15} /> {promptError}
            </div>
          )}
        </>
      )}

      {mode === "manual" && (
        <div>
          {aiDraftReady && (
            <div className="success-box" style={{ marginTop: 0, marginBottom: 20 }}>
              <CheckCircle2 size={15} /> Your draft is ready. Check each section and fix anything that isn&rsquo;t right, and the document next to it updates as you go.
            </div>
          )}

          {isInvoice && (
            <InvoiceTools
              plan={plan}
              tools={invoiceTools}
              reload={reloadInvoiceTools}
              logo={effectiveLogo}
              formData={formData}
              setFormData={setFormData}
            />
          )}

          {isInvoice && (
            <InvoiceLook
              design={formData.design}
              onDesign={(next: InvoiceDesign) => setFormData((d) => ({ ...d, design: next }))}
              logoDataUrl={effectiveLogo}
              logoIsSaved={logoDataUrl === undefined && savedLogo !== null}
              logoError={logoError}
              onLogoSelect={handleLogoSelect}
              onLogoRemove={() => setLogoDataUrl(null)}
            />
          )}

          <div className="draft-form">
            {template.id === "raci-matrix" ? (
              <RaciForm value={formData} onChange={setFormData} />
            ) : (
            <SchemaForm
              shape={template.emptyData}
              value={isInvoice ? Object.fromEntries(Object.entries(formData).filter(([k]) => k !== "design")) : formData}
              onChange={(next) => setFormData((prev) => (isInvoice ? { ...next, design: prev.design } : next))}
              suggestions={skillSuggestions}
              datePickers={isPMDoc}
            />
            )}
          </div>

          {isInvoice && <InvoiceTotals data={formData} />}

          <div className="submit-row">
            {isInvoice ? (
              canDownload || !planLoaded ? (
                <>
                  <button className="submit-button" onClick={() => handleFormDownload("pdf")} disabled={renderStatus === "rendering" || !planLoaded}>
                    <Download size={16} /> {renderStatus === "rendering" ? "Preparing…" : "Download PDF"}
                  </button>
                  <button type="button" className="ghost-button" onClick={() => handleFormDownload()} disabled={renderStatus === "rendering" || !planLoaded}>
                    <Download size={14} /> Download Excel
                  </button>
                </>
              ) : (
                <Link className="submit-button" href={plan?.signedIn ? "/pricing" : `/sign-in?callbackUrl=${encodeURIComponent(`/templates/${template.id}`)}`}>
                  <Sparkles size={16} /> {plan?.signedIn ? "Subscribe to download" : "Sign in to subscribe"}
                </Link>
              )
            ) : null}
            <button type="button" className="ghost-button" onClick={handleResetForm}>
              <RotateCcw size={14} /> Clear form
            </button>
          </div>

          {planLoaded && !canDownload && (
            <p className="field-hint">Filling in and previewing are free. Downloading is part of the Pro plan.</p>
          )}

          {renderStatus === "rendering" && (
            <DraftProgress
              title="Building your file"
              steps={[
                { label: "Checking your entries", after: 0 },
                { label: `Building the ${template.fileExtension === "xlsx" ? "Excel" : "Word"} file`, after: 1 },
              ]}
              hint="Your download starts as soon as the file is ready."
            />
          )}

          {renderStatus === "done" && (
            <div className="success-box">
              <CheckCircle2 size={15} /> Done — your file has downloaded.
              {isInvoice
                ? " The Excel version uses live formulas, so changing a quantity or price in it updates the totals."
                : " Edit the fields above to try a variation."}
            </div>
          )}
          {renderStatus === "error" && renderError && (
            <div className="error-box">
              <AlertCircle size={15} /> {renderError}
            </div>
          )}

        </div>
      )}

      {!isInvoice && <div hidden={mode !== "document"}>{documentPane}</div>}
      {isResume && (
        <div hidden={mode !== "score"}>
          <section className="score-intro" aria-label="How to raise your score">
            <h3>Raise your score here</h3>
            <ul>
              <li>Use <strong>Fix with Sophie</strong> under any check that is not green, and <strong>Improve with Sophie</strong> under any job duty that is not covered.</li>
              <li>Select the missing keywords that are true for you to add them to your skills.</li>
              <li>The score, the job match and your document update as soon as you apply a change. Then regenerate for a polished version, or download.</li>
            </ul>
          </section>
          {atsPanel}
        </div>
      )}

      {!isInvoice && mode !== "describe" && (
        <div className={`action-bar${barPulse && !blockReason ? " action-bar-pulse" : ""}`} role="region" aria-label="Download your document">
          <div className="action-bar-info">
            {isResume && atsScore !== null && (
              <button type="button" className={`action-score ${toneOf(atsScore)}`} onClick={() => switchMode("score")}>
                <Gauge size={14} /> ATS score <strong>{atsScore}</strong>
              </button>
            )}
            {blockReason ? (
              <span className="action-error">
                <AlertCircle size={14} /> {blockReason}{" "}
                {pendingRegen && <button type="button" className="link-button" onClick={goRegenerate}>Go to Regenerate</button>}
                {pendingRegen && regenError && (
                  <button type="button" className="link-button" onClick={() => setSkipRegen(true)}>Download without regenerating</button>
                )}
              </span>
            ) : barPulse && renderStatus !== "done" ? (
              <span className="action-hint">Your document is ready. Download it here <span aria-hidden="true">→</span></span>
            ) : null}
            {renderStatus === "error" && renderError && !blockReason && <span className="action-error"><AlertCircle size={14} /> {renderError}</span>}
            {renderStatus === "done" && <span className="action-done"><CheckCircle2 size={14} /> Your file has downloaded.</span>}
          </div>
          {canDownload || !planLoaded ? (
            <button
              type="button"
              className={`submit-button${renderStatus === "rendering" ? " working" : ""}`}
              onClick={() => {
                const problem = validateDraft(template.id as TemplateId, formData);
                if (problem) {
                  showProblem(problem);
                  return;
                }
                setBarPulse(false);
                handleFormDownload();
              }}
              disabled={renderStatus === "rendering" || !planLoaded || Boolean(blockReason)}
            >
              {renderStatus === "rendering" ? <Loader2 size={16} className="spin" /> : <Download size={16} />}{" "}
              {renderStatus === "rendering" ? "Preparing…" : `Download ${template.fileExtension === "xlsx" ? "Excel" : "Word"} file`}
            </button>
          ) : (
            <Link className="submit-button" href={plan?.signedIn ? "/pricing" : `/sign-in?callbackUrl=${encodeURIComponent(`/templates/${template.id}`)}`}>
              <Sparkles size={16} /> {plan?.signedIn ? "Subscribe to download" : "Sign in to subscribe"}
            </Link>
          )}
        </div>
      )}
      {regenerating && (
        <DraftProgress
          title="Regenerating your resume"
          steps={[
            { label: "Reading the job description", after: 0 },
            { label: "Working your changes into the summary", after: 3 },
            { label: "Rewriting the bullets around the job", after: 9 },
            { label: "Keeping your facts, dates and numbers", after: 16 },
          ]}
          hint="This usually takes 15 to 30 seconds. Keep this page open."
        />
      )}
    </main>
  );
}
