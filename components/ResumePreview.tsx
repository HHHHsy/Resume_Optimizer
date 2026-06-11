"use client";

import { useRef, useState, useMemo } from "react";
import { useResume } from "@/context/ResumeContext";
import ReactMarkdown from "react-markdown";
import remarkBreaks from "remark-breaks";
import { normalizeMarkdown } from "@/utils/markdownNormalizer";
import { exportToPdf } from "@/utils/pdfExport";
import { FileDown, FileText, Eye, Loader2, Save, AlertTriangle } from "lucide-react";

export default function ResumePreview() {
  const { optimizedResume, resumeText, hasUnconfirmedAI, confirmSave } = useResume();
  /** 预览内容：优先展示 AI 优化结果，若无则回退到 Markdown 编辑区内容 */
  const rawContent = optimizedResume || resumeText;
  /** 标准化 Markdown：转换 • → -，配合 remark-breaks 正确渲染换行 */
  const previewContent = useMemo(() => normalizeMarkdown(rawContent), [rawContent]);
  const previewRef = useRef<HTMLDivElement>(null);
  const [isExporting, setIsExporting] = useState(false);

  const handleExportPdf = async () => {
    if (!previewContent) {
      alert("请先输入简历内容或生成预览");
      return;
    }

    const element = previewRef.current;
    if (!element) return;

    setIsExporting(true);
    try {
      await exportToPdf(element, "优化简历.pdf");
    } catch (error) {
      alert("导出 PDF 失败，请重试");
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="flex h-full flex-col overflow-y-auto bg-gray-50 p-4">
      {/* A4 纸容器：210mm 宽，居中，白底，阴影 */}
      <div className="mx-auto w-full max-w-[210mm]">
        <div className="rounded-lg bg-white shadow-xl">
          {/* Title */}
          <div className="flex items-center gap-2 border-b px-6 py-4">
            <Eye className="h-5 w-5 text-blue-600" />
            <h2 className="text-lg font-semibold text-gray-800">简历预览</h2>
          </div>

          {/* AI 未确认保存提示 */}
          {hasUnconfirmedAI && (
            <div className="mx-6 mt-4 flex items-center gap-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3">
              <AlertTriangle className="h-5 w-5 flex-shrink-0 text-amber-600" />
              <div className="flex-1">
                <p className="text-sm font-medium text-amber-800">AI 已生成新内容，尚未确认保存</p>
                <p className="mt-0.5 text-xs text-amber-600">刷新或关闭页面将会丢失当前 AI 生成结果</p>
              </div>
              <button
                onClick={confirmSave}
                className="flex items-center gap-1.5 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-amber-700"
              >
                <Save className="h-3.5 w-3.5" />
                确认保存
              </button>
            </div>
          )}

          {/* Content */}
          <div
            ref={previewRef}
            className="min-h-[400px] px-6 py-5"
          >
            {!previewContent ? (
              <div className="flex min-h-[300px] flex-col items-center justify-center gap-3 text-gray-400">
                <FileText className="h-12 w-12" />
                <p className="text-sm">简历内容将在此处实时展示</p>
              </div>
            ) : (
              <div
                className="
                  [&_h1]:mb-4 [&_h1]:text-2xl [&_h1]:font-bold [&_h1]:text-gray-900
                  [&_h2]:mb-3 [&_h2]:text-xl [&_h2]:font-bold [&_h2]:text-gray-900
                  [&_h3]:mb-2 [&_h3]:text-lg [&_h3]:font-semibold [&_h3]:text-gray-800
                  [&_h4]:mb-2 [&_h4]:text-base [&_h4]:font-semibold [&_h4]:text-gray-800
                  [&_p]:mb-2 [&_p]:leading-relaxed [&_p]:text-gray-700
                  [&_ul]:mb-3 [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:text-gray-700
                  [&_ol]:mb-3 [&_ol]:list-decimal [&_ol]:pl-5 [&_ol]:text-gray-700
                  [&_li]:mb-1 [&_li]:leading-relaxed
                  [&_strong]:font-semibold [&_strong]:text-gray-900
                  [&_em]:italic [&_em]:text-gray-600
                  [&_blockquote]:mb-3 [&_blockquote]:border-l-4 [&_blockquote]:border-blue-400 [&_blockquote]:pl-4 [&_blockquote]:italic [&_blockquote]:text-gray-600
                  [&_hr]:my-4 [&_hr]:border-gray-200
                  [&_a]:text-blue-600 [&_a]:underline
                  [&_code]:rounded [&_code]:bg-gray-100 [&_code]:px-1 [&_code]:py-0.5 [&_code]:text-sm [&_code]:text-red-600
                  [&_pre]:mb-3 [&_pre]:overflow-x-auto [&_pre]:rounded-lg [&_pre]:bg-gray-50 [&_pre]:p-4 [&_pre]:text-sm
                  [&_table]:mb-3 [&_table]:w-full [&_table]:border-collapse
                  [&_th]:border [&_th]:border-gray-300 [&_th]:bg-gray-50 [&_th]:px-3 [&_th]:py-2 [&_th]:text-left [&_th]:font-semibold
                  [&_td]:border [&_td]:border-gray-300 [&_td]:px-3 [&_td]:py-2
                "
              >
                <ReactMarkdown remarkPlugins={[remarkBreaks]}>{previewContent}</ReactMarkdown>
              </div>
            )}
          </div>

          {/* Export Button */}
          <div className="border-t px-6 py-4">
            <button
              onClick={handleExportPdf}
              disabled={isExporting}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isExporting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  导出中…
                </>
              ) : (
                <>
                  <FileDown className="h-4 w-4" />
                  导出 PDF
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
