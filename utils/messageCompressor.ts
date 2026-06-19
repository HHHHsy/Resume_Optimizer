/**
 * 对话历史压缩工具
 * 发送给 AI API 时，只保留最近 N 条消息，更早的压缩为摘要以减少 token 消耗。
 */

/** 单条消息 */
interface Message {
  role: string;
  content: string;
}

/**
 * 压缩对话历史
 * @param history  完整的对话历史数组
 * @param keepLast 保留最近多少条消息（默认 6）
 * @returns 压缩后的消息数组（摘要 + 最新消息）
 */
export function compressHistory(
  history: Message[],
  keepLast: number = 6
): Message[] {
  if (history.length <= keepLast) {
    return history;
  }

  // 分为「早期消息」和「最近消息」
  const older = history.slice(0, history.length - keepLast);
  const recent = history.slice(history.length - keepLast);

  // 将早期消息压缩为一条摘要（使用 user 角色避免多 system 消息冲突）
  const summaryParts = older
    .filter((msg) => msg.role === "user" || msg.role === "assistant")
    .map((msg) => {
      const role = msg.role === "user" ? "用户" : "助手";
      const preview =
        msg.content.length > 80
          ? msg.content.slice(0, 80) + "…"
          : msg.content;
      return `[${role}]: ${preview}`;
    });

  // 限制摘要总长度，最多保留10条
  const trimmedParts = summaryParts.slice(-10);

  const compressed: Message = {
    role: "user",
    content: `[以下是之前对话的摘要，请结合上下文理解后续消息]\n${trimmedParts.join("\n")}`,
  };

  return [compressed, ...recent];
}
