import { Document, Paragraph, TextRun, BorderStyle, Packer, convertInchesToTwip, IRunOptions } from "docx";
import { saveAs } from "file-saver";

// Color constants matching preview
const COLORS = {
  primary900: "2d1f1f",
  primary800: "472d2d",
  primary700: "5a3a3a",
  primary500: "7d5555",
  primary200: "c9b8b8",
};

// Parse inline markdown (bold and italic) into TextRun array
function parseInlineMarkdown(text: string, baseOptions: Partial<IRunOptions> = {}): TextRun[] {
  const runs: TextRun[] = [];
  // Split by **bold** and *italic* patterns
  const parts = text.split(/(\*\*.*?\*\*|\*[^*]+?\*)/g);

  for (const part of parts) {
    if (!part) continue;
    if (part.startsWith("**") && part.endsWith("**")) {
      runs.push(new TextRun({
        text: part.slice(2, -2),
        bold: true,
        color: COLORS.primary900,
        ...baseOptions,
      }));
    } else if (part.startsWith("*") && part.endsWith("*") && !part.startsWith("**")) {
      runs.push(new TextRun({
        text: part.slice(1, -1),
        italics: true,
        color: COLORS.primary500,
        ...baseOptions,
      }));
    } else {
      runs.push(new TextRun({
        text: part,
        ...baseOptions,
      }));
    }
  }
  return runs;
}

export async function generateWord(markdown: string): Promise<void> {
  const lines = markdown.split("\n");
  const paragraphs: Paragraph[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();

    // Empty line → spacing
    if (!trimmed) {
      paragraphs.push(new Paragraph({ spacing: { after: 120 } }));
      continue;
    }

    // # Heading 1 (Name)
    if (trimmed.startsWith("# ") && !trimmed.startsWith("## ")) {
      paragraphs.push(new Paragraph({
        children: [new TextRun({
          text: trimmed.slice(2),
          bold: true,
          size: 48, // 24pt = 48 half-points
          color: COLORS.primary900,
          font: "Microsoft YaHei",
        })],
        spacing: { after: 400 },
      }));
      continue;
    }

    // ## Heading 2 (Section title)
    if (trimmed.startsWith("## ")) {
      paragraphs.push(new Paragraph({
        children: [new TextRun({
          text: trimmed.slice(3),
          bold: true,
          size: 36, // 18pt = 36 half-points
          color: COLORS.primary800,
          font: "Microsoft YaHei",
        })],
        spacing: { before: 480, after: 240 },
        border: {
          bottom: {
            color: COLORS.primary200,
            size: 6,
            style: BorderStyle.SINGLE,
            space: 4,
          },
        },
      }));
      continue;
    }

    // Horizontal rule
    if (/^---+$/.test(trimmed) || /^\*\*\*+$/.test(trimmed)) {
      paragraphs.push(new Paragraph({
        spacing: { before: 320, after: 320 },
        border: {
          bottom: {
            color: COLORS.primary200,
            size: 6,
            style: BorderStyle.SINGLE,
            space: 1,
          },
        },
      }));
      continue;
    }

    // Bullet list item (• or -)
    if (trimmed.startsWith("• ") || trimmed.startsWith("- ")) {
      const content = trimmed.replace(/^[•\-]\s*/, "");
      paragraphs.push(new Paragraph({
        children: parseInlineMarkdown(content, {
          size: 21, // ~10.5pt
          color: COLORS.primary700,
          font: "Microsoft YaHei",
        }),
        bullet: { level: 0 },
        spacing: { after: 80, line: 390 }, // 1.625 * 240 ≈ 390
        indent: { left: convertInchesToTwip(0.3) },
      }));
      continue;
    }

    // Check if this is the info line right after # name
    const prevLine = i > 0 ? lines[i - 1].trim() : "";
    const isInfoLine = prevLine.startsWith("# ") && !prevLine.startsWith("## ") && !trimmed.startsWith("#") && !trimmed.startsWith("•");

    if (isInfoLine) {
      paragraphs.push(new Paragraph({
        children: [new TextRun({
          text: trimmed,
          size: 21,
          color: COLORS.primary700,
          font: "Microsoft YaHei",
        })],
        spacing: { after: 80 },
      }));
      continue;
    }

    // Regular paragraph (with inline markdown)
    paragraphs.push(new Paragraph({
      children: parseInlineMarkdown(trimmed, {
        size: 21,
        color: COLORS.primary700,
        font: "Microsoft YaHei",
      }),
      spacing: { after: 160, line: 390 },
    }));
  }

  const doc = new Document({
    sections: [{
      properties: {
        page: {
          size: { width: 11906, height: 16838 }, // A4
          margin: {
            top: convertInchesToTwip(0.5),
            bottom: convertInchesToTwip(0.5),
            left: convertInchesToTwip(0.6),
            right: convertInchesToTwip(0.6),
          },
        },
      },
      children: paragraphs,
    }],
  });

  const blob = await Packer.toBlob(doc);
  saveAs(blob, "简历.docx");
}
