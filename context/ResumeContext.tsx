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
import {
  type Session,
  getSessions,
  getSession,
  createSession,
  updateSession,
  deleteSessionById,
  renameSession,
  migrateFromLegacy,
} from "@/utils/sessionManager";

// ── localStorage 持久化 key ──
const LS_RESUME = "ro_resume";
const LS_JD = "ro_jd";
const LS_CHAT = "ro_chat";
const LS_MODEL = "ro_model";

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
  role: "user" | "assistant" | "system";
  content: string;
  /** AI 思考过程 */
  thinkingContent?: string;
  /** 思考过程是否正在流式输出 */
  isThinking?: boolean;
  /** 流式状态展示 */
  streamStatus?: string;
  /** 是否为新回复（用于打字动画） */
  isNewReply?: boolean;
  /** 文件解析消息 */
  fileName?: string;
  /** 是否为错误消息 */
  isError?: boolean;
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
  selectedModel: string;
  /** 流式传输中的状态文字 */
  streamStatus: string;
  /** 会话列表 */
  sessions: Session[];
  /** 当前活跃会话 ID */
  activeSessionId: string | null;
  /** 左侧面板模式 */
  viewMode: "grid" | "edit";
  /** 待审核的操作（diff 模式） */
  pendingOperations: Operation[] | null;
  /** 待审核的预览文本 */
  pendingPreviewText: string;
}

interface ResumeContextValue extends ResumeState {
  selectedModel: string;
  setSelectedModel: (model: string) => void;
  setResumeText: (text: string) => void;
  setJobDescription: (desc: string) => void;
  setOptimizedResume: (text: string) => void;
  setVersions: React.Dispatch<React.SetStateAction<ResumeVersion[]>>;
  optimize: (options?: OptimizeOptions) => Promise<void>;
  sendMessage: (text: string) => Promise<boolean>;
  clearError: () => void;
  resetAll: () => void;
  confirmSave: () => void;
  restoreVersion: (id: string) => void;
  removeVersion: (id: string) => void;
  clearChatHistory: () => void;
  deleteCurrentAndReset: () => void;
  onOptimizedRef: React.MutableRefObject<OnOptimizedCallback>;
  /** 停止生成 */
  stopGenerating: () => void;
  /** 标记消息打字动画已播放 */
  markReplyShown: (msgIndex: number) => void;
  /** 文件上传（从聊天面板上传） */
  attachFileText: (text: string, fileName: string) => void;
  /** 会话管理 */
  switchToSession: (id: string) => void;
  startNewConversation: () => void;
  deleteSessionCard: (id: string) => void;
  /** 重命名会话卡片 */
  renameSessionCard: (id: string, newTitle: string) => void;
  /** 仅切换到网格视图，不清空任何数据 */
  backToGrid: () => void;
  /** 通过模板内容创建新会话 */
  createSessionFromTemplate: (content: string) => void;
  /** 待审核的操作 */
  pendingOperations: Operation[] | null;
  /** 待审核的预览文本 */
  pendingPreviewText: string;
  /** 接受 diff */
  acceptDiff: () => void;
  /** 拒绝 diff */
  rejectDiff: () => void;
  /** 重试上次失败的消息 */
  retryLastMessage: () => Promise<boolean>;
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
  const [sessions, setSessions] = useState<Session[]>(() => getSessions());
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [pendingOperations, setPendingOperations] = useState<Operation[] | null>(null);
  const [pendingPreviewText, setPendingPreviewText] = useState("");
  const [selectedModel, setSelectedModelState] = useState(() => {
    if (typeof window === "undefined") return "deepseek-chat";
    return localStorage.getItem(LS_MODEL) || "deepseek-chat";
  });

  const setSelectedModel = useCallback((model: string) => {
    setSelectedModelState(model);
    if (typeof window !== "undefined") {
      localStorage.setItem(LS_MODEL, model);
    }
  }, []);

  const [viewMode, setViewMode] = useState<"grid" | "edit">(() => {
    // 如果有旧数据且无会话，迁移后进入编辑模式
    if (typeof window === "undefined") return "grid";
    const migrated = migrateFromLegacy();
    if (migrated) return "edit";
    return getSessions().length > 0 ? "grid" : "grid";
  });

