"use client";

import { useState, useRef, useCallback } from "react";
import { ResumeProvider } from "@/context/ResumeContext";
import ResumeEditor from "@/components/ResumeEditor";
import ResumePreview from "@/components/ResumePreview";
import DrawerMenu from "@/components/DrawerMenu";
import ChatPanel from "@/components/ChatPanel";
import PaymentModal from "@/components/PaymentModal";

/** 主内容区：编辑 + 预览 + AI 对话 三栏布局 */
function MainContent() {
  const [editorPct, setEditorPct] = useState(50);
  const editorContainerRef = useRef<HTMLDivElement>(null);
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

  const handleMouseDown = useCallback(
    (e: React.MouseEvent) => {
      e.preventDefault();
      const startX = e.clientX;
      const startPct = editorPct;
      const container = editorContainerRef.current;
      if (!container) return;
      const rect = container.getBoundingClientRect();

      const onMove = (ev: MouseEvent) => {
        const dx = startX - ev.clientX;
        const newPct = Math.min(70, Math.max(30, startPct + (dx / rect.width) * 100));
        setEditorPct(newPct);
      };

      const onUp = () => {
        document.removeEventListener("mousemove", onMove);
        document.removeEventListener("mouseup", onUp);
        document.body.style.cursor = "";
        document.body.style.userSelect = "";
      };

      document.body.style.cursor = "col-resize";
      document.body.style.userSelect = "none";
      document.addEventListener("mousemove", onMove);
      document.addEventListener("mouseup", onUp);
    },
    [editorPct]
  );

  return (
    <div className="flex h-full flex-col bg-app-surface">
      {/* 顶部窄条 */}
      <div className="flex-shrink-0 h-1 bg-theme-border" />

      {/* 三栏内容区 */}
      <div className="flex flex-1 overflow-hidden">
        <div ref={editorContainerRef} className="flex flex-1 min-w-0 overflow-hidden">
          <div
            className="min-w-[250px] overflow-hidden"
            style={{ width: `${editorPct}%` }}
          >
            <ResumeEditor onScrollRatio={handleScrollRatio} />
          </div>

          <div
            className="group relative flex-shrink-0 w-1.5 cursor-col-resize bg-theme-border hover:bg-theme-accent/50 transition-colors z-10"
            onMouseDown={handleMouseDown}
          >
            <div className="absolute inset-y-0 -left-0.5 -right-0.5" />
          </div>

          <div
            className="min-w-[250px] overflow-hidden"
            style={{ width: `${100 - editorPct}%` }}
          >
            <ResumePreview scrollRef={setPreviewScrollRef} />
          </div>
        </div>

        <div className="w-[380px] flex-shrink-0 border-l border-theme-border">
          <ChatPanel />
        </div>
      </div>
    </div>
  );
}

function HomeContentInner() {
  return (
    <main className="flex h-screen max-h-screen overflow-hidden bg-app-surface">
      <aside className="flex-shrink-0">
        <DrawerMenu />
      </aside>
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
