"use client";

import { useEffect, useRef, useCallback, useState } from "react";
import { useForm } from "react-hook-form";
import { useResume } from "@/context/ResumeContext";
import {
  markdownToFormData,
  formDataToMarkdown,
  type ResumeFormData,
} from "@/utils/markdownFormBridge";
import { parseFile } from "@/utils/fileParser";
import { Sparkles, Loader2, X, Pencil, Upload } from "lucide-react";

/** 表单字段定义 — 严格对齐简历模板的 5 个模块 */
const FIELDS: {
  name: keyof ResumeFormData;
  label: string;
  type: "input" | "textarea";
  rows?: number;
  placeholder: string;
}[] = [
  { name: "name", label: "姓名", type: "input", placeholder: "请输入姓名" },
  { name: "info", label: "基本信息", type: "input", placeholder: "如：22岁 / 男 / 本科 / 2026届 / 辽宁锦州 / 138xxxx / xxx@qq.com" },
  { name: "skills", label: "核心技能", type: "textarea", rows: 6, placeholder: "支持 Markdown 格式\n**前端技术：** 熟练掌握 Vue.js…\n**后端技术：** 熟练掌握 Java…" },
  { name: "projects", label: "核心项目经历", type: "textarea", rows: 12, placeholder: "每个项目含：项目名称 | 类型 | 角色 | 时间\n项目介绍 / 技术栈 / 核心职责" },
  { name: "education", label: "教育经历", type: "textarea", rows: 6, placeholder: "学校 学历 专业 时间\n资格证书：…\n奖项荣誉：…" },
];

