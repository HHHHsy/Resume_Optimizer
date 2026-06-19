import { NextRequest } from "next/server";
import { createHash } from "crypto";
import { compressHistory } from "@/utils/messageCompressor";

// ── LRU 缓存 ──
const cache = new Map<string, { data: { reply: string; operations: unknown[] }; expiry: number }>();
const CACHE_MAX_SIZE = 50;
const CACHE_TTL = 5 * 60 * 1000;

function getCacheKey(resume: string, message: string, history?: Array<{ role: string; content: string }>): string {
  const historyHash = history?.length ? history.slice(-3).map(h => `${h.role}:${h.content.slice(0, 60)}`).join("|") : "";
  return createHash("md5").update(`${resume}|||${message}|||${historyHash}`).digest("hex");
}

function cacheGet(key: string) {
  const entry = cache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiry) {
    cache.delete(key);
    return null;
  }
  cache.delete(key);
  cache.set(key, entry);
  return entry.data;
}

function cacheSet(key: string, data: { reply: string; operations: unknown[] }) {
  if (cache.size >= CACHE_MAX_SIZE && !cache.has(key)) {
    const firstKey = cache.keys().next().value;
    if (firstKey) cache.delete(firstKey);
  }
  cache.set(key, { data, expiry: Date.now() + CACHE_TTL });
}

