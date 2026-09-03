/**
 * Data contracts for every supported template.
 *
 * How this fits the pipeline:
 *   user prompt/form  --(Claude API, structured output)-->  TemplateData
 *   TemplateData       --(generator function)-->             .docx / .xlsx file
 *
 * The LLM's only job is to fill one of these interfaces as JSON. Keeping the
 * schema strict means the renderer never has to guess at formatting.
 */

// ---------- Shared primitives ----------

export interface ContactInfo {
  fullName: string;
  email: string;
  phone?: string;
  location?: string;
  linkedin?: string;
  website?: string;
}

export interface LineItem {
  description: string;
  quantity: number;
  unitPrice: number;
}

// ---------- 1 & 2. Resume (ATS + Modern share one schema, differ by renderer style) ----------

export interface ResumeData {
  contact: ContactInfo;
  summary: string;
  experience: Array<{
    title: string;
    company: string;
    location?: string;
    startDate: string;
    endDate: string; // "Present" allowed
    bullets: string[];
  }>;
  education: Array<{
    degree: string;
    school: string;
    graduationDate: string;
  }>;
  skills: string[];
  certifications?: string[];
}

export type ResumeStyle = "ats" | "modern";

// ---------- 3. Cover letter ----------

export interface CoverLetterData {
  contact: ContactInfo;
  recipientName?: string;
  companyName: string;
  jobTitle: string;
  date: string;
  bodyParagraphs: string[]; // 3-4 paragraphs, opening/why-you/why-them/closing
  signOff: string; // e.g. "Sincerely,"
}

// ---------- 4 & 5. Invoice (freelancer + business share one schema) ----------

export interface InvoiceData {
  invoiceNumber: string;
  issueDate: string;
  dueDate: string;
  from: {
    name: string;
    address?: string;
    email?: string;
  };
  billTo: {
    name: string;
    address?: string;
    email?: string;
  };
  lineItems: LineItem[];
  taxRatePercent?: number;
  notes?: string;
  paymentTerms?: string; // e.g. "Net 30"
}

export type InvoiceStyle = "freelancer" | "business";

// ---------- 6. Project charter ----------

export interface ProjectCharterData {
  projectName: string;
  sponsor: string;
  projectManager: string;
  startDate: string;
  targetEndDate: string;
  purpose: string;
  objectives: string[];
  scope: { inScope: string[]; outOfScope: string[] };
  stakeholders: Array<{ name: string; role: string }>;
  milestones: Array<{ name: string; date: string }>;
  risks: Array<{ description: string; mitigation: string }>;
  budget?: string;
}

// ---------- 7. Status report ----------

export interface StatusReportData {
  projectName: string;
  reportingPeriod: string;
  preparedBy: string;
  overallStatus: "On Track" | "At Risk" | "Delayed";
  summary: string;
  accomplishments: string[];
  upcomingWork: string[];
  issuesAndRisks: Array<{ description: string; impact: string; action: string }>;
  metrics?: Array<{ label: string; value: string }>;
}

// ---------- 8. Meeting minutes ----------

export interface MeetingMinutesData {
  meetingTitle: string;
  date: string;
  attendees: string[];
  absentees?: string[];
  agendaItems: Array<{
    topic: string;
    discussion: string;
    decisions?: string[];
  }>;
  actionItems: Array<{
    task: string;
    owner: string;
    dueDate: string;
  }>;
  nextMeetingDate?: string;
}

// ---------- 9. RACI matrix ----------

export interface RaciMatrixData {
  projectName: string;
  roles: string[]; // column headers, e.g. ["PM", "Dev Lead", "QA", "Sponsor"]
  tasks: Array<{
    task: string;
    assignments: Record<string, "R" | "A" | "C" | "I" | "">; // keyed by role name
  }>;
}

// ---------- Registry ----------

export type TemplateId =
  | "resume-ats"
  | "resume-modern"
  | "cover-letter"
  | "invoice-freelancer"
  | "invoice-business"
  | "project-charter"
  | "status-report"
  | "meeting-minutes"
  | "raci-matrix";

export const TEMPLATE_IDS: TemplateId[] = [
  "resume-ats",
  "resume-modern",
  "cover-letter",
  "invoice-freelancer",
  "invoice-business",
  "project-charter",
  "status-report",
  "meeting-minutes",
  "raci-matrix",
];
