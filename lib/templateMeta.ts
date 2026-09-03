import { TemplateId } from "./schemas/types";

export interface TemplateMeta {
  id: TemplateId;
  name: string;
  category: "Resume" | "Invoice" | "PM docs";
  description: string;
  fileExtension: "docx" | "xlsx";
  placeholder: string; // example prompt shown in the optional AI-autofill box
  schemaDescription: string; // plain-language field list given to Claude
  emptyData: Record<string, any>; // starter shape the form renders on load
}

const emptyContact = { fullName: "", email: "", phone: "", location: "", linkedin: "", website: "" };

export const TEMPLATE_META: TemplateMeta[] = [
  {
    id: "resume-ats",
    name: "Resume — ATS-friendly",
    category: "Resume",
    description: "Plain, parsable layout built to pass applicant tracking systems.",
    fileExtension: "docx",
    placeholder:
      "Jordan Reyes, 6 years as a full-stack developer, most recently Senior Engineer at Lumen Systems leading a microservices migration. Skills: TypeScript, React, Node, AWS. B.S. Computer Science, UCF 2019.",
    schemaDescription:
      "contact (fullName, email, phone, location, linkedin, website), summary, experience[] (title, company, location, startDate, endDate, bullets[]), education[] (degree, school, graduationDate), skills[], certifications[]",
    emptyData: {
      contact: { ...emptyContact },
      summary: "",
      experience: [{ title: "", company: "", location: "", startDate: "", endDate: "", bullets: [""] }],
      education: [{ degree: "", school: "", graduationDate: "" }],
      skills: [""],
      certifications: [""],
    },
  },
  {
    id: "resume-modern",
    name: "Resume — Modern",
    category: "Resume",
    description: "Same content, styled layout with accent color and centered header.",
    fileExtension: "docx",
    placeholder:
      "Same as ATS resume — describe your background, most recent roles, education, and key skills.",
    schemaDescription:
      "Same schema as resume-ats: contact, summary, experience[], education[], skills[], certifications[]",
    emptyData: {
      contact: { ...emptyContact },
      summary: "",
      experience: [{ title: "", company: "", location: "", startDate: "", endDate: "", bullets: [""] }],
      education: [{ degree: "", school: "", graduationDate: "" }],
      skills: [""],
      certifications: [""],
    },
  },
  {
    id: "cover-letter",
    name: "Cover Letter",
    category: "Resume",
    description: "Short, targeted cover letter for a specific role.",
    fileExtension: "docx",
    placeholder:
      "Applying for Senior Frontend Engineer at Nimbus Health. I currently lead frontend work at Lumen Systems and cut deploy time 60%. Want to highlight performance focus and mentoring.",
    schemaDescription:
      "contact, recipientName, companyName, jobTitle, date, bodyParagraphs[] (3-4 paragraphs), signOff",
    emptyData: {
      contact: { ...emptyContact },
      recipientName: "",
      companyName: "",
      jobTitle: "",
      date: "",
      bodyParagraphs: [""],
      signOff: "Sincerely,",
    },
  },
  {
    id: "invoice-freelancer",
    name: "Invoice — Freelancer",
    category: "Invoice",
    description: "Simple one-client invoice for independent contractors.",
    fileExtension: "xlsx",
    placeholder:
      "Invoice Nimbus Health for 40 hours of frontend dev at $85/hr plus 6 hours of code review at $85/hr. Net 30 terms, due Oct 1 2026.",
    schemaDescription:
      "invoiceNumber, issueDate, dueDate, from (name, address, email), billTo (name, address, email), lineItems[] (description, quantity, unitPrice), taxRatePercent, notes, paymentTerms",
    emptyData: {
      invoiceNumber: "",
      issueDate: "",
      dueDate: "",
      from: { name: "", address: "", email: "" },
      billTo: { name: "", address: "", email: "" },
      lineItems: [{ description: "", quantity: 1, unitPrice: 0 }],
      taxRatePercent: 0,
      notes: "",
      paymentTerms: "",
    },
  },
  {
    id: "invoice-business",
    name: "Invoice — Business",
    category: "Invoice",
    description: "Formal invoice styling for small-business billing.",
    fileExtension: "xlsx",
    placeholder: "Same as freelancer invoice — client, line items, rates, and terms.",
    schemaDescription: "Same schema as invoice-freelancer",
    emptyData: {
      invoiceNumber: "",
      issueDate: "",
      dueDate: "",
      from: { name: "", address: "", email: "" },
      billTo: { name: "", address: "", email: "" },
      lineItems: [{ description: "", quantity: 1, unitPrice: 0 }],
      taxRatePercent: 0,
      notes: "",
      paymentTerms: "",
    },
  },
  {
    id: "project-charter",
    name: "Project Charter",
    category: "PM docs",
    description: "Defines a project's purpose, scope, stakeholders, and risks — PMBOK-aligned charter sections.",
    fileExtension: "docx",
    placeholder:
      "Charter for 'Dashboard Modernization' project, sponsored by VP Engineering, PM Alex Kim, Sept-Dec 2026. Goal: replace legacy dashboard, cut load time 50%.",
    schemaDescription:
      "projectName, sponsor, projectManager, startDate, targetEndDate, purpose, objectives[], scope (inScope[], outOfScope[]), stakeholders[] (name, role), milestones[] (name, date), risks[] (description, mitigation), budget",
    emptyData: {
      projectName: "",
      sponsor: "",
      projectManager: "",
      startDate: "",
      targetEndDate: "",
      purpose: "",
      objectives: [""],
      scope: { inScope: [""], outOfScope: [""] },
      stakeholders: [{ name: "", role: "" }],
      milestones: [{ name: "", date: "" }],
      risks: [{ description: "", mitigation: "" }],
      budget: "",
    },
  },
  {
    id: "status-report",
    name: "Status Report",
    category: "PM docs",
    description: "Weekly/biweekly project status update, in standard PMBOK reporting format.",
    fileExtension: "docx",
    placeholder:
      "Status report for Dashboard Modernization, Sept 1-15. On track. Finished design, started dev. Next: API integration.",
    schemaDescription:
      "projectName, reportingPeriod, preparedBy, overallStatus (On Track/At Risk/Delayed), summary, accomplishments[], upcomingWork[], issuesAndRisks[] (description, impact, action), metrics[] (label, value)",
    emptyData: {
      projectName: "",
      reportingPeriod: "",
      preparedBy: "",
      overallStatus: "On Track",
      summary: "",
      accomplishments: [""],
      upcomingWork: [""],
      issuesAndRisks: [{ description: "", impact: "", action: "" }],
      metrics: [{ label: "", value: "" }],
    },
  },
  {
    id: "meeting-minutes",
    name: "Meeting Minutes",
    category: "PM docs",
    description: "Structured notes with agenda, decisions, and action items.",
    fileExtension: "docx",
    placeholder:
      "Weekly sync for Dashboard Modernization, Sept 3. Attendees Alex, Priya, Jordan. Discussed design review, approved final mockups. Action: Priya fixes spacing by Sept 5.",
    schemaDescription:
      "meetingTitle, date, attendees[], absentees[], agendaItems[] (topic, discussion, decisions[]), actionItems[] (task, owner, dueDate), nextMeetingDate",
    emptyData: {
      meetingTitle: "",
      date: "",
      attendees: [""],
      absentees: [""],
      agendaItems: [{ topic: "", discussion: "", decisions: [""] }],
      actionItems: [{ task: "", owner: "", dueDate: "" }],
      nextMeetingDate: "",
    },
  },
  {
    id: "raci-matrix",
    name: "RACI Matrix",
    category: "PM docs",
    description: "Who's Responsible, Accountable, Consulted, Informed per task — the standard PMBOK RACI chart.",
    fileExtension: "xlsx",
    placeholder:
      "RACI for Dashboard Modernization with roles PM, Tech Lead, Designer, QA across tasks: requirements gathering, UI design, testing.",
    schemaDescription:
      "projectName, roles[] (column headers), tasks[] (task, assignments — a map of role name to 'R'/'A'/'C'/'I')",
    emptyData: {
      projectName: "",
      roles: ["Role 1", "Role 2"],
      tasks: [{ task: "", assignments: { "Role 1": "", "Role 2": "" } }],
    },
  },
];

export function getTemplateMeta(id: string): TemplateMeta | undefined {
  return TEMPLATE_META.find((t) => t.id === id);
}
