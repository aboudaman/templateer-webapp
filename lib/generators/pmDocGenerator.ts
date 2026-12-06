import { Document, Packer, Paragraph, TextRun, HeadingLevel, Table, TableRow, TableCell, WidthType } from "docx";
import { ProjectCharterData, StatusReportData, MeetingMinutesData } from "../schemas/types";
import { toArray, toDateText, toText } from "./safe";

function heading(text: string): Paragraph {
  return new Paragraph({
    heading: HeadingLevel.HEADING_2,
    spacing: { before: 240, after: 120 },
    children: [new TextRun({ text, bold: true, color: "1F3A5F" })],
  });
}

// Accepts whatever the LLM sent for a "list of strings" field — array, single
// string, or missing — and always renders a valid (possibly empty) list.
function bulletList(items: unknown): Paragraph[] {
  return toArray(items as string[])
    .map((i) => toText(i as unknown as string))
    .filter(Boolean)
    .map((i) => new Paragraph({ bullet: { level: 0 }, children: [new TextRun({ text: i, size: 22 })] }));
}

function cell(text: unknown, bold = false): TableCell {
  return new TableCell({
    children: [new Paragraph({ children: [new TextRun({ text: toText(text as string), bold, size: 20 })] })],
  });
}

function metaLine(parts: Array<string | undefined>): string {
  return parts.map(toText).filter(Boolean).join("   |   ");
}

// ---------- Project Charter ----------

export async function generateProjectCharter(data: ProjectCharterData): Promise<Buffer> {
  const children: Paragraph[] = [];

  children.push(
    new Paragraph({
      children: [new TextRun({ text: `Project Charter: ${toText(data.projectName)}`, bold: true, size: 34 })],
    })
  );
  children.push(
    new Paragraph({
      children: [
        new TextRun({
          text: metaLine([
            data.sponsor && `Sponsor: ${data.sponsor}`,
            data.projectManager && `PM: ${data.projectManager}`,
            (data.startDate || data.targetEndDate) && `${toDateText(data.startDate)} – ${toDateText(data.targetEndDate)}`,
          ]),
          size: 20,
          color: "555555",
        }),
      ],
    })
  );

  children.push(heading("Purpose"));
  children.push(new Paragraph({ children: [new TextRun({ text: toText(data.purpose), size: 22 })] }));

  children.push(heading("Objectives"));
  children.push(...bulletList(data.objectives));

  children.push(heading("Scope"));
  children.push(new Paragraph({ children: [new TextRun({ text: "In scope:", bold: true, size: 22 })] }));
  children.push(...bulletList(data.scope?.inScope));
  children.push(new Paragraph({ children: [new TextRun({ text: "Out of scope:", bold: true, size: 22 })] }));
  children.push(...bulletList(data.scope?.outOfScope));

  children.push(heading("Stakeholders"));
  toArray(data.stakeholders).forEach((s) => {
    const line = [toText(s?.name), toText(s?.role)].filter(Boolean).join(" — ");
    if (line) children.push(new Paragraph({ bullet: { level: 0 }, children: [new TextRun({ text: line, size: 22 })] }));
  });

  children.push(heading("Milestones"));
  toArray(data.milestones).forEach((m) => {
    const line = [toText(m?.name), toDateText(m?.date)].filter(Boolean).join(" — ");
    if (line) children.push(new Paragraph({ bullet: { level: 0 }, children: [new TextRun({ text: line, size: 22 })] }));
  });

  children.push(heading("Risks & Mitigation"));
  toArray(data.risks).forEach((r) => {
    const line = [toText(r?.description), toText(r?.mitigation)].filter(Boolean).join(" → ");
    if (line) children.push(new Paragraph({ bullet: { level: 0 }, children: [new TextRun({ text: line, size: 22 })] }));
  });

  if (data.budget) {
    children.push(heading("Budget"));
    children.push(new Paragraph({ children: [new TextRun({ text: toText(data.budget), size: 22 })] }));
  }

  const doc = new Document({ sections: [{ properties: {}, children }] });
  return Packer.toBuffer(doc);
}

// ---------- Status Report ----------

