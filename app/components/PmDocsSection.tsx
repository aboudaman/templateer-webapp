"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { FileSpreadsheet, FileText, Search, X } from "lucide-react";
import type { PmCard } from "@/lib/pm/cards";

const PAGE = 12;

/**
 * The "PM docs" cards on the home page: the AI-assisted templates first, then the PMBOK
 * library, with a search box and a "Show more" button because there are many.
 */
export default function PmDocsSection({ cards, accent }: { cards: PmCard[]; accent: string }) {
  const [query, setQuery] = useState("");
  const [visible, setVisible] = useState(PAGE);

  const results = useMemo(() => {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    return cards.filter((c) => {
      const hay = `${c.name} ${c.description} ${c.tag ?? ""} ${c.keywords ?? ""} ${c.format === "docx" ? "word" : "excel"}`.toLowerCase();
      return words.every((w) => hay.includes(w));
    });
  }, [cards, query]);

  const shown = results.slice(0, visible);

  return (
    <>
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
          aria-label="Search project management templates"
        />
        {query && (
          <button
            type="button"
            className="pm-search-clear"
            aria-label="Clear search"
            onClick={() => {
              setQuery("");
              setVisible(PAGE);
            }}
          >
            <X size={16} />
          </button>
        )}
      </div>
      <p className="pm-count" aria-live="polite">
        {results.length === 0
          ? "No templates match."
          : `Showing ${shown.length} of ${results.length} ${results.length === 1 ? "template" : "templates"}`}
      </p>

      <div className="template-grid">
        {shown.map((c) => (
          <Link
            href={c.href}
            className="template-card"
            key={c.href}
            style={{ "--card-accent": accent } as React.CSSProperties}
          >
            <div className="template-card-bar" />
            <div className="template-card-body">
              <div className="template-card-top">
                <span className="template-name">{c.name}</span>
                <span className="template-format">
                  {c.format === "docx" ? <FileText size={12} /> : <FileSpreadsheet size={12} />}
                  {c.format === "docx" ? "Word" : "Excel"}
                </span>
              </div>
              <p className="template-desc">{c.description}</p>
              {c.tag && (
                <div className="pm-meta">
                  <span className="pm-tag">{c.tag}</span>
                </div>
              )}
            </div>
          </Link>
        ))}
      </div>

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
