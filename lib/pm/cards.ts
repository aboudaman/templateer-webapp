import type { PmTemplateSummary } from "./types";

/** One card in the home page's PM docs section. */
export interface PmCard {
  href: string;
  name: string;
  description: string;
  format: "docx" | "xlsx";
  tag?: string; // knowledge area, library templates only
  keywords?: string;
}

/** Library summaries become cards that link to their preview page. */
export function libraryCards(templates: PmTemplateSummary[]): PmCard[] {
  return templates.map((t) => ({
    href: `/pm-templates/${t.slug}`,
    name: t.name,
    description: t.description,
    format: t.format,
    tag: t.area,
    keywords: `${t.group} ${t.keywords ?? ""}`,
  }));
}