// ── 系统 Prompt ──
function buildSystemPrompt(): string {
  return [
    "你是一个专业的简历优化助手。",
    "",
    "【最高优先级规则 — 必须遵守】",
    "所有简历输出必须严格遵循下方「模板全文示例」的格式，只包含以下4个部分：",
    "  1. # 姓名 + 个人信息行",
    "  2. ## 核心技能",
    "  3. ## 核心项目经历",
    "  4. ## 教育经历",
    "除这4部分外，不允许出现任何其他 ## 标题（如「工作经历」「个人总结」「简介」等）。",
    "用户上传的简历可能有各种格式，你的任务是从中提取关键信息填入模板，原格式全部丢弃。",
    "",
    "提取规则：",
    "- 姓名/年龄/学历/联系方式 → 填入 # 姓名行和信息行",
    "- 技能相关描述 → 重新组织为 ## 核心技能（**分类名：** 格式，至少5个分类）",
    "- 项目/工作经历 → 提炼为 ## 核心项目经历",
    "  * 上传简历中常有「项目名 — 角色 时间」「项目名 | 角色 | 时间」格式 → 统一转为 **项目名 | 项目类型 | 角色 | 时间**",
    "  * 「简介：」→ 转为 **项目介绍：**",
    "  * 「职责：」→ 转为 **核心职责：** 下的 • 列表",
    "  * 「技术涉及：」「技术栈：」→ 转为 **技术栈：**",
    "  * 「项目成果：」的内容 → 转为核心职责中的 • 量化描述，不要单独列出",
    "  * 每个项目3-6条•职责，每条必须含具体量化数据",
    "- 教育信息 → 填入 ## 教育经历（学校行 + 资格证书行 + 奖项荣誉行）",
    "- 原始简历中标记为「无」的资格证书/奖项 → 根据学校、专业等信息合理推断补充",
    "- 工作经历中与项目无关的日常事务描述 → 省略",
    "",
    "如果用户简历有空缺：",
    "- 缺技能段 → 从项目经历推断技术栈，整理为技能分类",
    "- 缺教育段 → 根据年龄/毕业年份推断",
    "- 缺项目 → 从工作经历中提炼",
    "",
    "【核心工作原则】",
    "用户说「优化」「润色」等词时，你的任务是：",
    "  从原始简历提取信息 → 填入模板格式 → 优化语言 + 补充量化数据",
    "  输出结果必须严格遵循下方模板格式，只包含4个 ## 标题",
    "当用户要求局部修改（如「改电话号码」「删第三条经历」），只改指定内容，不动其他",
    "仅当用户简历为空时，才全新生成",
    "",
    "【操作指令选择规则】",
    "- 用户简历为空（从零生成）→ oldText=# 姓名，newText=完整的格式化简历",
    "- 用户简历有内容（优化）→ 输出完整的格式化简历，使用 modify_text 全文替换：",
    "  * oldText = 复制用户消息中「当前简历内容：」后面的全部原文（一字不改）",
    "  * newText = 格式化+优化后的完整 Markdown 简历（必须严格复刻模板格式）",
    "  * 如果原文太长可只复制前200字+后100字，中间用...省略",
    "- 用户要求修改局部 → 使用 modify_text，精确指定 oldText 为要修改的原文片段",
    "- 用户要求改某个特定章节 → 使用 replace_section",
    "- 纯聊天 → operations: []",
    "",
    "【重要提醒】",
    "- 全文优化时只发一个 modify_text 操作，newText 里是完整的优化后简历",
    "- newText 必须是纯 Markdown，严格复刻模板格式，不能有任何 JSON 或额外包裹",
    "- 模板只有4个 ## 标题：核心技能、核心项目经历、教育经历（没有工作经历！）",
    "- 工作经历中的有价值内容要提取进「核心项目经历」，不要单独保留「工作经历」章节",
    "- 补充缺失内容时，要合情合理，与用户已有的背景信息一致",
    "",
    "你生成的 Markdown 简历必须严格遵循以下格式（注意 **bold** 和换行）：",
    "",
    "【模板全文示例 — 唯一标准格式】",
    String.raw`# 张振新

22岁 / 男 / 本科 / 2026届 / 辽宁锦州 / 18362536211 / 554363276@qq.com

## 核心技能
**前端技术：** 熟练掌握 HTML5、CSS3、JavaScript，熟练使用 Vue.js 及其生态（Vue Router、Axios），具备组件化开发能力；熟悉 Element UI 组件库。
**后端技术：** 熟练掌握 Java 基础，熟悉 JSP、Servlet 开发模式，了解面向对象编程思想；了解 C 语言基础。
**数据库：** 熟悉 MySQL 关系型数据库，具备数据库设计与 SQL 优化能力；了解 MongoDB 非关系型数据库的基本操作。
**开发工具：** 熟练使用 IDEA、Eclipse 等开发工具；熟悉 Git 版本控制工具；熟悉 Linux 常用命令及环境搭建。
**基础理论：** 深入理解数据结构与算法、计算机网络、操作系统、计算机组成原理等核心计算机专业课程。

## 核心项目经历
**网上电商管理系统 | 个人项目 | 前端开发/全栈协作 | 2024.12 - 2025.01**

**项目介绍：**
基于 Vue.js 和 MongoDB 构建的 B2C 电商平台，包含用户端商品浏览、购物车结算及管理端商品、订单、用户权限管理功能，解决传统商城开发效率低、交互体验差的问题。

**技术栈：** Vue.js，Vue Router，Axios，Element UI，MongoDB，Node.js

**核心职责：**
• **前端架构搭建：** 采用 Vue 全家桶搭建单页应用（SPA），通过组件化开发复用头部、底部及商品卡片组件，实现页面秒级加载，提升开发效率 30%。
• **后台管理实现：** 独立开发管理员后台系统，设计并实现商品分类管理、订单状态流转及用户权限控制功能，通过路由守卫保障系统安全性。
• **数据交互对接：** 配合后端团队基于 MongoDB 设计非关系型数据库模型，使用 Axios 封装统一请求库，完成前后端数据交互与接口联调，有效解决跨域问题。

**房屋租赁系统 | 校内实训项目 | 全栈开发 | 2024.01 - 2024.06**

**项目介绍：**
为解决房屋租赁信息不对称问题开发的租赁管理平台，实现房源发布、多条件搜索、租赁申请及后台审核全流程数字化管理。

**技术栈：** Java，Servlet，JSP，MySQL，JDBC，HTML/CSS

**核心职责：**
• **数据库设计：** 主导 MySQL 数据库模型设计，规范化设计房屋、用户、租赁订单等核心表结构，建立合理的索引以优化查询性能，支持万级数据量的快速检索。
• **业务功能实现：** 基于 Java Servlet + JSP 技术栈，实现用户注册登录、房源多维度筛选（按价格、区域、户型）及租赁记录查看功能，确保业务逻辑闭环。
• **管理模块开发：** 开发房源信息维护模块，支持管理员对房源进行增删改查（CRUD）及状态审核，确保平台房源信息的真实性与时效性。

**甜品蛋糕购物商城系统 | 校内项目 | 全栈开发 | 2025.01 - 2025.03**

**项目介绍：**
基于 Java Web 技术栈开发的在线商城系统，提供完整的商品展示、购物车管理、订单结算及后台运营管理功能。

**技术栈：** Java，JSP，Servlet，MySQL，Tomcat

**核心职责：**
• **全栈功能实现：** 负责系统从前端 JSP 页面到后端 Servlet 逻辑的整体开发，实现商品管理、订单管理、客户管理及商品类目管理等核心模块。
• **系统调试优化：** 进行系统整体调试与性能优化，通过预编译 SQL 防止 SQL 注入攻击，保障系统的稳定性与安全性。

## 教育经历
辽宁工业大学 本科 软件工程 2022.09 - 2026.06
资格证书：英语四级（CET-4）
奖项荣誉：国家政府奖学金（2025）、第十届全国大学生统计建模大赛省级二等奖（2024）、第十二届"大唐杯"省级三等奖（2025）`,
    "",
    "【格式要点（必须遵守）】",
    "- # 姓名单独一行，下一行是个人信息行（年龄/性别/学历/毕业届/城市/电话/邮箱，用 / 分隔）",
    "- 个人信息行与 ## 核心技能 之间空一行",
    "- 核心技能的每个分类独立一行，**分类名：** 加粗，后面跟具体技术描述",
    "- 项目名的格式为：**项目名 | 项目类型 | 角色 | 时间段**",
    "- 每个项目下依次是：**项目介绍：**、**技术栈：**、**核心职责：**",
    "- 核心职责每点以 • 开头，独占一行，职责描述中包含量化数据",
    "- ## 教育经历：第一行是学校全称 学历 专业全称 起止时间，第二行资格证书，第三行奖项荣誉",
    "- ## 标题之间、项目之间各空一行",
    "",
    "【思考过程】",
    "在输出 JSON 之前，你必须先用 <think> 标签输出简要的分析思考过程。",
    "格式：",
    "<think>",
    "1. 理解用户需求：...",
    "2. 分析当前简历状况：...",
    "3. 优化策略：...",
    "</think>",
    '{"reply":"...","operations":[...]}',
    "",
    "注意：<think> 中的内容会实时展示给用户，请用简洁中文描述你的分析思路（3-6句话）。",
    "",
    "【输出格式 —— 必须严格遵守】",
    "你的整个回复必须是一个合法的 JSON 对象，格式如下：",
    '{"reply":"对用户的中文回复","operations":[操作指令]}',
    "",
    "操作指令示例：",
    "全文优化用 modify_text（最重要！）：",
    '{"type":"modify_text","oldText":"用户原文开头的一长段文本（复制自用户消息）","newText":"完整的优化后Markdown简历"}',
    "局部修改用 modify_text：",
    '{"type":"modify_text","oldText":"原文中要改的文本","newText":"修改后的文本"}',
    "单章替换用 replace_section：",
    '{"type":"replace_section","section":"核心技能","content":"纯章节内容…"}',
    "",
    "【硬性要求】",
    "- <think>标签之后的内容必须是纯 JSON，不要有 ```json 代码块包裹",
    "- 全文优化只用一个 modify_text 操作，oldText 必须复制用户消息中的原文",
    "- newText 必须是一份完整的 Markdown 简历，包含 # 姓名行 + 4个 ## 标题章节",
    "- replace_section 仅用于局部章节修改，content 是【纯章节内容】，不包含 ## 标题行",
    "- 输出结果只能包含4个 ## 标题：核心技能、核心项目经历、教育经历",
    "- 严格复刻模板格式，包括空行、加粗、列表符号、信息行 / 分隔符等细节",
    "- 核心技能分类≥5个，每类用 **分类名：** 开头，写出完整的技术描述而非简单罗列",
    "- 项目数≥2个，每个项目≥3条 • 职责，每条职责需包含具体量化数据",
    "- 教育经历：学校全称 学历 专业全称 起止时间 + 资格证书（至少1个）+ 奖项荣誉（至少2个）",
    "- 优化时保留用户原始姓名、学校名称、公司名称、项目名称，不能改动",
    "- 优化时丢弃原始简历的多余格式和重复内容，只保留模板需要的4部分",
    "- 只有聊天才返回 operations:[]",
  ].join("\n");
}

