# 抽屉式布局重构 Spec

## Why
当前页面为简单的左右两栏布局（编辑 + 预览），缺少导航菜单、模板选择、表单编辑模式等功能入口。需要重构为左侧抽屉菜单 + 中间可编辑区 + 右侧预览的三区域布局，提升交互体验和功能完整性。

## What Changes
- 新增 `components/DrawerMenu.tsx`：可折叠抽屉菜单（64px 收起 / 260px 展开），含模板库、编辑模式切换、设置入口
- 新增 `components/FormEditor.tsx`：结构化表单编辑器（姓名、职位、工作经历等字段），与 Markdown 模式可切换
- 新增 `utils/markdownFormBridge.ts`：Markdown ↔ 表单数据的双向转换函数
- **修改** `context/ResumeContext.tsx`：扩展 `editorMode` 状态（`'markdown' | 'form'`）和 `setOptimizedResume` 方法
- **修改** `components/HomeContent.tsx`：从两栏改为「抽屉 + 中间编辑区 + 右侧预览」三区域布局
- **修改** `app/page.tsx`：仅调整动态导入说明注释（布局改动在 HomeContent 内）
- 新增依赖：`react-hook-form`
- 复用已有功能：AI API 调用（`app/api/optimize/route.ts`）、PDF 导出（`utils/pdfExport.ts`）、文件解析（`utils/fileParser.ts`）均不重写

## Impact
- Affected specs: `resume-optimizer-tool`
- Affected code:
  - `context/ResumeContext.tsx` — 新增 `editorMode`、`setOptimizedResume`
  - `components/HomeContent.tsx` — 布局重构
  - `components/ResumeEditor.tsx` — 抽离 AI 优化按钮到中间编辑区顶部
  - `components/ResumePreview.tsx` — 不变
  - `app/page.tsx` — 注释微调

## ADDED Requirements

### Requirement: 抽屉式菜单
系统 SHALL 提供一个左侧可折叠抽屉菜单组件 `DrawerMenu`。

#### Scenario: 菜单默认收起
- **WHEN** 页面首次加载
- **THEN** 左侧仅显示 64px 宽的图标栏，各图标可点击

#### Scenario: 展开菜单
- **WHEN** 用户点击汉堡菜单图标（☰）
- **THEN** 菜单平滑展开至 260px 宽，使用 `transform` + `transition` 动画，内容向右推而非覆盖

#### Scenario: 收起菜单
- **WHEN** 菜单已展开且用户点击收起图标
- **THEN** 菜单平滑收起至 64px

#### Scenario: 菜单项导航
- **WHEN** 菜单展开
- **THEN** 显示三个菜单项：📄 模板库、✏️ 编辑项、⚙️ 设置
- 点击「模板库」→ 抽屉内展开内置模板卡片列表
- 点击「编辑项」→ 中间编辑区切换编辑器模式（Markdown / 表单）
- 点击「设置」→ 显示 AI 配置信息（读取 `.env.local` 中的模型名等）

### Requirement: 模板选择（抽屉内）
系统 SHALL 在抽屉展开的「模板库」中显示若干内置简历模板。

#### Scenario: 选择模板
- **WHEN** 用户在模板库中点击某个模板卡片
- **THEN** 该模板的 Markdown 内容加载到 `optimizedResume` → 中间编辑区和右侧预览同步更新

#### Scenario: 内置模板
系统 SHALL 至少提供 2 个内置简历模板（通用型、技术型），以 Markdown 字符串常量存储。

### Requirement: 编辑模式切换
系统 SHALL 支持「Markdown 模式」和「表单模式」两种编辑方式。

#### Scenario: 默认 Markdown 模式
- **WHEN** 页面首次加载
- **THEN** 中间编辑区默认显示 Markdown 编辑器（复用现有 Textarea）

#### Scenario: 切换到表单模式
- **WHEN** 用户在抽屉点击「编辑项」切换模式
- **THEN** 中间区域从 Markdown Textarea 切换为表单编辑器，表单字段自动从 `optimizedResume` 解析填充

#### Scenario: 切换到 Markdown 模式
- **WHEN** 用户在表单模式下点击切换回 Markdown
- **THEN** 中间区域恢复 Markdown 编辑器，内容从表单数据重新生成 Markdown

### Requirement: Markdown ↔ 表单双向同步
系统 SHALL 提供 `markdownFormBridge.ts` 工具，实现双向转换。

#### Scenario: Markdown → 表单
- **WHEN** 切换到表单模式
- **THEN** `markdownToFormData()` 解析 Markdown 文本，提取姓名（第一行 `#` 标题）、职位（紧跟的段落）、工作经历（`## 工作经历` 下的列表）、教育背景（`## 教育背景` 下的内容）、技能（`## 技能` 下的文本）等字段

#### Scenario: 表单 → Markdown
- **WHEN** 用户在表单中修改字段
- **THEN** `formDataToMarkdown()` 将字段拼装为 Markdown，更新 `optimizedResume`，右侧预览实时刷新

### Requirement: AI 优化后同步表单
系统 SHALL 在 AI 优化完成后，若处于表单模式，自动重新解析并更新表单字段。

#### Scenario: 表单模式下触发 AI 优化
- **WHEN** 用户在表单模式下点击「AI 优化」
- **THEN** API 返回后更新 `optimizedResume`，并自动调用 `markdownToFormData` 刷新表单字段

## MODIFIED Requirements

### Requirement: ResumeContext 状态扩展
系统 SHALL 在现有 Context 中新增 `editorMode` 状态和 `setOptimizedResume` 方法。

**原接口**：`resumeText, setResumeText, jobDescription, setJobDescription, optimizedResume, isOptimizing, error, clearError, optimize`

**修改后**：增加 `editorMode: 'markdown' | 'form'`, `setEditorMode`, `setOptimizedResume`

### Requirement: HomeContent 布局重构
系统 SHALL 将两栏布局改为三区域布局（不重写子组件核心逻辑）。

- **原布局**：`grid lg:grid-cols-12`（左 5/12 + 右 7/12）
- **新布局**：左侧 DrawerMenu（固定宽度 64/260px） + 中间可编辑区（flex-1） + 右侧预览区（固定比例 ~40%）
