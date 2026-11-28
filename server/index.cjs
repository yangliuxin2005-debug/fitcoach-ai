
const express = require("express");
const cors = require("cors");
const dotenv = require("dotenv");
const path = require("path");

dotenv.config({
  path: path.join(__dirname, ".env")
});

const app = express();
const PORT = 3001;

app.use(cors({
  origin: "http://localhost:5173"
}));

app.use(express.json({
  limit: "1mb"
}));

// 健康检查
app.get("/api/health", (req, res) => {
  res.json({
    ok: true,
    apiKeyConfigured: Boolean(process.env.DEEPSEEK_API_KEY)
  });
});

// AI 对话接口
app.post("/api/ai/chat", async (req, res) => {
  const apiKey = process.env.DEEPSEEK_API_KEY;

  if (!apiKey) {
    return res.status(503).json({
      error: "尚未配置 DeepSeek API Key"
    });
  }

  const message = req.body?.message;

  if (
    typeof message !== "string" ||
    !message.trim() ||
    message.length > 4000
  ) {
    return res.status(400).json({
      error: "请输入有效的问题，最多4000字符"
    });
  }

  try {
    const response = await fetch(
      "https://api.deepseek.com/chat/completions",
      {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${apiKey}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          model: process.env.DEEPSEEK_MODEL || "deepseek-flash",
          messages: [
            {
              role: "system",
              content: `
你是 FitPilot AI，一名专业、谨慎的私人健身与饮食助手。
请使用中文回答。
结合用户提出的问题提供实用建议。
不要诊断疾病，不要提供极端减重或危险训练建议。
              `.trim()
            },
            {
              role: "user",
              content: message.trim()
            }
          ],
          stream: false
        }),
        signal: AbortSignal.timeout(60000)
      }
    );

    const data = await response.json().catch(() => null);

    if (!response.ok) {
      console.error("DeepSeek API status:", response.status);

      return res.status(502).json({
        error: "DeepSeek API 请求失败，请检查账户或 API 配置",
        providerStatus: response.status
      });
    }

    const answer = data?.choices?.[0]?.message?.content;

    if (typeof answer !== "string" || !answer.trim()) {
      return res.status(502).json({
        error: "AI 返回内容为空"
      });
    }

    res.json({
      answer,
      model: data.model
    });

  } catch (error) {
    console.error("AI request failed:", error.name);

    res.status(error.name === "TimeoutError" ? 504 : 502).json({
      error: "AI 服务请求失败，请检查网络或稍后重试"
    });
  }
});

// 只监听本机，不对局域网或公网开放
app.listen(PORT, "127.0.0.1", () => {
  console.log(`FitPilot API: http://127.0.0.1:${PORT}`);
});
