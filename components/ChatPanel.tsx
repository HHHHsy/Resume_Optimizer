"use client";

import { useState, useRef, useEffect } from "react";
import { useResume } from "@/context/ResumeContext";
import { Send, Loader2, MessageSquare, Plus, Sparkles, Cpu } from "lucide-react";

export default function ChatPanel() {
  const { chatHistory, isChatting, sendMessage, clearChatHistory } = useResume();
  const [input, setInput] = useState("");
  const bottomRef = useRef<HTMLDivElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chatHistory, isChatting]);

  const handleSend = async () => {
    const trimmed = input.trim();
    if (!trimmed || isChatting) return;

    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
    }
    setInput("");
    debounceRef.current = setTimeout(async () => {
      await sendMessage(trimmed);
      debounceRef.current = null;
    }, 300);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleSuggestionClick = (text: string) => {
    if (isChatting) return;
    setInput("");
    // 直接发送，不走 debounce
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(async () => {
      await sendMessage(text);
      debounceRef.current = null;
    }, 100);
  };

  const suggestions = [
    { icon: "📝", text: "帮我优化这份简历", desc: "优化语言表达和结构" },
    { icon: "📊", text: "为项目经历补充量化数据", desc: "STAR方法论增强说服力" },
    { icon: "✨", text: "润色简历措辞和语法", desc: "让描述更专业有力" },
    { icon: "🎯", text: "帮我生成一份Java中级简历", desc: "突出与目标岗位的匹配度" },
  ];

  return (
    <div className="flex h-full flex-col bg-app-surface relative overflow-hidden">
      {/* 背景水印 - 平铺 */}
      <div className="pointer-events-none absolute inset-0 select-none z-0 overflow-hidden flex flex-wrap content-start gap-16 p-12 justify-center opacity-[0.04]">
        {Array.from({ length: 6 }, (_, i) => (
          <span
            key={i}
            className="text-[22px] font-bold tracking-[0.15em] text-theme-text rotate-[-12deg] whitespace-nowrap leading-none"
          >
            RESUME EDITOR
          </span>
        ))}
      </div>

      {/* Header */}
      <div className="relative z-10 flex flex-shrink-0 items-center justify-between border-b border-theme-border px-4 py-2.5">
        <div className="flex items-center gap-2">
          <div className="flex h-6 w-6 items-center justify-center rounded-md bg-theme-accent-bg">
            <Sparkles size={13} className="text-theme-accent" />
          </div>
          <span className="text-sm font-semibold text-theme-text">AI 对话</span>
          {isChatting && (
            <Loader2 size={12} className="animate-spin text-theme-accent" />
          )}
        </div>
        <button
          onClick={clearChatHistory}
          className="flex items-center gap-1 rounded-md border border-theme-border-light px-2.5 py-1 text-xs font-medium text-theme-text-secondary transition hover:border-theme-border-light hover:bg-app-surface-alt hover:text-theme-text"
        >
          <Plus size={12} />
          新对话
        </button>
      </div>

      {/* Model & API Status */}
      <div className="flex-shrink-0 border-b border-theme-border bg-app-bg/50 px-4 py-2">
        <div className="flex items-center gap-4 text-[11px]">
          <div className="flex items-center gap-1.5 text-theme-muted">
            <Cpu size={11} />
            <span>模型</span>
            <span className="text-theme-text">DeepSeek Chat</span>
          </div>
          <div className="flex items-center gap-1.5 text-theme-muted">
            <span className="h-1.5 w-1.5 rounded-full bg-theme-success" />
            <span>API 已连接</span>
          </div>
        </div>
      </div>

      {/* Messages */}
      <div className="relative z-10 flex-1 overflow-y-auto px-4 py-3 space-y-3">
        {chatHistory.length === 0 ? (
          <div className="flex h-full flex-col justify-center px-4">
            <div className="text-center mb-6">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-app-surface-alt mx-auto">
                <MessageSquare size={24} className="text-theme-dim" />
              </div>
              <p className="mt-4 text-sm font-medium text-theme-muted">开始对话</p>
              <p className="mt-1 text-xs text-theme-dim">
                选择一个话题开始，或直接在下方输入
              </p>
            </div>
            <div className="flex flex-col gap-2">
              {suggestions.map((s) => (
                <button
                  key={s.text}
                  onClick={() => handleSuggestionClick(s.text)}
                  disabled={isChatting}
                  className="flex items-start gap-3 rounded-xl border border-theme-border bg-app-surface-alt/50 px-4 py-3 text-left transition hover:border-theme-accent/30 hover:bg-theme-accent-bg/30 disabled:opacity-50"
                >
                  <span className="mt-0.5 text-base flex-shrink-0">{s.icon}</span>
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-theme-text">{s.text}</div>
                    <div className="mt-0.5 text-xs text-theme-dim">{s.desc}</div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        ) : (
          chatHistory.map((msg, i) => {
            const isUser = msg.role === "user";
            const isError = msg.content.startsWith("❌");

            return (
              <div
                key={i}
                className={`flex ${isUser ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`max-w-[85%] px-3.5 py-2.5 text-sm leading-relaxed whitespace-pre-wrap break-words ${
                    isUser
                      ? "bg-theme-accent text-white rounded-2xl rounded-br-md"
                      : isError
                        ? "bg-theme-danger-bg text-theme-danger border border-theme-danger/20 rounded-2xl rounded-bl-md"
                        : "bg-app-surface-alt text-theme-text rounded-2xl rounded-bl-md"
                  }`}
                >
                  {msg.content}
                </div>
              </div>
            );
          })
        )}

        {isChatting && chatHistory.length > 0 && (
          <div className="flex justify-start">
            <div className="flex items-center gap-2 rounded-2xl rounded-bl-md bg-app-surface-alt px-3.5 py-2.5 text-sm text-theme-muted">
              <Loader2 size={13} className="animate-spin" />
              <span>思考中…</span>
            </div>
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <div className="relative z-10 flex-shrink-0 border-t border-theme-border p-3">
        <div className="flex items-end gap-2">
          <textarea
            rows={2}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="输入修改指令…"
            disabled={isChatting}
            className="flex-1 resize-none rounded-xl border border-theme-border-light bg-app-surface-alt px-3.5 py-2.5 text-sm text-theme-text placeholder-theme-muted outline-none transition focus:border-theme-accent/50 focus:ring-2 focus:ring-theme-accent/20 disabled:cursor-not-allowed disabled:opacity-50"
          />
          <button
            onClick={handleSend}
            disabled={!input.trim() || isChatting}
            className="flex-shrink-0 rounded-xl bg-theme-accent p-2.5 text-white transition hover:bg-theme-accent-hover disabled:bg-theme-border-light disabled:text-theme-muted disabled:cursor-not-allowed"
          >
            <Send size={16} />
          </button>
        </div>
      </div>
    </div>
  );
}