export default function FormEditor() {
  const {
    optimizedResume,
    setOptimizedResume,
    isOptimizing,
    error,
    clearError,
    setResumeText,
    optimize,
    jobDescription,
    setJobDescription,
  } = useResume();

  const { register, watch, reset } = useForm<ResumeFormData>({
    defaultValues: {
      name: "",
      info: "",
      skills: "",
      projects: "",
      education: "",
    },
  });

  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isParsing, setIsParsing] = useState(false);
  const [parsedSuccess, setParsedSuccess] = useState(false);
  /** 跳过防抖回写的标记：AI 重解析 / 外部变更重解析期间设为 true */
  const skipSyncRef = useRef(false);

  // ── 外部 optimizedResume 变更时重新解析填充表单（模板选择等场景）──
  // 注意：isInternalSyncRef 已移除，改用 skipSyncRef + 防抖 effect 协作
  useEffect(() => {
    // 跳过组件自身产生的变更（防抖回写时 skipSyncRef 为 true）
    if (skipSyncRef.current) {
      skipSyncRef.current = false;
      return;
    }
    if (!optimizedResume) return;
    // 清除待处理的防抖，防止旧数据覆盖
    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
      debounceRef.current = null;
    }
    // 解析并复位表单
    const formData = markdownToFormData(optimizedResume);
    reset(formData);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [optimizedResume]);

  // ── 表单 → Markdown 防抖同步（300ms） ──
  const watchedData = watch();

  useEffect(() => {
    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
    }
    debounceRef.current = setTimeout(() => {
      const markdown = formDataToMarkdown(watchedData as ResumeFormData);
      skipSyncRef.current = true; // 标记为自身产生，防止重新解析循环
      setOptimizedResume(markdown);
      setResumeText(markdown);
    }, 300);

    return () => {
      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
      }
    };
  }, [watchedData, setOptimizedResume, setResumeText]);

  // ── AI 优化完成后重新解析表单字段 ──
  // 监听 isOptimizing 从 true → false 的转变，此时 optimizedResume 已是最新值
  const prevOptimizingRef = useRef(isOptimizing);

  useEffect(() => {
    const wasOptimizing = prevOptimizingRef.current;
    prevOptimizingRef.current = isOptimizing;

    // 刚完成优化（wasOptimizing=true, isOptimizing=false）时重解析
    if (wasOptimizing && !isOptimizing && optimizedResume) {
      // 清除防抖定时器 + 设跳过标记，防止 reset 触发 watch 中间态覆写
      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
        debounceRef.current = null;
      }
      skipSyncRef.current = true;
      const formData = markdownToFormData(optimizedResume);
      reset(formData);
    }
  }, [isOptimizing, optimizedResume, reset]);

  // ── AI 优化按钮 ──
  const handleOptimize = useCallback(() => {
    // 清除防抖定时器，防止旧数据在 AI 返回前覆写 optimizedResume
    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
      debounceRef.current = null;
    }
    // 将当前表单生成的 Markdown 作为 resume 参数传入 optimize
    const markdown = formDataToMarkdown(watchedData as ResumeFormData);
    // 同步到 state（供其他组件读取）
    setResumeText(markdown);
    // 调用 optimize，传入 override 参数避免 stale closure 问题
    optimize({ resume: markdown });
  }, [watchedData, setResumeText, optimize]);

  // ── 文件上传处理 ──
  const handleFileUpload = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;

      setIsParsing(true);
      setParsedSuccess(false);

      try {
        const text = await parseFile(file);
        setResumeText(text);
        const formData = markdownToFormData(text);
        reset(formData);
        setParsedSuccess(true);
        setTimeout(() => setParsedSuccess(false), 2000);
      } catch {
        alert("文件解析失败，请检查文件格式。");
      } finally {
        setIsParsing(false);
        if (fileInputRef.current) {
          fileInputRef.current.value = "";
        }
      }
    },
    [setResumeText, reset]
  );

  // ── 样式类 ──
  const labelClass = "text-sm font-medium text-gray-700 mb-1";
  const inputClass =
    "w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm text-gray-700 placeholder-gray-400 outline-none ring-indigo-400/50 focus:ring-2";
  const textareaClass = `${inputClass} resize-none`;

  return (
    <div className="flex h-full flex-col rounded-2xl bg-white shadow-lg">
      <div className="flex-1 overflow-y-auto px-6 py-4">
        {/* ── 顶部工具栏 ── */}
        <div className="mb-4 flex flex-wrap items-center gap-3">
          {/* 模式徽章 */}
          <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-100 px-3 py-1 text-xs font-medium text-blue-700">
            <Pencil size={14} />
            表单模式
          </span>

          {/* 岗位要求输入 */}
          <input
            type="text"
            value={jobDescription}
            onChange={(e) => setJobDescription(e.target.value)}
            placeholder="例如：优化为适合高级前端开发工程师岗位"
            className="w-[300px] rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm text-gray-700 placeholder-gray-400 outline-none ring-indigo-400/50 focus:ring-2"
          />

          {/* 右侧按钮组 */}
          <div className="ml-auto flex items-center gap-2">
            <button
              type="button"
              disabled={isOptimizing}
              onClick={handleOptimize}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isOptimizing ? (
                <>
                  <Loader2 size={16} className="animate-spin" />
                  优化中…
                </>
              ) : (
                <>
                  <Sparkles size={16} />
                  AI 优化
                </>
              )}
            </button>
          </div>
        </div>

        {/* ── 文件上传行 ── */}
        <div className="mb-4">
          <input
            type="file"
            ref={fileInputRef}
            accept=".docx,.pdf"
            onChange={handleFileUpload}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isParsing}
            className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm text-gray-600 transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isParsing ? (
              <>
                <Loader2 size={16} className="animate-spin" />
                解析中…
              </>
            ) : parsedSuccess ? (
              <>
                <span className="text-green-500">✓</span>
                已解析
              </>
            ) : (
              <>
                <Upload size={16} />
                上传简历文件
              </>
            )}
          </button>
        </div>

        {/* ── 错误横幅 ── */}
        {error && (
          <div className="mb-4 flex items-center justify-between rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
            <span>{error}</span>
            <button
              type="button"
              onClick={clearError}
              className="ml-2 rounded p-0.5 text-red-500 transition hover:bg-red-100 hover:text-red-600"
            >
              <X size={16} />
            </button>
          </div>
        )}

        {/* ── 表单字段 ── */}
        <div className="space-y-4">
          {FIELDS.map((field) => (
            <div key={field.name}>
              <label className={labelClass}>{field.label}</label>
              {field.type === "textarea" ? (
                <textarea
                  {...register(field.name)}
                  rows={field.rows}
                  placeholder={field.placeholder}
                  className={textareaClass}
                />
              ) : (
                <input
                  {...register(field.name)}
                  type="text"
                  placeholder={field.placeholder}
                  className={inputClass}
                />
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
