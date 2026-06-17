"use client";

import React, { createContext, useContext, useState, useCallback, useRef, useEffect } from "react";
import { applyOperations, type Operation } from "@/utils/resumeOperations";
import {
  type ResumeVersion,
  getVersions,
  addVersion,
  deleteVersion,
  clearVersions,
} from "@/utils/versionManager";

// ── localStorage 持久化 key ──
const LS_RESUME = "ro_resume";
const LS_JD = "ro_jd";
const LS_CHAT = "ro_chat";

function loadJSON<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function saveJSON(key: string, value: unknown) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch { /* quota exceeded */ }
}

export type OnOptimizedCallback = (() => void) | null;

interface OptimizeOptions {
  resume?: string;
  jobDescription?: string;
}

/** 对话消息 */
export interface ChatMessage {
  role: "user" | "assistant" | "system" | "diff";
  content: string;
  /** 流式状态展示 */
  streamStatus?: string;
  /** 待确认的操作（diff 模式） */
  pendingOperations?: Operation[];
  /** diff 相关 */
  diffAccepted?: boolean;
  diffRejected?: boolean;
  /** 文件解析消息 */
  fileName?: string;
}

interface ResumeState {
  resumeText: string;
  jobDescription: string;
  optimizedResume: string;
  isOptimizing: boolean;
  error: string;
  chatHistory: ChatMessage[];
  isChatting: boolean;
  versions: ResumeVersion[];
  hasUnconfirmedAI: boolean;
  /** 流式传输中的状态文字 */
  streamStatus: string;
}

interface ResumeContextValue extends ResumeState {
  setResumeText: (text: string) => void;
  setJobDescription: (desc: string) => void;
  setOptimizedResume: (text: string) => void;
  setVersions: React.Dispatch<React.SetStateAction<ResumeVersion[]>>;
  optimize: (options?: OptimizeOptions) => Promise<void>;
  sendMessage: (text: string) => Promise<void>;
  clearError: () => void;
  resetAll: () => void;
  confirmSave: () => void;
  restoreVersion: (id: string) => void;
  removeVersion: (id: string) => void;
  clearChatHistory: () => void;
  deleteCurrentAndReset: () => void;
  onOptimizedRef: React.MutableRefObject<OnOptimizedCallback>;
  /** Diff 相关：接受/拒绝 AI 修改 */
  acceptDiff: (msgIndex: number) => void;
  rejectDiff: (msgIndex: number) => void;
  /** 文件上传（从聊天面板上传） */
  attachFileText: (text: string, fileName: string) => void;
}

const ResumeContext = createContext<ResumeContextValue | null>(null);