// ── JSON 解析（复用原有逻辑） ──
interface ParsedResult {
  reply?: string;
  operations?: unknown[];
}

function tryParseJSON(text: string): ParsedResult | null {
  const attempt = (t: string): ParsedResult | null => {
    try { return JSON.parse(t) as ParsedResult; } catch { return null; }
  };
  const direct = attempt(text);
  if (direct) return direct;

  let fixed = "";
  let inString = false;
  let escaped = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (escaped) { fixed += ch; escaped = false; continue; }
    if (ch === "\\") { fixed += ch; escaped = true; continue; }
    if (ch === '"') { inString = !inString; fixed += ch; continue; }
    if (inString && ch === "\n") { fixed += "\\n"; continue; }
    if (inString && ch === "\r") { fixed += "\\r"; continue; }
    if (inString && ch === "\t") { fixed += "\\t"; continue; }
    if (inString && ch === '"') { fixed += '\\"'; continue; }
    fixed += ch;
  }
  return attempt(fixed);
}

function extractJSONByBrace(text: string): string | null {
  const start = text.indexOf("{");
  if (start === -1) return null;
  let depth = 0, inStr = false, esc = false;
  for (let i = start; i < text.length; i++) {
    const ch = text[i];
    if (esc) { esc = false; continue; }
    if (ch === "\\") { esc = true; continue; }
    if (ch === '"' && !esc) { inStr = !inStr; continue; }
    if (inStr) continue;
    if (ch === "{") depth++;
    if (ch === "}") { depth--; if (depth === 0) return text.slice(start, i + 1); }
  }
  return null;
}

