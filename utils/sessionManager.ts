// ── 会话管理（多简历工作区） ──

export interface Session {
  id: string;
  title: string;
  resumeText: string;
  chatHistory: unknown[];
  createdAt: number;
  updatedAt: number;
  source: "manual" | "ai" | "upload";
}

const LS_SESSIONS = "ro_sessions";
const MAX_SESSIONS = 20;

let _nextId = 0;
function generateId(): string {
  return `s_${Date.now()}_${++_nextId}`;
}

export function extractTitle(resumeText: string): string {
  const firstLine = resumeText.trim().split("\n")[0] || "";
  const title = firstLine.replace(/^#+\s*/, "").trim();
  return title || "未命名简历";
}

export function extractSnippet(resumeText: string, maxLines = 4): string {
  const lines = resumeText.trim().split("\n").filter(Boolean);
  return lines.slice(0, maxLines).join("\n");
}

function loadSessions(): Session[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(LS_SESSIONS);
    return raw ? (JSON.parse(raw) as Session[]) : [];
  } catch {
    return [];
  }
}

function saveSessions(sessions: Session[]): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(LS_SESSIONS, JSON.stringify(sessions));
  } catch { /* quota exceeded */ }
}

/** 获取所有会话（最新在前） */
export function getSessions(): Session[] {
  return loadSessions();
}

/** 获取指定会话 */
export function getSession(id: string): Session | null {
  return loadSessions().find((s) => s.id === id) || null;
}

/** 创建新会话 */
export function createSession(
  resumeText: string,
  chatHistory: unknown[],
  source: Session["source"] = "manual",
): Session {
  const session: Session = {
    id: generateId(),
    title: extractTitle(resumeText),
    resumeText,
    chatHistory,
    createdAt: Date.now(),
    updatedAt: Date.now(),
    source,
  };
  const sessions = loadSessions();
  sessions.unshift(session);
  if (sessions.length > MAX_SESSIONS) sessions.length = MAX_SESSIONS;
  saveSessions(sessions);
  return session;
}

/** 更新已有会话 */
export function updateSession(
  id: string,
  updates: Partial<Pick<Session, "resumeText" | "chatHistory" | "source">>,
): Session[] {
  const sessions = loadSessions();
  const idx = sessions.findIndex((s) => s.id === id);
  if (idx === -1) return sessions;
  const current = sessions[idx];
  sessions[idx] = {
    ...current,
    ...updates,
    updatedAt: Date.now(),
    title: updates.resumeText ? extractTitle(updates.resumeText) : current.title,
  };
  saveSessions(sessions);
  return sessions;
}

/** 重命名会话 */
export function renameSession(id: string, newTitle: string): Session[] {
  const sessions = loadSessions();
  const idx = sessions.findIndex((s) => s.id === id);
  if (idx === -1) return sessions;
  sessions[idx] = { ...sessions[idx], title: newTitle, updatedAt: Date.now() };
  saveSessions(sessions);
  return sessions;
}

/** 删除会话 */
export function deleteSessionById(id: string): Session[] {
  const sessions = loadSessions().filter((s) => s.id !== id);
  saveSessions(sessions);
  return sessions;
}

/** 从旧版 localStorage 数据迁移为 Session */
export function migrateFromLegacy(): Session | null {
  if (typeof window === "undefined") return null;
  const existing = getSessions();
  if (existing.length > 0) return null; // 已有会话，不迁移

  const oldResume = localStorage.getItem("ro_resume");
  const oldChat = localStorage.getItem("ro_chat");
  if (!oldResume && !oldChat) return null;

  let resumeText = "";
  let chatHistory: unknown[] = [];
  try { resumeText = oldResume ? JSON.parse(oldResume) : ""; } catch { resumeText = ""; }
  try { chatHistory = oldChat ? JSON.parse(oldChat) : []; } catch { chatHistory = []; }

  if (!resumeText && chatHistory.length === 0) return null;

  const session = createSession(resumeText, chatHistory, "manual");
  return session;
}
