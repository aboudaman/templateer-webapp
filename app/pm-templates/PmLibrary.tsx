"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { FileSpreadsheet, FileText, Search } from "lucide-react";
import type { PmTemplateSummary } from "@/lib/pm/types";
import { AREAS } from "@/lib/pm/types";

const PAGE = 12;

function matches(t: PmTemplateSummary, words: string[]): boolean {
  const hay = `${t.name} ${t.description} ${t.area} ${t.group} ${t.keywords ?? ""} ${t.format === "docx" ? "word" : "excel"}`.toLowerCase();
  return words.every((w) => hay.includes(w));
}

export default function PmLibrary({ templates }: { templates: PmTemplateSummary[] }) {
  const [query, setQuery] = useState("");
  const [area, setArea] = useState<string>("All");
  const [visible, setVisible] = useState(PAGE);

  const results = useMemo(() => {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    return templates.filter((t) => (area === "All" || t.area === area) && matches(t, words));
  }, [templates, query, area]);

  const shown = results.slice(0, visible);

  return (
    <>
      <div className="pm-tools">
        <div className="pm-search">
          <Search size={16} aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setVisible(PAGE);
            }}
            placeholder="Search templates, for example risk, budget or stakeholder"
            aria-label="Search project templates"
          />
        </div>
        <div className="pm-chips" role="group" aria-label="Filter by knowledge area">
          {["All", ...AREAS].map((a) => (
            <button
              key={a}
              type="button"
              className="pm-chip"
              aria-pressed={area === a}
              onClick={() => {
                setArea(a);
                setVisible(PAGE);
              }}
            >
              {a}
            </button>
          ))}
        </div>
      </div>

      <p className="pm-count" aria-live="polite">
        {results.length === 0
          ? "No templates match."
          : `Showing ${shown.length} of ${results.length} ${results.length === 1 ? "template" : "templates"}`}
      </p>

      {results.length === 0 ? (
        <p className="pm-empty">Try a shorter search, or choose All to see every area.</p>
      ) : (
        <div className="template-grid">
          {shown.map((t) => (
            <Link
              href={`/pm-templates/${t.slug}`}
              className="template-card"
              key={t.slug}
              style={{ "--card-accent": "var(--accent-pm)" } as React.CSSProperties}
            >
              <div className="template-card-bar" />
              <div className="template-card-body">
                <div className="template-card-top">
                  <span className="template-name">{t.name}</span>
                  <span className="template-format">
                    {t.format === "docx" ? <FileText size={12} /> : <FileSpreadsheet size={12} />}
                    {t.format === "docx" ? "Word" : "Excel"}
                  </span>
                </div>
                <p className="template-desc">{t.description}</p>
                <div className="pm-meta">
                  <span className="pm-tag">{t.area}</span>
                  <span className="pm-tag">{t.group}</span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}

      {visible < results.length && (
        <div className="pm-more">
          <button type="button" className="ghost-button" onClick={() => setVisible((v) => v + PAGE)}>
            Show more ({results.length - visible} left)
          </button>
        </div>
      )}
    </>
  );
}
