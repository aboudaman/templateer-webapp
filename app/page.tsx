import Link from "next/link";
import { FileText, FileSpreadsheet } from "lucide-react";
import { TEMPLATE_META, TemplateMeta } from "@/lib/templateMeta";
import { CATEGORY_ICONS } from "@/app/components/fieldIcons";

const CATEGORY_ACCENT: Record<TemplateMeta["category"], string> = {
  Resume: "var(--accent-resume)",
  Invoice: "var(--accent-invoice)",
  "PM docs": "var(--accent-pm)",
};

const CATEGORY_ORDER: TemplateMeta["category"][] = ["Resume", "Invoice", "PM docs"];

export default function HomePage() {
  return (
    <main className="shell shell-wide">
      <div className="masthead">
        <h1>Templateer</h1>
        <p>Fill in a guided form or describe what you need — get back a properly formatted file, ready to send.</p>
      </div>

      {CATEGORY_ORDER.map((category) => {
        const items = TEMPLATE_META.filter((t) => t.category === category);
        const accent = CATEGORY_ACCENT[category];
        const Icon = CATEGORY_ICONS[category];
        return (
          <div className="category-block" key={category}>
            <div className="category-label">
              <Icon size={17} color={accent} />
              {category}
            </div>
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
          </div>
        );
      })}
    </main>
  );
}
