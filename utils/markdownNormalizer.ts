/**
 * 预览前标准化 Markdown 文本，确保 react-markdown 正确渲染
 * - 将 • 转换为标准 Markdown 列表标记 -
 * - 保留原有换行结构，配合 remark-breaks 插件渲染单换行为 <br>
 */
export function normalizeMarkdown(md: string): string {
  return md
    // 将行首的 • 转换为标准 Markdown 无序列表标记 -
    .replace(/^•[ \t]*/gm, '- ');
}
