import { TemplateId } from "./schemas/types";

function str(v: unknown): string {
  return typeof v === "string" ? v.trim() : "";
}

function has(v: unknown): boolean {
  return str(v).length > 0;
}

function anyHas(arr: unknown, keys: string[]): boolean {
  if (!Array.isArray(arr)) return false;
  return arr.some((item) => keys.some((k) => has((item as any)?.[k])));
}

function anyStringInArray(arr: unknown): boolean {
  if (!Array.isArray(arr)) return false;
  return arr.some((v) => has(v));
}

/**
 * Returns an error message if the draft doesn't have enough real content to
 * be worth generating, or null if it's good to go. Deliberately checks for
 * *meaningful* content, not just "the object isn't literally empty" — a
 * freshly-loaded blank form (default quantity: 1, empty strings everywhere)
 * must fail this, or "generate" would happily produce an empty document.
 */
export function validateDraft(templateId: TemplateId, data: any): string | null {
  switch (templateId) {
    case "resume-ats":
    case "resume-modern": {
      if (!has(data?.contact?.fullName)) return "Add your name before downloading.";
      const hasDetail =
        has(data?.summary) ||
        anyHas(data?.experience, ["title", "company"]) ||
        anyHas(data?.education, ["degree", "school"]) ||
        anyStringInArray(data?.skills);
      if (!hasDetail) {
        return "Add at least one detail — a summary, a role, education, or a skill — before downloading.";
      }
      return null;
    }

    case "cover-letter": {
      if (!has(data?.contact?.fullName)) return "Add your name before downloading.";
      if (!has(data?.companyName)) return "Add the company you're applying to before downloading.";
      if (!has(data?.jobTitle)) return "Add the job title before downloading.";
      if (!anyStringInArray(data?.bodyParagraphs)) {
        return "Write at least one paragraph before downloading.";
      }
      return null;
    }

    case "invoice": {
      if (!has(data?.from?.name)) return "Add your business name before downloading.";
      if (!has(data?.billTo?.name)) return "Add the client's name before downloading.";
      const hasLineItem = Array.isArray(data?.lineItems)
        ? data.lineItems.some((item: any) => has(item?.description) && Number(item?.quantity) > 0)
        : false;
      if (!hasLineItem) {
        return "Add at least one line item with a description and a quantity greater than zero.";
      }
      const taxRate = Number(data?.details?.taxRatePercent ?? 0);
      if (!Number.isFinite(taxRate) || taxRate < 0 || taxRate > 100) {
        return "The tax rate must be between 0 and 100.";
      }
      const discount = Number(data?.details?.discountPercent ?? 0);
      if (!Number.isFinite(discount) || discount < 0 || discount > 100) {
        return "The discount must be between 0 and 100 percent.";
      }
      return null;
    }

    case "project-charter": {
      if (!has(data?.projectName)) return "Add a project name before downloading.";
      const hasDetail =
        has(data?.purpose) ||
        anyStringInArray(data?.objectives) ||
        anyHas(data?.stakeholders, ["name", "role"]) ||
        anyHas(data?.milestones, ["name", "date"]) ||
        anyHas(data?.risks, ["description", "mitigation"]);
      if (!hasDetail) {
        return "Add at least one detail — purpose, objectives, stakeholders, milestones, or risks — before downloading.";
      }
      return null;
    }

    case "status-report": {
      if (!has(data?.projectName)) return "Add a project name before downloading.";
      const hasDetail =
        has(data?.summary) ||
        anyStringInArray(data?.accomplishments) ||
        anyStringInArray(data?.upcomingWork) ||
        anyHas(data?.issuesAndRisks, ["description"]);
      if (!hasDetail) {
        return "Add at least one detail — a summary, accomplishments, upcoming work, or issues — before downloading.";
      }
      return null;
    }

    case "meeting-minutes": {
      if (!has(data?.meetingTitle)) return "Add a meeting title before downloading.";
      const hasDetail =
        anyStringInArray(data?.attendees) ||
        anyHas(data?.agendaItems, ["topic", "discussion"]) ||
        anyHas(data?.actionItems, ["task"]);
      if (!hasDetail) {
        return "Add at least one detail — attendees, an agenda item, or an action item — before downloading.";
      }
      return null;
    }

    case "raci-matrix": {
      if (!has(data?.projectName)) return "Add a project name before downloading.";
      if (!anyStringInArray(data?.roles)) return "Add at least one role before downloading.";
      if (!anyHas(data?.tasks, ["task"])) return "Add at least one task before downloading.";
      return null;
    }

    default:
      return null;
  }
}
