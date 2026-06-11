# Checklist

- [x] Context optimize 包含 requestId 机制，旧请求结果被丢弃
- [x] FormEditor 的 `handleOptimize` 调用前清除防抖定时器
- [x] AI 重解析 effect 先清除防抖 → skipSyncRef=true → reset → 延迟恢复 skipSyncRef
- [x] 防抖 effect 检查 skipSyncRef，为 true 时跳过 setOptimizedResume
- [x] 外部 optimizedResume 变更（模板选择）正确处理，不产生竞态
- [x] `npx next build` 编译通过
- [x] 移除 `isInternalSyncRef`、`onOptimizedRef` 等旧机制残留
