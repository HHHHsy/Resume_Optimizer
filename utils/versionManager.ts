// ── 简历版本管理（localStorage 持久化）──

export interface ResumeVersion {
  id: string;
  label: string;
  content: string;
  jobDescription: string;
  createdAt: number;
  source: "ai_optimize" | "ai_chat" | "manual" | "upload" | "template";
}

const LS_VERSIONS = "ro_versions";
const MAX_VERSIONS = 30;

function loadVersions(): ResumeVersion[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(LS_VERSIONS);
    return raw ? (JSON.parse(raw) as ResumeVersion[]) : [];
  } catch {
    return [];
  }
}

function saveVersions(versions: ResumeVersion[]) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(LS_VERSIONS, JSON.stringify(versions));
  } catch { /* quota exceeded */ }
}

let _nextId = 0;
function genId(): string {
  return `v_${Date.now()}_${++_nextId}`;
}

function formatLabel(source: ResumeVersion["source"]): string {
  const now = new Date();
  const time = `${now.getHours().toString().padStart(2, "0")}:${now.getMinutes().toString().padStart(2, "0")}`;
  const date = `${now.getFullYear()}-${(now.getMonth() + 1).toString().padStart(2, "0")}-${now.getDate().toString().padStart(2, "0")}`;
  const map: Record<ResumeVersion["source"], string> = {
    ai_optimize: `AI 优化`,
    ai_chat: `AI 对话`,
    manual: `手动编辑`,
    upload: `文件上传`,
    template: `模板导入`,
  };
  return `${map[source]} · ${date} ${time}`;
}

/** 获取所有版本（最新在前） */
export function getVersions(): ResumeVersion[] {
  return loadVersions();
}

/** 新增一个版本，返回更新后的列表 */
export function addVersion(
  content: string,
  jobDescription: string,
  source: ResumeVersion["source"],
): ResumeVersion[] {
  const versions = loadVersions();
  const version: ResumeVersion = {
    id: genId(),
    label: formatLabel(source),
    content,
    jobDescription,
    createdAt: Date.now(),
    source,
  };
  versions.unshift(version);
  // 超过上限则移除最旧版本
  if (versions.length > MAX_VERSIONS) {
    versions.length = MAX_VERSIONS;
  }
  saveVersions(versions);
  return versions;
}

/** 删除指定版本 */
export function deleteVersion(id: string): ResumeVersion[] {
  const versions = loadVersions().filter((v) => v.id !== id);
  saveVersions(versions);
  return versions;
}

/** 清空所有版本 */
export function clearVersions() {
  if (typeof window !== "undefined") {
    localStorage.removeItem(LS_VERSIONS);
  }
}
