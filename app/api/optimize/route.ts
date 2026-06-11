import { NextRequest, NextResponse } from "next/server";

/**
 * POST /api/optimize
 * 接收简历原文 + 职位描述，调用 OpenAI 兼容接口进行 STAR 方法论优化
 */
export async function POST(request: NextRequest) {
  try {
    // ────────────────────────────────────────
    // 1. 解析请求体
    // ────────────────────────────────────────
    const body = await request.json();
    const { resume, jobDescription } = body as {
      resume?: string;
      jobDescription?: string;
    };

    if (!resume || !jobDescription) {
      return NextResponse.json(
        { error: "请提供简历内容（resume）和职位描述（jobDescription）" },
        { status: 400 }
      );
    }

    // ────────────────────────────────────────
    // 2. 读取环境变量
    // ────────────────────────────────────────
    const apiKey = process.env.NEXT_PUBLIC_AI_API_KEY;
    const baseURL =
      process.env.AI_BASE_URL || "https://api.openai.com/v1";
    const model = process.env.AI_MODEL || "gpt-3.5-turbo";

    // 校验 API Key：未配置或仍为占位值则返回错误
    if (!apiKey || apiKey === "your-api-key-here") {
      return NextResponse.json(
        {
          error:
            "请先配置 API Key（在 .env.local 中设置 NEXT_PUBLIC_AI_API_KEY）",
        },
        { status: 500 }
      );
    }

    // ────────────────────────────────────────
    // 3. 构造 Prompt（中文注释说明逻辑）
    // ────────────────────────────────────────
    // 系统角色：专业简历优化专家
    // 核心要求：
    //   - 遵循 STAR 方法论（情境 Situation → 任务 Task → 行动 Action → 结果 Result）
    //   - 尽可能使用量化指标增强说服力
    //   - 严禁捏造经历，仅基于用户原文进行优化
    // 输出格式：Markdown
    const systemPrompt = [
      "你是一位专业的简历优化专家。",
      "",
      "请严格遵循以下要求优化用户的简历：",
      "1. 使用 STAR 方法论组织每条经历：",
      "   - S (Situation)：所处情境或背景",
      "   - T (Task)：面临的任务或挑战",
      "   - A (Action)：采取的具体行动",
      "   - R (Result)：取得的量化成果",
      "2. 尽可能为每条经历补充量化指标（如百分比、金额、人数、时间等），增强说服力",
      "3. 【重要】严禁捏造任何经历，只能基于用户提供的原始内容进行优化和润色",
      "4. 保留用户的所有关键技能和核心经历，不要删减重要信息",
      "5. 使用专业、简洁、有力的语言表达",
      "6. 输出格式为 Markdown，包含清晰的标题和层级结构",
    ].join("\n");

    // 用户消息：拼接简历原文和职位描述
    const userPrompt = [
      "以下是我的原始简历内容：",
      "---",
      resume,
      "---",
      "",
      "以下是我目标职位的描述：",
      "---",
      jobDescription,
      "---",
      "",
      "请根据职位描述的要求，优化我的简历，使其更具针对性和竞争力。",
    ].join("\n");

    // ────────────────────────────────────────
    // 4. 调用 OpenAI 兼容接口
    // ────────────────────────────────────────
    const apiUrl = `${baseURL.replace(/\/+$/, "")}/chat/completions`;

    const response = await fetch(apiUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
        temperature: 0.7,
        max_tokens: 3000,
      }),
    });

    // ────────────────────────────────────────
    // 5. 错误处理（按状态码分类，中文提示）
    // ────────────────────────────────────────
    if (!response.ok) {
      const errorBody = await response.text().catch(() => "");

      // 429: 请求过于频繁 / 配额不足
      if (response.status === 429) {
        return NextResponse.json(
          { error: "API 请求过于频繁，请稍后重试（速率限制）" },
          { status: 429 }
        );
      }

      // 401 / 403: API Key 无效或权限不足
      if (response.status === 401 || response.status === 403) {
        return NextResponse.json(
          { error: "API Key 无效或没有访问权限，请检查 NEXT_PUBLIC_AI_API_KEY" },
          { status: 401 }
        );
      }

      // 其他错误：返回服务端原始错误信息
      return NextResponse.json(
        { error: `AI 服务返回错误（${response.status}）：${errorBody || "未知错误"}` },
        { status: response.status }
      );
    }

    // ────────────────────────────────────────
    // 6. 解析成功响应，提取优化后的文本
    // ────────────────────────────────────────
    const data = await response.json();

    const optimized =
      data?.choices?.[0]?.message?.content;

    if (!optimized) {
      return NextResponse.json(
        { error: "AI 返回内容为空，请重试" },
        { status: 500 }
      );
    }

    // 返回优化结果
    return NextResponse.json({ optimized });
  } catch (error: unknown) {
    // ────────────────────────────────────────
    // 网络错误 / JSON 解析失败等异常捕获
    // ────────────────────────────────────────
    const message =
      error instanceof Error ? error.message : "未知错误";

    // 判断是否为网络连接错误（fetch 失败通常为 TypeError）
    if (error instanceof TypeError && message.includes("fetch")) {
      return NextResponse.json(
        { error: "网络连接失败，请检查网络或 AI 服务地址是否正确" },
        { status: 500 }
      );
    }

    return NextResponse.json(
      { error: `服务异常：${message}` },
      { status: 500 }
    );
  }
}
