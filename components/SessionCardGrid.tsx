"use client";

import { useRef, useEffect, useState, useMemo } from "react";
import {
  Plus, FileText, Sparkles, Upload, Edit3,
  ChevronDown, ChevronRight, Layers, Info,
  PenLine, MessageSquareText, FileDown, Lightbulb, CheckCircle2,
  Hash, Type, Tag, Trash2, X,
} from "lucide-react";
import { RESUME_TEMPLATES } from "@/data/resumeTemplates";

interface SessionItem {
  id: string;
  title: string;
  resumeText: string;
  createdAt: number;
  updatedAt: number;
  source: "manual" | "ai" | "upload";
}

interface SessionCardProps {
  sessions: SessionItem[];
  onSelect: (id: string) => void;
  onDelete: (id: string) => void;
  onRename: (id: string, newTitle: string) => void;
  onNewSession: () => void;
  onNewSessionWithContent?: (content: string) => void;
  activeSessionId?: string | null;
  hasPending?: boolean;
}

// ── 工具函数 ──

function formatRelativeTime(timestamp: number): string {
  const now = Date.now();
  const diff = now - timestamp;
  const seconds = Math.floor(diff / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);

  if (seconds < 60) return "刚刚";
  if (minutes < 60) return `${minutes}分钟前`;
  if (hours < 24) return `${hours}小时前`;
  if (days === 1) return "昨天";
  if (days < 7) return `${days}天前`;

  const date = new Date(timestamp);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function getSourceInfo(source: string) {
  switch (source) {
    case "ai":
      return { label: "AI", icon: <Sparkles size={9} />, cls: "bg-theme-accent-bg text-theme-accent" };
    case "upload":
      return { label: "上传", icon: <Upload size={9} />, cls: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400" };
    default:
      return { label: "手动", icon: <Edit3 size={9} />, cls: "bg-gray-500/10 text-gray-500 dark:text-gray-400" };
  }
}

// ── 常量 ──

const GAP = 10;
const FOLD_BAR_H = 48;

function getCols(width: number): number {
  if (width < 300) return 1;
  if (width < 500) return 2;
  if (width < 700) return 3;
  return 4;
}

// ── Markdown 信息提取 ──

function extractResumeInfo(text: string) {
  const lines = text.split("\n").map(l => l.trim()).filter(Boolean);

  // 标题：第一个 # 开头
  const titleLine = lines.find(l => /^#\s+/.test(l));
  const title = titleLine ? titleLine.replace(/^#+\s+/, "") : "";

  // 副标题：标题后的第一行非标题文本
  let subtitle = "";
  if (titleLine) {
    const idx = lines.indexOf(titleLine);
    for (let i = idx + 1; i < lines.length; i++) {
      if (!lines[i].startsWith("#") && !lines[i].startsWith("-") && !lines[i].startsWith("|")) {
        subtitle = lines[i].replace(/\*+/g, "").trim();
        break;
      }
    }
  }

  // 章节：## 标题
  const sections = lines.filter(l => /^##\s+/.test(l)).map(l => l.replace(/^#+\s+/, ""));

  // 字数
  const plainText = text.replace(/[#*\-|>`_\[\]()]/g, "").replace(/\s+/g, "");
  const charCount = plainText.length;

  // 技能标签：从"技能"相关段落提取关键词
  const skills: string[] = [];
  const skillSectionIdx = lines.findIndex(l => /^##\s*.*(技能|技术|Skills)/i.test(l));
  if (skillSectionIdx >= 0) {
    for (let i = skillSectionIdx + 1; i < lines.length && !lines[i].startsWith("##"); i++) {
      const line = lines[i].replace(/^[-*]\s*/, "").replace(/\*+/g, "");
      // 提取逗号/顿号/斜杠分隔的技能
      const parts = line.split(/[,，、/|]/);
      for (const p of parts) {
        const cleaned = p.replace(/[:：].*/g, "").trim();
        if (cleaned.length >= 2 && cleaned.length <= 20 && !cleaned.startsWith("#")) {
          skills.push(cleaned);
        }
      }
    }
  }

  return { title, subtitle, sections, charCount, skills: skills.slice(0, 6) };
}

const colsClass: Record<number, string> = {
  1: "grid-cols-1",
  2: "grid-cols-2",
  3: "grid-cols-3",
  4: "grid-cols-4",
};

// ── 使用引导面板 ──

const STEPS = [
  {
    icon: <PenLine size={16} />,
    title: "创建或上传简历",
    desc: "从空白 Markdown 开始编写，或上传已有简历文件",
    color: "text-blue-500 bg-blue-500/10",
  },
  {
    icon: <MessageSquareText size={16} />,
    title: "AI 对话优化",
    desc: "在右侧对话框描述目标岗位，AI 将智能分析并优化简历内容",
    color: "text-violet-500 bg-violet-500/10",
  },
  {
    icon: <FileDown size={16} />,
    title: "预览并导出",
    desc: "中间区域实时预览排版效果，满意后一键导出为 PDF",
    color: "text-emerald-500 bg-emerald-500/10",
  },
];

const FEATURES = [
  "AI 深度思考过程实时展示",
  "智能分析简历结构与内容",
  "多版本简历卡片管理",
  "一键导出高质量 PDF",
];

const TIPS = [
  "建议先填写完整内容，再使用 AI 优化",
  "可以告诉 AI 目标岗位，进行定向优化",
  "每次 AI 优化会自动保存为新版本",
];

function GuidePanel({ onNewSession, onShowHistory, hasHistory }: { onNewSession: () => void; onShowHistory: () => void; hasHistory: boolean }) {
  return (
    <div className="h-full flex flex-col items-center overflow-y-auto px-5 py-6 scrollbar-thin">
      {/* 标题 */}
      <div className="text-center mb-6">
        <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-theme-accent-bg mb-3">
          <Sparkles size={22} className="text-theme-accent" />
        </div>
        <h2 className="text-base font-bold text-theme-text">Resume Optimizer</h2>
        <p className="text-xs text-theme-muted mt-1">AI 驱动的智能简历优化工具</p>
      </div>

      {/* 使用步骤 */}
      <div className="w-full max-w-[340px] space-y-2.5 mb-5">
        <h3 className="text-[11px] font-semibold text-theme-muted uppercase tracking-wider px-1">使用步骤</h3>
        {STEPS.map((step, i) => (
          <div key={i} className="flex items-start gap-3 rounded-xl bg-app-surface-alt p-3 transition-colors hover:bg-app-bg">
            <div className={`flex-shrink-0 w-8 h-8 rounded-lg flex items-center justify-center ${step.color}`}>
              {step.icon}
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-bold text-theme-muted">STEP {i + 1}</span>
                <span className="text-xs font-semibold text-theme-text">{step.title}</span>
              </div>
              <p className="text-[11px] text-theme-muted mt-0.5 leading-relaxed">{step.desc}</p>
            </div>
          </div>
        ))}
      </div>

      {/* 功能亮点 */}
      <div className="w-full max-w-[340px] mb-5">
        <h3 className="text-[11px] font-semibold text-theme-muted uppercase tracking-wider px-1 mb-2">功能亮点</h3>
        <div className="grid grid-cols-2 gap-1.5">
          {FEATURES.map((f, i) => (
            <div key={i} className="flex items-center gap-1.5 rounded-lg bg-app-surface-alt px-2.5 py-2">
              <CheckCircle2 size={11} className="flex-shrink-0 text-emerald-500" />
              <span className="text-[11px] text-theme-text">{f}</span>
            </div>
          ))}
        </div>
      </div>

      {/* 使用提示 */}
      <div className="w-full max-w-[340px] mb-6">
        <h3 className="text-[11px] font-semibold text-theme-muted uppercase tracking-wider px-1 mb-2">使用提示</h3>
        <div className="space-y-1.5">
          {TIPS.map((t, i) => (
            <div key={i} className="flex items-start gap-2 px-2.5 py-1.5">
              <Lightbulb size={11} className="flex-shrink-0 mt-0.5 text-amber-500" />
              <span className="text-[11px] text-theme-muted leading-relaxed">{t}</span>
            </div>
          ))}
        </div>
      </div>

      {/* 查看历史简历 */}
      {hasHistory && (
        <button
          onClick={onShowHistory}
          className="flex items-center gap-2 rounded-xl border border-theme-border-light px-5 py-2.5 text-sm font-medium text-theme-text-secondary hover:bg-app-surface-alt transition-colors mb-3"
        >
          <Layers size={14} />
          查看历史简历
        </button>
      )}

      {/* CTA */}
      <button
        onClick={onNewSession}
        className="flex items-center gap-2 rounded-xl bg-theme-accent px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:opacity-90 transition-opacity"
      >
        <Sparkles size={14} />
        开始创建简历
      </button>
    </div>
  );
}

// ── 结构化简历卡片 ──

function ResumeInfoCard({
  sessionTitle, text, source, updatedAt, isHighlighted,
  onSelect, onDelete, onRename,
}: {
  sessionTitle: string;
  text: string; source: string; updatedAt: number;
  isHighlighted?: boolean;
  onSelect: () => void; onDelete: () => void;
  onRename: (newTitle: string) => void;
}) {
  const [isEditing, setIsEditing] = useState(false);
  const [editTitle, setEditTitle] = useState(sessionTitle);
  const inputRef = useRef<HTMLInputElement>(null);
  const info = useMemo(() => extractResumeInfo(text), [text]);
  const sourceInfo = getSourceInfo(source);
  const displayTitle = sessionTitle || info.title || "未命名简历";

  useEffect(() => {
    if (isEditing && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [isEditing]);

  const handleSaveTitle = () => {
    const trimmed = editTitle.trim();
    if (trimmed && trimmed !== sessionTitle) {
      onRename(trimmed);
    }
    setIsEditing(false);
  };

  const handleTitleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") { e.preventDefault(); handleSaveTitle(); }
    if (e.key === "Escape") { setEditTitle(displayTitle); setIsEditing(false); }
  };

  const borderCls = isHighlighted
    ? "ring-2 ring-theme-accent/40 border-theme-accent shadow-md"
    : "border-theme-border-light hover:border-theme-accent/40";

  return (
    <div
      onClick={onSelect}
      className={`group relative rounded-xl border ${borderCls} bg-white dark:bg-gray-900 hover:shadow-lg overflow-hidden cursor-pointer transition-all duration-200 h-full flex flex-col`}
    >
      {/* 高亮指示条 */}
      {isHighlighted && (
        <div className="absolute top-0 left-0 right-0 h-0.5 bg-theme-accent" />
      )}

      {/* 主体内容 */}
      <div className="flex-1 min-h-0 px-3 pt-3 pb-1.5 flex flex-col gap-1.5 overflow-hidden">
        {/* 标题 - 双击编辑 */}
        <div className="flex-shrink-0">
          {isEditing ? (
            <input
              ref={inputRef}
              value={editTitle}
              onChange={(e) => setEditTitle(e.target.value)}
              onBlur={handleSaveTitle}
              onKeyDown={handleTitleKeyDown}
              onClick={(e) => e.stopPropagation()}
              className="w-full text-sm font-bold text-theme-text bg-transparent border-b border-theme-accent outline-none leading-tight"
            />
          ) : (
            <h3
              className="text-sm font-bold text-theme-text truncate leading-tight"
              onDoubleClick={(e) => {
                e.stopPropagation();
                setEditTitle(displayTitle);
                setIsEditing(true);
              }}
              title="双击重命名"
            >
              {displayTitle}
            </h3>
          )}
          {info.subtitle && !isEditing && (
            <p className="text-[11px] text-theme-muted truncate mt-0.5">{info.subtitle}</p>
          )}
        </div>

        {/* 统计信息 */}
        <div className="flex-shrink-0 flex items-center gap-3 text-[10px] text-theme-dim">
          <span className="inline-flex items-center gap-1">
            <Hash size={10} />
            {info.sections.length} 模块
          </span>
          <span className="inline-flex items-center gap-1">
            <Type size={10} />
            ~{info.charCount > 999 ? `${(info.charCount / 1000).toFixed(1)}k` : info.charCount} 字
          </span>
        </div>

        {/* 章节列表 */}
        {info.sections.length > 0 && (
          <div className="flex-shrink-0 flex flex-wrap gap-1 overflow-hidden max-h-[36px]">
            {info.sections.slice(0, 4).map((s, i) => (
              <span key={i} className="inline-block px-1.5 py-0.5 rounded bg-app-surface-alt text-[9px] text-theme-muted truncate max-w-[80px]">
                {s}
              </span>
            ))}
            {info.sections.length > 4 && (
              <span className="inline-block px-1 py-0.5 text-[9px] text-theme-dim">+{info.sections.length - 4}</span>
            )}
          </div>
        )}

        {/* 技能标签 */}
        {info.skills.length > 0 && (
          <div className="flex-1 min-h-0 overflow-hidden">
            <div className="flex items-center gap-1 mb-1">
              <Tag size={9} className="text-theme-dim" />
              <span className="text-[9px] text-theme-dim">技能</span>
            </div>
            <div className="flex flex-wrap gap-1 overflow-hidden max-h-[32px]">
              {info.skills.slice(0, 4).map((skill, i) => (
                <span key={i} className="inline-block px-1.5 py-0.5 rounded-full bg-theme-accent-bg/60 text-[9px] text-theme-accent truncate max-w-[70px]">
                  {skill}
                </span>
              ))}
              {info.skills.length > 4 && (
                <span className="inline-block px-1 py-0.5 text-[9px] text-theme-dim">+{info.skills.length - 4}</span>
              )}
            </div>
          </div>
        )}
      </div>

      {/* 底部元信息 + 删除 */}
      <div className="flex-shrink-0 px-3 pb-2 pt-1 border-t border-theme-border/30">
        <div className="flex items-center justify-between">
          <span className="text-[10px] text-theme-dim">{formatRelativeTime(updatedAt)}</span>
          <div className="flex items-center gap-1.5">
            <span className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[9px] font-medium ${sourceInfo.cls}`}>
              {sourceInfo.icon}
              {sourceInfo.label}
            </span>
            <button
              onClick={(e) => { e.stopPropagation(); onDelete(); }}
              className="w-5 h-5 rounded-md flex items-center justify-center hover:bg-red-500/15 hover:text-red-500 text-theme-dim transition-all duration-150"
              title="删除简历"
            >
              <Trash2 size={11} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── 折叠列表项 ──

function CompactListItem({
  session, onSelect, onDelete,
}: {
  session: SessionItem; onSelect: () => void; onDelete: () => void;
}) {
  const sourceInfo = getSourceInfo(session.source);

  return (
    <div
      onClick={onSelect}
      className="group flex items-center gap-2.5 px-2.5 py-2 rounded-lg hover:bg-app-surface-alt cursor-pointer transition-colors"
    >
      <FileText size={14} className="flex-shrink-0 text-theme-dim" />
      <span className="flex-1 text-xs text-theme-text truncate">
        {session.title || "未命名简历"}
      </span>
      <span className={`flex-shrink-0 inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[9px] font-medium ${sourceInfo.cls}`}>
        {sourceInfo.icon}
        {sourceInfo.label}
      </span>
      <span className="flex-shrink-0 text-[10px] text-theme-dim w-16 text-right">
        {formatRelativeTime(session.updatedAt)}
      </span>
      <button
        onClick={(e) => { e.stopPropagation(); onDelete(); }}
        className="flex-shrink-0 w-5 h-5 rounded-md flex items-center justify-center opacity-0 group-hover:opacity-100 hover:bg-red-500/15 hover:text-red-500 text-theme-dim transition-all duration-150"
        title="删除简历"
      >
        <Trash2 size={11} />
      </button>
    </div>
  );
}

// ── 主组件 ──

export default function SessionCardGrid({ sessions, onSelect, onDelete, onRename, onNewSession, onNewSessionWithContent, activeSessionId, hasPending }: SessionCardProps) {
  const [foldedExpanded, setFoldedExpanded] = useState(false);
  const [showGuide, setShowGuide] = useState(true);
  const [showTemplateModal, setShowTemplateModal] = useState(false);
  const contentRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });

  const prevCount = useRef(sessions.length);
  useEffect(() => {
    if (sessions.length === 0) {
      setShowGuide(true);
    }
    prevCount.current = sessions.length;
  }, [sessions.length]);

  useEffect(() => {
    const el = contentRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      const { width, height } = entries[0].contentRect;
      setSize({ w: width, h: height });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // ── 动态布局计算 ──
  const cols = getCols(size.w);
  const cardW = size.w > 0 ? (size.w - GAP * (cols - 1)) / cols : 150;
  const idealCardH = cardW * (4 / 3);

  const maxRowsFull = idealCardH > 0
    ? Math.max(1, Math.floor((size.h + GAP) / (idealCardH + GAP)))
    : 2;
  const maxVisibleFull = maxRowsFull * cols - 1;

  const needsFold = sessions.length > maxVisibleFull;
  const gridH = needsFold ? size.h - FOLD_BAR_H : size.h;
  const maxRows = idealCardH > 0
    ? Math.max(1, Math.floor((gridH + GAP) / (idealCardH + GAP)))
    : 2;
  const maxVisible = Math.max(1, maxRows * cols - 1);

  const visibleSessions = sessions.slice(0, maxVisible);
  const foldedSessions = sessions.slice(maxVisible);
  const hasFolded = foldedSessions.length > 0;

  const neededSlots = visibleSessions.length + 1;
  const actualRows = Math.min(Math.ceil(neededSlots / cols), maxRows);
  const fittedH = actualRows > 0 ? (gridH - GAP * (actualRows - 1)) / actualRows : idealCardH;
  const cardH = Math.max(80, Math.min(fittedH, idealCardH));

  const ready = size.w > 0 && size.h > 0;
  const hasCards = sessions.length > 0;

  return (
    <div className="h-full relative flex flex-col bg-app-surface overflow-hidden">
      {/* Header */}
      <div className="flex-shrink-0 flex items-center justify-between border-b border-theme-border px-4 py-2.5">
        <div className="flex items-center gap-2">
          <div className="flex h-6 w-6 items-center justify-center rounded-md bg-app-surface-alt">
            <Layers size={13} className="text-theme-muted" />
          </div>
          <span className="text-sm font-semibold text-theme-text">
            {showGuide && !hasCards ? "使用指南" : "我的简历"}
          </span>
        </div>
        <div className="flex items-center gap-2">
          {/* 指南切换按钮 - 有简历时显示 */}
          {hasCards && (
            <button
              onClick={() => setShowGuide(!showGuide)}
              className={`flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium transition-all duration-300 ${
                showGuide
                  ? "border-theme-accent/30 bg-theme-accent-bg text-theme-accent"
                  : "border-theme-border-light text-theme-muted hover:text-theme-text hover:bg-app-surface-alt"
              }`}
            >
              <Info size={11} />
              指南
            </button>
          )}
          <span className="rounded-md border border-theme-border-light px-2 py-1 text-[11px] text-theme-muted">
            {sessions.length} 份
          </span>
        </div>
      </div>

      {/* Content */}
      <div ref={contentRef} className="flex-1 relative overflow-hidden">
        {/* 引导页 */}
        <div
          className={`absolute inset-0 transition-all duration-500 ease-in-out ${
            showGuide
              ? "opacity-100 translate-y-0 pointer-events-auto"
              : "opacity-0 -translate-y-4 pointer-events-none"
          }`}
        >
          <GuidePanel 
            onNewSession={() => setShowTemplateModal(true)} 
            onShowHistory={() => setShowGuide(false)} 
            hasHistory={sessions.length > 0}
          />
        </div>

        {/* 卡片网格 */}
        <div
          className={`absolute inset-0 p-3 flex flex-col transition-all duration-500 ease-in-out ${
            !showGuide && hasCards
              ? "opacity-100 translate-y-0 pointer-events-auto"
              : "opacity-0 translate-y-4 pointer-events-none"
          }`}
        >
          {ready && hasCards && (
            <>
              <div
                className={`grid ${colsClass[cols]} gap-2.5 flex-shrink-0`}
                style={{ gridAutoRows: `${cardH}px` }}
              >
                <button
                  onClick={() => setShowTemplateModal(true)}
                  className="rounded-xl border-2 border-dashed border-theme-border-light hover:border-theme-accent/40 bg-app-surface-alt hover:bg-theme-accent-bg/30 flex flex-col items-center justify-center gap-1.5 transition-all duration-200 cursor-pointer group h-full"
                >
                  <div className="w-8 h-8 rounded-full bg-app-bg flex items-center justify-center group-hover:bg-theme-accent-bg transition-colors">
                    <Plus size={16} className="text-theme-muted group-hover:text-theme-accent transition-colors" />
                  </div>
                  <span className="text-[11px] text-theme-muted group-hover:text-theme-accent transition-colors">
                    新建简历
                  </span>
                </button>

                {visibleSessions.map((session) => (
                  <ResumeInfoCard
                    key={session.id}
                    sessionTitle={session.title}
                    text={session.resumeText}
                    source={session.source}
                    updatedAt={session.updatedAt}
                    isHighlighted={hasPending && session.id === activeSessionId}
                    onSelect={() => onSelect(session.id)}
                    onDelete={() => onDelete(session.id)}
                    onRename={(newTitle) => onRename(session.id, newTitle)}
                  />
                ))}
              </div>

              {hasFolded && (
                <div className="flex-1 min-h-0 flex flex-col mt-3 border-t border-theme-border-light pt-2">
                  <button
                    onClick={() => setFoldedExpanded(!foldedExpanded)}
                    className="flex-shrink-0 flex items-center gap-1.5 px-2 py-1.5 w-full text-left rounded-md hover:bg-app-surface-alt transition-colors"
                  >
                    {foldedExpanded ? (
                      <ChevronDown size={13} className="text-theme-muted" />
                    ) : (
                      <ChevronRight size={13} className="text-theme-muted" />
                    )}
                    <span className="text-[11px] text-theme-muted font-medium">更早的简历</span>
                    <span className="text-[10px] text-theme-dim">({foldedSessions.length})</span>
                  </button>
                  {foldedExpanded && (
                    <div className="flex-1 overflow-y-auto mt-1 space-y-0.5">
                      {foldedSessions.map((session) => (
                        <CompactListItem
                          key={session.id}
                          session={session}
                          onSelect={() => onSelect(session.id)}
                          onDelete={() => onDelete(session.id)}
                        />
                      ))}
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* 模板选择弹窗 */}
      {showTemplateModal && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm">
          <div className="w-[90%] max-w-[520px] max-h-[85%] bg-app-surface rounded-2xl border border-theme-border shadow-2xl flex flex-col overflow-hidden">
            {/* 弹窗头部 */}
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-theme-border flex-shrink-0">
              <h3 className="text-sm font-bold text-theme-text">选择模板</h3>
              <button
                onClick={() => setShowTemplateModal(false)}
                className="w-7 h-7 rounded-lg flex items-center justify-center hover:bg-app-surface-alt text-theme-muted hover:text-theme-text transition-colors"
              >
                <X size={15} />
              </button>
            </div>

            {/* 模板列表 */}
            <div className="flex-1 overflow-y-auto p-4 scrollbar-thin">
              <div className="grid grid-cols-2 gap-2.5">
                {/* 空白简历选项 */}
                <button
                  onClick={() => {
                    setShowTemplateModal(false);
                    onNewSession();
                  }}
                  className="flex flex-col items-center gap-2 rounded-xl border-2 border-dashed border-theme-border-light hover:border-theme-accent/40 bg-app-surface-alt hover:bg-theme-accent-bg/30 p-4 transition-all duration-200 cursor-pointer group"
                >
                  <span className="text-2xl">📝</span>
                  <span className="text-xs font-semibold text-theme-text group-hover:text-theme-accent transition-colors">空白简历</span>
                  <span className="text-[10px] text-theme-muted leading-tight text-center">从零开始编写你的简历</span>
                </button>

                {/* 预设模板 */}
                {RESUME_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.id}
                    onClick={() => {
                      setShowTemplateModal(false);
                      if (onNewSessionWithContent) {
                        onNewSessionWithContent(tpl.content);
                      } else {
                        onNewSession();
                      }
                    }}
                    className="flex flex-col items-center gap-2 rounded-xl border border-theme-border-light hover:border-theme-accent/40 bg-white dark:bg-gray-900 hover:bg-theme-accent-bg/20 p-4 transition-all duration-200 cursor-pointer group"
                  >
                    <span className="text-2xl">{tpl.icon}</span>
                    <span className="text-xs font-semibold text-theme-text group-hover:text-theme-accent transition-colors">{tpl.name}</span>
                    <span className="text-[10px] text-theme-muted leading-tight text-center line-clamp-2">{tpl.desc}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
