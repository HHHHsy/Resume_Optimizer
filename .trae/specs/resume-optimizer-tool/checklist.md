# Checklist

- [x] Next.js 14+ App Router 项目成功创建，TypeScript + Tailwind CSS 配置正确
- [x] 所有依赖（react-markdown, html2pdf.js, mammoth.js, pdfjs-dist, shadcn/ui 工具）正确安装
  - 注：`pdf-parse` 替换为 `pdfjs-dist`（浏览器端可用，原 `pdf-parse` 仅支持 Node.js）
- [x] `.env.local` 文件包含 `NEXT_PUBLIC_AI_API_KEY`、`AI_BASE_URL`、`AI_MODEL` 变量模板
- [x] `app/api/optimize/route.ts` 正确处理 POST 请求并调用 OpenAI 兼容 API
- [x] Prompt 构造包含角色设定、STAR 法则、约束条件、Markdown 输出要求
- [x] API 错误处理覆盖：网络失败、API 限额、认证失败、API Key 未配置
- [x] `utils/fileParser.ts` 正确解析 .docx 和 .pdf 文件
- [x] `utils/pdfExport.ts` 正确配置 html2pdf.js 并触发下载
- [x] ResumeEditor 组件包含文本域、岗位要求输入框、文件上传按钮、AI 优化按钮
- [x] AI 优化按钮在 loading 时禁用，空输入时提示用户
- [x] ResumePreview 组件使用 react-markdown 渲染内容，空状态有占位提示
- [x] 导出 PDF 按钮在预览无内容时给出提示
- [x] 主页面 `app/page.tsx` 左右分栏布局正常
- [x] Context API 正确管理全局状态
- [x] 响应式布局：桌面端左右并排，移动端上下堆叠
- [x] 所有注释清晰，解释 Prompt 构造逻辑和 PDF 导出配置
