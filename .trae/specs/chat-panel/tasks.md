# Tasks

- [x] Task 1: 实现简历操作执行工具
  - [x] 创建 `utils/resumeOperations.ts`
  - [x] 定义 `Operation` 类型：`replace_section | add_section | modify_text`
  - [x] 实现 `applyOperations(markdown: string, operations: Operation[]): string`
  - [x] `replace_section`：匹配 `## 章节名`，替换其下内容至下一个 `##`
  - [x] `add_section`：在末尾追加 `\n\n## title\ncontent`
  - [x] `modify_text`：精确字符串替换
  - [x] 添加中文注释

- [x] Task 2: 实现 AI 对话 API 接口
  - [x] 创建 `app/api/chat/route.ts`
  - [x] 接收 POST：`{ message, currentResume, history: Array<{role, content}> }`
  - [x] 构造 System Prompt：角色为简历助手，必须返回 JSON 格式 `{ reply, operations }`
  - [x] 调用 OpenAI 兼容 API（复用 `NEXT_PUBLIC_AI_API_KEY` 等环境变量）
  - [x] 错误处理：API Key 未配置、网络失败、AI 返回无效 JSON
  - [x] 返回 `{ reply, operations }` JSON

- [x] Task 3: 扩展 Context 状态
  - [x] 在 `context/ResumeContext.tsx` 新增 `chatHistory`、`isChatting` 状态
  - [x] 新增 `sendMessage(text: string): Promise<void>` 方法
  - [x] `sendMessage` 流程：追加用户消息 → 调用 `/api/chat` → 执行 operations → 追加 AI 回复
  - [x] operations 执行后自动更新 `optimizedResume`

- [x] Task 4: 实现对话框组件 (ChatPanel)
  - [x] 创建 `components/ChatPanel.tsx`
  - [x] 对话历史展示（用户右侧气泡蓝色，AI 左侧气泡灰色）
  - [x] 底部输入框 + 发送按钮（Enter 发送，Shift+Enter 换行）
  - [x] 加载状态：「AI 正在思考…」带动画
  - [x] 自动滚动到最新消息
  - [x] 空消息时发送按钮禁用

- [x] Task 5: 调整主布局为三区域
  - [x] 修改 `components/HomeContent.tsx`
  - [x] 布局：DrawerMenu（64/260px） + 中间内容区（flex-1）+ ChatPanel（320px）
  - [x] 中间内容区：默认显示 ResumePreview，可通过标签切换显示 ResumeEditor/FormEditor
  - [x] 各区域独立滚动
  - [x] `npx next build` 编译通过