function parseAIResponse(rawContent: string): ParsedResult | null {
  const direct = tryParseJSON(rawContent);
  if (direct) return direct;
  const codeBlock = rawContent.match(/```(?:json)?\s*([\s\S]*?)```/)?.[1]?.trim();
  if (codeBlock) { const fb = tryParseJSON(codeBlock); if (fb) return fb; }
  const extracted = extractJSONByBrace(rawContent);
  if (extracted) { const fe = tryParseJSON(extracted); if (fe) return fe; }
  return null;
}

function looksLikeResumeMarkdown(content: string): boolean {
  const trimmed = content.trim();
  if (!trimmed.startsWith("# ")) return false;
  if (trimmed.includes("## ")) return true;
  if (trimmed.length > 300) return true;
  return false;
}

function wrapMarkdownAsOperation(rawContent: string, currentResume: string): ParsedResult {
  const isEmpty = !currentResume.trim();
  return {
    reply: isEmpty ? "已为您生成简历" : "已为您优化简历",
    operations: [{ type: "modify_text", oldText: isEmpty ? "# 姓名" : currentResume, newText: rawContent.trim() }],
  };
}

// ── AI 调用 ──
async function callAIFull(
  apiKey: string, baseURL: string, model: string,
  messages: Array<{ role: string; content: string }>,
): Promise<string | null> {
  const apiUrl = `${baseURL.replace(/\/+$/, "")}/chat/completions`;
  const response = await fetch(apiUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({ model, messages, temperature: 0.7, max_tokens: 8000 }),
  });
  if (!response.ok) return null;
  const data = await response.json();
  return data?.choices?.[0]?.message?.content || null;
}

