import type { Block, PmTemplate } from "./types";

type TableBlock = Extract<Block, { kind: "table" }>;

/** Used when nothing more specific applies: the standard work-item lifecycle. */
const WORK = ["Not started", "In progress", "On hold", "Complete", "Cancelled"];

/**
 * Status lists as project registers usually define them. The first matching rule wins,
 * and each list keeps the words that the Excel formulas look for (for example the issue
 * log's overdue flag ignores Closed and Resolved).
 */
const LISTS: Array<{ when: (cols: string[]) => boolean; options: string[] }> = [
  { when: (c) => c.includes("Milestone"), options: ["Upcoming", "On track", "At risk", "Achieved", "Missed", "Deferred"] },
  { when: (c) => c.includes("Risk description"), options: ["Open", "Mitigating", "Accepted", "Transferred", "Occurred", "Closed"] },
  { when: (c) => c.includes("Issue"), options: ["Open", "In progress", "On hold", "Resolved", "Closed"] },
  { when: (c) => c.includes("Decision date"), options: ["Submitted", "Under review", "Approved", "Rejected", "Deferred", "Implemented", "Closed"] },
  { when: (c) => c.includes("Requirement") || c.includes("Requirement ID"), options: ["Proposed", "Approved", "In progress", "Implemented", "Verified", "Deferred", "Rejected"] },
  { when: (c) => c.includes("Assumption"), options: ["Open", "Validated", "Invalid", "Closed"] },
  { when: (c) => c.includes("Context and reason"), options: ["Proposed", "Approved", "Rejected", "Deferred", "Superseded"] },
];

/** True for a column the person picks a status in (calculated status columns are not picked). */
export function isStatusColumn(b: TableBlock, column: string): boolean {
  return /status$/i.test(column.trim()) && !b.calc?.[column];
}

/** The choices for a status column in this table. */
export function statusOptions(b: TableBlock): string[] {
  return LISTS.find((l) => l.when(b.cols))?.options ?? WORK;
}

/** Every status column with its choices, for the Excel drop-downs. */
export function statusColumns(t: PmTemplate): Array<{ block: number; column: string; options: string[] }> {
  const out: Array<{ block: number; column: string; options: string[] }> = [];
  t.blocks.forEach((b, i) => {
    if (b.kind !== "table") return;
    for (const c of b.cols) if (isStatusColumn(b, c)) out.push({ block: i, column: c, options: statusOptions(b) });
  });
  return out;
}
