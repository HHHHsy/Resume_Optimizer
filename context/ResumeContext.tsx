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

// ── localStorage 持久化 key（当前工作副本）──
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

/** 表单模式回调 */
export type OnOptimizedCallback = (() => void) | null;

/** optimize 函数的可选参数 */
interface OptimizeOptions {
  resume?: string;
  jobDescription?: string;
}

/** 对话消息 */
export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

/** 全局状态接口 */
interface ResumeState {
  resumeText: string;
  jobDescription: string;
  optimizedResume: string;
  isOptimizing: boolean;
  error: string;
  chatHistory: ChatMessage[];
  isChatting: boolean;
  /** 版本列表 */
  versions: ResumeVersion[];
  /** AI 生成后尚未确认保存 */
  hasUnconfirmedAI: boolean;
}

interface ResumeContextValue extends ResumeState {
  setResumeText: (text: string) => void;
  setJobDescription: (desc: string) => void;
  setOptimizedResume: (text: string) => void;
  setVersions: React.Dispatch<React.SetStateAction<ResumeVersion[]>>;
  optimize: (options?: OptimizeOptions) => Promise<void>;
  sendMessage: (text: string) => Promise<void>;
  clearError: () => void;
  /** 清空所有数据并移除持久化 */
  resetAll: () => void;
  /** 确认保存当前 AI 生成内容 */
  confirmSave: () => void;
  /** 恢复某个历史版本 */
  restoreVersion: (id: string) => void;
  /** 删除某个历史版本 */
  removeVersion: (id: string) => void;
  /** 清空对话历史 */
  clearChatHistory: () => void;
  /** 删除当前版本并清空所有内容 */
  deleteCurrentAndReset: () => void;
  onOptimizedRef: React.MutableRefObject<OnOptimizedCallback>;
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

  const onOptimizedRef = useRef<OnOptimizedCallback>(null);
  const requestIdRef = useRef(0);
  const typewriterTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isTypewriterActiveRef = useRef(false);

  const clearError = useCallback(() => setError(""), []);

  // ── 持久化（修复：各自独立的防抖 timer，避免互相覆盖）──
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

  // ── 手动编辑自动存版本（3 秒无输入后触发，且内容与最新版本不同）──
  const manualVersionTimerRef = useRef<ReturnType<typeof setTimeout>>();
  useEffect(() => {
    if (manualVersionTimerRef.current) clearTimeout(manualVersionTimerRef.current);
    // 空内容不存
    if (!resumeText.trim()) return;
    manualVersionTimerRef.current = setTimeout(() => {
      const all = getVersions();
      const latest = all[0];
      // 内容变化且与最新版本不同才存
      if (!latest || latest.content !== resumeText) {
        const updated = addVersion(resumeText, jobDescription, "manual");
        setVersions(updated);
        // 用户手动编辑视为已确认
        setHasUnconfirmedAI(false);
      }
    }, 3000);
    return () => { if (manualVersionTimerRef.current) clearTimeout(manualVersionTimerRef.current); };
  }, [resumeText, jobDescription]);

  // ── 手动编辑时清掉 optimizedResume，让预览回退到 resumeText ──
  useEffect(() => {
    // 打字机运行中不处理（打字机会逐步更新 optimizedResume）
    if (isTypewriterActiveRef.current) return;
    // 内容已同步则无需清理
    if (!optimizedResume || optimizedResume === resumeText) return;
    setOptimizedResume("");
  }, [resumeText, optimizedResume]);

  // ── beforeunload：AI 内容未确认时弹窗警告 ──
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

  /** 清空所有状态和持久化数据，用于"新建简历"场景 */
  const resetAll = useCallback(() => {
    // AI 未确认时弹窗警告
    if (hasUnconfirmedAI) {
      const ok = window.confirm("当前有未确认保存的 AI 生成内容，确定要清空吗？");
      if (!ok) return;
    }
    // 清除打字机动画
    if (typewriterTimerRef.current) {
      clearTimeout(typewriterTimerRef.current);
      typewriterTimerRef.current = null;
    }
    // 清除所有定时器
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
    localStorage.removeItem(LS_RESUME);
    localStorage.removeItem(LS_JD);
    localStorage.removeItem(LS_CHAT);
    // 不清空版本列表（历史版本保留）
  }, [hasUnconfirmedAI]);

  /**
   * 打字机效果：逐字逐句渐进显示文本到预览区
   * 使用时间驱动算法，约 150 字/秒，确保动画流畅且不丢帧
   */
  const startTypewriter = useCallback((fullText: string) => {
    // 清除前一次动画的定时器
    if (typewriterTimerRef.current) {
      clearTimeout(typewriterTimerRef.current);
    }

    const totalLen = fullText.length;
    if (totalLen === 0) {
      setOptimizedResume("");
      return;
    }

    isTypewriterActiveRef.current = true;
    const charsPerSecond = 150;
    const startTime = performance.now();

    const tick = () => {
      const elapsed = performance.now() - startTime;
      const pos = Math.min(Math.floor((elapsed / 1000) * charsPerSecond), totalLen);

      if (pos >= totalLen) {
        setOptimizedResume(fullText);
        typewriterTimerRef.current = null;
        isTypewriterActiveRef.current = false;
      } else {
        setOptimizedResume(fullText.slice(0, pos));
        typewriterTimerRef.current = setTimeout(tick, 25);
      }
    };

    typewriterTimerRef.current = setTimeout(tick, 0);
  }, []);

  /**
   * 调用 /api/optimize 接口发送优化请求
   */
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

