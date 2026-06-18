"use client";

import { useRef, useCallback, useMemo } from "react";
import { ResumeProvider, useResume } from "@/context/ResumeContext";
import ResumeEditor from "@/components/ResumeEditor";
import ResumePreview from "@/components/ResumePreview";
import { ArrowLeft, FileText, FileType2, Save, Bot, Hash } from "lucide-react";
import ChatPanel from "@/components/ChatPanel";
import PaymentModal from "@/components/PaymentModal";
import SessionCardGrid from "@/components/SessionCardGrid";
import DiffViewer from "@/components/DiffViewer";

/** 主内容区：编辑 + 预览 + AI 对话 三栏布局 */
function MainContent() {
  const { viewMode, sessions, resumeText, isChatting, activeSessionId, switchToSession, deleteSessionCard, renameSessionCard, backToGrid, pendingOperations, pendingPreviewText, acceptDiff, rejectDiff } = useResume();

  // 从简历内容提取标题（第一个 # 标题行）
  const sessionTitle = useMemo(() => {
    const match = resumeText.match(/^#\s+(.+)$/m);
    return match ? match[1].trim() : "未命名简历";
  }, [resumeText]);

  // 状态栏数据
  const charCount = useMemo(() => {
    const plain = resumeText.replace(/[#*\-|>`_\[\]()]/g, "").replace(/\s+/g, "");
    return plain.length;
  }, [resumeText]);
  const sectionCount = useMemo(() => (resumeText.match(/^##\s+/gm) || []).length, [resumeText]);
  const isSaved = !!activeSessionId;
  const previewScrollRef = useRef<HTMLDivElement | null>(null);
  const setPreviewScrollRef = useCallback((node: HTMLDivElement | null) => {
    previewScrollRef.current = node;
  }, []);

  const handleScrollRatio = useCallback((ratio: number) => {
    const el = previewScrollRef.current;
    if (!el) return;
    const maxScroll = el.scrollHeight - el.clientHeight;
    if (maxScroll > 0) {
      el.scrollTop = ratio * maxScroll;
    }
  }, []);

  const isGrid = viewMode === "grid";

  return (
    <div className="flex h-full flex-col bg-app-surface">
      {/* 顶部窄条 */}
      <div className="flex-shrink-0 h-1 bg-theme-border" />

      {/* 三栏内容区 — 左2:中3:右1 */}
      <div className="flex flex-1 overflow-hidden">
        {/* 左栏：卡片网格 或 编辑器（带 Header） */}
        <div className="flex-[2] min-w-0 overflow-hidden flex flex-col">
          {isGrid ? (
            <SessionCardGrid
              sessions={sessions}
              onSelect={switchToSession}
              onDelete={deleteSessionCard}
              onRename={renameSessionCard}
              onNewSession={() => switchToSession("")}
              activeSessionId={activeSessionId}
              hasPending={!!pendingOperations}
            />
          ) : (
            <>
              {/* 编辑器 Header */}
              <div className="flex items-center gap-2 px-4 py-2.5 border-b border-theme-border flex-shrink-0">
                <button
                  onClick={backToGrid}
                  className="flex items-center gap-1 text-xs text-theme-text-secondary hover:text-theme-text transition-colors"
                  title="返回简历列表"
                >
                  <ArrowLeft size={14} />
                  <span>返回</span>
                </button>
                <div className="w-px h-4 bg-theme-border" />
                <FileText size={14} className="text-theme-text-secondary flex-shrink-0" />
                <span className="text-sm font-semibold text-theme-text truncate">{sessionTitle}</span>
              </div>
              <div className="flex-1 overflow-hidden">
                <ResumeEditor onScrollRatio={handleScrollRatio} />
              </div>
            </>
          )}
        </div>

        {/* 分隔线 */}
        <div className="flex-shrink-0 w-px bg-theme-border" />

        {/* 预览 — 占比最大（有待审核操作时显示 DiffViewer） */}
        <div className="flex-[3] min-w-0 overflow-hidden">
          {pendingOperations ? (
            <DiffViewer
              oldText={resumeText}
              newText={pendingPreviewText}
              onAccept={acceptDiff}
              onReject={rejectDiff}
            />
          ) : (
            <ResumePreview scrollRef={setPreviewScrollRef} />
          )}
        </div>

        {/* 右栏：AI 对话 — 紧凑 */}
        <div className="flex-[1] min-w-0 overflow-hidden border-l border-theme-border">
          <ChatPanel />
        </div>
      </div>

      {/* 底部状态栏 */}
      <div className="flex-shrink-0 flex items-center justify-between px-4 py-1 border-t border-theme-border bg-app-surface text-[11px] text-theme-dim select-none">
        <div className="flex items-center gap-4">
          <span className="inline-flex items-center gap-1">
            <FileType2 size={11} />
            {charCount > 0 ? `${charCount.toLocaleString()} 字` : "暂无内容"}
          </span>
          {sectionCount > 0 && (
            <span className="inline-flex items-center gap-1">
              <Hash size={11} />
              {sectionCount} 模块
            </span>
          )}
          <span className="inline-flex items-center gap-1">
            <Save size={11} className={isSaved ? "text-green-500" : ""} />
            {isSaved ? "已保存" : "未保存"}
          </span>
        </div>
        <div className="flex items-center gap-4">
          {isChatting && (
            <span className="inline-flex items-center gap-1 text-theme-accent">
              <span className="relative flex h-1.5 w-1.5"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-theme-accent opacity-75" /><span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-theme-accent" /></span>
              AI 生成中
            </span>
          )}
          <span className="inline-flex items-center gap-1">
            <Bot size={11} />
            DeepSeek
          </span>
          <span className="text-theme-dim/50">v1.0.0</span>
        </div>
      </div>
    </div>
  );
}

function HomeContentInner() {
  return (
    <main className="flex h-screen max-h-screen overflow-hidden bg-app-surface">
      <section className="flex-1 overflow-hidden">
        <MainContent />
      </section>
      <PaymentModal />
    </main>
  );
}

export default function HomeContent() {
  return (
    <ResumeProvider>
      <HomeContentInner />
    </ResumeProvider>
  );
}
