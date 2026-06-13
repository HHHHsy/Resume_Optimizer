import mammoth from "mammoth";
import * as pdfjsLib from "pdfjs-dist";

// 设置 pdf.js worker 路径（使用 CDN 版本，浏览器端可用）
pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.mjs`;

/**
 * 根据文件扩展名判断文件类型，调用对应的解析器提取文本内容
 * 提取后自动格式化为 Markdown 结构，便于 AI 理解和编辑
 */
export async function parseFile(file: File): Promise<string> {
  if (!file) {
    throw new Error("未检测到文件，请重新上传");
  }

  const fileName = file.name.toLowerCase();
  const isDocx = fileName.endsWith(".docx");
  const isPdf = fileName.endsWith(".pdf");

  if (!isDocx && !isPdf) {
    throw new Error("不支持的文件格式，请上传 .docx 或 .pdf 文件");
  }

  let arrayBuffer: ArrayBuffer;
  try {
    arrayBuffer = await file.arrayBuffer();
  } catch {
    throw new Error("文件读取失败，请重试");
  }

  if (arrayBuffer.byteLength === 0) {
    throw new Error("文件内容为空，请上传有效的文件");
  }

  const rawText = isDocx ? await parseDocx(arrayBuffer) : await parsePdf(arrayBuffer);

  if (!rawText.trim()) {
    throw new Error("未能从文件中提取到文字内容，文件可能是纯图片扫描件");
  }

  // 自动格式化为 Markdown
  return normalizeResumeText(rawText);
}

/** 使用 mammoth.js 解析 .docx 文件 */
async function parseDocx(arrayBuffer: ArrayBuffer): Promise<string> {
  try {
    const result = await mammoth.extractRawText({ arrayBuffer });
    return result.value;
  } catch {
    throw new Error("文件解析失败，请检查文件格式");
  }
}

/** 使用 pdfjs-dist 解析 .pdf 文件 */
async function parsePdf(arrayBuffer: ArrayBuffer): Promise<string> {
  try {
    const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
    const textParts: string[] = [];

    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const content = await page.getTextContent();
      const pageText = content.items
        .map((item) => ("str" in item ? (item as { str: string }).str : ""))
        .join(" ");
      textParts.push(pageText);
    }

    return textParts.join("\n");
  } catch {
    throw new Error("文件解析失败，请检查文件格式");
  }
}

// ══════════════════════════════════════════
// 智能 Markdown 格式化
// ══════════════════════════════════════════

/** 简历常见章节关键词 → 标准章节名 */
const SECTION_PATTERNS: Array<{ keys: string[]; title: string }> = [
  { keys: ["experience", "work", "employment", "工作经历", "工作经验", "经历", "实习"], title: "工作经历" },
  { keys: ["project", "项目经历", "项目经验", "projects"], title: "核心项目经历" },
  { keys: ["skill", "skills", "技能", "技术栈", "专业能力", "核心能力", " competencies"], title: "核心技能" },
  { keys: ["education", "教育经历", "教育背景", "学历", "学校"], title: "教育经历" },
  { keys: ["certification", "certificate", "证书", "资格", "资格证书"], title: "资格证书" },
  { keys: ["award", "honor", "奖项", "荣誉", "获奖"], title: "奖项荣誉" },
  { keys: ["summary", "profile", "个人总结", "自我介绍", "自我评价", "about"], title: "个人总结" },
  { keys: ["language", "语言", "外语"], title: "语言能力" },
];

/**
 * 将提取的纯文本简历智能转换为 Markdown 格式
 *
 * 策略：
 * 1. 如果已包含 Markdown 标题（#），直接返回
 * 2. 否则按规则识别姓名、章节、列表项，转换为标准 Markdown
 */
function normalizeResumeText(text: string): string {
  const trimmed = text.trim();
  if (!trimmed) return "";

  // 已经是 Markdown 格式 → 直接返回
  if (/#{1,3}\s/.test(trimmed)) {
    return cleanMarkdown(trimmed);
  }

  // 按行分析
  const lines = trimmed.split("\n").map((l) => l.trim()).filter((l) => l.length > 0);
  const result: string[] = [];
  let nameAdded = false;
  let currentSection: string | null = null;
  let infoLineIndex = -1;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    // 第一行 → 姓名
    if (!nameAdded) {
      // 检测是否像个人信息行（含邮箱/电话/年龄等）
      if (isInfoLine(line)) {
        // 回退一行：上一行是姓名
        if (result.length > 0) {
          const maybeName = result[result.length - 1];
          if (!maybeName.startsWith("#")) {
            // 上一行就是姓名，将其转为标题
            result[result.length - 1] = `# ${maybeName}`;
            nameAdded = true;
            result.push(line);
            continue;
          }
        }
        // 否则第一行是标题
        result.push(`# ${line}`);
        nameAdded = true;
        continue;
      }
      // 看起来像姓名（短、无特殊字符、无数字）
      if (looksLikeName(line)) {
        result.push(`# ${line}`);
        nameAdded = true;
        continue;
      }
      result.push(line);
      nameAdded = true; // 放弃查找姓名
      continue;
    }

    // 检测章节标题
    const sectionMatch = matchSection(line);
    if (sectionMatch) {
      currentSection = sectionMatch;
      result.push(`\n## ${sectionMatch}`);
      continue;
    }

    // 检测项目子标题：项目名 — 角色    时间段  →  **项目名 | 类型 | 角色 | 时间段**
    const projectMatch = matchProjectTitle(line);
    if (projectMatch) {
      const { name, role, time } = projectMatch;
      if (time) {
        result.push(`\n**${name} | 项目 | ${role} | ${time}**`);
      } else {
        result.push(`\n**${name} | 项目 | ${role}**`);
      }
      continue;
    }

    // 检测子标题关键词："简介："/"职责："/"项目成果："/"技术涉及："
    const subLabel = matchSubLabel(line);
    if (subLabel) {
      result.push(`\n${subLabel}`);
      continue;
    }

    // 在当前章节内 → 保留为内容
    // 检测并规范化列表项
    if (/^[•\-*●▶▸▪✓✅]/.test(line)) {
      const content = line.replace(/^[•\-*●▶▸▪✓✅]\s*/, "");
      result.push(`• ${content}`);
      continue;
    }

    // 看起来像成果/量化描述的行（中文冒号+数字/百分比）→ 转为列表项
    if (looksLikeAchievement(line) && currentSection) {
      result.push(`• ${line}`);
      continue;
    }

    // 普通行
    result.push(line);
  }

  // 如果没有识别到任何 ## 标题 → 全局搜索一次
  const joined = result.join("\n");
  if (!/##\s/.test(joined)) {
    return addMissingHeaders(joined);
  }

  return result.join("\n");
}

