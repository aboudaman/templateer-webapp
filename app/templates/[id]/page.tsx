"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft, Sparkles, PenLine, Download, RotateCcw,
  CheckCircle2, AlertCircle, ImageUp,
} from "lucide-react";
import { TEMPLATE_META, TemplateMeta } from "@/lib/templateMeta";
import { validateDraft } from "@/lib/validateDraft";
import { TemplateId } from "@/lib/schemas/types";
import SchemaForm from "@/app/components/SchemaForm";
import { CATEGORY_ICONS } from "@/app/components/fieldIcons";

const CATEGORY_COLOR: Record<TemplateMeta["category"], string> = {
  Resume: "var(--accent-resume)",
  Invoice: "var(--accent-invoice)",
  "PM docs": "var(--accent-pm)",
};

type Mode = "describe" | "manual";
type Status = "idle" | "working" | "error";
type RenderStatus = "idle" | "rendering" | "done" | "error";

const MAX_LOGO_BYTES = 2 * 1024 * 1024; // 2MB

function cloneEmptyData(template: TemplateMeta): Record<string, any> {
  return JSON.parse(JSON.stringify(template.emptyData));
}

async function draftFromPrompt(templateId: string, prompt: string): Promise<Record<string, any>> {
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
  data: Record<string, any>,
  logoBase64?: string
): Promise<void> {
  const response = await fetch("/api/render", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ templateId, data, ...(logoBase64 ? { logoBase64 } : {}) }),
  });
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(body.error || `Request failed with status ${response.status}`);
  }
  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${templateId}.${fileExtension}`;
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
  const CategoryIcon = template ? CATEGORY_ICONS[template.category] : null;

  // PM docs default to describe-and-generate (no form needed for a standard
  // PMBOK-style doc); Resume/Invoice/Cover Letter default to filling the
  // form directly, since those benefit from per-field editing.
  const [mode, setMode] = useState<Mode>(() => (isPMDoc ? "describe" : "manual"));

  const [formData, setFormData] = useState<Record<string, any>>(() =>
    template ? cloneEmptyData(template) : {}
  );

  const [promptText, setPromptText] = useState("");
  const [promptStatus, setPromptStatus] = useState<Status>("idle");
  const [promptError, setPromptError] = useState<string | null>(null);

  const [renderStatus, setRenderStatus] = useState<RenderStatus>("idle");
  const [renderError, setRenderError] = useState<string | null>(null);

  const [logoDataUrl, setLogoDataUrl] = useState<string | null>(null);
  const [logoError, setLogoError] = useState<string | null>(null);

  if (!template) {
    return (
      <main className="shell">
        <Link href="/" className="back-link">
          <ArrowLeft size={15} /> Back to index
        </Link>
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
        await renderAndDownload(template.id, template.fileExtension, data);
        setPromptStatus("idle");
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

  async function handleFormDownload() {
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
        isInvoice && logoDataUrl ? logoDataUrl : undefined
      );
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
    setFormData(cloneEmptyData(template!));
    setLogoDataUrl(null);
    setRenderStatus("idle");
    setRenderError(null);
  }

  function switchMode(next: Mode) {
    setMode(next);
    setPromptError(null);
    setRenderError(null);
  }

  return (
    <main className="shell shell-wide" style={{ "--page-accent": CATEGORY_COLOR[template.category] } as React.CSSProperties}>
      <Link href="/" className="back-link">
        <ArrowLeft size={15} /> Back to index
      </Link>

      <div className="detail-header">
        <h1>{template.name}</h1>
        <span className="tag" style={{ background: CATEGORY_COLOR[template.category] }}>
          {CategoryIcon && <CategoryIcon size={13} />} {template.category}
        </span>
      </div>
      <p className="detail-desc">{template.description}</p>

      <div className="mode-switch" role="tablist" aria-label="Input mode">
        <button
          type="button"
          role="tab"
          aria-selected={mode === "describe"}
          className={`mode-option${mode === "describe" ? " mode-active" : ""}`}
          onClick={() => switchMode("describe")}
        >
          <Sparkles size={15} /> Describe with AI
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

      {mode === "describe" && (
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

          {promptStatus === "error" && promptError && (
            <div className="error-box">
              <AlertCircle size={15} /> {promptError}
            </div>
          )}
        </>
      )}

      {mode === "manual" && (
        <>
          {isInvoice && (
            <div className="logo-upload">
              <label className="field-label">Company logo (optional)</label>
              {logoDataUrl ? (
                <div className="logo-preview">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={logoDataUrl} alt="Logo preview" />
                  <button type="button" className="ghost-button danger" onClick={() => setLogoDataUrl(null)}>
                    Remove
                  </button>
                </div>
              ) : (
                <div className="logo-drop">
                  <ImageUp size={18} />
                  <input type="file" accept="image/png,image/jpeg" onChange={handleLogoSelect} />
                </div>
              )}
              <p className="field-hint">PNG or JPEG, up to 2MB. Appears at the top of the invoice.</p>
              {logoError && <p className="field-hint field-error">{logoError}</p>}
            </div>
          )}

          <div className="draft-form">
            <SchemaForm value={formData} onChange={setFormData} />
          </div>

          <div className="submit-row">
            <button className="submit-button" onClick={handleFormDownload} disabled={renderStatus === "rendering"}>
              <Download size={16} /> {renderStatus === "rendering" ? "Generating…" : "Generate & download"}
            </button>
            <button type="button" className="ghost-button" onClick={handleResetForm}>
              <RotateCcw size={14} /> Clear form
            </button>
          </div>

          {renderStatus === "done" && (
            <div className="success-box">
              <CheckCircle2 size={15} /> Done — your file has downloaded. Edit the fields above to try a variation.
            </div>
          )}
          {renderStatus === "error" && renderError && (
            <div className="error-box">
              <AlertCircle size={15} /> {renderError}
            </div>
          )}
        </>
      )}
    </main>
  );
}
