"use client";

import { useState } from "react";
import { ResumeProvider } from "@/context/ResumeContext";
import { useResume } from "@/context/ResumeContext";
import ResumeEditor from "@/components/ResumeEditor";
import ResumePreview from "@/components/ResumePreview";
import DrawerMenu from "@/components/DrawerMenu";
import ChatPanel from "@/components/ChatPanel";
import { Eye, Pencil, Trash2 } from "lucide-react";

/** 主内容区：默认显示预览，可切换至 Markdown 编辑器 */
function MainContent() {
  const [showEditor, setShowEditor] = useState(false);
  const { deleteCurrentAndReset } = useResume();

  return (
    <div className="flex h-full flex-col">
      {/* 顶部切换栏 */}
      <div className="flex flex-shrink-0 items-center gap-1 border-b bg-white px-4 py-2">
        <button
          onClick={() => setShowEditor(false)}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
            !showEditor
              ? "bg-indigo-100 text-indigo-700"
              : "text-gray-500 hover:text-gray-700"
          }`}
        >
          <Eye size={14} />
          预览
        </button>
        <button
          onClick={() => setShowEditor(true)}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
            showEditor
              ? "bg-indigo-100 text-indigo-700"
              : "text-gray-500 hover:text-gray-700"
          }`}
        >
          <Pencil size={14} />
          编辑
        </button>

        {/* 右侧删除按钮 */}
        <div className="ml-auto">
          <button
            onClick={deleteCurrentAndReset}
            className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium text-gray-400 transition hover:bg-red-50 hover:text-red-600"
          >
            <Trash2 size={14} />
            删除
          </button>
        </div>
      </div>

      {/* 内容区 */}
      <div className="flex-1 overflow-y-auto p-4">
        {showEditor ? <ResumeEditor /> : <ResumePreview />}
      </div>
    </div>
  );
}

/**
 * 主页面内容
 * 三区域布局：左侧抽屉菜单 + 中间内容区 + 右侧对话框
 */
function HomeContentInner() {
  return (
    <main className="flex h-screen max-h-screen overflow-hidden">
      {/* 左侧：抽屉菜单 */}
      <aside className="flex-shrink-0">
        <DrawerMenu />
      </aside>

      {/* 中间：预览 / 编辑区 */}
      <section className="flex-1 overflow-hidden">
        <MainContent />
      </section>

      {/* 右侧：对话框 */}
      <aside className="flex-shrink-0">
        <ChatPanel />
      </aside>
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
