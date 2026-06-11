# Tasks

- [x] Task 1: 扩展 Context 状态与安装依赖
  - [x] 在 `context/ResumeContext.tsx` 中新增 `editorMode` 状态（`'markdown' | 'form'`）、`setEditorMode`、`setOptimizedResume` 方法
  - [x] AI 优化完成后若为表单模式，通过 `onOptimizedRef` 回调通知 FormEditor 重新解析
  - [x] 安装 `react-hook-form` 依赖
  - [x] `optimize` 支持可选参数覆盖 `resume` / `jobDescription`

- [x] Task 2: 实现 Markdown ↔ 表单双向转换工具
  - [x] 创建 `utils/markdownFormBridge.ts`
  - [x] 实现 `markdownToFormData(md: string): ResumeFormData` — 解析 Markdown 为结构化字段
  - [x] 实现 `formDataToMarkdown(data: ResumeFormData): string` — 将结构化字段拼装为 Markdown
  - [x] 定义 `ResumeFormData` 接口：`name`, `title`, `experience`, `education`, `skills`, `certifications`

- [x] Task 3: 实现抽屉菜单组件 (DrawerMenu)
  - [x] 创建 `components/DrawerMenu.tsx`
  - [x] 实现收起状态（64px 图标栏）和展开状态（260px 完整菜单），使用 Tailwind `transition-all duration-300` + `will-change-transform` 动画
  - [x] 菜单项：模板库、编辑项、设置
  - [x] 模板库子面板：显示 2 个内置模板卡片（通用型、技术型），点击后调用 `setOptimizedResume`
  - [x] 编辑项：点击切换 `editorMode`（Markdown ↔ 表单），显示当前模式状态
  - [x] 设置：显示当前 AI 模型名称

- [x] Task 4: 实现表单编辑器组件 (FormEditor)
  - [x] 创建 `components/FormEditor.tsx`
  - [x] 使用 `react-hook-form` 管理表单，字段：姓名、职位、工作经历、教育背景、技能标签、证书/语言
  - [x] 初始化时从 `optimizedResume` 解析填充（调用 `markdownToFormData`）
  - [x] 表单字段变更时实时调用 `formDataToMarkdown` → `setOptimizedResume`（防抖 300ms）
  - [x] 顶部放置「AI 优化」按钮 + 岗位要求输入框
  - [x] 模式切换按钮：可切回「Markdown」

- [x] Task 5: 改造现有组件适配新布局
  - [x] 修改 `components/ResumeEditor.tsx`：移除 AI 优化按钮和岗位要求输入，保留文本域和文件上传
  - [x] 修改 `components/HomeContent.tsx`：重构为「抽屉 + 中间 + 右侧」三区域布局
    - 左侧：`<DrawerMenu />`
    - 中间：根据 `editorMode` 切换 `<ResumeEditor />` / `<FormEditor />`
    - 右侧：`<ResumePreview />`（不变）
  - [x] 移除页面顶部标题 header
  - [x] 确保中间区域和右侧区域各有独立滚动
