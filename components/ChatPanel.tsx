"use client";

import { useState, useRef, useEffect } from "react";
import { useResume } from "@/context/ResumeContext";
import { Send, Loader2, MessageSquare, Plus } from "lucide-react";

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

    // 300ms 防抖：清除之前的待处理发送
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

  return (
    <div className="w-[320px] h-full flex flex-col bg-white border-l border-gray-200">
      {/* Header */}
      <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-gray-200">
        <div className="flex items-center gap-2">
          <MessageSquare size={20} className="text-indigo-500" />
          <span className="font-semibold text-gray-800">AI 助手</span>
        </div>
        <button
          onClick={clearChatHistory}
          className="flex items-center gap-1 rounded-lg border border-gray-200 px-2.5 py-1 text-xs font-medium text-gray-500 transition hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-600"
          title="新建对话"
        >
          <Plus size={14} />
          新对话
        </button>
      </div>

      {/* Chat Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {chatHistory.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center px-4">
            <MessageSquare size={40} className="text-gray-300 mb-3" />
            <p className="text-gray-500 text-sm font-medium">
              向 AI 助手下达修改指令
            </p>
            <p className="text-gray-400 text-xs mt-2">
              例如：帮我把工作经历改成 STAR 法则格式
            </p>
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
                  className={`max-w-[80%] px-3 py-2 text-sm leading-relaxed whitespace-pre-wrap break-words ${
                    isUser
                      ? "bg-indigo-500 text-white rounded-2xl rounded-br-md"
                      : isError
                        ? "bg-red-50 text-red-700 border border-red-200 rounded-2xl rounded-bl-md"
                        : "bg-gray-100 text-gray-800 rounded-2xl rounded-bl-md"
                  }`}
                >
                  {msg.content}
                </div>
              </div>
            );
          })
        )}

        {/* Loading Indicator */}
        {isChatting && (
          <div className="flex justify-start">
            <div className="bg-gray-100 text-gray-500 text-sm px-3 py-2 rounded-2xl rounded-bl-md flex items-center gap-2">
              <Loader2 size={14} className="animate-spin" />
              <span>AI 正在思考…</span>
            </div>
          </div>
        )}

        {/* Auto-scroll anchor */}
        <div ref={bottomRef} />
      </div>

      {/* Input Area */}
      <div className="border-t border-gray-200 p-3">
        <div className="flex items-end gap-2">
          <textarea
            rows={2}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="输入修改指令，如：把工作经历改为STAR格式…"
            disabled={isChatting}
            className="flex-1 resize-none rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-800 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-400 focus:border-transparent disabled:bg-gray-100 disabled:cursor-not-allowed"
          />
          <button
            onClick={handleSend}
            disabled={!input.trim() || isChatting}
            className="flex-shrink-0 p-2 rounded-lg bg-indigo-500 text-white hover:bg-indigo-600 disabled:bg-gray-300 disabled:text-gray-500 disabled:cursor-not-allowed transition-colors"
          >
            <Send size={18} />
          </button>
        </div>
      </div>
    </div>
  );
}
