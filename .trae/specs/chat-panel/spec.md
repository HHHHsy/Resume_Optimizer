# 对话式 AI 简历助手 Spec

## Why
当前用户只能通过「AI 优化」按钮一次性得到优化结果，无法与 AI 进行多轮对话来精修简历。新增对话式交互面板，让用户可以像使用 Cursor/V0 一样，通过自然语言指令让 AI 对简历进行局部修改，修改结果实时反映在预览区。

## What Changes
- 新增 `components/ChatPanel.tsx`：右侧对话框面板（对话历史 + 输入框）
- 新增 `app/api/chat/route.ts`：对话 API 接口，返回结构化操作指令 + AI 回复
- 新增 `utils/resumeOperations.ts`：执行结构化操作的工具函数（applyOperations）
- **修改** `components/HomeContent.tsx`：三区域布局（抽屉 + 预览 + 对话框），中间展示 ResumePreview
- **修改** `context/ResumeContext.tsx`：新增 `chatHistory`、`isChatting` 状态
- 复用已有：PDF 导出、文件解析、抽屉菜单不变

## Impact
- Affected specs: `drawer-layout-refactor`, `resume-optimizer-tool`
- Affected code:
  - `components/HomeContent.tsx` — 布局重构为三栏
  - `components/ChatPanel.tsx` — 新增
  - `app/api/chat/route.ts` — 新增
  - `utils/resumeOperations.ts` — 新增
  - `context/ResumeContext.tsx` — 新增对话状态

## ADDED Requirements

### Requirement: 对话框面板
系统 SHALL 在右侧新增一个 320px 宽的对话框面板 `ChatPanel`。

#### Scenario: 显示对话历史
- **WHEN** 用户与 AI 对话
- **THEN** 面板按时间顺序显示用户消息（右侧气泡）和 AI 回复（左侧气泡）

#### Scenario: 发送消息
- **WHEN** 用户在输入框输入文字并点击发送 / 按 Enter
- **THEN** 消息发送至 `/api/chat`，输入框清空，显示「AI 正在思考…」加载状态

#### Scenario: Shift+Enter 换行
- **WHEN** 用户按 Shift+Enter
- **THEN** 输入框内换行，不发送消息

#### Scenario: 空消息防止
- **WHEN** 输入框为空时点击发送
- **THEN** 不发送请求

### Requirement: AI 对话接口
系统 SHALL 新增 `/api/chat` POST 接口，接收对话消息并返回结构化操作。

#### Scenario: 正常对话
- **WHEN** POST 请求包含 `{ message, currentResume, history }`
- **THEN** AI 返回 JSON：`{ reply: string, operations: Operation[] }`
- `reply` 是 AI 的自然语言回复
- `operations` 是结构化操作数组

#### Scenario: 操作类型定义
系统 SHALL 支持以下操作类型：
- `replace_section`：替换指定章节内容（如 `## 工作经历`）
- `add_section`：在末尾新增章节
- `modify_text`：对指定文本进行局部替换

### Requirement: 结构化操作执行
系统 SHALL 将 AI 返回的 `operations` 应用到 `optimizedResume` 中。

#### Scenario: replace_section
- **WHEN** operation type 为 `replace_section`，指定 `section: "work_experience"`
- **THEN** 在 Markdown 中定位 `## 工作经历` 章节，替换其内容

#### Scenario: add_section
- **WHEN** operation type 为 `add_section`，指定 `title: "证书"`, `content: "..."`
- **THEN** 在 Markdown 末尾追加 `\n\n## 证书\n...`

#### Scenario: modify_text
- **WHEN** operation type 为 `modify_text`，指定 `oldText` 和 `newText`
- **THEN** 使用精确字符串替换

### Requirement: 对话后实时预览
系统 SHALL 在 AI 返回并执行操作后，自动更新预览区。

#### Scenario: 操作执行后预览刷新
- **WHEN** `applyOperations()` 执行完成并更新 `optimizedResume`
- **THEN** 右侧预览区和中间预览区同步刷新

### Requirement: 三区域布局
系统 SHALL 将布局调整为三个区域。

- **原布局**：抽屉 + 中间编辑区 + 右侧预览
- **新布局**：抽屉（64/260px） + 中间预览区（自适应） + 右侧对话框（320px）
- 编辑器（Markdown/FormEditor）可通过抽屉菜单或顶部标签切换显示/隐藏

## MODIFIED Requirements

### Requirement: HomeContent 布局
**原逻辑**：三栏（DrawerMenu + EditorArea + ResumePreview）

**新逻辑**：三栏（DrawerMenu + 主内容区 + ChatPanel），主内容区可切换显示编辑器或预览

- 抽屉展开时左移预览区，不覆盖
- 右侧 ChatPanel 固定 320px
- 各区域独立滚动
