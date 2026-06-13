import { Document, Page, Text, View, StyleSheet, Font, pdf } from "@react-pdf/renderer";

// ── 中文字体 ──
Font.register({
  family: "NotoSansSC",
  fonts: [
    { src: "/fonts/NotoSansSC-Regular.otf", fontWeight: 400 },
    { src: "/fonts/NotoSansSC-Bold.otf", fontWeight: 700 },
  ],
});

// ── 精确对照预览的 Tailwind 样式 ──
// 预览：rounded-sm bg-white p-6 内 [&_h1/h2/p/li/strong] Tailwind
// px → pt 换算：1pt ≈ 1.333px(at 96dpi)，即 px × 0.75 ≈ pt
const S = StyleSheet.create({
  page: {
    padding: 18, // p-6 (24px → 18pt)
    fontFamily: "NotoSansSC",
    fontSize: 10.5, // 正文 ≈ 14px
    color: "#3f3f46", // text-zinc-700
    lineHeight: 1.625, // leading-relaxed
  },

  // ── # 姓名 ──
  name: {
    fontSize: 18, // text-2xl 24px
    fontWeight: 700, // font-bold
    color: "#18181b", // text-zinc-900
    marginBottom: 15, // mb-5 20px
  },

  // ── 姓名下一行：个人信息 ──
  info: {
    fontSize: 10.5,
    color: "#52525b", // text-zinc-600
    marginBottom: 0, // 与下一个 h2 的间距由 h2 的 marginTop 承担
  },

  // ── ## 节标题 ──
  h2Wrapper: {
    marginTop: 18, // mt-6 24px
    marginBottom: 9, // mb-3 12px
    borderBottomWidth: 1,
    borderBottomColor: "#e4e4e7", // border-zinc-200
    borderBottomStyle: "solid",
    paddingBottom: 4.5, // pb-1.5 6px
  },
  h2: {
    fontSize: 13.5, // text-lg 18px
    fontWeight: 700, // font-semibold → 我们的字体只有400/700两档，700最接近
    color: "#27272a", // text-zinc-800
  },

  // ── 正文段落 ──
  body: {
    fontSize: 10.5,
    color: "#3f3f46", // text-zinc-700
    lineHeight: 1.625, // leading-relaxed
    marginBottom: 6, // mb-2 8px
  },
  bodyBold: {
    fontWeight: 700,
    color: "#18181b", // strong text-zinc-900
  },

  // ── 列表项（对应 <li>）──
  bullet: {
    fontSize: 10,
    color: "#3f3f46", // text-zinc-700
    lineHeight: 1.625, // leading-relaxed
    marginBottom: 3, // mb-1 4px
    marginLeft: 10, // 缩进模拟 list-disc pl-5
  },
  bulletBold: {
    fontWeight: 700,
    color: "#18181b",
  },

  // ── 间距 ──
  spacer: { height: 6 },
});

// ══════════════════════════════════════════
// 内联 Markdown：将 **文字** 转为粗体
// ══════════════════════════════════════════
function RichText({ line, style, boldStyle }: { line: string; style: any; boldStyle: any }) {
  // 无粗体 → 单层 Text
  if (!line.includes("**")) {
    return <Text style={style}>{line}</Text>;
  }

  // 有粗体 → 嵌套 Text
  const parts = line.split(/(\*\*.*?\*\*)/g);
  return (
    <Text style={style}>
      {parts.map((part, i) => {
        if (part.startsWith("**") && part.endsWith("**")) {
          return (
            <Text key={i} style={boldStyle}>
              {part.slice(2, -2)}
            </Text>
          );
        }
        return <Text key={i}>{part}</Text>;
      })}
    </Text>
  );
}

// ══════════════════════════════════════════
// 行级 Markdown 渲染
// ══════════════════════════════════════════
function renderLine(line: string, idx: number, allLines: string[]) {
  const t = line.trim();
  const prev = idx > 0 ? allLines[idx - 1].trim() : "";

  // 空行 → 间距
  if (!t) {
    return <View key={idx} style={S.spacer} />;
  }

  // # 姓名
  if (t.startsWith("# ") && !t.startsWith("## ")) {
    return (
      <Text key={idx} style={S.name}>
        {t.slice(2)}
      </Text>
    );
  }

  // ## 节标题
  if (t.startsWith("## ")) {
    return (
      <View key={idx} style={S.h2Wrapper}>
        <Text style={S.h2}>{t.slice(3)}</Text>
      </View>
    );
  }

  // 姓名下一行 → 个人信息（居中、灰色）
  if (prev.startsWith("# ") && !prev.startsWith("## ") && !t.startsWith("#") && !t.startsWith("•") && !t.startsWith("- ")) {
    return (
      <Text key={idx} style={S.info}>
        {t}
      </Text>
    );
  }

  // • 或 - 列表项
  if (t.startsWith("• ") || t.startsWith("- ")) {
    const content = t.replace(/^[•\-]\s*/, "");
    return <RichText key={idx} line={content} style={S.bullet} boldStyle={S.bulletBold} />;
  }

  // 普通段落
  return <RichText key={idx} line={t} style={S.body} boldStyle={S.bodyBold} />;
}

// ══════════════════════════════════════════
// PDF 文档
// ══════════════════════════════════════════
function ResumeDocument({ md }: { md: string }) {
  // 去掉末尾空行，避免产生空白页
  const lines = md.split("\n");
  while (lines.length > 0 && lines[lines.length - 1].trim() === "") {
    lines.pop();
  }

  // 估算页数：每页约容纳 55-60 行（含空行）。简单按 55 行分页。
  const LINES_PER_PAGE = 55;
  const pages: string[][] = [];

  for (let i = 0; i < lines.length; i += LINES_PER_PAGE) {
    pages.push(lines.slice(i, i + LINES_PER_PAGE));
  }

  // 去掉末页如果内容太少（≤3行非空）→ 合并到上一页
  if (pages.length > 1) {
    const lastPage = pages[pages.length - 1];
    const meaningfulLines = lastPage.filter((l) => l.trim().length > 0).length;
    if (meaningfulLines <= 3) {
      // 合并到上一页
      pages[pages.length - 2].push(...lastPage);
      pages.pop();
    }
  }

  return (
    <Document>
      {pages.map((pageLines, pageIdx) => (
        <Page key={pageIdx} size="A4" style={S.page}>
          {pageLines.map((line, i) => {
            const globalIdx = pageIdx * LINES_PER_PAGE + i;
            return renderLine(line, globalIdx, lines);
          })}
        </Page>
      ))}
    </Document>
  );
}

/**
 * 导出 PDF。
 * 输入：原始 Markdown（不经过 normalizeMarkdown 处理，
 *        保留 • 以便正确识别列表项）。
 */
export async function generatePdf(markdown: string): Promise<void> {
  const blob = await pdf(<ResumeDocument md={markdown} />).toBlob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "简历.pdf";
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
