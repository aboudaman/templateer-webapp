import { Document, Packer, Paragraph, TextRun } from "docx";
import { CoverLetterData } from "../schemas/types";
import { toArray, toText } from "./safe";

export async function generateCoverLetter(data: CoverLetterData): Promise<Buffer> {
  const children: Paragraph[] = [];
  const fullName = toText(data.contact?.fullName);

  children.push(new Paragraph({ children: [new TextRun({ text: fullName, bold: true, size: 26 })] }));
  children.push(
    new Paragraph({
      children: [
        new TextRun({
          text: [data.contact?.email, data.contact?.phone, data.contact?.location].filter(Boolean).join("  |  "),
          size: 20,
          color: "555555",
        }),
      ],
    })
  );
  children.push(new Paragraph({ text: "" }));
  children.push(new Paragraph({ children: [new TextRun({ text: toText(data.date), size: 22 })] }));
  children.push(new Paragraph({ text: "" }));

  if (data.recipientName) {
    children.push(new Paragraph({ children: [new TextRun({ text: toText(data.recipientName), size: 22 })] }));
  }
  children.push(new Paragraph({ children: [new TextRun({ text: toText(data.companyName), size: 22 })] }));
  children.push(new Paragraph({ text: "" }));

  if (data.jobTitle) {
    children.push(
      new Paragraph({
        children: [new TextRun({ text: `Re: Application for ${data.jobTitle}`, bold: true, size: 22 })],
      })
    );
    children.push(new Paragraph({ text: "" }));
  }

  for (const para of toArray(data.bodyParagraphs)) {
    children.push(
      new Paragraph({ spacing: { after: 200 }, children: [new TextRun({ text: toText(para), size: 22 })] })
    );
  }

  children.push(new Paragraph({ children: [new TextRun({ text: toText(data.signOff), size: 22 })] }));
  children.push(new Paragraph({ children: [new TextRun({ text: fullName, size: 22 })] }));

  const doc = new Document({ sections: [{ properties: {}, children }] });
  return Packer.toBuffer(doc);
}
