/**
 * 简易行级 Diff 引擎
 *
 * 基于 LCS（最长公共子序列）算法比较两段文本，
 * 输出添加、删除、未更改三种类型的行级差异块。
 */

export interface DiffLine {
  type: "add" | "remove" | "same";
  content: string;
  lineNum?: number;
}

export interface DiffHunk {
  lines: DiffLine[];
  oldStart: number;
  newStart: number;
}

/**
 * 计算两段文本的行级差异
 */
export function computeDiff(oldText: string, newText: string): DiffHunk[] {
  const oldLines = oldText.split("\n");
  const newLines = newText.split("\n");

  // LCS 表格
  const m = oldLines.length;
  const n = newLines.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      if (oldLines[i - 1].trim() === newLines[j - 1].trim()) {
        dp[i][j] = dp[i - 1][j - 1] + 1;
      } else {
        dp[i][j] = Math.max(dp[i - 1][j], dp[i][j - 1]);
      }
    }
  }

  // 回溯生成 diff
  const diffLines: DiffLine[] = [];
  let i = m;
  let j = n;
  const temp: DiffLine[] = [];

  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && oldLines[i - 1].trim() === newLines[j - 1].trim()) {
      temp.push({ type: "same", content: oldLines[i - 1] });
      i--;
      j--;
    } else if (j > 0 && (i === 0 || dp[i][j - 1] >= dp[i - 1][j])) {
      temp.push({ type: "add", content: newLines[j - 1] });
      j--;
    } else {
      temp.push({ type: "remove", content: oldLines[i - 1] });
      i--;
    }
  }

  // 反转得到正序 diff
  for (let k = temp.length - 1; k >= 0; k--) {
    diffLines.push(temp[k]);
  }

  // 将 diff 行分组成 hunks（连续变更区）
  return groupIntoHunks(diffLines);
}

/**
 * 将 diff 行分组为 hunks，每个 hunk 包含上下文
 */
function groupIntoHunks(lines: DiffLine[], contextSize: number = 3): DiffHunk[] {
  const hunks: DiffHunk[] = [];
  let oldLine = 1;
  let newLine = 1;

  // 找出变更区域的边界
  const changeRanges: Array<{ start: number; end: number }> = [];
  let rangeStart = -1;

  for (let i = 0; i < lines.length; i++) {
    if (lines[i].type !== "same") {
      if (rangeStart === -1) rangeStart = i;
    } else if (rangeStart !== -1) {
      changeRanges.push({ start: rangeStart, end: i - 1 });
      rangeStart = -1;
    }
  }
  if (rangeStart !== -1) {
    changeRanges.push({ start: rangeStart, end: lines.length - 1 });
  }

  if (changeRanges.length === 0) return [];

  // 合并相邻的变更区域（包含上下文）
  const merged: Array<{ start: number; end: number }> = [];
  for (const range of changeRanges) {
    const ctxStart = Math.max(0, range.start - contextSize);
    const ctxEnd = Math.min(lines.length - 1, range.end + contextSize);

    if (merged.length > 0 && ctxStart <= merged[merged.length - 1].end + 1) {
      merged[merged.length - 1].end = ctxEnd;
    } else {
      merged.push({ start: ctxStart, end: ctxEnd });
    }
  }

  for (const range of merged) {
    const hunkLines: DiffLine[] = [];
    let hunkOldStart = 0;
    let hunkNewStart = 0;

    // 计算起始行号
    for (let i = 0; i < range.start; i++) {
      if (lines[i].type !== "add") oldLine++;
      if (lines[i].type !== "remove") newLine++;
    }

    hunkOldStart = oldLine;
    hunkNewStart = newLine;

    for (let i = range.start; i <= range.end; i++) {
      const line = lines[i];
      const dl: DiffLine = {
        type: line.type,
        content: line.content,
        lineNum: line.type === "remove" ? oldLine : line.type === "add" ? newLine : undefined,
      };
      hunkLines.push(dl);
      if (line.type !== "add") oldLine++;
      if (line.type !== "remove") newLine++;
    }

    hunks.push({ lines: hunkLines, oldStart: hunkOldStart, newStart: hunkNewStart });
  }

  return hunks;
}

/**
 * 生成统一的上下文统计（新增/删除行数）
 */
export function getDiffStats(hunks: DiffHunk[]): { added: number; removed: number } {
  let added = 0;
  let removed = 0;
  for (const hunk of hunks) {
    for (const line of hunk.lines) {
      if (line.type === "add") added++;
      if (line.type === "remove") removed++;
    }
  }
  return { added, removed };
}
