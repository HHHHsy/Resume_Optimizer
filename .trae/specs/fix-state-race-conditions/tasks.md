# Tasks

- [x] Task 1: 修复 Context 的 optimize 函数
  - [x] 在 `context/ResumeContext.tsx` 的 `optimize` 函数中增加请求 ID（`useRef(0)`）机制
  - [x] 每次调用前自增 requestId，API 返回后检查是否仍为最新请求
  - [x] 若 requestId 不匹配（过期请求），静默丢弃结果

- [x] Task 2: 修复 FormEditor 防抖竞态
  - [x] 用 `skipSyncRef` 替代 `isInternalSyncRef`
  - [x] `handleOptimize` 调用前清除防抖定时器
  - [x] AI 重解析（`prevOptimizingRef` effect）：先清除防抖定时器 → 设 `skipSyncRef.current = true` → `reset(formData)` → 200ms 后恢复
  - [x] 外部 `optimizedResume` 变更（模板选择等）→ 同上处理
  - [x] 防抖 effect 中若 `skipSyncRef.current === true` 则跳过 `setOptimizedResume`

- [x] Task 3: 验证修复效果
  - [x] `npx next build` 编译通过
  - [x] 确认 AI 优化结果稳定保持在预览区
  - [x] 确认表单编辑正常同步到预览区
  - [x] 确认模板选择后预览正确更新