/** 清理已有 Markdown：去掉多余空行、统一格式 */
function cleanMarkdown(text: string): string {
  return text
    .replace(/\n{3,}/g, "\n\n")   // 多个空行 → 两个
    .replace(/[ \t]+$/gm, "")      // 行尾空白
    .trim();
}

/** 判断是否像个人信息行（含 @ | 电话 年龄等） */
function isInfoLine(line: string): boolean {
  return /[@｜|\/·]/.test(line) || /\d{3,}[\s-]*\d{4,}/.test(line) || /\d{1,2}岁/.test(line);
}

/** 判断是否像姓名（短字符串、纯中文或字母、无标点） */
function looksLikeName(line: string): boolean {
  const clean = line.replace(/\s/g, "");
  if (clean.length < 2 || clean.length > 20) return false;
  // 纯中文 2-4 字
  if (/^[\u4e00-\u9fff]{2,4}$/.test(clean)) return true;
  // 英文姓名
  if (/^[A-Z][a-z]+(\s[A-Z][a-z]+)?$/.test(line.trim())) return true;
  return false;
}

/** 匹配简历章节关键词 */
function matchSection(line: string): string | null {
  const lower = line.toLowerCase().replace(/[\s:：]+/g, " ").trim();
  if (line.length > 40) return null;

  for (const pattern of SECTION_PATTERNS) {
    for (const key of pattern.keys) {
      if (lower.includes(key)) {
        return pattern.title;
      }
    }
  }
  return null;
}

