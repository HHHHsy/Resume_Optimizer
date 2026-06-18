"use client";

import { useMemo } from "react";
import { Check, X, GitCompareArrows } from "lucide-react";

interface DiffViewerProps {
  oldText: string;
  newText: string;
  onAccept: () => void;
  onReject: () => void;
}

// Simple line-based diff using LCS (Longest Common Subsequence)
interface DiffLine {
  type: "same" | "add" | "remove";
  content: string;
  oldLineNo?: number;
  newLineNo?: number;
}

function computeDiff(oldText: string, newText: string): DiffLine[] {
  const oldLines = oldText.split("\n");
  const newLines = newText.split("\n");

  // LCS-based diff
  const m = oldLines.length;
  const n = newLines.length;

  // Build LCS table
  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      if (oldLines[i - 1] === newLines[j - 1]) {
        dp[i][j] = dp[i - 1][j - 1] + 1;
      } else {
        dp[i][j] = Math.max(dp[i - 1][j], dp[i][j - 1]);
      }
    }
  }

  // Backtrack to get diff
  let i = m,
    j = n;
  const tempResult: DiffLine[] = [];

  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && oldLines[i - 1] === newLines[j - 1]) {
      tempResult.push({ type: "same", content: oldLines[i - 1], oldLineNo: i, newLineNo: j });
      i--;
      j--;
    } else if (j > 0 && (i === 0 || dp[i][j - 1] >= dp[i - 1][j])) {
      tempResult.push({ type: "add", content: newLines[j - 1], newLineNo: j });
      j--;
    } else if (i > 0) {
      tempResult.push({ type: "remove", content: oldLines[i - 1], oldLineNo: i });
      i--;
    }
  }

  return tempResult.reverse();
}

// Count changes
function countChanges(diff: DiffLine[]) {
  let additions = 0,
    deletions = 0;
  for (const line of diff) {
    if (line.type === "add") additions++;
    if (line.type === "remove") deletions++;
  }
  return { additions, deletions };
}

export default function DiffViewer({ oldText, newText, onAccept, onReject }: DiffViewerProps) {
  const diff = useMemo(() => computeDiff(oldText, newText), [oldText, newText]);
  const { additions, deletions } = useMemo(() => countChanges(diff), [diff]);

  return (
    <div className="flex flex-col h-full">
      {/* 操作栏 */}
      <div className="flex-shrink-0 flex items-center justify-between px-4 py-2.5 border-b border-theme-border bg-app-surface">
        <div className="flex items-center gap-2">
          <GitCompareArrows size={14} className="text-theme-accent" />
          <span className="text-sm font-semibold text-theme-text">审核修改</span>
          <div className="flex items-center gap-2 ml-2 text-xs">
            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-green-500/10 text-green-600 dark:text-green-400">
              +{additions}
            </span>
            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-red-500/10 text-red-600 dark:text-red-400">
              -{deletions}
            </span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={onReject}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-theme-text-secondary border border-theme-border hover:bg-app-surface-alt transition"
          >
            <X size={13} />
            拒绝
          </button>
          <button
            onClick={onAccept}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-white bg-green-600 hover:bg-green-700 transition"
          >
            <Check size={13} />
            接受全部
          </button>
        </div>
      </div>

      {/* Diff 内容 */}
      <div className="flex-1 overflow-auto font-mono text-[13px] leading-relaxed">
        {diff.map((line, idx) => {
          const bgClass =
            line.type === "add"
              ? "bg-green-500/10 border-l-2 border-green-500"
              : line.type === "remove"
                ? "bg-red-500/10 border-l-2 border-red-500 line-through opacity-70"
                : "border-l-2 border-transparent";

          const textClass =
            line.type === "add"
              ? "text-green-700 dark:text-green-300"
              : line.type === "remove"
                ? "text-red-700 dark:text-red-300"
                : "text-theme-text";

          const prefix = line.type === "add" ? "+" : line.type === "remove" ? "-" : " ";

          return (
            <div key={idx} className={`flex px-2 ${bgClass} hover:brightness-95 dark:hover:brightness-110`}>
              <span className="flex-shrink-0 w-8 text-right text-[10px] text-theme-dim select-none pr-2 py-0.5">
                {line.type !== "add" ? line.oldLineNo : ""}
              </span>
              <span className="flex-shrink-0 w-8 text-right text-[10px] text-theme-dim select-none pr-2 py-0.5">
                {line.type !== "remove" ? line.newLineNo : ""}
              </span>
              <span className={`flex-shrink-0 w-4 text-center select-none py-0.5 ${textClass}`}>{prefix}</span>
              <span className={`flex-1 py-0.5 whitespace-pre-wrap break-words ${textClass}`}>
                {line.content || "\u00A0"}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
