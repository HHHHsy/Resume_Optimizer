/**
 * 简历 Markdown 操作工具
 *
 * 将 AI 聊天接口返回的结构化操作应用到 Markdown 简历内容上，
 * 支持替换段落、新增段落和局部文本修改三种操作类型。
 */

/** 操作类型：对 Markdown 简历内容的单次修改 */
export type Operation =
  | { type: "replace_section"; section: string; content: string }
  | { type: "add_section"; title: string; content: string }
  | { type: "modify_text"; oldText: string; newText: string };

/**
 * 按顺序应用所有操作，返回修改后的 Markdown 字符串
 *
 * @param markdown - 原始 Markdown 简历内容
 * @param operations - 操作数组，按顺序依次执行
 * @returns 应用所有操作后的 Markdown 字符串
 */
export function applyOperations(markdown: string, operations: Operation[]): string {
  let result = markdown;

  for (const op of operations) {
    switch (op.type) {
      case "replace_section":
        result = applyReplaceSection(result, op.section, op.content);
        break;
      case "add_section":
        result = applyAddSection(result, op.title, op.content);
        break;
      case "modify_text":
        result = applyModifyText(result, op.oldText, op.newText);
        break;
    }
  }

  // 去重：检测内容是否自我重复，保留第一份
  return deduplicateResume(result);
}

/**
 * 替换段落：找到 `## {section}` 标题，将该段落整体替换为新内容
 *
 * - 若找到对应标题，整体替换其下内容
 * - 若未找到，则在文末追加为新章节（支持从零生成简历）
 * - 匹配时忽略大小写
 */
function applyReplaceSection(markdown: string, section: string, content: string): string {
  // 去掉 content 开头可能自带的重复章节标题
  const sectionPattern = new RegExp(`^##\\s+${section.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*\\n*`, "i");
  const cleanContent = content.replace(sectionPattern, "").trim();

  const escapedSection = section.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const regex = new RegExp(
    `(^##\\s+${escapedSection}\\s*)$\\n([\\s\\S]*?)(?=\\n##\\s|$)`,
    "im"
  );

  // 1) ## 标题存在 → 精准替换
  if (regex.test(markdown)) {
    const replaceRegex = new RegExp(
      `(^##\\s+${escapedSection}\\s*)$\\n([\\s\\S]*?)(?=\\n##\\s|$)`,
      "im"
    );
    return markdown.replace(replaceRegex, (_match, heading: string) => {
      return `${heading}\n${cleanContent}`;
    });
  }

  // 2) 整个文档没有 ## 标题 → 原始简历是纯文本格式，尝试按纯文本查找并替换
  if (!/^##\s/m.test(markdown)) {
    // 查找纯文本形式的章节标题（如 "核心项目经历"、"教育经历" 等）
    const plainRegex = new RegExp(
      `(^${escapedSection}\\s*)$\\n([\\s\\S]*?)(?=\\n(?:${escapedSection}|$))`,
      "im"
    );
    if (plainRegex.test(markdown)) {
      const replaceRegex = new RegExp(
        `(^${escapedSection}\\s*)$\\n([\\s\\S]*?)(?=\\n(?:${escapedSection}|$))`,
        "im"
      );
      return markdown.replace(replaceRegex, (_match, _heading: string) => {
        return `## ${section}\n${cleanContent}`;
      });
    }
    // 纯文本也找不到 → 追加
    const trimmed = markdown.trimEnd();
    return trimmed
      ? `${trimmed}\n\n## ${section}\n${cleanContent}`
      : `## ${section}\n${cleanContent}`;
  }

  // 3) 文档有 ## 标题，但找不到该章节 → 追加
  const trimmed = markdown.trimEnd();
  return trimmed
    ? `${trimmed}\n\n## ${section}\n${cleanContent}`
    : `## ${section}\n${cleanContent}`;
}

/**
 * 新增段落：在 Markdown 末尾追加一个新段落
 *
 * - 若原文末尾已有换行，先去掉一个多余换行再加段落
 * - 确保新段落与上文有清晰的间隔
 */
function applyAddSection(markdown: string, title: string, content: string): string {
  // 去掉末尾多余的一个换行（如果有的话），然后追加新段落
  if (markdown.endsWith("\n\n")) {
    return `${markdown.slice(0, -1)}## ${title}\n${content}`;
  }
  return `${markdown}\n\n## ${title}\n${content}`;
}

/**
 * 修改文本：在 Markdown 中查找并替换指定文本
 *
 * - 使用简单的字符串查找替换
 * - 若 oldText 未找到，不做任何修改
 */
function applyModifyText(markdown: string, oldText: string, newText: string): string {
  if (!markdown.includes(oldText)) {
    return markdown;
  }
  // 使用 split + join 实现全部匹配替换（而非仅替换首个）
  return markdown.split(oldText).join(newText);
}

// ══════════════════════════════════════════
// 去重保护
// ══════════════════════════════════════════

/**
 * 检测并移除内容中的自我重复块
 * AI 有时会在 newText 中包含 oldText 导致 split/join 产生多份拷贝
 * 此函数检测 # 姓名行重复出现的情况，只保留第一份完整简历
 */
function deduplicateResume(markdown: string): string {
  // 找到所有 # 开头但不是 ## 的行（即姓名标题行）
  const nameLineRegex = /^(# .+)$/gm;
  const matches: Array<{ index: number; 0: string }> = [];
  let m: RegExpExecArray | null;
  while ((m = nameLineRegex.exec(markdown)) !== null) {
    matches.push({ index: m.index, 0: m[0] });
  }

  // 只有0或1个姓名行 → 无需去重
  if (matches.length <= 1) return markdown;

  // 取第一个姓名行的位置
  const firstNamePos = matches[0].index;

  // 取第二段的内容（从第二个姓名行开始）
  const secondNamePos = matches[1].index;
  const firstBlock = markdown.slice(firstNamePos, secondNamePos).trim();
  const secondBlock = markdown.slice(secondNamePos).trim();

  // 如果第一段内容在第二段中完整出现（说明存在重复），只保留第一段
  // 比较前200字符 + 后100字符是否一致
  const headMatch = firstBlock.slice(0, 200);
  const tailMatch = firstBlock.slice(-100);
  if (
    firstBlock.length > 100 &&
    secondBlock.includes(headMatch) &&
    secondBlock.includes(tailMatch)
  ) {
    // 提取第一段之前的内容（如有）+ 第一段
    const prefix = markdown.slice(0, firstNamePos);
    return (prefix + firstBlock).trim();
  }

  return markdown;
}