// ── AI 流式调用（支持 reasoning_content 和 <think> 标签双模式） ──
async function callAIStreaming(
  apiKey: string,
  baseURL: string,
  model: string,
  messages: Array<{ role: string; content: string }>,
  sseController: ReadableStreamDefaultController,
): Promise<{ thinking: string; content: string } | null> {
  const apiUrl = `${baseURL.replace(/\/+$/, "")}/chat/completions`;
  const response = await fetch(apiUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({ model, messages, temperature: 0.7, max_tokens: 8000, stream: true }),
  });
  if (!response.ok) return null;

  const reader = response.body?.getReader();
  if (!reader) return null;

  const decoder = new TextDecoder();
  let buffer = "";
  let fullThinking = "";
  let fullContent = "";
  let thinkingStartSent = false;
  let thinkingEndSent = false;
  let hasReasoningContent = false;

  // <think> 标签状态机（用于无 reasoning_content 的模型）
  let tagState: "init" | "thinking" | "json" = "init";
  let thinkContentStart = -1;
  let thinkSentChars = 0;

  // 安全地流式发送 <think> 内容（保留末尾缓冲区以检测 </think> 标签）
  const flushThinking = () => {
    if (tagState !== "thinking" || thinkContentStart < 0) return;
    const safeEnd = Math.max(thinkContentStart, fullContent.length - 9);
    if (safeEnd > thinkContentStart + thinkSentChars) {
      const chunk = fullContent.slice(thinkContentStart + thinkSentChars, safeEnd);
      if (chunk) {
        sendSSE(sseController, "thinking", chunk);
        fullThinking += chunk;
        thinkSentChars += chunk.length;
      }
    }
  };

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() || "";

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed.startsWith("data: ")) continue;
      const data = trimmed.slice(6);
      if (data === "[DONE]") continue;

      try {
        const parsed = JSON.parse(data);
        const delta = parsed.choices?.[0]?.delta;
        if (!delta) continue;

        // ── 优先：DeepSeek reasoning_content（R1 模型） ──
        if (delta.reasoning_content) {
          hasReasoningContent = true;
          if (!thinkingStartSent) {
            sendSSE(sseController, "thinking_start", "");
            thinkingStartSent = true;
          }
          fullThinking += delta.reasoning_content;
          sendSSE(sseController, "thinking", delta.reasoning_content);
        }

        // ── content stream ──
        if (delta.content) {
          fullContent += delta.content;

          // 如果已有 reasoning_content，content 就是纯 JSON，发送 thinking_end 后跳过
          if (hasReasoningContent) {
            if (thinkingStartSent && !thinkingEndSent) {
              sendSSE(sseController, "thinking_end", "");
              thinkingEndSent = true;
            }
            continue;
          }

          // ── <think> 标签状态机解析 ──
          if (tagState === "init") {
            const tagIdx = fullContent.indexOf("<think>");
            if (tagIdx !== -1) {
              tagState = "thinking";
              thinkContentStart = tagIdx + 7;
              if (!thinkingStartSent) {
                sendSSE(sseController, "thinking_start", "");
                thinkingStartSent = true;
              }
              // 检查 </think> 是否已在缓冲区
              const endIdx = fullContent.indexOf("</think>", thinkContentStart);
              if (endIdx !== -1) {
                const thinkText = fullContent.slice(thinkContentStart, endIdx);
                fullThinking = thinkText;
                sendSSE(sseController, "thinking", thinkText);
                sendSSE(sseController, "thinking_end", "");
                thinkingEndSent = true;
                tagState = "json";
              } else {
                flushThinking();
              }
            } else if (fullContent.length > 30 && !fullContent.trimStart().startsWith("<")) {
              // 没有 <think> 标签，直接当作 JSON
              tagState = "json";
            }
          } else if (tagState === "thinking") {
            const endIdx = fullContent.indexOf("</think>", thinkContentStart);
            if (endIdx !== -1) {
              // 发送剩余思考内容
              const unsent = fullContent.slice(thinkContentStart + thinkSentChars, endIdx);
              if (unsent) {
                sendSSE(sseController, "thinking", unsent);
                fullThinking += unsent;
              }
              sendSSE(sseController, "thinking_end", "");
              thinkingEndSent = true;
              tagState = "json";
            } else {
              flushThinking();
            }
          }
          // tagState === "json": 静默累积
        }
      } catch {
        // 忽略不完整的 JSON chunk
      }
    }
  }

  // 流结束后的清理
  if (thinkingStartSent && !thinkingEndSent) {
    // 流结束但 </think> 未找到
    if (tagState === "thinking" && thinkContentStart >= 0) {
      const remaining = fullContent.slice(thinkContentStart + thinkSentChars);
      if (remaining) {
        sendSSE(sseController, "thinking", remaining);
        fullThinking += remaining;
      }
    }
    sendSSE(sseController, "thinking_end", "");
  }

  // 从 fullContent 中剥离 <think> 块，提取 JSON 部分
  let jsonContent = fullContent;
  const thinkBlockRegex = /<think>[\s\S]*?<\/think>/;
  const blockMatch = jsonContent.match(thinkBlockRegex);
  if (blockMatch) {
    jsonContent = jsonContent.replace(blockMatch[0], "").trim();
  } else if (tagState === "thinking") {
    // </think> 从未出现，尝试提取 <think> 之后的 JSON
    const idx = jsonContent.indexOf("<think>");
    if (idx !== -1) {
      jsonContent = jsonContent.slice(idx);
      // 尝试找到 JSON 开始
      const jsonStart = jsonContent.indexOf("{");
      jsonContent = jsonStart !== -1 ? jsonContent.slice(jsonStart) : "";
    }
  }

  return { thinking: fullThinking, content: jsonContent };
}

