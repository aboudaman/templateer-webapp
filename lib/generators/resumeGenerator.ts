import {
  Document,
  Packer,
  Paragraph,
  TextRun,
  HeadingLevel,
  AlignmentType,
  BorderStyle,
} from "docx";
import { ResumeData, ResumeStyle } from "../schemas/types";
import { toArray, toText } from "./safe";

const ACCENT_COLOR = "2E5C8A"; // used only in "modern" style

function contactLine(data: ResumeData, style: ResumeStyle): Paragraph {
  const parts = [
    data.contact?.email,
    data.contact?.phone,
    data.contact?.location,
    data.contact?.linkedin,
    data.contact?.website,
  ].filter(Boolean);

  return new Paragraph({
    alignment: style === "modern" ? AlignmentType.CENTER : AlignmentType.LEFT,
    children: [new TextRun({ text: parts.join("  |  "), size: 20, color: "444444" })],
  });
}

function sectionHeading(text: string, style: ResumeStyle): Paragraph {
  return new Paragraph({
    heading: HeadingLevel.HEADING_2,
    spacing: { before: 240, after: 120 },
    border:
      style === "modern"
        ? { bottom: { color: ACCENT_COLOR, style: BorderStyle.SINGLE, size: 6 } }
        : undefined,
    children: [
      new TextRun({
        text: text.toUpperCase(),
        bold: true,
        color: style === "modern" ? ACCENT_COLOR : "000000",
      }),
    ],
  });
}

export async function generateResume(data: ResumeData, style: ResumeStyle): Promise<Buffer> {
  const children: Paragraph[] = [];

  // Name header
  children.push(
    new Paragraph({
      alignment: style === "modern" ? AlignmentType.CENTER : AlignmentType.LEFT,
      spacing: { after: 60 },
      children: [
        new TextRun({
          text: toText(data.contact?.fullName),
          bold: true,
          size: 40,
          color: style === "modern" ? ACCENT_COLOR : "000000",
        }),
      ],
    })
  );
  children.push(contactLine(data, style));

  // Summary
  const summary = toText(data.summary);
  if (summary) {
    children.push(sectionHeading("Summary", style));
    children.push(new Paragraph({ children: [new TextRun({ text: summary, size: 22 })] }));
  }

  // Experience
  children.push(sectionHeading("Experience", style));
  for (const job of toArray(data.experience)) {
    const title = toText(job.title);
    const company = toText(job.company);
    const roleLine = [title, company].filter(Boolean).join(" — ");
    children.push(
      new Paragraph({
        spacing: { before: 160 },
        children: [
          new TextRun({ text: roleLine, bold: true, size: 22 }),
          new TextRun({
            text: `   ${toText(job.startDate)} – ${toText(job.endDate)}`,
            italics: true,
            size: 20,
            color: "555555",
          }),
        ],
      })
    );
    if (job.location) {
      children.push(
        new Paragraph({ children: [new TextRun({ text: job.location, italics: true, size: 20, color: "555555" })] })
      );
    }
    for (const bullet of toArray(job.bullets)) {
      children.push(
        new Paragraph({
          bullet: { level: 0 },
          children: [new TextRun({ text: bullet, size: 22 })],
        })
      );
    }
  }

  // Education
  children.push(sectionHeading("Education", style));
  for (const edu of toArray(data.education)) {
    const degreeLine = [toText(edu.degree), toText(edu.school)].filter(Boolean).join(", ");
    children.push(
      new Paragraph({
        spacing: { before: 80 },
        children: [
          new TextRun({ text: degreeLine, bold: true, size: 22 }),
          new TextRun({ text: `   ${toText(edu.graduationDate)}`, italics: true, size: 20, color: "555555" }),
        ],
      })
    );
  }

  // Skills
  const skills = toArray(data.skills);
  if (skills.length) {
    children.push(sectionHeading("Skills", style));
    children.push(new Paragraph({ children: [new TextRun({ text: skills.join(" • "), size: 22 })] }));
  }

  // Certifications
  const certifications = toArray(data.certifications);
  if (certifications.length) {
    children.push(sectionHeading("Certifications", style));
    for (const cert of certifications) {
      children.push(new Paragraph({ bullet: { level: 0 }, children: [new TextRun({ text: cert, size: 22 })] }));
    }
  }

  const doc = new Document({
    sections: [{ properties: {}, children }],
  });

  return Packer.toBuffer(doc);
}
