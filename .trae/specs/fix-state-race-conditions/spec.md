# 状态竞态问题修复 Spec

## Why
表单模式（FormEditor）中存在两个严重的状态竞态问题：
1. AI 优化结果被防抖回写覆盖，导致"闪一下就消失"
2. `reset()` 触发 `watch()` 中间状态，产生不完整的 Markdown 覆盖 AI 结果

根因：`react-hook-form` 的 `reset()` 可能分步更新字段，`watch()` 在复位过程中读到中间态，进而触发 300ms 防抖以不完整数据覆写 `optimizedResume`。

## What Changes
- **修改** `components/FormEditor.tsx`：用 `skipSyncRef` 替代 `isInternalSyncRef`，在 AI 重解析 / 外部变更重解析前先清除防抖定时器、设置跳过标记
- **修改** `context/ResumeContext.tsx`：`optimize` 增加请求 ID 机制，丢弃过期异步响应
- **删除** `isInternalSyncRef` 的无效防护机制（无法真正阻止竞态）

## Impact
- Affected specs: `drawer-layout-refactor`
- Affected code: `components/FormEditor.tsx`, `context/ResumeContext.tsx`

## ADDED Requirements

### Requirement: AI 优化结果不被旧防抖覆盖
系统 SHALL 确保 AI 优化完成后，FormEditor 的防抖回写不会覆盖新的 `optimizedResume`。

#### Scenario: AI 优化覆盖保护
- **WHEN** FormEditor 触发 AI 优化（调用 `optimize()`）
- **THEN** 清除所有待处理的防抖定时器
- **WHEN** AI 返回结果并重解析表单字段（`reset()`）
- **THEN** 跳过后续防抖触发的 `setOptimizedResume` 调用（`skipSyncRef`）

#### Scenario: 正常表单编辑同步
- **WHEN** 用户正常编辑表单字段（非 AI 触发）
- **THEN** 300ms 防抖后正常同步 `optimizedResume`

### Requirement: 请求 ID 竞态保护
系统 SHALL 使用请求 ID 机制丢弃过期的异步 AI 响应。

#### Scenario: 快速连续点击 AI 优化
- **WHEN** 用户快速点击两次「AI 优化」按钮
- **THEN** 第二次请求完成后丢弃第一次请求的结果，仅保留最新结果

## MODIFIED Requirements

### Requirement: FormEditor 状态同步逻辑
**原逻辑**：`isInternalSyncRef` 标记 + `useEffect([optimizedResume])` 重解析 + 300ms 防抖回写

**新逻辑**：
- `skipSyncRef`：AI 重解析 / 外部变更重解析时设为 true，阻止防抖回写
- 所有重解析入口（AI 完成、外部 optimizedResume 变更、初始挂载）先清除防抖定时器
- `optimizedResume` 变更的 useEffect 仅处理「外部变更」（模板选择等），表单自身调用 `setOptimizedResume` 时不进入重解析
