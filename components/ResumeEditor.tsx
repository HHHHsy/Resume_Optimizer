"use client";

import { useRef, useCallback, useEffect, useState } from "react";
import { useResume } from "@/context/ResumeContext";

/**
 * Markdown 编辑器 — 代码编辑器风格
 * 暗色主题 + 等宽字体 + 行号列 + 滚动同步预览
 */
export default function ResumeEditor({
  onScrollRatio,
}: {
  onScrollRatio?: (ratio: number) => void;
}) {
  const {
    resumeText,
    setResumeText,
    error,
    clearError,
  } = useResume();

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const lineNumbersRef = useRef<HTMLDivElement>(null);

  /** 同步行号列 + 通知滚动比例 */
  const syncScroll = useCallback(() => {
    if (textareaRef.current && lineNumbersRef.current) {
      lineNumbersRef.current.scrollTop = textareaRef.current.scrollTop;
    }
    if (onScrollRatio && textareaRef.current) {
      const { scrollTop, scrollHeight, clientHeight } = textareaRef.current;
      const maxScroll = scrollHeight - clientHeight;
      const ratio = maxScroll > 0 ? scrollTop / maxScroll : 0;
      onScrollRatio(ratio);
    }
  }, [onScrollRatio]);

  const lineCount = resumeText.split("\n").length;

  // AI 生成后触发过渡动画
  const [animKey, setAnimKey] = useState(0);
  const prevResumeLen = useRef(resumeText.length);
  useEffect(() => {
    const diff = Math.abs(resumeText.length - prevResumeLen.current);
    // 内容大幅变化时（>200字符差异）触发动画
    if (diff > 200) {
      setAnimKey((k) => k + 1);
    }
    prevResumeLen.current = resumeText.length;
  }, [resumeText.length]);

  return (
    <div className="flex h-full flex-col bg-app-surface">
      {/* 错误提示 */}
      {error && (
        <div className="flex flex-shrink-0 items-center justify-between bg-theme-danger-bg border-b border-theme-danger/20 px-3 py-1.5 text-xs text-theme-danger">
          <span>{error}</span>
          <button onClick={clearError} className="ml-2 text-theme-danger/70 hover:text-theme-danger">×</button>
        </div>
      )}

      {/* 编辑区主体 */}
      <div className="relative flex flex-1 overflow-hidden">
        {/* 行号列 */}
        <div
          ref={lineNumbersRef}
          className="flex-shrink-0 w-10 select-none overflow-hidden border-r border-theme-border bg-app-surface/50 py-3"
        >
          {Array.from({ length: Math.max(lineCount, 1) }, (_, i) => (
            <div
              key={i}
              className="pr-2 text-right text-[11px] leading-[21px] text-theme-dim font-mono"
            >
              {i + 1}
            </div>
          ))}
        </div>

        {/* 文本域 */}
        <textarea
          ref={textareaRef}
          key={animKey}
          className="flex-1 resize-none bg-transparent px-3 py-3 font-mono text-[13px] leading-[21px] text-theme-text placeholder-theme-dim outline-none animate-fade-slide-in"
          placeholder="在此书写 Markdown 简历内容…"
          value={resumeText}
          onChange={(e) => setResumeText(e.target.value)}
          onScroll={syncScroll}
          spellCheck={false}
        />
      </div>
    </div>
  );
}