export function ResumeProvider({ children }: { children: React.ReactNode }) {
  const [resumeText, setResumeText] = useState(() => loadJSON<string>(LS_RESUME, ""));
  const [jobDescription, setJobDescription] = useState(() => loadJSON<string>(LS_JD, ""));
  const [optimizedResume, setOptimizedResume] = useState("");
  const [isOptimizing, setIsOptimizing] = useState(false);
  const [error, setError] = useState("");
  const [chatHistory, setChatHistory] = useState<ChatMessage[]>(() => loadJSON<ChatMessage[]>(LS_CHAT, []));
  const [isChatting, setIsChatting] = useState(false);
  const [versions, setVersions] = useState<ResumeVersion[]>(() => getVersions());
  const [hasUnconfirmedAI, setHasUnconfirmedAI] = useState(false);
  const [streamStatus, setStreamStatus] = useState("");

  const onOptimizedRef = useRef<OnOptimizedCallback>(null);
  const requestIdRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);

  const clearError = useCallback(() => setError(""), []);

  // ── 持久化 ──
  const resumeSaveTimerRef = useRef<ReturnType<typeof setTimeout>>();
  const chatSaveTimerRef = useRef<ReturnType<typeof setTimeout>>();

  useEffect(() => {
    if (resumeSaveTimerRef.current) clearTimeout(resumeSaveTimerRef.current);
    resumeSaveTimerRef.current = setTimeout(() => saveJSON(LS_RESUME, resumeText), 500);
    return () => { if (resumeSaveTimerRef.current) clearTimeout(resumeSaveTimerRef.current); };
  }, [resumeText]);

  useEffect(() => {
    saveJSON(LS_JD, jobDescription);
  }, [jobDescription]);

  useEffect(() => {
    if (chatSaveTimerRef.current) clearTimeout(chatSaveTimerRef.current);
    chatSaveTimerRef.current = setTimeout(() => saveJSON(LS_CHAT, chatHistory), 500);
    return () => { if (chatSaveTimerRef.current) clearTimeout(chatSaveTimerRef.current); };
  }, [chatHistory]);

  // ── 手动编辑自动存版本 ──
  const manualVersionTimerRef = useRef<ReturnType<typeof setTimeout>>();
  useEffect(() => {
    if (manualVersionTimerRef.current) clearTimeout(manualVersionTimerRef.current);
    if (!resumeText.trim()) return;
    manualVersionTimerRef.current = setTimeout(() => {
      const all = getVersions();
      const latest = all[0];
      if (!latest || latest.content !== resumeText) {
        const updated = addVersion(resumeText, jobDescription, "manual");
        setVersions(updated);
        setHasUnconfirmedAI(false);
      }
    }, 3000);
    return () => { if (manualVersionTimerRef.current) clearTimeout(manualVersionTimerRef.current); };
  }, [resumeText, jobDescription]);

  useEffect(() => {
    if (!optimizedResume || optimizedResume === resumeText) return;
    setOptimizedResume("");
  }, [resumeText]);

  // ── beforeunload 警告 ──
  useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => {
      if (hasUnconfirmedAI) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [hasUnconfirmedAI]);

  const resetAll = useCallback(() => {
    if (hasUnconfirmedAI) {
      const ok = window.confirm("当前有未确认保存的 AI 生成内容，确定要清空吗？");
      if (!ok) return;
    }
    if (resumeSaveTimerRef.current) { clearTimeout(resumeSaveTimerRef.current); resumeSaveTimerRef.current = undefined; }
    if (chatSaveTimerRef.current) { clearTimeout(chatSaveTimerRef.current); chatSaveTimerRef.current = undefined; }
    if (manualVersionTimerRef.current) { clearTimeout(manualVersionTimerRef.current); manualVersionTimerRef.current = undefined; }
    setResumeText("");
    setJobDescription("");
    setOptimizedResume("");
    setChatHistory([]);
    setHasUnconfirmedAI(false);
    setError("");
    setIsOptimizing(false);
    setIsChatting(false);
    setStreamStatus("");
    localStorage.removeItem(LS_RESUME);
    localStorage.removeItem(LS_JD);
    localStorage.removeItem(LS_CHAT);
  }, [hasUnconfirmedAI]);

  // ── 文件上传（聊天面板） ──
  const attachFileText = useCallback((text: string, fileName: string) => {
    setResumeText(text);
    const updated = addVersion(text, "", "upload");
    setVersions(updated);
    // 在聊天中显示文件解析消息
    const sysMsg: ChatMessage = {
      role: "system",
      content: `已解析简历文件：${fileName}`,
      fileName,
    };
    setChatHistory((prev) => [...prev, sysMsg]);
  }, []);

  // ── optimize ──
  const optimize = useCallback(async (options?: OptimizeOptions) => {
    const finalResume = options?.resume ?? resumeText;
    const finalJobDesc = options?.jobDescription ?? jobDescription;

    const currentRequestId = ++requestIdRef.current;

    if (!finalResume.trim()) {
      setError("请输入简历内容");
      return;
    }
    if (!finalJobDesc.trim()) {
      setError("请输入目标岗位要求");
      return;
    }

    setIsOptimizing(true);
    setError("");

    try {
      const response = await fetch("/api/optimize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resume: finalResume, jobDescription: finalJobDesc }),
      });

      const data = await response.json();

      if (currentRequestId !== requestIdRef.current) return;

      if (!response.ok) {
        throw new Error(data.error || "优化请求失败");
      }

      setResumeText(data.optimized);
      setOptimizedResume(data.optimized);
      const updated = addVersion(data.optimized, finalJobDesc, "ai_optimize");
      setVersions(updated);
      setHasUnconfirmedAI(true);
    } catch (err) {
      const message = err instanceof Error ? err.message : "网络异常，请检查连接后重试";
      setError(message);
    } finally {
      setIsOptimizing(false);
    }
  }, [resumeText, jobDescription]);

  // ── 流式 sendMessage ──
  const sendMessage = useCallback(async (text: string) => {
    if (!text.trim() || isChatting) return;

    const userMsg: ChatMessage = { role: "user", content: text };
    const currentHistory = [...chatHistory, userMsg];
    setChatHistory(currentHistory);
    setIsChatting(true);
    setStreamStatus("正在连接 AI 服务…");
    setError("");

    // 先添加一个占位的 assistant 消息用于流式更新
    const placeholderIndex = currentHistory.length;
    const placeholderMsg: ChatMessage = {
      role: "assistant",
      content: "",
      streamStatus: "正在连接 AI 服务…",
    };

    // 合并占位消息
    const historyWithPlaceholder = [...currentHistory, placeholderMsg];
    setChatHistory(historyWithPlaceholder);

    try {
      const apiHistory = chatHistory.slice(0); // 不含刚追加的用户消息
      const controller = new AbortController();
      abortRef.current = controller;

      const response = await fetch("/api/chat/stream", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: text,
          currentResume: optimizedResume || resumeText,
          history: apiHistory.map(({ role, content }) => ({ role, content })),
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error((errData as { error?: string }).error || "对话请求失败");
      }

      const reader = response.body?.getReader();
      if (!reader) throw new Error("无法读取响应流");

      const decoder = new TextDecoder();
      let buffer = "";
      let finalReply = "";
      let finalOperations: Operation[] = [];

      // 读取 SSE 流
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() || "";

        let eventType = "";
        for (const line of lines) {
          if (line.startsWith("event: ")) {
            eventType = line.slice(7).trim();
          } else if (line.startsWith("data: ") && eventType) {
            const data = line.slice(6);
            try {
              if (eventType === "status") {
                setStreamStatus(data);
                // 更新占位消息
                setChatHistory((prev) => {
                  const updated = [...prev];
                  if (updated[placeholderIndex]) {
                    updated[placeholderIndex] = { ...updated[placeholderIndex], streamStatus: data };
                  }
                  return updated;
                });
              } else if (eventType === "result") {
                const parsed = JSON.parse(data) as { reply: string; operations: Operation[] };
                finalReply = parsed.reply || "处理完成";
                finalOperations = parsed.operations || [];
              } else if (eventType === "error") {
                throw new Error(data);
              }
            } catch (parseErr) {
              if (parseErr instanceof Error && parseErr.message !== "Unexpected end of JSON input") {
                throw parseErr;
              }
            }
            eventType = "";
          } else if (line.startsWith("data: ") && !eventType) {
            // "done" 事件的 data 可能在无 event 前缀时过来
            eventType = "";
          }
        }
      }

      // 处理最终结果
      const hasOperations = finalOperations.length > 0;

      if (hasOperations) {
        // Diff 模式：不直接应用，展示给用户确认
        const diffMsg: ChatMessage = {
          role: "diff",
          content: finalReply,
          pendingOperations: finalOperations,
        };
        setChatHistory((prev) => {
          const updated = [...prev];
          // 移除占位消息，添加 diff 消息
          updated[placeholderIndex] = diffMsg;
          return updated;
        });
      } else {
        // 无操作：正常回复
        const aiMsg: ChatMessage = {
          role: "assistant",
          content: finalReply || "处理完成",
        };
        setChatHistory((prev) => {
          const updated = [...prev];
          updated[placeholderIndex] = aiMsg;
          return updated;
        });
      }

      setStreamStatus("");
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        setStreamStatus("");
      } else {
        const message = err instanceof Error ? err.message : "对话请求失败";
        setError(message);
        const errMsg: ChatMessage = {
          role: "assistant",
          content: `❌ ${message}`,
        };
        setChatHistory((prev) => {
          const updated = [...prev];
          updated[placeholderIndex] = errMsg;
          return updated;
        });
        setStreamStatus("");
      }
    } finally {
      setIsChatting(false);
      abortRef.current = null;
    }
  }, [chatHistory, isChatting, optimizedResume, resumeText, jobDescription]);

  // ── Diff 操作 ──
  const acceptDiff = useCallback((msgIndex: number) => {
    setChatHistory((prev) => {
      const updated = [...prev];
      const msg = updated[msgIndex];
      if (!msg || msg.role !== "diff" || !msg.pendingOperations) return prev;

      // 应用操作
      let baseMarkdown = optimizedResume || resumeText;
      const isEmpty = !baseMarkdown.trim();
      if (isEmpty) {
        baseMarkdown = "# 姓名\n";
      }
      const applied = applyOperations(baseMarkdown, msg.pendingOperations);

      setResumeText(applied);
      setOptimizedResume(applied);
      const newVersions = addVersion(applied, jobDescription, "ai_chat");
      setVersions(newVersions);
      setHasUnconfirmedAI(true);

      updated[msgIndex] = { ...msg, diffAccepted: true, pendingOperations: undefined };
      return updated;
    });
  }, [optimizedResume, resumeText, jobDescription]);

  const rejectDiff = useCallback((msgIndex: number) => {
    setChatHistory((prev) => {
      const updated = [...prev];
      const msg = updated[msgIndex];
      if (!msg || msg.role !== "diff") return prev;
      updated[msgIndex] = { ...msg, diffRejected: true, pendingOperations: undefined };
      return updated;
    });
  }, []);

  const confirmSave = useCallback(() => {
    setHasUnconfirmedAI(false);
  }, []);

  const restoreVersion = useCallback((id: string) => {
    const all = getVersions();
    const target = all.find((v) => v.id === id);
    if (!target) return;
    setResumeText(target.content);
    setOptimizedResume(target.content);
    setJobDescription(target.jobDescription);
    setHasUnconfirmedAI(false);
  }, []);

  const removeVersion = useCallback((id: string) => {
    const updated = deleteVersion(id);
    setVersions(updated);
  }, []);

  const clearChatHistory = useCallback(() => {
    const all = getVersions();
    const latest = all[0];
    const hasUnsavedManual = !!resumeText.trim() && (!latest || latest.content !== resumeText);

    if (hasUnconfirmedAI || hasUnsavedManual) {
      let reason = "";
      if (hasUnconfirmedAI) reason = "当前有未确认保存的 AI 生成内容";
      else if (hasUnsavedManual) reason = "当前简历有未保存的手动修改";
      const ok = window.confirm(`${reason}，确定要开启新对话吗？`);
      if (!ok) return;

      if (hasUnsavedManual) {
        const updated = addVersion(resumeText, jobDescription, "manual");
        setVersions(updated);
      }
    }

    if (resumeSaveTimerRef.current) { clearTimeout(resumeSaveTimerRef.current); resumeSaveTimerRef.current = undefined; }
    if (chatSaveTimerRef.current) { clearTimeout(chatSaveTimerRef.current); chatSaveTimerRef.current = undefined; }
    if (manualVersionTimerRef.current) { clearTimeout(manualVersionTimerRef.current); manualVersionTimerRef.current = undefined; }
    setResumeText("");
    setJobDescription("");
    setOptimizedResume("");
    setChatHistory([]);
    setHasUnconfirmedAI(false);
    setError("");
    setIsOptimizing(false);
    setIsChatting(false);
    setStreamStatus("");
    localStorage.removeItem(LS_RESUME);
    localStorage.removeItem(LS_JD);
    localStorage.removeItem(LS_CHAT);
  }, [hasUnconfirmedAI, resumeText, jobDescription]);

  const deleteCurrentAndReset = useCallback(() => {
    const ok = window.confirm("确定要删除当前简历和所有 AI 对话内容吗？此操作不可撤销。");
    if (!ok) return;

    const all = getVersions();
    if (all.length > 0) {
      const updated = deleteVersion(all[0].id);
      setVersions(updated);
    }

    if (resumeSaveTimerRef.current) { clearTimeout(resumeSaveTimerRef.current); resumeSaveTimerRef.current = undefined; }
    if (chatSaveTimerRef.current) { clearTimeout(chatSaveTimerRef.current); chatSaveTimerRef.current = undefined; }
    if (manualVersionTimerRef.current) { clearTimeout(manualVersionTimerRef.current); manualVersionTimerRef.current = undefined; }
    setResumeText("");
    setJobDescription("");
    setOptimizedResume("");
    setChatHistory([]);
    setHasUnconfirmedAI(false);
    setError("");
    setIsOptimizing(false);
    setIsChatting(false);
    setStreamStatus("");
    localStorage.removeItem(LS_RESUME);
    localStorage.removeItem(LS_JD);
    localStorage.removeItem(LS_CHAT);
  }, []);

  return (
    <ResumeContext.Provider
      value={{
        resumeText,
        setResumeText,
        jobDescription,
        setJobDescription,
        optimizedResume,
        setOptimizedResume,
        setVersions,
        isOptimizing,
        error,
        clearError,
        resetAll,
        confirmSave,
        restoreVersion,
        removeVersion,
        clearChatHistory,
        deleteCurrentAndReset,
        optimize,
        onOptimizedRef,
        chatHistory,
        isChatting,
        sendMessage,
        versions,
        hasUnconfirmedAI,
        streamStatus,
        acceptDiff,
        rejectDiff,
        attachFileText,
      }}
    >
      {children}
    </ResumeContext.Provider>
  );
}

export function useResume() {
  const context = useContext(ResumeContext);
  if (!context) {
    throw new Error("useResume 必须在 ResumeProvider 内部使用");
  }
  return context;
}
