"use client";

import { useRef, useCallback, useMemo, useState } from "react";
import { ResumeProvider, useResume } from "@/context/ResumeContext";
import ResumeEditor from "@/components/ResumeEditor";
import ResumePreview from "@/components/ResumePreview";
import { ArrowLeft, FileText, FileType2, Save, Bot, Hash, Eye, LogIn, User, Crown } from "lucide-react";
import ChatPanel from "@/components/ChatPanel";
import PaymentModal from "@/components/PaymentModal";
import LoginModal from "@/components/LoginModal";
import SessionCardGrid from "@/components/SessionCardGrid";
import DiffViewer from "@/components/DiffViewer";
import ErrorBoundary from "@/components/ErrorBoundary";
import { useIsMobile } from "@/hooks/useIsMobile";
import { useAuth } from "@/context/AuthContext";
import { usePayment } from "@/context/PaymentContext";

/** 主内容区：编辑 + 预览 + AI 对话 三栏布局 */
function MainContent() {
  const { viewMode, sessions, resumeText, isChatting, activeSessionId, switchToSession, deleteSessionCard, renameSessionCard, backToGrid, pendingOperations, pendingPreviewText, acceptDiff, rejectDiff, selectedModel, createSessionFromTemplate } = useResume();
  const { isLoggedIn, user, openLoginModal, logout } = useAuth();
  const { isPremium, openPaymentModal } = usePayment();

  const modelLabel = useMemo(() => {
    const map: Record<string, string> = { "deepseek-chat": "DeepSeek V3", "deepseek-reasoner": "DeepSeek R1" };
    return map[selectedModel] || selectedModel;
  }, [selectedModel]);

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

  // 移动端响应式
  const isMobile = useIsMobile();
  const [activeTab, setActiveTab] = useState<"editor" | "preview" | "chat">("editor");

  const mobileTabs = useMemo(() => [
    { key: "editor" as const, label: "编辑", icon: <FileText size={16} /> },
    { key: "preview" as const, label: "预览", icon: <Eye size={16} /> },
    { key: "chat" as const, label: "AI 对话", icon: <Bot size={16} /> },
  ], []);

  return (
    <div className="flex h-full flex-col bg-app-surface">
      {/* 顶部窄条 */}
      <div className="flex-shrink-0 h-1 bg-theme-border" />

      {/* 三栏内容区（桌面） / 标签切换（移动端） */}
      {isMobile ? (
        <>
          {/* 移动端标签栏 */}
          <div className="flex items-center border-b border-theme-border bg-app-surface">
            {mobileTabs.map(tab => (
              <button
                key={tab.key}
                onClick={() => setActiveTab(tab.key)}
                className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 text-sm font-medium transition
                  ${activeTab === tab.key
                    ? "text-theme-accent border-b-2 border-theme-accent"
                    : "text-theme-text-secondary hover:text-theme-text"
                  }`}
              >
                {tab.icon}
                {tab.label}
              </button>
            ))}
          </div>

          {/* 移动端面板内容：仅渲染当前激活的标签 */}
          <div className="flex-1 overflow-hidden">
            {activeTab === "editor" && (
              <ErrorBoundary>
                {isGrid ? (
                  <SessionCardGrid
                    sessions={sessions}
                    onSelect={switchToSession}
                    onDelete={deleteSessionCard}
                    onRename={renameSessionCard}
                    onNewSession={() => switchToSession("")}
                    onNewSessionWithContent={createSessionFromTemplate}
                    activeSessionId={activeSessionId}
                    hasPending={!!pendingOperations}
                  />
                ) : (
                  <div className="flex flex-col h-full">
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
                      <div className="flex h-6 w-6 items-center justify-center rounded-md bg-app-surface-alt flex-shrink-0">
                        <FileText size={13} className="text-theme-text-secondary" />
                      </div>
                      <span className="text-sm font-semibold text-theme-text truncate">{sessionTitle}</span>
                    </div>
                    <div className="flex-1 overflow-hidden">
                      <ResumeEditor onScrollRatio={handleScrollRatio} />
                    </div>
                  </div>
                )}
              </ErrorBoundary>
            )}

            {activeTab === "preview" && (
              <ErrorBoundary>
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
              </ErrorBoundary>
            )}

            {activeTab === "chat" && (
              <ErrorBoundary>
                <ChatPanel />
              </ErrorBoundary>
            )}
          </div>
        </>
      ) : (
        /* 桌面端三栏布局 — 左2:中2.5:右1.5 */
        <div className="flex flex-1 overflow-hidden">
          {/* 左栏：卡片网格 或 编辑器（带 Header） */}
          <div className="flex-[2] min-w-0 overflow-hidden flex flex-col">
            <ErrorBoundary>
              {isGrid ? (
                <SessionCardGrid
                  sessions={sessions}
                  onSelect={switchToSession}
                  onDelete={deleteSessionCard}
                  onRename={renameSessionCard}
                  onNewSession={() => switchToSession("")}
                  onNewSessionWithContent={createSessionFromTemplate}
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
                    <div className="flex h-6 w-6 items-center justify-center rounded-md bg-app-surface-alt flex-shrink-0">
                      <FileText size={13} className="text-theme-text-secondary" />
                    </div>
                    <span className="text-sm font-semibold text-theme-text truncate">{sessionTitle}</span>
                  </div>
                  <div className="flex-1 overflow-hidden">
                    <ResumeEditor onScrollRatio={handleScrollRatio} />
                  </div>
                </>
              )}
            </ErrorBoundary>
          </div>

          {/* 分隔线 */}
          <div className="flex-shrink-0 w-px bg-theme-border" />

          {/* 预览 — 占比最大（有待审核操作时显示 DiffViewer） */}
          <div className="flex-[2.5] min-w-0 overflow-hidden flex flex-col">
            <ErrorBoundary>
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
            </ErrorBoundary>
          </div>

          {/* 右栏：AI 对话 */}
          <div className="flex-[1.5] min-w-0 overflow-hidden border-l border-theme-border flex flex-col">
            <ErrorBoundary>
              <ChatPanel />
            </ErrorBoundary>
          </div>
        </div>
      )}

      {/* 底部状态栏 */}
      <div className={`flex-shrink-0 flex items-center justify-between border-t border-theme-border bg-app-surface select-none ${isMobile ? "px-3 py-0.5 text-[10px] text-theme-dim" : "px-4 py-1 text-[11px] text-theme-dim"}`}>
        <div className="flex items-center gap-4">
          {/* 登录入口 */}
          {isLoggedIn ? (
            <span className="inline-flex items-center gap-1.5 text-theme-text-secondary">
              <User size={11} className="text-theme-accent" />
              <span>{user?.nickname || user?.name || "用户"}</span>
              <button
                onClick={logout}
                className="text-theme-dim hover:text-red-400 transition-colors ml-1"
                title="退出登录"
              >
                <LogIn size={11} className="rotate-180" />
              </button>
            </span>
          ) : (
            <button
              onClick={openLoginModal}
              className="inline-flex items-center gap-1 text-theme-text-secondary hover:text-theme-accent transition-colors"
            >
              <LogIn size={11} />
              <span>登录</span>
            </button>
          )}
          {!isPremium && (
            <>
              <div className="w-px h-3 bg-theme-border flex-shrink-0" />
              <button
                onClick={openPaymentModal}
                className="inline-flex items-center gap-1 text-theme-accent hover:opacity-80 transition-colors"
              >
                <Crown size={11} />
                <span>升级</span>
              </button>
            </>
          )}
          <div className="w-px h-3 bg-theme-border flex-shrink-0" />
          <span className="inline-flex items-center gap-1">
            <FileType2 size={11} />
            {charCount > 0 ? `${charCount.toLocaleString()} 字` : "暂无内容"}
          </span>
          {/* 模块数：移动端隐藏 */}
          {!isMobile && sectionCount > 0 && (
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
            {modelLabel}
          </span>
          {/* 版本号：移动端隐藏 */}
          {!isMobile && <span className="text-theme-dim/50">v1.0.0</span>}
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
      <LoginModal />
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
