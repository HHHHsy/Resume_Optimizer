import { NextRequest, NextResponse } from "next/server";
import { createHash } from "crypto";
import { compressHistory } from "@/utils/messageCompressor";

// ── LRU 缓存 ──
const cache = new Map<string, { data: { reply: string; operations: unknown[] }; expiry: number }>();
const CACHE_MAX_SIZE = 50;
const CACHE_TTL = 5 * 60 * 1000; // 5 分钟

function getCacheKey(resume: string, message: string): string {
  const hash = createHash("md5").update(`${resume}|||${message}`).digest("hex");
  return hash;
}

function cacheGet(key: string) {
  const entry = cache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiry) {
    cache.delete(key);
    return null;
  }
  // LRU: 移到末尾
  cache.delete(key);
  cache.set(key, entry);
  return entry.data;
}

function cacheSet(key: string, data: { reply: string; operations: unknown[] }) {
  // 淘汰最旧条目
  if (cache.size >= CACHE_MAX_SIZE) {
    const firstKey = cache.keys().next().value;
    if (firstKey) cache.delete(firstKey);
  }
  cache.set(key, { data, expiry: Date.now() + CACHE_TTL });
}

/**
 * POST /api/chat
 * 对话式简历编辑接口 —— 通过自然语言对话让 AI 修改简历
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { message, currentResume, history } = body as {
      message?: string;
      currentResume?: string;
      history?: Array<{ role: string; content: string }>;
    };

    if (!message) {
      return NextResponse.json({ error: "请提供消息内容" }, { status: 400 });
    }

    // ── 检查缓存 ──
    const resumeContent = currentResume || "";
    const cacheKey = getCacheKey(resumeContent, message);
    const cached = cacheGet(cacheKey);
    if (cached) {
      return NextResponse.json(cached);
    }

    // ── 环境变量 ──
    const apiKey = process.env.NEXT_PUBLIC_AI_API_KEY;
    const baseURL = process.env.AI_BASE_URL || "https://api.deepseek.com";
    const model = process.env.AI_MODEL || "deepseek-chat";

    if (!apiKey || apiKey === "your-api-key-here") {
      return NextResponse.json({ error: "请先配置 API Key" }, { status: 500 });
    }

    // ── System Prompt ──
    const systemPrompt = [
      "你是一个专业的简历优化助手。你生成的 Markdown 简历必须严格遵循以下格式（注意 **bold** 和换行）：",
      "",
      "【模板全文示例】",
      String.raw`# 张明
24岁 / 男 / 本科 / 2025届 / 杭州 / 138xxxx1234 / zhang@qq.com

## 核心技能
**后端框架：** Spring Boot、Spring Cloud Alibaba、MyBatis-Plus
**中间件技术：** Redis、RabbitMQ、Elasticsearch、Nacos
**数据库相关：** MySQL（索引优化、SQL调优）、MongoDB
**开发工具与平台：** IntelliJ IDEA、Maven、Git、Jenkins、Docker
**基础理论：** 数据结构与算法、设计模式、JVM内存模型与调优、多线程与并发

## 核心项目经历
**项目一：智慧零售订单中台 | 企业级微服务 | 核心开发 | 2023.03 - 至今**
**项目介绍：** 为零售企业构建统一订单中台，整合多渠道订单。
**技术栈：** Spring Cloud Alibaba、Nacos、Redis、RabbitMQ、MySQL、MyBatis-Plus
**核心职责：**
• 负责订单履约模块设计开发，引入策略模式处理多渠道路由，支撑日均50万+订单。
• 基于RabbitMQ实现状态异步推送，同步延迟从秒级降至200ms内。
• 对核心查询接口SQL优化+Redis缓存，平均响应从1.2s降至150ms，QPS提升至2000+。
• 参与容器化部署，编写Dockerfile及K8s部署脚本，保障双11零宕机。

**项目二：企业级智能客服系统 | 内部自研 | Java开发 | 2022.07 - 2023.02**
**项目介绍：** 开发智能工单系统，集成知识库与数据看板。
**技术栈：** Spring Boot、MyBatis-Plus、MySQL、Redis、Elasticsearch、WebSocket
**核心职责：**
• 负责工单生命周期管理模块，实现状态机驱动流程，效率提升40%。
• 基于Elasticsearch构建知识库搜索引擎，检索命中率从65%提升至92%。
• 使用WebSocket实现实时聊天，心跳机制保障10万+长连接稳定。
• 编写JUnit测试覆盖率达85%，参与Code Review推进规范落地。

## 教育经历
信息工程大学 本科 计算机科学与技术 2018.09 - 2022.06
资格证书：中级软件设计师
奖项荣誉：校级优秀毕业生、全国大学生创新创业大赛二等奖`,
      "",
      "【格式要点（必须遵守）】",
      "- 核心技能的每个分类独立一行，**分类名加粗**，格式为：**分类名：** 技术列表",
      "- 项目名加粗，格式：**项目名 | 类型 | 角色 | 时间**",
      "- 项目子标题加粗：**项目介绍：** / **技术栈：** / **核心职责：**",
      "- 核心职责每点以 • 开头，独占一行，末尾含量化数据",
      "- 教育经历：学校行 + 资格证书行 + 奖项荣誉行",
      "",
      "【JSON 返回格式】",
      '{"reply":"对用户的中文回复","operations":[操作指令]}',
      "",
      "【操作指令】",
      '{"type":"modify_text","oldText":"# 姓名","newText":"# 真实姓名\\n个人信息行"}',
      '{"type":"replace_section","section":"核心技能","content":"…"}',
      '{"type":"replace_section","section":"核心项目经历","content":"…"}',
      '{"type":"replace_section","section":"教育经历","content":"…"}',
      '{"type":"add_section","title":"额外章节","content":"…"}',
      "",
      "【硬性要求】",
      "- 从零生成时 operations[0] 必须是 modify_text，oldText=# 姓名，newText 包含姓名+换行+信息行",
      "- skills content 中每个 **分类：** 独占一行，技能分类≥6个，每类列举4-8个具体技术/工具",
      "- 项目≥3个（如用户要求详细），每项目4-6条•职责，每条职责必须含具体量化数据",
      "- 每项技能和每条职责都要写得具体、详细、有说服力，禁止泛泛而谈",
      "- 教育经历行需包含：学校全称、学历、专业全称、起止时间、GPA（可选）、资格证书（至少1个）、奖项荣誉（至少2个）",
      "- 姓名用常见中文名，信息行完整（年龄22-28、城市随机、电话138/139、邮箱qq.com）",
      "- 如果用户说「详细」「尽量详细」「丰富」等词，要主动扩充内容，在最小要求基础上额外增加技能分类和项目",
      "- 只有聊天才返回 operations:[]",
    ].join("\n");

    // ── 压缩历史 + 组装消息 ──
    const rawHistory = history || [];
    const compressed = compressHistory(rawHistory, 6);

    const messages: Array<{ role: string; content: string }> = [
      { role: "system", content: systemPrompt },
      ...compressed,
      {
        role: "user",
        content: resumeContent
          ? `当前简历内容：\n---\n${resumeContent}\n---\n\n用户消息：${message}`
          : message,
      },
    ];

    // ── 调用 AI ──
    const apiUrl = `${baseURL.replace(/\/+$/, "")}/chat/completions`;
    const response = await fetch(apiUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({ model, messages, temperature: 0.7, max_tokens: 8000 }),
    });

    if (!response.ok) {
      if (response.status === 429) {
        return NextResponse.json({ error: "请求过于频繁，请稍后重试" }, { status: 429 });
      }
      if (response.status === 401 || response.status === 403) {
        return NextResponse.json({ error: "API Key 无效" }, { status: 401 });
      }
      const errorBody = await response.text().catch(() => "");
      return NextResponse.json(
        { error: `AI 服务错误（${response.status}）：${errorBody || "未知"}` },
        { status: response.status }
      );
    }

    const data = await response.json();
    const rawContent = data?.choices?.[0]?.message?.content;

    if (!rawContent) {
      return NextResponse.json({ reply: "AI 返回内容为空", operations: [] });
    }

    // ── 解析 JSON（含自动修复） ──
    let parsed: { reply?: string; operations?: unknown[] } = { reply: "", operations: [] };

    /**
     * 尝试解析 JSON；失败时自动修复常见问题：
     *   - AI 在 JSON 字符串内使用了未转义的换行/制表符
     */
    const tryParse = (text: string): boolean => {
      const doParse = (t: string) => {
        try {
          parsed = JSON.parse(t);
          return true;
        } catch {
          return false;
        }
      };

      // 直接解析
      if (doParse(text)) return true;

      // 修复：转义字符串内的控制字符（\n \r \t）
      let fixed = "";
      let inString = false;
      let escaped = false;
      for (let i = 0; i < text.length; i++) {
        const ch = text[i];
        if (escaped) {
          fixed += ch;
          escaped = false;
          continue;
        }
        if (ch === "\\") {
          fixed += ch;
          escaped = true;
          continue;
        }
        if (ch === '"') {
          inString = !inString;
          fixed += ch;
          continue;
        }
        if (inString && ch === "\n") {
          fixed += "\\n";
          continue;
        }
        if (inString && ch === "\r") {
          fixed += "\\r";
          continue;
        }
        if (inString && ch === "\t") {
          fixed += "\\t";
          continue;
        }
        // 修复字符串内未转义的双引号（AI 常见错误）
        if (inString && ch === '"') {
          fixed += '\\"';
          continue;
        }
        fixed += ch;
      }
      return doParse(fixed);
    };

    /**
     * 用数括号方式从文本中提取最外层 JSON 对象
     * 比正则更稳健，能正确处理嵌套花括号
     */
    const extractJSONByBrace = (text: string): string | null => {
      const start = text.indexOf("{");
      if (start === -1) return null;
      let depth = 0;
      let inStr = false;
      let esc = false;
      for (let i = start; i < text.length; i++) {
        const ch = text[i];
        if (esc) { esc = false; continue; }
        if (ch === "\\") { esc = true; continue; }
        if (ch === '"' && !esc) { inStr = !inStr; continue; }
        if (inStr) continue;
        if (ch === "{") depth++;
        if (ch === "}") {
          depth--;
          if (depth === 0) return text.slice(start, i + 1);
        }
      }
      return null;
    };

    // 1) 直接解析
    if (tryParse(rawContent)) {
      // done
    }
    // 2) 代码块内查找
    else if (
      tryParse(
        (rawContent.match(/```(?:json)?\s*([\s\S]*?)```/)?.[1] ?? "").trim()
      )
    ) {
      // done
    }
    // 3) 数括号提取
    else {
      const extracted = extractJSONByBrace(rawContent);
      if (extracted && tryParse(extracted)) {
        // done
      } else {
        console.error("[chat] JSON 解析失败，AI 原始返回：", rawContent.slice(0, 500));
        return NextResponse.json({ reply: "AI 返回格式异常，请重试", operations: [] });
      }
    }

    const result = {
      reply: (parsed.reply || "收到，已为您处理") as string,
      operations: Array.isArray(parsed.operations) ? parsed.operations : [],
    };

    // ── 缓存结果 ──
    cacheSet(cacheKey, result);

    return NextResponse.json(result);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "未知错误";
    if (error instanceof TypeError && message.includes("fetch")) {
      return NextResponse.json({ error: "网络连接失败" }, { status: 500 });
    }
    return NextResponse.json({ error: `服务异常：${message}` }, { status: 500 });
  }
}
