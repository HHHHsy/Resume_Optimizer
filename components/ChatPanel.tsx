"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { useResume } from "@/context/ResumeContext";
import { usePayment } from "@/context/PaymentContext";
import { parseFile } from "@/utils/fileParser";
import {
  Send, Loader2, Plus, Sparkles, Paperclip, Brain,
  ChevronDown, Square, User, Bot, Zap, ArrowUp, RotateCcw,
} from "lucide-react";

/* ───────────── 打字机效果 ───────────── */
function TypewriterText({ text, animate, onComplete }: { text: string; animate?: boolean; onComplete?: () => void }) {
  const [displayLen, setDisplayLen] = useState(animate ? 0 : text.length);
  const targetRef = useRef(text);
  const completedRef = useRef(!animate);

  useEffect(() => {
    if (!animate) { setDisplayLen(text.length); return; }
    if (text !== targetRef.current) { targetRef.current = text; setDisplayLen(0); completedRef.current = false; }
    if (displayLen >= text.length) { if (!completedRef.current) { completedRef.current = true; onComplete?.(); } return; }
    const timer = setTimeout(() => setDisplayLen((p) => Math.min(p + 2, text.length)), 15);
    return () => clearTimeout(timer);
  }, [text, animate, displayLen, onComplete]);

  if (!animate || displayLen >= text.length) return <>{text}</>;
  return <>{text.slice(0, displayLen)}<span className="inline-block w-0.5 h-4 bg-theme-accent animate-pulse ml-0.5 align-middle" /></>;
}

/* ───────────── 思考过程折叠面板 ───────────── */
function ThinkingBlock({ content, isThinking }: { content: string; isThinking?: boolean }) {
  const [expanded, setExpanded] = useState(() => !!isThinking);
  useEffect(() => { if (isThinking) setExpanded(true); }, [isThinking]);
  if (!content && !isThinking) return null;

  return (
    <div className="mb-1">
      <button
        onClick={() => setExpanded(!expanded)}
        className="flex items-center gap-1.5 text-[11px] text-theme-muted hover:text-theme-text transition"
      >
        <Brain size={12} className="text-violet-400" />
        <span className="font-medium">{isThinking ? "思考中" : "思考过程"}</span>
        {isThinking && <Loader2 size={10} className="animate-spin text-violet-400" />}
        <ChevronDown size={11} className={`transition-transform duration-200 ${expanded ? "rotate-180" : ""}`} />
      </button>
      {expanded && (
        <div className="mt-1 max-h-[180px] overflow-y-auto rounded-lg bg-violet-500/5 border border-violet-500/10 px-2.5 py-2 text-[11px] text-theme-muted leading-relaxed whitespace-pre-wrap scrollbar-thin">
          {content || "正在思考…"}
          {isThinking && <span className="animate-pulse text-violet-400 ml-0.5">▍</span>}
        </div>
      )}
    </div>
  );
}

