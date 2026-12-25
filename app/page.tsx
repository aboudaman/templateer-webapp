import Link from "next/link";
import { FileText, FileSpreadsheet } from "lucide-react";
import { TEMPLATE_META, TemplateMeta } from "@/lib/templateMeta";
import { pmSummaries } from "@/lib/pm/catalog";
import { CATEGORY_ICONS } from "@/app/components/fieldIcons";
import PmDocsSection from "@/app/components/PmDocsSection";
import { libraryCards, type PmCard } from "@/lib/pm/cards";
import "./pm-templates/pm.css";

const CATEGORY_ACCENT: Record<TemplateMeta["category"], string> = {
  Resume: "var(--accent-resume)",
  Invoice: "var(--accent-invoice)",
  "PM docs": "var(--accent-pm)",
};

const CATEGORY_LABEL: Partial<Record<TemplateMeta["category"], string>> = { "PM docs": "Project Management Templates" };
const CATEGORY_ORDER: TemplateMeta["category"][] = ["Resume", "Invoice", "PM docs"];

export default function HomePage() {
  return (
    <main className="shell shell-wide">
      <div className="masthead">
        <h1>Resumes, invoices and project documents, ready in minutes</h1>
        <p>
          Choose a template, fill in a guided form or let Sophie, your AI assistant, draft it from a short description, then download a
          finished Word or Excel file. You can try every template and preview it free. Downloading is part of the Pro plan.
        </p>
      </div>

      {CATEGORY_ORDER.map((category) => {
        const items = TEMPLATE_META.filter((t) => t.category === category);
        const accent = CATEGORY_ACCENT[category];
        const Icon = CATEGORY_ICONS[category];
        return (
          <div className="category-block" key={category} id={category === "PM docs" ? "pm-docs" : undefined}>
            <div className="category-label">
              <Icon size={17} color={accent} />
              {CATEGORY_LABEL[category] ?? category}
            </div>

            {category === "PM docs" ? (
              <PmDocsSection
                accent={accent}
                cards={[
                  ...items.map<PmCard>((t) => ({
                    href: `/templates/${t.id}`,
                    name: t.name,
                    description: t.description,
                    format: t.fileExtension,
                  })),
                  ...libraryCards(pmSummaries()),
                ]}
              />
            ) : (
              <div className="template-grid">
                {items.map((template) => (
                  <Link
                    href={`/templates/${template.id}`}
                    className="template-card"
                    key={template.id}
                    style={{ "--card-accent": accent } as React.CSSProperties}
                  >
                    <div className="template-card-bar" />
                    <div className="template-card-body">
                      <div className="template-card-top">
                        <span className="template-name">{template.name}</span>
                        <span className="template-format">
                          {template.fileExtension === "docx" ? <FileText size={12} /> : <FileSpreadsheet size={12} />}
                          {template.fileExtension === "docx" ? "Word" : "Excel"}
                        </span>
                      </div>
                      <p className="template-desc">{template.description}</p>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        );
      })}

      <aside className="coming-soon" aria-label="More templates coming soon">
        <h2>More templates are on the way</h2>
        <p>We add new resume, business and project management templates regularly. Please check back soon.</p>
      </aside>
    </main>
  );
}
