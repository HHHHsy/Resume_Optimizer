"use client";

import { useMemo } from "react";
import type { DiffHunk } from "@/utils/diffEngine";
import { getDiffStats } from "@/utils/diffEngine";
import { Plus, Minus, Check, X } from "lucide-react";

interface DiffViewProps {
  hunks: DiffHunk[];
  onAccept: () => void;
  onReject: () => void;
  accepted?: boolean;
  rejected?: boolean;
}

export default function DiffView({ hunks, onAccept, onReject, accepted, rejected }: DiffViewProps) {
  const stats = useMemo(() => getDiffStats(hunks), [hunks]);

  if (accepted) {
    return (
      <div className="flex items-center gap-2 rounded-lg bg-theme-success/10 border border-theme-success/20 px-3 py-2 text-xs text-theme-success">
        <Check size={14} />
        已应用修改
      </div>
    );
  }

  if (rejected) {
    return (
      <div className="flex items-center gap-2 rounded-lg bg-theme-muted/10 border border-theme-border px-3 py-2 text-xs text-theme-muted">
        <X size={14} />
        已拒绝修改
      </div>
    );
  }

  return (
    <div className="rounded-lg border border-theme-border overflow-hidden bg-app-bg">
      {/* 统计栏 */}
      <div className="flex items-center justify-between px-3 py-2 bg-app-surface-alt border-b border-theme-border">
        <div className="flex items-center gap-3 text-xs">
          <span className="flex items-center gap-1 text-theme-success">
            <Plus size={12} />+{stats.added}
          </span>
          <span className="flex items-center gap-1 text-theme-danger">
            <Minus size={12} />-{stats.removed}
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            onClick={onReject}
            className="flex items-center gap-1 rounded-md border border-theme-border px-2.5 py-1 text-xs font-medium text-theme-text-secondary transition hover:bg-theme-danger/10 hover:border-theme-danger/30 hover:text-theme-danger"
          >
            <X size={12} />
            拒绝
          </button>
          <button
            onClick={onAccept}
            className="flex items-center gap-1 rounded-md bg-theme-success px-2.5 py-1 text-xs font-medium text-white transition hover:opacity-90"
          >
            <Check size={12} />
            接受
          </button>
        </div>
      </div>

      {/* Diff 内容 */}
      <div className="overflow-x-auto font-mono text-xs leading-relaxed">
        {hunks.map((hunk, hi) => (
          <div key={hi} className="border-b border-theme-border last:border-b-0">
            {/* Hunk 头部 */}
            <div className="px-3 py-1 bg-app-surface-alt/50 text-[10px] text-theme-dim border-b border-theme-border/50 select-none">
              @@ -{hunk.oldStart} +{hunk.newStart} @@
            </div>
            {/* Hunk 行 */}
            {hunk.lines.map((line, li) => (
              <div
                key={li}
                className={`flex min-w-max ${
                  line.type === "add"
                    ? "bg-theme-success/10"
                    : line.type === "remove"
                      ? "bg-theme-danger/10"
                      : ""
                }`}
              >
                {/* 行号 */}
                <span className="flex-shrink-0 w-10 text-right pr-2 select-none text-theme-dim border-r border-theme-border/50 py-0.5">
                  {line.type === "add" ? "" : line.lineNum}
                </span>
                <span className="flex-shrink-0 w-10 text-right pr-2 select-none text-theme-dim border-r border-theme-border/50 py-0.5">
                  {line.type === "remove" ? "" : line.lineNum}
                </span>
                {/* 标记 + 内容 */}
                <span
                  className={`flex-shrink-0 w-4 text-center select-none py-0.5 font-bold ${
                    line.type === "add"
                      ? "text-theme-success"
                      : line.type === "remove"
                        ? "text-theme-danger"
                        : "text-theme-dim"
                  }`}
                >
                  {line.type === "add" ? "+" : line.type === "remove" ? "-" : " "}
                </span>
                <span
                  className={`px-2 py-0.5 whitespace-pre ${
                    line.type === "add"
                      ? "text-theme-success"
                      : line.type === "remove"
                        ? "text-theme-danger"
                        : "text-theme-text-secondary"
                  }`}
                >
                  {line.content}
                </span>
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
