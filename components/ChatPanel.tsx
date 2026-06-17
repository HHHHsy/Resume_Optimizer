"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { useResume } from "@/context/ResumeContext";
import { usePayment } from "@/context/PaymentContext";
import { parseFile } from "@/utils/fileParser";
import { computeDiff } from "@/utils/diffEngine";
import DiffView from "@/components/DiffView";
import { Send, Loader2, MessageSquare, Plus, Sparkles, Cpu, Paperclip, FileText, X } from "lucide-react";

export default function ChatPanel() {
  const {
    chatHistory,
    isChatting,
    sendMessage,
    clearChatHistory,
    resumeText,
    streamStatus,
    acceptDiff,
    rejectDiff,
    attachFileText,
  } = useResume();
  const { incrementUsage, isPremium, usageCount, openPaymentModal } = usePayment();
  const [input, setInput] = useState("");
  const [isParsing, setIsParsing] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chatHistory, isChatting, streamStatus]);

  const checkPaymentAndSend = useCallback(async (text: string) => {
    if (isChatting) return;
    // 非 Premium 用户检查免费次数
    if (!isPremium && usageCount >= 5) {
      openPaymentModal();
      return;
    }
    incrementUsage();
    await sendMessage(text);
  }, [isChatting, isPremium, usageCount, incrementUsage, sendMessage, openPaymentModal]);

  const handleSend = async () => {
    const trimmed = input.trim();
    if (!trimmed || isChatting) return;

    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
    }
    setInput("");
    debounceRef.current = setTimeout(async () => {
      await checkPaymentAndSend(trimmed);
      debounceRef.current = null;
    }, 100);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleSuggestionClick = (text: string) => {
    if (isChatting) return;
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(async () => {
      await checkPaymentAndSend(text);
      debounceRef.current = null;
    }, 100);
  };

  // ── 文件上传处理 ──
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsParsing(true);
    try {
      const text = await parseFile(file);
      attachFileText(text, file.name);
    } catch {
      alert("文件解析失败，请检查文件格式或手动粘贴内容。");
    } finally {
      setIsParsing(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const suggestions = [
    { icon: "📝", text: "帮我优化这份简历", desc: "优化语言表达和结构" },
    { icon: "📊", text: "为项目经历补充量化数据", desc: "STAR方法论增强说服力" },
    { icon: "✨", text: "润色简历措辞和语法", desc: "让描述更专业有力" },
    { icon: "🎯", text: "帮我生成一份Java中级简历", desc: "突出与目标岗位的匹配度" },
  ];

  // ── Diff 消息渲染 ──
  const renderDiffMessage = (msg: (typeof chatHistory)[0], idx: number) => {
    if (!msg.pendingOperations || msg.pendingOperations.length === 0) return null;

    // 为每个 modify_text 操作生成 diff
    return (
      <div className="space-y-3">
        {msg.content && (
          <p className="text-sm text-theme-text-secondary whitespace-pre-wrap">{msg.content}</p>
        )}
        {msg.pendingOperations.map((op, opIdx) => {
          if (op.type === "modify_text") {
            const hunks = computeDiff(op.oldText, op.newText);
            return (
              <DiffView
                key={opIdx}
                hunks={hunks}
                onAccept={() => acceptDiff(idx)}
                onReject={() => rejectDiff(idx)}
                accepted={msg.diffAccepted}
                rejected={msg.diffRejected}
              />
            );
          }
          if (op.type === "replace_section") {
            // 章节替换的简化 diff
            const oldSectionContent = extractSectionContent(resumeText, op.section);
            const hunks = computeDiff(oldSectionContent, op.content);
            return (
              <div key={opIdx} className="space-y-1">
                <p className="text-xs text-theme-dim px-1">
                  替换章节: <span className="font-medium text-theme-text-secondary">## {op.section}</span>
                </p>
                <DiffView
                  hunks={hunks}
                  onAccept={() => acceptDiff(idx)}
                  onReject={() => rejectDiff(idx)}
                  accepted={msg.diffAccepted}
                  rejected={msg.diffRejected}
                />
              </div>
            );
          }
          if (op.type === "add_section") {
            return (
              <div key={opIdx} className="space-y-1">
                <p className="text-xs text-theme-dim px-1">
                  新增章节: <span className="font-medium text-theme-success">## {op.title}</span>
                </p>
                <div className="rounded-lg border border-theme-border overflow-hidden bg-app-bg">
                  <div className="flex items-center justify-between px-3 py-2 bg-app-surface-alt border-b border-theme-border">
                    <span className="text-xs text-theme-success flex items-center gap-1">
                      + 新增内容
                    </span>
                    {!msg.diffAccepted && !msg.diffRejected && (
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => rejectDiff(idx)}
                          className="flex items-center gap-1 rounded-md border border-theme-border px-2.5 py-1 text-xs font-medium text-theme-text-secondary transition hover:bg-theme-danger/10 hover:border-theme-danger/30 hover:text-theme-danger"
                        >
                          <X size={12} />拒绝
                        </button>
                        <button
                          onClick={() => acceptDiff(idx)}
                          className="flex items-center gap-1 rounded-md bg-theme-success px-2.5 py-1 text-xs font-medium text-white transition hover:opacity-90"
                        >
                          接受
                        </button>
                      </div>
                    )}
                    {msg.diffAccepted && (
                      <span className="text-xs text-theme-success">已应用</span>
                    )}
                    {msg.diffRejected && (
                      <span className="text-xs text-theme-muted">已拒绝</span>
                    )}
                  </div>
                  <div className="p-3 text-xs font-mono text-theme-text-secondary whitespace-pre-wrap">
                    {op.content}
                  </div>
                </div>
              </div>
            );
          }
          return null;
        })}
        {/* 全局接受/拒绝按钮（仅 modify_text 操作没有内嵌的时候显示） */}
        {!msg.diffAccepted && !msg.diffRejected && msg.pendingOperations.every(op => op.type !== "modify_text") && (
          <div className="flex items-center gap-2 justify-end">
            <button
              onClick={() => rejectDiff(idx)}
              className="flex items-center gap-1 rounded-md border border-theme-border px-3 py-1.5 text-xs font-medium text-theme-text-secondary transition hover:bg-theme-danger/10"
            >
              <X size={12} />拒绝修改
            </button>
            <button
              onClick={() => acceptDiff(idx)}
              className="flex items-center gap-1 rounded-md bg-theme-success px-3 py-1.5 text-xs font-medium text-white transition hover:opacity-90"
            >
              接受修改
            </button>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="flex h-full flex-col bg-app-surface relative overflow-hidden">
      {/* 背景水印 */}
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
            <span className={`h-1.5 w-1.5 rounded-full ${isChatting ? "bg-theme-warning animate-pulse" : "bg-theme-success"}`} />
            <span>{isChatting ? "处理中" : "API 已连接"}</span>
          </div>
          {/* 免费次数 */}
          {!isPremium && (
            <div className="flex items-center gap-1.5 text-theme-muted ml-auto">
              <span className="text-theme-dim">免费</span>
              <span className="text-theme-text font-medium">{usageCount}/5</span>
            </div>
          )}
          {isPremium && (
            <div className="flex items-center gap-1.5 text-theme-accent ml-auto">
              <span className="font-medium">Premium</span>
            </div>
          )}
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
                选择一个话题开始，或上传简历文件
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
            const isSystem = msg.role === "system";
            const isDiff = msg.role === "diff";

            if (isDiff) {
              return (
                <div key={i} className="flex justify-start">
                  <div className="max-w-[95%] w-full bg-app-surface-alt rounded-2xl rounded-bl-md overflow-hidden">
                    <div className="px-3.5 py-2.5">
                      {renderDiffMessage(msg, i)}
                    </div>
                  </div>
                </div>
              );
            }

            if (isSystem) {
              return (
                <div key={i} className="flex justify-center">
                  <div className="flex items-center gap-2 rounded-full bg-theme-accent-bg/50 border border-theme-accent/10 px-3 py-1.5 text-xs text-theme-accent">
                    <FileText size={12} />
                    {msg.content}
                  </div>
                </div>
              );
            }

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

        {/* 流式加载中提示 */}
        {isChatting && streamStatus && (
          <div className="flex justify-start">
            <div className="flex items-center gap-2 rounded-2xl rounded-bl-md bg-app-surface-alt px-3.5 py-2.5 text-sm text-theme-muted">
              <Loader2 size={13} className="animate-spin" />
              <span>{streamStatus}</span>
            </div>
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <div className="relative z-10 flex-shrink-0 border-t border-theme-border p-3">
        {/* 文件解析中提示 */}
        {isParsing && (
          <div className="mb-2 flex items-center gap-2 rounded-lg bg-theme-accent-bg/50 px-3 py-1.5 text-xs text-theme-accent">
            <Loader2 size={12} className="animate-spin" />
            正在解析文件…
          </div>
        )}
        <div className="flex items-end gap-2">
          {/* 文件上传按钮 */}
          <button
            onClick={() => fileInputRef.current?.click()}
            disabled={isChatting || isParsing}
            className="flex-shrink-0 rounded-xl border border-theme-border-light bg-app-surface-alt p-2.5 text-theme-muted transition hover:border-theme-accent/30 hover:text-theme-accent disabled:opacity-40 disabled:cursor-not-allowed"
            title="上传简历文件"
          >
            <Paperclip size={16} />
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".docx,.pdf"
            onChange={handleFileUpload}
            className="hidden"
          />
          <textarea
            rows={2}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="输入修改指令，或上传简历文件…"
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

/**
 * 从简历 Markdown 中提取指定章节内容（用于 replace_section 的 diff）
 */
function extractSectionContent(markdown: string, section: string): string {
  const escapedSection = section.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const regex = new RegExp(
    `##\\s+${escapedSection}\\s*\\n([\\s\\S]*?)(?=\\n##\\s|$)`,
    "im"
  );
  const match = markdown.match(regex);
  return match ? match[1].trim() : "";
}
