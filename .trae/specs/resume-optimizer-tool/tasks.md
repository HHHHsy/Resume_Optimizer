# Tasks

- [x] Task 1: 初始化 Next.js 项目并配置基础依赖
  - [x] 创建 Next.js 14+ App Router 项目（TypeScript + Tailwind CSS）
  - [x] 安装核心依赖：react-markdown, html2pdf.js, mammoth.js, pdfjs-dist, shadcn/ui 工具
  - [x] 创建配置文件：tailwind.config.ts, postcss.config.mjs, next.config.mjs, tsconfig.json
  - [x] 创建 `.env.local` 文件，配置 `NEXT_PUBLIC_AI_API_KEY`、`AI_BASE_URL`、`AI_MODEL` 环境变量模板

- [x] Task 2: 实现 AI 优化 API Route
  - [x] 创建 `app/api/optimize/route.ts`，处理 POST 请求
  - [x] 实现 Prompt 构造函数（角色设定 + STAR 法则 + 约束条件 + Markdown 输出）
  - [x] 实现 OpenAI 兼容 API 调用（fetch）
  - [x] 实现错误处理（网络失败、API 限额、认证失败、API Key 未配置）
  - [x] 返回优化后的 Markdown 简历文本

- [x] Task 3: 实现文件解析工具
  - [x] 创建 `utils/fileParser.ts`
  - [x] 实现 `.docx` 文件解析（mammoth.js）
  - [x] 实现 `.pdf` 文件解析（pdfjs-dist，浏览器兼容）
  - [x] 处理解析失败的异常情况

- [x] Task 4: 实现 PDF 导出工具
  - [x] 创建 `utils/pdfExport.ts`
  - [x] 封装 html2pdf.js 配置（白底黑字、适当内边距、A4 尺寸）
  - [x] 实现导出并触发浏览器下载

- [x] Task 5: 实现简历编辑组件 (ResumeEditor)
  - [x] 创建 `components/ResumeEditor.tsx`
  - [x] 实现简历文本域（Textarea）
  - [x] 实现岗位要求输入框
  - [x] 实现文件上传按钮（.docx/.pdf），调用文件解析工具
  - [x] 实现"AI 优化"按钮，包含 loading 状态和错误提示
  - [x] 表单验证（空值检查）

- [x] Task 6: 实现简历预览组件 (ResumePreview)
  - [x] 创建 `components/ResumePreview.tsx`
  - [x] 使用 react-markdown 渲染 Markdown 内容
  - [x] 实现空状态占位提示
  - [x] 实现"导出 PDF"按钮，调用 PDF 导出工具

- [x] Task 7: 实现主页面布局
  - [x] 编写 `app/page.tsx` + `components/HomeContent.tsx`，左右分栏布局（左编辑器 + 右预览）
  - [x] 使用 Context API 管理全局状态（简历文本、岗位要求、优化结果、加载状态）
  - [x] 集成 ResumeEditor 和 ResumePreview 组件
  - [x] 添加页面标题和说明文字

- [x] Task 8: 完善 Tailwind 样式和响应式布局
  - [x] 确保左右分栏在桌面端并排显示，移动端上下堆叠
  - [x] 添加合适的间距、颜色和字体样式
  - [x] 处理 loading 状态的视觉效果