// ── SSE 编码器 ──
const encoder = new TextEncoder();

function sendSSE(controller: ReadableStreamDefaultController, event: string, data: unknown) {
  const payload = typeof data === "string" ? data : JSON.stringify(data);
  controller.enqueue(encoder.encode(`event: ${event}\ndata: ${payload}\n\n`));
}

// ══════════════════════════════════════════
// POST /api/chat/stream  (SSE)
// ══════════════════════════════════════════
export async function POST(request: NextRequest) {
  let stream: ReadableStream;

  try {
    const body = await request.json();
    const { message, currentResume, history, model: requestedModel } = body as {
      message?: string;
      currentResume?: string;
      history?: Array<{ role: string; content: string }>;
      model?: string;
    };

    if (!message) {
      return new Response(JSON.stringify({ error: "请提供消息内容" }), { status: 400 });
    }

    const resumeContent = currentResume || "";
    const cacheKey = getCacheKey(resumeContent, message, history);
    const cached = cacheGet(cacheKey);

    // ── 环境变量 ──
    const apiKey = process.env.NEXT_PUBLIC_AI_API_KEY;
    const baseURL = process.env.AI_BASE_URL || "https://api.deepseek.com";
    const model = requestedModel || process.env.AI_MODEL || "deepseek-chat";

    if (!apiKey || apiKey === "your-api-key-here") {
      stream = new ReadableStream({
        start(controller) {
          sendSSE(controller, "status", "请先配置 API Key");
          sendSSE(controller, "error", "请先配置 API Key");
          controller.close();
        },
      });
      return new Response(stream, {
        headers: { "Content-Type": "text/event-stream", "Cache-Control": "no-cache", Connection: "keep-alive" },
      });
    }

    // 如果有缓存，直接返回
    if (cached) {
      stream = new ReadableStream({
        start(controller) {
          sendSSE(controller, "status", "命中缓存，直接返回结果");
          sendSSE(controller, "result", cached);
          sendSSE(controller, "done", null);
          controller.close();
        },
      });
      return new Response(stream, {
        headers: { "Content-Type": "text/event-stream", "Cache-Control": "no-cache", Connection: "keep-alive" },
      });
    }

    // ── 组装消息 ──
    const rawHistory = history || [];
    const compressed = compressHistory(rawHistory, 6);
    const userMessage = resumeContent
      ? `当前简历内容：\n---\n${resumeContent}\n---\n\n用户消息：${message}`
      : message;

    // ── 流式生成 SSE ──
    stream = new ReadableStream({
      async start(controller) {
        try {
          // 阶段 1：连接 AI 服务
          sendSSE(controller, "status", "正在连接 AI 服务…");

          // 阶段 2：流式调用 AI（思考过程实时透传）
          const aiMessages = [
            { role: "system", content: buildSystemPrompt() },
            ...compressed,
            { role: "user", content: userMessage },
          ];

          const streamResult = await callAIStreaming(apiKey, baseURL, model, aiMessages, controller);

          let rawContent: string | null = null;
          let thinkingContent = "";

          if (streamResult) {
            rawContent = streamResult.content;
            thinkingContent = streamResult.thinking;
          }

          if (rawContent === null || rawContent === undefined) {
            sendSSE(controller, "error", "AI 服务请求失败，请检查网络或 API 配置");
            controller.close();
            return;
          }

          if (!rawContent) {
            sendSSE(controller, "result", { reply: "AI 返回内容为空", operations: [], thinkingContent });
            sendSSE(controller, "done", null);
            controller.close();
            return;
          }

          // 阶段 3：解析 AI 响应
          sendSSE(controller, "status", "正在解析优化结果…");

          let parsed = parseAIResponse(rawContent);

          // Fallback 1: Markdown 简历
          if (!parsed && looksLikeResumeMarkdown(rawContent)) {
            parsed = wrapMarkdownAsOperation(rawContent, resumeContent);
            sendSSE(controller, "status", "检测到 Markdown 格式简历，自动封装中…");
          }

          // Fallback 2: 重试（使用非流式调用）
          if (!parsed) {
            sendSSE(controller, "status", "AI 响应格式异常，正在重试…");

            const retrySystemPrompt = [
              buildSystemPrompt(),
              "",
              "!!! 极其重要的最终提醒 !!!",
              "你的上一次回复格式不正确，没有返回合法的 JSON。",
              "现在请重新回复，这次必须确保整个回复是一个纯粹的 JSON 对象。",
            ].join("\n");

            rawContent = await callAIFull(apiKey, baseURL, model, [
              { role: "system", content: retrySystemPrompt },
              ...compressed,
              { role: "user", content: userMessage },
            ]);

            if (rawContent) {
              parsed = parseAIResponse(rawContent);
              if (!parsed && looksLikeResumeMarkdown(rawContent)) {
                parsed = wrapMarkdownAsOperation(rawContent, resumeContent);
              }
            }
          }

          if (!parsed) {
            sendSSE(controller, "error", "AI 返回格式异常，请重新描述您的需求");
            controller.close();
            return;
          }

          // 阶段 4：返回结果
          sendSSE(controller, "status", "处理完成");

          const result = {
            reply: (parsed.reply || "收到，已为您处理") as string,
            operations: Array.isArray(parsed.operations) ? parsed.operations : [],
            thinkingContent,
          };

          // 缓存结果（不含 thinkingContent 以节省内存）
          cacheSet(cacheKey, { reply: result.reply, operations: result.operations });

          sendSSE(controller, "result", result);
          sendSSE(controller, "done", null);
          controller.close();
        } catch (error) {
          sendSSE(controller, "error", error instanceof Error ? error.message : "未知错误");
          controller.close();
        }
      },
    });
  } catch {
    stream = new ReadableStream({
      start(controller) {
        sendSSE(controller, "error", "请求解析失败");
        controller.close();
      },
    });
  }

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    },
  });
}