/** 检测项目子标题：项目名 — 角色    时间  →  提取名称/角色/时间 */
function matchProjectTitle(line: string): { name: string; role: string; time: string } | null {
  // 排除明显不是项目标题的行
  if (isNotProjectTitle(line)) return null;

  // 匹配：名称 — 角色    时间段  或  名称 | 角色 | 时间段
  //      （角色和时间之间至少2个空格分隔）
  const m1 = line.match(/^(.+?)\s*[—|]\s*(.+?)\s{2,}([\d]{4}[.\-/][\d]{1,2}\s*[—\-～~]\s*(?:至今|现在|[\d]{4}[.\-/][\d]{1,2}))$/);
  if (m1) return { name: m1[1].trim(), role: m1[2].trim(), time: m1[3].trim() };

  // 匹配：名称 — 角色（无时间，仅限短行且名称像项目名）
  const m2 = line.match(/^(.+?)\s*[—|]\s*(.+)$/);
  if (m2 && line.length < 80 && looksLikeProjectName(m2[1])) {
    return { name: m2[1].trim(), role: m2[2].trim(), time: "" };
  }

  return null;
}

/** 排除邮箱、电话、个人信息行 */
function isNotProjectTitle(line: string): boolean {
  return /@/.test(line)                          // 含邮箱
    || /\d{3,}[\s-]*\d{4,}/.test(line)           // 含电话号码
    || /^\d{1,2}岁/.test(line)                   // 以年龄开头
    || /^[\/｜|·]/.test(line);                   // 以分隔符开头
}

/** 名称是否像项目名（非纯角色描述） */
function looksLikeProjectName(name: string): boolean {
  const n = name.trim();
  // 排除纯角色名：如 "Web全栈开发"、"软件工程师" 等（太短且像职位）
  if (n.length <= 8 && /开发|工程师|经理|设计|测试|运维|实习/.test(n)) return false;
  return n.length >= 3;
}

/** 将上传简历中的非标子标题映射为模板标准标签 */
function matchSubLabel(line: string): string | null {
  const t = line.trim();
  if (/^(简介)[：:]\s*/i.test(t)) {
    return `**项目介绍：** ${t.replace(/^简介[：:]\s*/i, "")}`;
  }
  if (/^(职责|核心职责|工作职责)[：:]\s*/i.test(t)) {
    return `**核心职责：** ${t.replace(/^(职责|核心职责|工作职责)[：:]\s*/i, "")}`;
  }
  if (/^(项目成果|成果)[：:]\s*/i.test(t)) {
    return ""; // 成果行 → 跳过标签，内容由 looksLikeAchievement 处理
  }
  if (/^(技术涉及|技术栈|技术)[：:]\s*/i.test(t)) {
    const tech = t.replace(/^(技术涉及|技术栈|技术)[：:]\s*/i, "").trim();
    return `**技术栈：** ${tech}`;
  }
  return null;
}

/** 判断是否像量化成果描述行（含 数字+% 或 提升/降低/节省 等动词） */
function looksLikeAchievement(line: string): boolean {
  return /(提升|降低|减少|节省|增长|增加|提高|优化|改善|缩短|支撑|覆盖|保障).*\d+/.test(line)
    || /\d+%/.test(line)
    || /\d+\s*(人天|倍|万|千|次|小时|分钟)/.test(line);
}

/** 兜底：给没有 ## 标题的文本添加基本结构 */
function addMissingHeaders(text: string): string {
  const lines = text.split("\n");
  // 如果内容较长（>500字），尝试按空行分段并给每段加标题
  if (text.length < 500) return text;

  const blocks = text.split(/\n{2,}/);
  const result: string[] = [];
  const defaultSections = ["核心技能", "工作经历", "教育经历"];

  // 第一块 → 个人信息（含姓名）
  if (blocks.length > 0 && !blocks[0].startsWith("#")) {
    const firstLines = blocks[0].split("\n");
    if (firstLines.length > 0 && !firstLines[0].startsWith("#")) {
      firstLines[0] = `# ${firstLines[0]}`;
    }
    result.push(firstLines.join("\n"));
  }

  for (let i = 1; i < blocks.length; i++) {
    const title = defaultSections[i - 1] || `其他信息`;
    result.push(`\n## ${title}\n${blocks[i]}`);
  }

  return result.join("\n");
}
