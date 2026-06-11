/**
 * Markdown 简历与结构化表单数据之间的双向转换工具
 *
 * 模板结构（严格对齐）：
 *   # 姓名
 *   个人信息行（年龄/性别/学历/届别/地点/电话/邮箱…）
 *
 *   ## 核心技能
 *   完整 Markdown 内容（含 **子分类** 等格式）
 *
 *   ## 核心项目经历
 *   完整 Markdown 内容（含项目名/介绍/技术栈/核心职责）
 *
 *   ## 教育经历
 *   完整 Markdown 内容（含学校/学历/证书/奖项）
 */

/** 简历表单的结构化字段（严格对应模板的 5 个模块） */
export interface ResumeFormData {
  /** # 标题 */
  name: string;
  /** 姓名下方的个人信息行 */
  info: string;
  /** ## 核心技能（保留完整 Markdown） */
  skills: string;
  /** ## 核心项目经历（保留完整 Markdown） */
  projects: string;
  /** ## 教育经历（保留完整 Markdown） */
  education: string;
}

/**
 * 将 Markdown 简历文本解析为结构化的表单数据
 *
 * 解析规则：
 * 1. 取第一个 # 标题作为 name
 * 2. name 之后的非空行（到下一个 ## 为止）作为 info
 * 3. ## 核心技能 下内容 → skills
 * 4. ## 核心项目经历 下内容 → projects
 * 5. ## 教育经历 下内容 → education
 * 6. 不存在的 section 为空字符串；不在模板内的 ## 标题会被忽略
 */
export function markdownToFormData(md: string): ResumeFormData {
  const result: ResumeFormData = {
    name: "",
    info: "",
    skills: "",
    education: "",
    projects: "",
  };

  if (!md || !md.trim()) return result;

  const lines = md.split("\n");

  let currentSection: keyof ResumeFormData | null = null;
  let sectionLines: string[] = [];

  const flushSection = () => {
    if (currentSection && sectionLines.length > 0) {
      result[currentSection] = sectionLines.join("\n").trim();
    }
    sectionLines = [];
  };

  // 是否已经拿到 name
  let gotName = false;
  // 是否已经在收集 info（name 之后、第一个 ## 之前）
  let collectingInfo = false;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();

    // ## 标题 → 切换 section
    if (trimmed.startsWith("## ")) {
      flushSection();
      collectingInfo = false;

      const heading = trimmed.replace(/^##\s+/, "").trim();

      if (heading === "核心技能") {
        currentSection = "skills";
      } else if (heading === "核心项目经历") {
        currentSection = "projects";
      } else if (heading === "教育经历") {
        currentSection = "education";
      } else {
        currentSection = null;
      }
      continue;
    }

    // # 标题 → name
    if (trimmed.startsWith("# ") && !gotName) {
      flushSection();
      currentSection = null;
      result.name = trimmed.replace(/^#\s+/, "").trim();
      gotName = true;
      collectingInfo = true; // 接下来收集 info
      continue;
    }

    // 收集 info：name 之后、第一个 ## 之前的非空行
    if (collectingInfo) {
      if (trimmed.length > 0) {
        // info 可能是多行（如包含电话/邮箱多行信息），全部拼接
        if (result.info) {
          result.info += "\n" + trimmed;
        } else {
          result.info = trimmed;
        }
      }
      // 空行不打断 info 收集，继续等下一个 ##
      continue;
    }

    // 在 section 内，收集内容
    if (currentSection) {
      sectionLines.push(line);
    }
  }

  flushSection();
  return result;
}

/**
 * 将结构化的表单数据组装回 Markdown 格式（严格按模板顺序）
 *
 * - name 必填
 * - 其他字段有值则渲染，为空则跳过整个 section
 */
export function formDataToMarkdown(data: ResumeFormData): string {
  const parts: string[] = [];

  // # 姓名
  if (data.name && data.name.trim()) {
    parts.push(`# ${data.name.trim()}`);
  }

  // 个人信息行
  if (data.info && data.info.trim()) {
    parts.push("");
    parts.push(data.info.trim());
  }

  // ## 核心技能
  if (data.skills && data.skills.trim()) {
    parts.push("");
    parts.push("## 核心技能");
    parts.push(data.skills.trim());
  }

  // ## 核心项目经历
  if (data.projects && data.projects.trim()) {
    parts.push("");
    parts.push("## 核心项目经历");
    parts.push(data.projects.trim());
  }

  // ## 教育经历
  if (data.education && data.education.trim()) {
    parts.push("");
    parts.push("## 教育经历");
    parts.push(data.education.trim());
  }

  return parts.join("\n");
}
