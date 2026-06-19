"use client";

import { useRef, useState, useMemo, useEffect } from "react";
import { useResume } from "@/context/ResumeContext";
import ReactMarkdown from "react-markdown";
import remarkBreaks from "remark-breaks";
import { normalizeMarkdown } from "@/utils/markdownNormalizer";
import { generatePdf } from "@/utils/pdfGenerator";
import { generateWord } from "@/utils/wordGenerator";
import { parseFile } from "@/utils/fileParser";
import { addVersion } from "@/utils/versionManager";
import { FileDown, FileText, Loader2, Save, AlertTriangle, Eye, Upload, GitCompareArrows } from "lucide-react";

export default function ResumePreview({
  scrollRef,
}: {
  scrollRef?: React.RefCallback<HTMLDivElement>;
}) {
  const { optimizedResume, resumeText, hasUnconfirmedAI, confirmSave, setResumeText, setVersions, pendingPreviewText } = useResume();
  const rawContent = pendingPreviewText || optimizedResume || resumeText;
  const previewContent = useMemo(() => normalizeMarkdown(rawContent), [rawContent]);
  const previewRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [isExportingWord, setIsExportingWord] = useState(false);
  const [isParsing, setIsParsing] = useState(false);

  // AI 生成后触发过渡动画
  const [animKey, setAnimKey] = useState(0);
  const prevContentLen = useRef(rawContent.length);
  useEffect(() => {
    const diff = Math.abs(rawContent.length - prevContentLen.current);
    if (diff > 200) {
      setAnimKey((k) => k + 1);
    }
    prevContentLen.current = rawContent.length;
  }, [rawContent.length]);

  const handleExportPdf = async () => {
    if (!previewContent) {
      alert("请先输入简历内容");
      return;
    }
    setIsExporting(true);
    try {
      await generatePdf(rawContent);
    } catch (e) {
      const msg = e instanceof Error ? e.message : "导出失败";
      alert(`PDF 导出失败：${msg}`);
    } finally {
      setIsExporting(false);
    }
  };

  const handleExportWord = async () => {
    if (!previewContent) {
      alert("请先输入简历内容");
      return;
    }
    setIsExportingWord(true);
    try {
      await generateWord(rawContent);
    } catch (e) {
      const msg = e instanceof Error ? e.message : "导出失败";
      alert(`Word 导出失败：${msg}`);
    } finally {
      setIsExportingWord(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsParsing(true);
    try {
      const text = await parseFile(file);
      setResumeText(text);
      const updated = addVersion(text, "", "upload");
      setVersions(updated);
    } catch {
      alert("文件解析失败，请检查文件格式或手动粘贴内容。");
    } finally {
      setIsParsing(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  return (
    <div className="flex h-full flex-col bg-app-surface">
      {/* 预览头部 */}
      <div className="flex flex-shrink-0 items-center justify-between border-b border-theme-border px-4 py-2.5">
        <div className="flex items-center gap-2">
          <div className="flex h-6 w-6 items-center justify-center rounded-md bg-app-surface-alt">
            <Eye size={13} className="text-theme-muted" />
          </div>
          <span className="text-sm font-semibold text-theme-text">简历预览</span>
          {pendingPreviewText && (
            <span className="inline-flex items-center gap-1 rounded-full bg-theme-accent/15 px-2 py-0.5 text-[10px] font-medium text-theme-accent">
              <GitCompareArrows size={10} />
              预览修改中的版本
            </span>
          )}
          {hasUnconfirmedAI && !pendingPreviewText && (
            <span className="rounded-full bg-theme-warning/20 px-2 py-0.5 text-[10px] font-medium text-theme-warning">
              待确认
            </span>
          )}
        </div>
        <div className="flex items-center gap-1.5">
          <button
            onClick={handleExportWord}
            disabled={isExportingWord || !previewContent}
            className="flex items-center gap-1.5 rounded-md border border-theme-border-light bg-app-surface-alt px-3 py-1 text-xs font-medium text-theme-text transition hover:bg-app-surface-alt/70 hover:text-theme-text disabled:cursor-not-allowed disabled:opacity-40"
          >
            {isExportingWord ? (
              <Loader2 size={12} className="animate-spin" />
            ) : (
              <FileText size={12} />
            )}
            {isExportingWord ? "导出中…" : "导出 Word"}
          </button>
          <button
            onClick={handleExportPdf}
            disabled={isExporting || !previewContent}
            className="flex items-center gap-1.5 rounded-md border border-theme-border-light bg-app-surface-alt px-3 py-1 text-xs font-medium text-theme-text transition hover:bg-app-surface-alt/70 hover:text-theme-text disabled:cursor-not-allowed disabled:opacity-40"
          >
            {isExporting ? (
              <Loader2 size={12} className="animate-spin" />
            ) : (
              <FileDown size={12} />
            )}
            {isExporting ? "导出中…" : "导出 PDF"}
          </button>
        </div>
      </div>

      {/* AI 未确认保存提示条 */}
      {hasUnconfirmedAI && (
        <div className="flex flex-shrink-0 items-center gap-2 border-b border-theme-warning/20 bg-theme-warning/10 px-4 py-2">
          <AlertTriangle size={14} className="flex-shrink-0 text-theme-warning" />
          <span className="flex-1 text-xs text-theme-warning/90">AI 已生成新内容，尚未确认保存。刷新或关闭页面将会丢失。</span>
          <button
            onClick={confirmSave}
            className="flex items-center gap-1 rounded-md bg-theme-warning px-2.5 py-1 text-xs font-medium text-white transition hover:opacity-90"
          >
            <Save size={11} />
            确认
          </button>
        </div>
      )}

      {/* 纸张预览区 */}
      <div ref={scrollRef} className={`flex-1 overflow-y-auto bg-app-surface-alt/50 ${!previewContent ? "flex items-center justify-center" : "p-6"}`}>
        {!previewContent ? (
            <div className="flex flex-col items-center justify-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-app-surface-alt">
                <Eye size={20} className="text-theme-dim" />
              </div>
              <p className="mt-3 text-sm text-theme-muted">在左侧编辑器中输入内容，此处将实时展示</p>
              <div className="mt-4 flex items-center gap-3 text-xs text-theme-dim">
                <span>或</span>
              </div>
              <button
                onClick={() => fileInputRef.current?.click()}
                disabled={isParsing}
                className="mt-2 flex items-center gap-2 rounded-lg border-2 border-dashed border-theme-accent/40 bg-theme-accent-bg px-5 py-2.5 text-sm font-medium text-theme-accent transition hover:border-theme-accent/60 hover:bg-theme-accent-bg/70 disabled:opacity-50"
              >
                {isParsing ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : (
                  <Upload size={14} />
                )}
                {isParsing ? "解析文件中…" : "上传简历文件"}
              </button>
              <p className="mt-1.5 text-[11px] text-theme-dim">支持 .docx / .pdf 格式</p>
              <input ref={fileInputRef} type="file" accept=".docx,.pdf" onChange={handleFileUpload} className="hidden" />
            </div>
          ) : (
            <div className="mx-auto max-w-[210mm]">
            <div key={animKey} className="animate-fade-slide-in" style={{ transformOrigin: "top center" }}>
            <div
              ref={previewRef}
              className="rounded-sm bg-white p-6 shadow-[0_2px_12px_rgba(0,0,0,0.08),0_0_0_1px_rgba(0,0,0,0.04)]"
            >
              <div
                className="
                  [&_h1]:mb-5 [&_h1]:text-2xl [&_h1]:font-bold [&_h1]:tracking-tight [&_h1]:text-primary-900
                  [&_h2]:mb-3 [&_h2]:mt-6 [&_h2]:text-lg [&_h2]:font-semibold [&_h2]:text-primary-800 [&_h2]:pb-1.5 [&_h2]:border-b [&_h2]:border-primary-200 [&_h2]:scroll-mt-4
                  [&_p]:mb-2 [&_p]:leading-relaxed [&_p]:text-primary-700
                  [&_ul]:mb-3 [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:text-primary-700
                  [&_ol]:mb-3 [&_ol]:list-decimal [&_ol]:pl-5 [&_ol]:text-primary-700
                  [&_li]:mb-1 [&_li]:leading-relaxed
                  [&_strong]:font-semibold [&_strong]:text-primary-900
                  [&_hr]:my-4 [&_hr]:border-primary-200
                  [&_em]:text-primary-500
                "
              >
                <ReactMarkdown remarkPlugins={[remarkBreaks]}>{previewContent}</ReactMarkdown>
              </div>
            </div>
            </div>
            </div>
          )}
      </div>
    </div>
  );
}
