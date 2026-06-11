# Checklist

- [x] `utils/resumeOperations.ts` 存在，支持 replace_section / add_section / modify_text 三种操作
- [x] `app/api/chat/route.ts` 正确处理 POST 请求，返回结构化 `{ reply, operations }`
- [x] Chat API 错误处理覆盖：API Key 未配置、网络失败、无效 JSON 返回
- [x] `context/ResumeContext.tsx` 新增 `chatHistory`、`isChatting`、`sendMessage`
- [x] `sendMessage` 流程：追加用户消息 → API 调用 → 执行 operations → 更新 optimizedResume → 追加 AI 回复
- [x] `components/ChatPanel.tsx` 对话气泡正确渲染（用户蓝右 / AI 灰左）
- [x] 输入框 Enter 发送、Shift+Enter 换行、空消息禁发送
- [x] 发送时显示「AI 正在思考…」加载状态
- [x] `components/HomeContent.tsx` 三区域布局（抽屉 + 主内容 + ChatPanel）
- [x] 中间区域默认显示 ResumePreview，可切换至编辑器
- [x] 各区域独立滚动，无水平溢出
- [x] `npx next build` 编译通过
- [x] 已有功能（PDF 导出、文件解析、抽屉菜单）不受影响