/* ───────────── 主面板 ───────────── */
export default function ChatPanel() {
  const {
    chatHistory, isChatting, sendMessage, startNewConversation,
    streamStatus, attachFileText, stopGenerating, markReplyShown,
    selectedModel, setSelectedModel, retryLastMessage,
  } = useResume();
  const { incrementUsage, isPremium, usageCount, openPaymentModal, onLimitReachedRef } = usePayment();
  const [input, setInput] = useState("");
  const [isParsing, setIsParsing] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const modelMenuRef = useRef<HTMLDivElement>(null);
  const [showModelMenu, setShowModelMenu] = useState(false);

  const MODEL_OPTIONS = [
    { value: "deepseek-chat", label: "DeepSeek V3", desc: "快速响应" },
    { value: "deepseek-reasoner", label: "DeepSeek R1", desc: "深度思考" },
  ];
  const currentModelLabel = MODEL_OPTIONS.find(m => m.value === selectedModel)?.label || "DeepSeek";

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: "smooth" }); }, [chatHistory, isChatting, streamStatus]);

  // 点击外部关闭模型菜单
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (modelMenuRef.current && !modelMenuRef.current.contains(e.target as Node)) {
        setShowModelMenu(false);
      }
    };
    if (showModelMenu) document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [showModelMenu]);

  useEffect(() => {
    if (onLimitReachedRef) {
      onLimitReachedRef.current = () => {
        stopGenerating();
      };
      return () => { onLimitReachedRef.current = null; };
    }
  }, [onLimitReachedRef, stopGenerating]);

  const checkPaymentAndSend = useCallback(async (text: string) => {
    if (isChatting) return;
    if (!isPremium && usageCount >= 5) { openPaymentModal(); return; }
    const success = await sendMessage(text);
    if (success) incrementUsage();
  }, [isChatting, isPremium, usageCount, incrementUsage, sendMessage, openPaymentModal]);

  const handleSend = () => {
    const trimmed = input.trim();
    if (!trimmed || isChatting) return;
    if (debounceRef.current) clearTimeout(debounceRef.current);
    setInput("");
    debounceRef.current = setTimeout(async () => { await checkPaymentAndSend(trimmed); debounceRef.current = null; }, 100);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handleSend(); }
  };

  const handleSuggestionClick = (text: string) => {
    if (isChatting) return;
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(async () => { await checkPaymentAndSend(text); debounceRef.current = null; }, 100);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsParsing(true);
    try { const text = await parseFile(file); attachFileText(text, file.name); }
    catch { alert("文件解析失败，请检查文件格式或手动粘贴内容。"); }
    finally { setIsParsing(false); if (fileInputRef.current) fileInputRef.current.value = ""; }
  };

  const suggestions = [
    { icon: <Zap size={14} />, text: "帮我优化这份简历", color: "text-amber-400" },
    { icon: <ArrowUp size={14} />, text: "为项目经历补充量化数据", color: "text-emerald-400" },
    { icon: <Sparkles size={14} />, text: "润色简历措辞和语法", color: "text-blue-400" },
    { icon: <Bot size={14} />, text: "帮我生成一份Java中级简历", color: "text-violet-400" },
  ];

  const hasMessages = chatHistory.length > 0;

  return (
    <div className="flex h-full flex-col bg-app-surface">
      {/* ── Header ── */}
      <div className="flex flex-shrink-0 items-center justify-between gap-2 border-b border-theme-border px-3 py-2.5 overflow-hidden">
        {/* 左：标题 + 模型 */}
        <div className="flex items-center gap-2 min-w-0 flex-shrink overflow-hidden">
          <div className="flex-shrink-0 flex h-6 w-6 items-center justify-center rounded-md bg-theme-accent-bg">
            <Sparkles size={13} className="text-theme-accent" />
          </div>
          <span className="text-sm font-semibold text-theme-text whitespace-nowrap">AI 对话</span>
          {/* 模型选择器 */}
          <div className="relative flex-shrink-0" ref={modelMenuRef}>
            <button
              onClick={() => setShowModelMenu(!showModelMenu)}
              className="flex items-center gap-0.5 rounded-full bg-app-surface-alt px-1.5 py-0.5 text-[10px] text-theme-dim hover:text-theme-text transition whitespace-nowrap"
            >
              {currentModelLabel}
              <ChevronDown size={9} />
            </button>
            {showModelMenu && (
              <div className="absolute top-full left-0 mt-1 w-44 rounded-lg border border-theme-border bg-app-surface shadow-lg z-50 py-1 animate-fade-slide-in">
                {MODEL_OPTIONS.map(opt => (
                  <button
                    key={opt.value}
                    onClick={() => { setSelectedModel(opt.value); setShowModelMenu(false); }}
                    className={`w-full text-left px-3 py-2 text-xs hover:bg-app-surface-alt transition flex items-center justify-between ${
                      selectedModel === opt.value ? "text-theme-accent" : "text-theme-text"
                    }`}
                  >
                    <div>
                      <div className="font-medium">{opt.label}</div>
                      <div className="text-[10px] text-theme-dim">{opt.desc}</div>
                    </div>
                    {selectedModel === opt.value && <Sparkles size={12} className="text-theme-accent" />}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
        {/* 右：用量 + 新对话 */}
        <div className="flex items-center gap-2 flex-shrink-0">
          {!isPremium ? (
            <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-md px-2 py-1 text-xs font-bold ${
              usageCount >= 4
                ? "bg-red-500 text-white"
                : usageCount >= 3
                  ? "bg-amber-500 text-white"
                  : "bg-blue-500 text-white"
            }`}>
              <Zap size={12} />
              {usageCount} / 5
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-md bg-gradient-to-r from-amber-500 to-yellow-400 px-2 py-1 text-xs font-bold text-white">
              <Sparkles size={12} />
              Pro
            </span>
          )}
          <button
            onClick={startNewConversation}
            className="flex-shrink-0 flex items-center justify-center h-7 w-7 rounded-md border border-theme-border-light text-theme-text-secondary transition hover:bg-app-surface-alt hover:text-theme-text"
            title="新对话"
          >
            <Plus size={14} />
          </button>
        </div>
      </div>

      {/* ── 消息区域 ── */}
      <div className="flex-1 overflow-y-auto px-3 py-3 space-y-4">
        {!hasMessages ? (
          /* ── 空状态：引导建议 ── */
          <div className="flex h-full flex-col justify-center px-2">
            <div className="text-center mb-5">
              <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-theme-accent/20 to-violet-500/20">
                <Bot size={22} className="text-theme-accent" />
              </div>
              <p className="mt-3 text-sm font-medium text-theme-text">你好，有什么我可以帮助你的？</p>
              <p className="mt-1 text-xs text-theme-dim">输入指令或选择以下操作</p>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {suggestions.map((s) => (
                <button
                  key={s.text}
                  onClick={() => handleSuggestionClick(s.text)}
                  disabled={isChatting}
                  className="flex flex-col items-start gap-1.5 rounded-xl border border-theme-border/60 bg-app-surface-alt/40 px-3 py-2.5 text-left transition hover:border-theme-accent/30 hover:bg-theme-accent-bg/20 disabled:opacity-40"
                >
                  <span className={s.color}>{s.icon}</span>
                  <span className="text-xs leading-snug text-theme-text">{s.text}</span>
                </button>
              ))}
            </div>
          </div>
        ) : (
          /* ── 消息列表 ── */
          chatHistory.map((msg, i) => {
            const isUser = msg.role === "user";
            const isSystem = msg.role === "system";
            const isError = !isUser && msg.content.startsWith("❌");
            const isPlaceholder = !isUser && !isSystem && !msg.content;

            // 系统消息（文件上传等）
            if (isSystem) {
              return (
                <div key={i} className="flex justify-center">
                  <span className="rounded-full bg-app-surface-alt border border-theme-border/40 px-3 py-1 text-[11px] text-theme-dim">
                    {msg.content}
                  </span>
                </div>
              );
            }

            return (
              <div key={i} className={`flex gap-2 ${isUser ? "flex-row-reverse" : "flex-row"}`}>
                {/* 头像 */}
                <div className={`flex-shrink-0 mt-0.5 flex h-6 w-6 items-center justify-center rounded-full ${
                  isUser ? "bg-theme-accent" : "bg-app-surface-alt border border-theme-border/60"
                }`}>
                  {isUser
                    ? <User size={12} className="text-white" />
                    : <Bot size={12} className="text-theme-accent" />
                  }
                </div>

                {/* 消息内容 */}
                <div className={`max-w-[80%] space-y-1 ${isUser ? "items-end" : "items-start"}`}>
                  {/* 思考过程 */}
                  {!isUser && (msg.thinkingContent || msg.isThinking) && (
                    <ThinkingBlock content={msg.thinkingContent || ""} isThinking={msg.isThinking} />
                  )}

                  {/* 消息气泡 */}
                  {(isUser || msg.content) ? (
                    <div className={`rounded-2xl px-3 py-2 text-[13px] leading-relaxed whitespace-pre-wrap break-words ${
                      isUser
                        ? "bg-theme-accent text-white rounded-tr-md"
                        : isError
                          ? "bg-red-500/10 text-red-400 border border-red-500/15 rounded-tl-md"
                          : "bg-app-surface-alt text-theme-text rounded-tl-md"
                    }`}>
                      {!isUser && msg.isNewReply ? (
                        <TypewriterText text={msg.content} animate onComplete={() => markReplyShown(i)} />
                      ) : msg.content}
                    </div>
                  ) : isPlaceholder && !msg.isThinking ? (
                    <div className="flex items-center gap-2 rounded-2xl rounded-tl-md bg-app-surface-alt px-3 py-2.5 text-[13px] text-theme-muted">
                      <Loader2 size={12} className="animate-spin text-theme-accent" />
                      <span>{msg.streamStatus || streamStatus || "正在处理…"}</span>
                    </div>
                  ) : null}

                  {/* 错误消息重试按钮 */}
                  {isError && (
                    <button
                      onClick={() => retryLastMessage()}
                      disabled={isChatting}
                      className="mt-2 flex items-center gap-1 text-xs text-theme-accent hover:underline disabled:opacity-50"
                    >
                      <RotateCcw size={12} />
                      重试
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}

        {/* 流式状态（无 placeholder 时的 fallback） */}
        {isChatting && streamStatus && !chatHistory.some(m => m.role === "assistant" && !m.content && !m.isThinking) && (
          <div className="flex gap-2">
            <div className="flex-shrink-0 mt-0.5 flex h-6 w-6 items-center justify-center rounded-full bg-app-surface-alt border border-theme-border/60">
              <Bot size={12} className="text-theme-accent" />
            </div>
            <div className="flex items-center gap-2 rounded-2xl rounded-tl-md bg-app-surface-alt px-3 py-2.5 text-[13px] text-theme-muted">
              <Loader2 size={12} className="animate-spin text-theme-accent" />
              <span>{streamStatus}</span>
            </div>
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      {/* ── 输入区 ── */}
      <div className="flex-shrink-0 p-3 pt-2">
        {isParsing && (
          <div className="mb-2 flex items-center gap-2 rounded-lg bg-theme-accent-bg/40 px-3 py-1.5 text-xs text-theme-accent">
            <Loader2 size={11} className="animate-spin" />
            正在解析文件…
          </div>
        )}
        <div className="flex items-center gap-0 rounded-xl border border-theme-border/60 bg-app-surface-alt transition-colors focus-within:border-theme-accent/40 focus-within:ring-1 focus-within:ring-theme-accent/15">
          <button
            onClick={() => fileInputRef.current?.click()}
            disabled={isChatting || isParsing}
            className="flex-shrink-0 flex items-center justify-center h-9 w-9 ml-0.5 rounded-lg text-theme-dim hover:text-theme-text hover:bg-white/60 dark:hover:bg-white/5 transition disabled:opacity-30"
            title="上传简历文件"
          >
            <Paperclip size={15} />
          </button>
          <input ref={fileInputRef} type="file" accept=".docx,.pdf" onChange={handleFileUpload} className="hidden" />
          <textarea
            rows={1}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="输入你的需求…"
            disabled={isChatting}
            className="flex-1 resize-none bg-transparent py-2 text-sm text-theme-text placeholder-theme-dim outline-none disabled:opacity-40"
          />
          {isChatting ? (
            <button
              onClick={stopGenerating}
              className="flex-shrink-0 flex items-center justify-center h-9 w-9 mr-0.5 rounded-lg text-red-400 hover:bg-red-500/10 transition"
              title="停止生成"
            >
              <Square size={14} />
            </button>
          ) : (
            <button
              onClick={handleSend}
              disabled={!input.trim()}
              className="flex-shrink-0 flex items-center justify-center h-8 w-8 mr-1 rounded-lg bg-theme-accent text-white transition hover:bg-theme-accent-hover disabled:opacity-30"
            >
              <Send size={14} />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