  const onOptimizedRef = useRef<OnOptimizedCallback>(null);
  const requestIdRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);
  const lastFailedMessageRef = useRef<string | null>(null);

  const clearError = useCallback(() => setError(""), []);

  // ── 初始化：迁移旧数据 ──
  useEffect(() => {
    const migrated = migrateFromLegacy();
    if (migrated) {
      setSessions(getSessions());
      setActiveSessionId(migrated.id);
      setViewMode("edit");
    } else {
      // 迁移可能已在 useState 初始化中完成，补设 activeSessionId
      const s = getSessions();
      if (s.length > 0 && !activeSessionId) {
        // 检查 viewMode 是否已被设为 edit（说明迁移在 useState 中发生了）
        if (viewMode === "edit") {
          setActiveSessionId(s[0].id);
        }
      }
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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

  // ── 自动保存到会话 ──
  const sessionSaveTimerRef = useRef<ReturnType<typeof setTimeout>>();
  useEffect(() => {
    if (sessionSaveTimerRef.current) clearTimeout(sessionSaveTimerRef.current);
    // 无论是否有 activeSessionId，只要有内容就自动保存
    if (!resumeText.trim() && chatHistory.length === 0) return;
    sessionSaveTimerRef.current = setTimeout(() => {
      if (activeSessionId) {
        const updated = updateSession(activeSessionId, { resumeText, chatHistory });
        setSessions(updated);
      } else if (resumeText.trim()) {
        // 新建简历时自动创建会话
        const session = createSession(resumeText, chatHistory, "manual");
        setActiveSessionId(session.id);
        setSessions(getSessions());
      }
    }, 2000);
    return () => { if (sessionSaveTimerRef.current) clearTimeout(sessionSaveTimerRef.current); };
  }, [resumeText, chatHistory, activeSessionId]);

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
    const sysMsg: ChatMessage = {
      role: "system",
      content: `已解析简历文件：${fileName}`,
      fileName,
    };
    setChatHistory((prev) => [...prev, sysMsg]);
    // 创建或更新会话
    if (activeSessionId) {
      const updatedSessions = updateSession(activeSessionId, { resumeText: text, source: "upload" });
      setSessions(updatedSessions);
    } else {
      const session = createSession(text, [], "upload");
      setActiveSessionId(session.id);
      setViewMode("edit");
      setSessions(getSessions());
    }
  }, [activeSessionId]);

  // ── 会话切换 ──
  const saveCurrentToSession = useCallback(() => {
    if (!resumeText.trim() && chatHistory.length === 0) return;
    if (activeSessionId) {
      const updated = updateSession(activeSessionId, { resumeText, chatHistory });
      setSessions(updated);
    } else {
      const session = createSession(resumeText, chatHistory, "manual");
      setSessions(getSessions());
      setActiveSessionId(session.id);
    }
  }, [resumeText, chatHistory, activeSessionId]);

  const switchToSession = useCallback((id: string) => {
    // 保存当前会话
    if (activeSessionId && (resumeText.trim() || chatHistory.length > 0)) {
      updateSession(activeSessionId, { resumeText, chatHistory });
    }
    // 空 id 表示新建空白会话
    if (!id) {
      setResumeText("");
      setChatHistory([]);
      setOptimizedResume("");
      setJobDescription("");
      setActiveSessionId(null);
      setViewMode("edit");
      setError("");
      setStreamStatus("");
      setIsChatting(false);
      setSessions(getSessions());
      return;
    }
    // 加载目标会话
    const session = getSession(id);
    if (!session) return;
    setResumeText(session.resumeText);
    setChatHistory(session.chatHistory as ChatMessage[]);
    setOptimizedResume(session.resumeText);
    setJobDescription("");
    setActiveSessionId(session.id);
    setViewMode("edit");
    setError("");
    setStreamStatus("");
    setSessions(getSessions());
  }, [activeSessionId, resumeText, chatHistory]);

  const startNewConversation = useCallback(() => {
    // 保存当前会话（如果有内容）
    if (resumeText.trim() || chatHistory.length > 0) {
      if (activeSessionId) {
        updateSession(activeSessionId, { resumeText, chatHistory });
      } else {
        createSession(resumeText, chatHistory, "manual");
      }
    }
    // 清空工作区，回到网格
    setResumeText("");
    setChatHistory([]);
    setOptimizedResume("");
    setJobDescription("");
    setActiveSessionId(null);
    setViewMode("grid");
    setError("");
    setStreamStatus("");
    setIsChatting(false);
    setHasUnconfirmedAI(false);
    setSessions(getSessions());
    localStorage.removeItem("ro_resume");
    localStorage.removeItem("ro_jd");
    localStorage.removeItem("ro_chat");
  }, [resumeText, chatHistory, activeSessionId]);

  const deleteSessionCard = useCallback((id: string) => {
    const updated = deleteSessionById(id);
    setSessions(updated);
    // 如果删除的是当前活跃会话，清空状态
    if (id === activeSessionId) {
      setResumeText("");
      setChatHistory([]);
      setOptimizedResume("");
      setActiveSessionId(null);
      setViewMode("grid");
    }
  }, [activeSessionId]);

  const renameSessionCard = useCallback((id: string, newTitle: string) => {
    const updated = renameSession(id, newTitle);
    setSessions(updated);
  }, []);

  // 仅切换到网格视图，保留当前所有数据
  const backToGrid = useCallback(() => {
    setViewMode("grid");
  }, []);

  // 通过模板内容创建新会话
  const createSessionFromTemplate = useCallback((content: string) => {
    // 保存当前会话
    if (activeSessionId && (resumeText.trim() || chatHistory.length > 0)) {
      updateSession(activeSessionId, { resumeText, chatHistory });
    }
    // 使用模板内容初始化新会话
    setResumeText(content);
    setChatHistory([]);
    setOptimizedResume(content);
    setJobDescription("");
    setActiveSessionId(null);
    setViewMode("edit");
    setError("");
    setStreamStatus("");
    setIsChatting(false);
    setSessions(getSessions());
  }, [activeSessionId, resumeText, chatHistory]);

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
  const sendMessage = useCallback(async (text: string): Promise<boolean> => {
    if (!text.trim() || isChatting) return false;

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

    // 超时检测相关变量（需在 try/catch 外部声明）
    const controller = new AbortController();
    abortRef.current = controller;
    let isTimeout = false;
    let timeoutId: ReturnType<typeof setTimeout> | undefined;

    try {
      const apiHistory = chatHistory.slice(0); // 不含刚追加的用户消息

      // 60秒超时检测
      timeoutId = setTimeout(() => {
        isTimeout = true;
        controller.abort();
      }, 60000);

      const response = await fetch("/api/chat/stream", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: text,
          currentResume: optimizedResume || resumeText,
          history: apiHistory.map(({ role, content }) => ({ role, content })),
          model: selectedModel,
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
      let finalThinkingContent = "";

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
                setChatHistory((prev) => {
                  const updated = [...prev];
                  if (updated[placeholderIndex]) {
                    updated[placeholderIndex] = { ...updated[placeholderIndex], streamStatus: data };
                  }
                  return updated;
                });
              } else if (eventType === "thinking_start") {
                // 开始思考
                setChatHistory((prev) => {
                  const updated = [...prev];
                  if (updated[placeholderIndex]) {
                    updated[placeholderIndex] = {
                      ...updated[placeholderIndex],
                      isThinking: true,
                      thinkingContent: "",
                      streamStatus: "深度思考中…",
                    };
                  }
                  return updated;
                });
                setStreamStatus("深度思考中…");
              } else if (eventType === "thinking") {
                // 追加思考内容
                finalThinkingContent += data;
                setChatHistory((prev) => {
                  const updated = [...prev];
                  if (updated[placeholderIndex]) {
                    updated[placeholderIndex] = {
                      ...updated[placeholderIndex],
                      thinkingContent: (updated[placeholderIndex].thinkingContent || "") + data,
                    };
                  }
                  return updated;
                });
              } else if (eventType === "thinking_end") {
                // 思考结束
                setChatHistory((prev) => {
                  const updated = [...prev];
                  if (updated[placeholderIndex]) {
                    updated[placeholderIndex] = {
                      ...updated[placeholderIndex],
                      isThinking: false,
                      streamStatus: "正在生成回复…",
                    };
                  }
                  return updated;
                });
                setStreamStatus("正在生成回复…");
              } else if (eventType === "result") {
                const parsed = JSON.parse(data) as { reply: string; operations: Operation[]; thinkingContent?: string };
                finalReply = parsed.reply || "处理完成";
                finalOperations = parsed.operations || [];
                if (parsed.thinkingContent) {
                  finalThinkingContent = parsed.thinkingContent;
                }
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
            eventType = "";
          }
        }
      }

      // 处理最终结果
      const hasOperations = finalOperations.length > 0;

      if (hasOperations) {
        // 存为待审核操作，不自动应用
        let baseMarkdown = optimizedResume || resumeText;
        if (!baseMarkdown.trim()) baseMarkdown = "# 姓名\n";
        const applied = applyOperations(baseMarkdown, finalOperations);

        setPendingOperations(finalOperations);
        setPendingPreviewText(applied);

        // 对话中显示文字回复
        const aiMsg: ChatMessage = {
          role: "assistant",
          content: finalReply,
          thinkingContent: finalThinkingContent || undefined,
          isNewReply: true,
        };
        setChatHistory((prev) => {
          const updated = [...prev];
          updated[placeholderIndex] = aiMsg;
          return updated;
        });
      } else {
        const aiMsg: ChatMessage = {
          role: "assistant",
          content: finalReply || "处理完成",
          thinkingContent: finalThinkingContent || undefined,
          isNewReply: true,
        };
        setChatHistory((prev) => {
          const updated = [...prev];
          updated[placeholderIndex] = aiMsg;
          return updated;
        });
      }

      // 流式传输成功完成，清除超时计时器
      clearTimeout(timeoutId);
      setStreamStatus("");
      return true;
    } catch (err) {
      // 清除超时计时器
      clearTimeout(timeoutId);
      if (err instanceof DOMException && err.name === "AbortError") {
        if (isTimeout) {
          // 超时中断
          setChatHistory((prev) => {
            const updated = [...prev];
            if (updated[placeholderIndex]) {
              updated[placeholderIndex] = {
                role: "assistant",
                content: "⏱️ 请求超时，请重试",
                thinkingContent: updated[placeholderIndex].thinkingContent,
                isError: true,
              };
            }
            return updated;
          });
          lastFailedMessageRef.current = text;
        } else {
          // 手动停止生成
          setChatHistory((prev) => {
            const updated = [...prev];
            if (updated[placeholderIndex] && !updated[placeholderIndex].content) {
              updated[placeholderIndex] = {
                role: "assistant",
                content: "已停止生成",
                thinkingContent: updated[placeholderIndex].thinkingContent,
              };
            }
            return updated;
          });
        }
        setStreamStatus("");
        return false;
      } else {
        const message = err instanceof Error ? err.message : "对话请求失败";
        setError(message);
        const errMsg: ChatMessage = {
          role: "assistant",
          content: `❌ ${message}`,
          isError: true,
        };
        setChatHistory((prev) => {
          const updated = [...prev];
          updated[placeholderIndex] = errMsg;
          return updated;
        });
        lastFailedMessageRef.current = text;
        setStreamStatus("");
        return false;
      }
    } finally {
      setIsChatting(false);
      abortRef.current = null;
    }
  }, [chatHistory, isChatting, optimizedResume, resumeText, jobDescription, activeSessionId]);

  const stopGenerating = useCallback(() => {
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
  }, []);

  // 重试上次失败的消息
  const retryLastMessage = useCallback(async () => {
    if (!lastFailedMessageRef.current) return false;
    const msg = lastFailedMessageRef.current;
    // 移除最后两条消息（用户消息 + 错误回复）
    setChatHistory(prev => {
      const updated = [...prev];
      if (updated.length >= 2) {
        updated.splice(updated.length - 2, 2);
      }
      return updated;
    });
    lastFailedMessageRef.current = null;
    return sendMessage(msg);
  }, [sendMessage]);

  const markReplyShown = useCallback((msgIndex: number) => {
    setChatHistory((prev) => {
      const updated = [...prev];
      if (updated[msgIndex] && updated[msgIndex].isNewReply) {
        updated[msgIndex] = { ...updated[msgIndex], isNewReply: false };
      }
      return updated;
    });
  }, []);

  const acceptDiff = useCallback(() => {
    if (!pendingPreviewText) return;

    setResumeText(pendingPreviewText);
    setOptimizedResume(pendingPreviewText);
    const newVersions = addVersion(pendingPreviewText, jobDescription, "ai_chat");
    setVersions(newVersions);
    setHasUnconfirmedAI(true);

    // 保存到会话
    if (activeSessionId) {
      const updatedSessions = updateSession(activeSessionId, {
        resumeText: pendingPreviewText,
        chatHistory: chatHistory,
        source: "ai",
      });
      setSessions(updatedSessions);
    } else {
      const newSession = createSession(pendingPreviewText, chatHistory, "ai");
      setActiveSessionId(newSession.id);
      setViewMode("edit");
      setSessions(getSessions());
    }

    setPendingOperations(null);
    setPendingPreviewText("");
  }, [pendingPreviewText, jobDescription, activeSessionId, chatHistory]);

  const rejectDiff = useCallback(() => {
    setPendingOperations(null);
    setPendingPreviewText("");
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
        stopGenerating,
        markReplyShown,
        attachFileText,
        sessions,
        activeSessionId,
        viewMode,
        switchToSession,
        startNewConversation,
        deleteSessionCard,
        renameSessionCard,
        backToGrid,
        createSessionFromTemplate,
        pendingOperations,
        pendingPreviewText,
        acceptDiff,
        rejectDiff,
        selectedModel,
        setSelectedModel,
        retryLastMessage,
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