      // 编辑器立即获得完整文本，预览区使用打字机效果渐进显示
      setResumeText(data.optimized);
      startTypewriter(data.optimized);
      // 自动存版本 + 标记 AI 未确认
      const updated = addVersion(data.optimized, finalJobDesc, "ai_optimize");
      setVersions(updated);
      setHasUnconfirmedAI(true);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "网络异常，请检查连接后重试";
      setError(message);
    } finally {
      setIsOptimizing(false);
    }
  }, [resumeText, jobDescription, startTypewriter]);

  /**
   * 发送对话消息给 AI 助手
   * 流程：追加用户消息 → 调用 /api/chat → 执行 operations → 追加 AI 回复
   */
  const sendMessage = useCallback(async (text: string) => {
    if (!text.trim() || isChatting) return;

    const userMsg: ChatMessage = { role: "user", content: text };
    setChatHistory((prev) => [...prev, userMsg]);
    setIsChatting(true);

    try {
      // 构建 API 请求的历史（不含刚追加的 msg，因为 state 异步）
      // 使用闭包中的 chatHistory（当前值 + 新消息）
      const currentHistory = [...chatHistory, userMsg];
      const apiHistory = currentHistory.slice(0, -1); // 不含最后一条用户消息（API 接收 message 参数）

      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: text,
          currentResume: optimizedResume || resumeText,
          history: apiHistory.map(({ role, content }) => ({ role, content })),
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "对话请求失败");
      }

      // 执行结构化操作 → 同时更新两个数据源，确保编辑区和预览区同步
      const hasOperations = data.operations && data.operations.length > 0;
      if (hasOperations) {
        let baseMarkdown = optimizedResume || resumeText;
        // 从零生成时，先插入种子文本让 modify_text / replace_section 能匹配
        const isEmpty = !baseMarkdown.trim();
        if (isEmpty) {
          baseMarkdown = "# 姓名\n";
        }
        const updated = applyOperations(baseMarkdown, data.operations as Operation[]);

        // 编辑器立即获得完整文本，预览区使用打字机效果渐进显示
        setResumeText(updated);
        startTypewriter(updated);
        // 自动存版本 + 标记 AI 未确认
        const newVersions = addVersion(updated, jobDescription, "ai_chat");
        setVersions(newVersions);
        setHasUnconfirmedAI(true);
      }

      // 追加 AI 回复（无操作时追加提示）
      const replyBase = data.reply || "处理完成";
      const reply = hasOperations
        ? replyBase
        : `${replyBase}\n\n（未对简历内容进行修改）`;
      const aiMsg: ChatMessage = { role: "assistant", content: reply };
      setChatHistory((prev) => [...prev, aiMsg]);
    } catch (err) {
      const message = err instanceof Error ? err.message : "对话请求失败";
      const errMsg: ChatMessage = { role: "assistant", content: `❌ ${message}` };
      setChatHistory((prev) => [...prev, errMsg]);
    } finally {
      setIsChatting(false);
    }
  }, [chatHistory, isChatting, optimizedResume, resumeText, startTypewriter, jobDescription]);

  /** 用户点击保存：确认当前 AI 生成内容 */
  const confirmSave = useCallback(() => {
    setHasUnconfirmedAI(false);
  }, []);

  /** 恢复历史版本 */
  const restoreVersion = useCallback((id: string) => {
    const all = getVersions();
    const target = all.find((v) => v.id === id);
    if (!target) return;
    // 停止打字机
    if (typewriterTimerRef.current) {
      clearTimeout(typewriterTimerRef.current);
      typewriterTimerRef.current = null;
    }
    setResumeText(target.content);
    setOptimizedResume(target.content);
    setJobDescription(target.jobDescription);
    setHasUnconfirmedAI(false);
  }, []);

  /** 删除历史版本 */
  const removeVersion = useCallback((id: string) => {
    const updated = deleteVersion(id);
    setVersions(updated);
  }, []);

  /** 新建对话：清空简历、对话、岗位描述，开启全新简历生成 */
  const clearChatHistory = useCallback(() => {
    // 检测是否有未保存的内容（AI 未确认 或 手动编辑未自动存版本）
    const all = getVersions();
    const latest = all[0];
    const hasUnsavedManual = !!resumeText.trim() && (!latest || latest.content !== resumeText);

    if (hasUnconfirmedAI || hasUnsavedManual) {
      let reason = "";
      if (hasUnconfirmedAI) reason = "当前有未确认保存的 AI 生成内容";
      else if (hasUnsavedManual) reason = "当前简历有未保存的手动修改";
      const ok = window.confirm(`${reason}，确定要开启新对话吗？`);
      if (!ok) return;

      // 强制保存未落盘的版本
      if (hasUnsavedManual) {
        const updated = addVersion(resumeText, jobDescription, "manual");
        setVersions(updated);
      }
    }

    // 停止打字机
    if (typewriterTimerRef.current) {
      clearTimeout(typewriterTimerRef.current);
      typewriterTimerRef.current = null;
      isTypewriterActiveRef.current = false;
    }
    // 清除定时器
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
    localStorage.removeItem(LS_RESUME);
    localStorage.removeItem(LS_JD);
    localStorage.removeItem(LS_CHAT);
  }, [hasUnconfirmedAI, resumeText, jobDescription]);

  /** 删除当前版本并清空所有内容（含版本历史中最新一条） */
  const deleteCurrentAndReset = useCallback(() => {
    const ok = window.confirm("确定要删除当前简历和所有 AI 对话内容吗？此操作不可撤销。");
    if (!ok) return;

    // 删除最新版本（当前简历对应的版本）
    const all = getVersions();
    if (all.length > 0) {
      const updated = deleteVersion(all[0].id);
      setVersions(updated);
    }

    // 停止打字机
    if (typewriterTimerRef.current) {
      clearTimeout(typewriterTimerRef.current);
      typewriterTimerRef.current = null;
      isTypewriterActiveRef.current = false;
    }
    // 清除定时器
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
