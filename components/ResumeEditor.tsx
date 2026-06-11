"use client";

import { useState, useRef, useMemo } from "react";
import { Upload, FileText, Loader2, Check, Pencil } from "lucide-react";
import { useResume } from "@/context/ResumeContext";
import { parseFile } from "@/utils/fileParser";
import { addVersion } from "@/utils/versionManager";

/**
 * Markdown 编辑器组件（仅文本域 + 文件上传）
 * AI 优化按钮和岗位要求输入已迁移到 FormEditor 顶部工具栏
 */
export default function ResumeEditor() {
  const { resumeText, setResumeText, versions, setVersions } = useResume();

  const [isParsing, setIsParsing] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  /** 自动保存状态：比较当前内容与最新版本 */
  const saveStatus = useMemo<"saved" | "unsaved" | "empty">(() => {
    if (!resumeText.trim()) return "empty";
    const latest = versions[0];
    if (!latest || latest.content !== resumeText) return "unsaved";
    return "saved";
  }, [resumeText, versions]);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsParsing(true);
    try {
      const text = await parseFile(file);
      setResumeText(text);
      // 文件上传自动存版本
      const updated = addVersion(text, "", "upload");
      setVersions(updated);
    } catch (err) {
      alert("文件解析失败，请检查文件格式或手动粘贴内容。");
    } finally {
      setIsParsing(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  return (
    <div className="flex h-full flex-col rounded-2xl bg-white p-6 shadow-lg">
      {/* Header */}
      <div className="mb-4 flex items-center gap-2">
        <FileText className="h-5 w-5 text-indigo-500" />
        <h2 className="text-base font-semibold text-gray-800">Markdown 编辑</h2>
        {/* 自动保存状态指示 */}
        {saveStatus === "saved" && (
          <span className="flex items-center gap-1 rounded-full bg-green-50 px-2 py-0.5 text-xs text-green-700">
            <Check className="h-3 w-3" />
            已保存
          </span>
        )}
        {saveStatus === "unsaved" && (
          <span className="flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-xs text-amber-700">
            <Pencil className="h-3 w-3" />
            未保存
          </span>
        )}
      </div>

      {/* Resume Textarea */}
      <div className="mb-4 flex-1">
        <textarea
          className="h-full min-h-[400px] w-full resize-none rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-sm text-gray-700 placeholder-gray-400 outline-none ring-indigo-400/50 transition focus:ring-2"
          placeholder="请粘贴您的简历内容，或上传 .docx / .pdf 文件…"
          value={resumeText}
          onChange={(e) => setResumeText(e.target.value)}
        />
      </div>

      {/* File Upload Button */}
      <button
        type="button"
        disabled={isParsing}
        onClick={() => fileInputRef.current?.click()}
        className="flex w-full items-center justify-center gap-2 rounded-xl border border-gray-300 bg-white px-4 py-2.5 text-sm font-medium text-gray-700 transition hover:bg-gray-50 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
      >
        {isParsing ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            解析中…
          </>
        ) : (
          <>
            <Upload className="h-4 w-4" />
            上传简历 (.docx / .pdf)
          </>
        )}
      </button>
      <input
        ref={fileInputRef}
        type="file"
        accept=".docx,.pdf"
        onChange={handleFileUpload}
        className="hidden"
      />
    </div>
  );
}
