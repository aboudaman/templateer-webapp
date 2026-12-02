export const AREAS = [
  "Integration",
  "Scope",
  "Schedule",
  "Cost",
  "Quality",
  "Resources",
  "Communications",
  "Stakeholders",
  "Risk",
  "Procurement",
] as const;
export type Area = (typeof AREAS)[number];

export const GROUPS = ["Initiating", "Planning", "Executing", "Monitoring & Controlling", "Closing"] as const;
export type Group = (typeof GROUPS)[number];

export type Block =
  /** Header details to fill in: label on the left, blank value on the right. */
  | { kind: "fields"; items: string[] }
  /** A narrative section. `hint` says what to write there. */
  | { kind: "text"; label: string; hint: string; lines?: number }
  /**
   * A table with blank rows. `firstCol` pre-fills the first column (and sets the row count).
   * `calc` makes a column an Excel formula; use {Column name} to refer to another column in the same row.
   * `sum` adds a total row under those columns (Excel only).
   */
  | {
      kind: "table";
      label?: string;
      cols: string[];
      rows?: number;
      firstCol?: string[];
      calc?: Record<string, string>;
      sum?: string[];
      /** Percent columns: "50" and "50%" both become 50%. */
      pct?: string[];
      /** Excel only: calculated columns that draw a text progress bar (use REPT); they get the accent colour. */
      bars?: string[];
      /** Excel only: colour a column when the condition holds. {Column name} refers to a column in the same row. */
      cf?: Array<{ col: string; when: string; color: CfColor }>;
      /** Excel only: a weekly Gantt chart that shades itself from the start and end dates, with progress and a today marker. */
      gantt?: { start: string; end: string; progress: string; weeks?: number };
      /** Shown under the table on the page: what the downloaded file adds. */
      note?: string;
    }
  /** Excel only: a probability by impact grid that counts the risks in the table above it. */
  | { kind: "heatmap"; label: string; probCol: string; impactCol: string }
  | { kind: "checklist"; label: string; items: string[] };

export type CfColor = "green" | "amber" | "red";

export interface PmTemplate {
  slug: string;
  name: string;
  area: Area;
  group: Group;
  format: "docx" | "xlsx";
  description: string;
  /** Extra words the search matches, e.g. alternative names. */
  keywords?: string;
  blocks: Block[];
}

/** What the library page needs, without the document body. */
export type PmTemplateSummary = Pick<PmTemplate, "slug" | "name" | "area" | "group" | "format" | "description" | "keywords">;
