# 简历优化与生成工具 Spec

## Why
用户需要一款工具，能够根据目标岗位要求，借助 AI 自动优化现有简历内容，并提供实时预览和 PDF 导出功能，大幅提升简历定制的效率和质量。

## What Changes
- 创建完整的 Next.js 14+ (App Router) 项目框架
- 实现简历文本输入/上传解析区域（支持 .docx/.pdf）
- 实现 AI 优化接口（OpenAI 兼容 API），基于 STAR 法则优化简历
- 实现 Markdown 实时预览组件
- 实现 PDF 导出功能（html2pdf.js）
- 配置 Tailwind CSS + shadcn/ui 样式系统

## Impact
- Affected specs: 无（全新项目）
- Affected code: 整个项目从零搭建

## ADDED Requirements

### Requirement: 简历文本输入与文件上传
系统 SHALL 提供一个文本域供用户粘贴简历内容，并提供上传按钮支持解析 .docx 和 .pdf 文件，将解析结果自动填入文本域。

#### Scenario: 用户粘贴简历文本
- **WHEN** 用户在左侧文本域粘贴简历内容
- **THEN** 文本域内容实时更新，可供后续 AI 优化使用

#### Scenario: 用户上传 .docx 文件
- **WHEN** 用户点击上传按钮并选择 .docx 文件
- **THEN** 系统使用 mammoth.js 解析文件内容并填充到文本域

#### Scenario: 用户上传 .pdf 文件
- **WHEN** 用户点击上传按钮并选择 .pdf 文件
- **THEN** 系统使用 pdf-parse 解析文件内容并填充到文本域

### Requirement: 岗位要求输入
系统 SHALL 提供一个输入框，让用户描述目标岗位要求（如"优化为适合产品经理岗位"）。

#### Scenario: 用户输入岗位要求
- **WHEN** 用户在岗位要求输入框中输入文本
- **THEN** 输入内容被记录，供 Prompt 拼接使用

### Requirement: AI 优化简历
系统 SHALL 通过 API Route 调用 OpenAI 兼容 API，将用户简历文本和岗位要求拼接为 Prompt，返回优化后的简历内容。

#### Scenario: 成功优化简历
- **WHEN** 用户点击"AI 优化"按钮，且简历内容和岗位要求均非空
- **THEN** 系统发送 Prompt 到 AI API，返回优化后的 Markdown 格式简历，并在预览区展示

#### Scenario: AI API 调用失败
- **WHEN** AI API 返回错误（网络问题、API 限额、认证失败等）
- **THEN** 系统显示错误提示信息，按钮恢复可用状态

#### Scenario: 加载状态
- **WHEN** AI 优化请求正在进行中
- **THEN** 按钮显示 loading 状态并禁用，防止重复提交

#### Scenario: 输入为空
- **WHEN** 用户点击"AI 优化"按钮但简历内容或岗位要求为空
- **THEN** 系统提示用户填写必要信息，不发起 API 请求

### Requirement: Prompt 构造规则
系统 SHALL 按照以下规则构造 AI Prompt：
- 角色设定：AI 为专业简历优化专家
- 核心原则：遵循 STAR 法则优化措辞，增加量化成果
- 约束条件：不得捏造虚构经历，仅基于用户提供的原始内容进行优化
- 输出格式：要求 AI 以 Markdown 格式输出优化后的简历

### Requirement: Markdown 实时预览
系统 SHALL 在右侧预览区使用 react-markdown 渲染优化后的简历内容，支持标题、列表、粗体、斜体等 Markdown 语法。

#### Scenario: 显示优化结果
- **WHEN** AI 优化完成并返回结果
- **THEN** 右侧预览区实时渲染 Markdown 格式的优化简历

#### Scenario: 初始状态
- **WHEN** 尚未进行任何优化
- **THEN** 预览区显示占位提示文本

### Requirement: PDF 导出
系统 SHALL 提供"导出 PDF"按钮，使用 html2pdf.js 将预览区内容导出为 PDF 文件并触发下载。

#### Scenario: 导出 PDF 成功
- **WHEN** 用户点击"导出 PDF"按钮且预览区有内容
- **THEN** 系统生成白底黑字、适当内边距的 PDF 文件并自动下载

#### Scenario: 预览区无内容时导出
- **WHEN** 用户点击"导出 PDF"按钮但预览区无内容
- **THEN** 系统提示用户先进行 AI 优化生成预览内容

### Requirement: 环境变量配置
系统 SHALL 通过环境变量 `NEXT_PUBLIC_AI_API_KEY` 配置 API Key，通过 `AI_BASE_URL` 和 `AI_MODEL` 配置 API 地址和模型名称。

#### Scenario: API Key 未配置
- **WHEN** 环境变量 `NEXT_PUBLIC_AI_API_KEY` 未设置
- **THEN** AI 优化请求返回明确错误，提示用户配置 API Key