export async function generateStatusReport(data: StatusReportData): Promise<Buffer> {
  const children: Paragraph[] = [];

  children.push(
    new Paragraph({
      children: [new TextRun({ text: `Status Report: ${toText(data.projectName)}`, bold: true, size: 34 })],
    })
  );
  children.push(
    new Paragraph({
      children: [
        new TextRun({
          text: metaLine([
            data.reportingPeriod && `Period: ${data.reportingPeriod}`,
            data.preparedBy && `Prepared by: ${data.preparedBy}`,
            data.overallStatus && `Status: ${data.overallStatus}`,
          ]),
          size: 20,
          color: "555555",
        }),
      ],
    })
  );

  children.push(heading("Summary"));
  children.push(new Paragraph({ children: [new TextRun({ text: toText(data.summary), size: 22 })] }));

  children.push(heading("Accomplishments"));
  children.push(...bulletList(data.accomplishments));

  children.push(heading("Upcoming Work"));
  children.push(...bulletList(data.upcomingWork));

  children.push(heading("Issues & Risks"));
  toArray(data.issuesAndRisks).forEach((i) => {
    const line = [
      toText(i?.description),
      i?.impact && `Impact: ${i.impact}`,
      i?.action && `Action: ${i.action}`,
    ]
      .filter(Boolean)
      .join(" — ");
    if (line) children.push(new Paragraph({ bullet: { level: 0 }, children: [new TextRun({ text: line, size: 22 })] }));
  });

  const metrics = toArray(data.metrics);
  if (metrics.length) {
    children.push(heading("Metrics"));
    children.push(...bulletList(metrics.map((m) => `${toText(m?.label)}: ${toText(m?.value)}`)));
  }

  const doc = new Document({ sections: [{ properties: {}, children }] });
  return Packer.toBuffer(doc);
}

// ---------- Meeting Minutes ----------

export async function generateMeetingMinutes(data: MeetingMinutesData): Promise<Buffer> {
  const children: Paragraph[] = [];

  children.push(new Paragraph({ children: [new TextRun({ text: toText(data.meetingTitle), bold: true, size: 34 })] }));
  children.push(new Paragraph({ children: [new TextRun({ text: toDateText(data.date), size: 20, color: "555555" })] }));

  children.push(heading("Attendees"));
  children.push(
    new Paragraph({ children: [new TextRun({ text: toArray(data.attendees).map(toText).join(", "), size: 22 })] })
  );
  const absentees = toArray(data.absentees);
  if (absentees.length) {
    children.push(
      new Paragraph({
        children: [new TextRun({ text: `Absent: ${absentees.map(toText).join(", ")}`, italics: true, size: 20 })],
      })
    );
  }

  children.push(heading("Agenda & Discussion"));
  toArray(data.agendaItems).forEach((item) => {
    if (item?.topic) children.push(new Paragraph({ children: [new TextRun({ text: toText(item.topic), bold: true, size: 22 })] }));
    if (item?.discussion) children.push(new Paragraph({ children: [new TextRun({ text: toText(item.discussion), size: 22 })] }));
    const decisions = toArray(item?.decisions);
    if (decisions.length) {
      children.push(new Paragraph({ children: [new TextRun({ text: "Decisions:", italics: true, size: 20 })] }));
      children.push(...bulletList(decisions));
    }
  });

  children.push(heading("Action Items"));
  const table = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      new TableRow({ children: [cell("Task", true), cell("Owner", true), cell("Due Date", true), cell("Status", true)] }),
      ...toArray(data.actionItems).map(
        (a) => new TableRow({ children: [cell(a?.task), cell(a?.owner), cell(toDateText(a?.dueDate)), cell(toText(a?.status))] })
      ),
    ],
  });

  const trailing: Paragraph[] = [];
  if (data.nextMeetingDate) {
    trailing.push(heading("Next Meeting"));
    trailing.push(new Paragraph({ children: [new TextRun({ text: toDateText(data.nextMeetingDate), size: 22 })] }));
  }

  const doc = new Document({
    sections: [{ properties: {}, children: [...children, table, ...trailing] }],
  });

  return Packer.toBuffer(doc);
}
