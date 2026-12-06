"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  Sparkles, PenLine, Download, RotateCcw, Eye,
  CheckCircle2, AlertCircle,
} from "lucide-react";
import { TEMPLATE_META, TemplateMeta } from "@/lib/templateMeta";
import { validateDraft } from "@/lib/validateDraft";
import { TemplateId } from "@/lib/schemas/types";
import SchemaForm from "@/app/components/SchemaForm";
import RaciForm from "@/app/components/RaciForm";
import DraftProgress from "@/app/components/DraftProgress";
import PreviewModal from "@/app/components/PreviewModal";
import TemplateOutline from "@/app/components/TemplateOutline";
import { CATEGORY_ICONS } from "@/app/components/fieldIcons";
import BackLink from "@/app/components/BackLink";
import ResumeWizard from "@/app/components/resume/ResumeWizard";
import CoverLetterWizard from "@/app/components/resume/CoverLetterWizard";
import AtsPanel from "@/app/components/resume/AtsPanel";
import type { Plan } from "@/app/components/resume/JobDescriptionField";
import { keywordsForSelection, RoleSelection } from "@/lib/resume/categories";
import { updateWorkspace, useWorkspace } from "@/lib/resume/workspace";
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

type Mode = "describe" | "manual";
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
  const { role, jobDescription } = useWorkspace();
  const setRole = (next: RoleSelection | null) => updateWorkspace({ role: next });
  const setJobDescription = (next: string) => updateWorkspace({ jobDescription: next });
  const [atsRunToken, setAtsRunToken] = useState(0);
  const [aiDraftReady, setAiDraftReady] = useState(false);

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
          setMode("manual");
        }
      } else {
        // Resume/Invoice: hand off to the manual view so they can review/edit before downloading.
        setPromptStatus("idle");
        setMode("manual");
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
      setRenderError(validationError);
      setRenderStatus("error");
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
    if (isResume) {
      setAtsRunToken((n) => n + 1); // score the AI draft straight away
      updateWorkspace({ resumeData: data }); // available to the cover letter
    }
    setRenderStatus("idle");
    setRenderError(null);
    setMode("manual");
  }

  function switchMode(next: Mode) {
    setMode(next);
    setPromptError(null);
    setRenderError(null);
  }

  return (
    <main className="shell shell-wide" style={{ "--page-accent": CATEGORY_COLOR[template.category] } as React.CSSProperties}>
      <BackLink />

      <div className="detail-header">
        <h1>{template.name}</h1>
        <span className="tag" style={{ background: CATEGORY_COLOR[template.category] }}>
          {CategoryIcon && <CategoryIcon size={13} />} {template.category === "PM docs" ? "Project Management Templates" : template.category}
        </span>
      </div>
      <p className="detail-desc">{template.description}</p>

      <div className="preview-row">
      <div className="mode-switch" role="tablist" aria-label="Input mode">
        <button
          type="button"
          role="tab"
          aria-selected={mode === "describe"}
          className={`mode-option${mode === "describe" ? " mode-active" : ""}`}
          style={isInvoice ? { order: 2 } : undefined}
          onClick={() => switchMode("describe")}
        >
          <Sparkles size={15} /> {isInvoice ? "Draft with AI" : "Describe with AI"}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === "manual"}
          className={`mode-option${mode === "manual" ? " mode-active" : ""}`}
          onClick={() => switchMode("manual")}
        >
          <PenLine size={15} /> Fill in manually
        </button>
      </div>
      <button type="button" className="ghost-button" onClick={() => setPreviewOpen(true)}>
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
        <TemplateOutline template={template} />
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
                ? "Generating…"
                : isPMDoc
                ? "Generate document"
                : "Fill form with AI"}
            </button>
          </div>

          {promptStatus === "working" && (
            <DraftProgress
              title={isPMDoc ? "Generating your document" : "Drafting with AI"}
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
        <>
          {aiDraftReady && (
            <div className="success-box" style={{ marginTop: 0, marginBottom: 20 }}>
              <CheckCircle2 size={15} /> Your draft is ready. Check each section, fix anything that isn&rsquo;t right, then generate your file.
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
            {canDownload || !planLoaded ? (
              <>
                <button
                  className="submit-button"
                  onClick={() => handleFormDownload(isInvoice ? "pdf" : undefined)}
                  disabled={renderStatus === "rendering" || !planLoaded}
                >
                  <Download size={16} />{" "}
                  {renderStatus === "rendering" ? "Generating…" : isInvoice ? "Download PDF" : "Generate & download"}
                </button>
                {isInvoice && (
                  <button type="button" className="ghost-button" onClick={() => handleFormDownload()} disabled={renderStatus === "rendering" || !planLoaded}>
                    <Download size={14} /> Download Excel
                  </button>
                )}
              </>
            ) : (
              <Link
                className="submit-button"
                href={plan?.signedIn ? "/pricing" : `/sign-in?callbackUrl=${encodeURIComponent(`/templates/${template.id}`)}`}
              >
                <Sparkles size={16} /> {plan?.signedIn ? "Subscribe to download" : "Sign in to subscribe"}
              </Link>
            )}
            <button type="button" className="ghost-button" onClick={handleResetForm}>
              <RotateCcw size={14} /> Clear form
            </button>
          </div>

          {planLoaded && !canDownload && (
            <p className="field-hint">Filling in and previewing are free. Downloading is part of the Pro plan.</p>
          )}

          {renderStatus === "rendering" && isPMDoc && (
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

        </>
      )}

      {isResume && (
        <AtsPanel
          templateId={template.id}
          data={formData}
          role={role}
          jobDescription={jobDescription}
          onJobDescriptionChange={setJobDescription}
          showJobDescription={mode === "manual"}
          ready={validateDraft(template.id as TemplateId, formData) === null}
          plan={plan}
          runToken={atsRunToken}
        />
      )}
    </main>
  );
}
