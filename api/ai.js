const crypto = require("node:crypto");

const PROVIDERS = {
  openai: {
    env: "OPENAI_API_KEY",
    url: "https://api.openai.com/v1/chat/completions",
    modelEnv: "OPENAI_MODEL",
    model: "gpt-4.1-mini",
    body: (model, prompt) => ({ model, messages: [{ role: "system", content: "You are an expert collaborator for IN-K, a Korea life guide for international visitors, students and residents. Separate verified facts, assumptions and items requiring verification. Answer in Korean unless asked otherwise." }, { role: "user", content: prompt }] }),
    parse: data => data.choices?.[0]?.message?.content
  },
  anthropic: {
    env: "ANTHROPIC_API_KEY",
    url: "https://api.anthropic.com/v1/messages",
    modelEnv: "ANTHROPIC_MODEL",
    model: "claude-3-7-sonnet-latest",
    body: (model, prompt) => ({ model, max_tokens: 3000, system: "You are an expert collaborator for IN-K, a Korea life guide for international visitors, students and residents. Separate verified facts, assumptions and items requiring verification. Answer in Korean unless asked otherwise.", messages: [{ role: "user", content: prompt }] }),
    headers: { "anthropic-version": "2023-06-01" },
    parse: data => (data.content || []).filter(x => x.type === "text").map(x => x.text).join("\n")
  },
  gemini: {
    env: "GEMINI_API_KEY",
    modelEnv: "GEMINI_MODEL",
    model: "gemini-2.5-flash",
    url: null,
    body: (model, prompt) => ({ contents: [{ parts: [{ text: "You are an expert collaborator for IN-K, a Korea life guide for international visitors, students and residents. Separate verified facts, assumptions and items requiring verification. Answer in Korean unless asked otherwise.\n\n" + prompt }] }] }),
    parse: data => data.candidates?.[0]?.content?.parts?.map(x => x.text || "").join("\n")
  },
  deepseek: {
    env: "DEEPSEEK_API_KEY",
    url: "https://api.deepseek.com/chat/completions",
    modelEnv: "DEEPSEEK_MODEL",
    model: "deepseek-chat",
    body: (model, prompt) => ({ model, messages: [{ role: "system", content: "You are an expert collaborator for IN-K. Separate verified facts, assumptions and items requiring verification. Answer in Korean unless asked otherwise." }, { role: "user", content: prompt }] }),
    parse: data => data.choices?.[0]?.message?.content
  },
  openrouter: {
    env: "OPENROUTER_API_KEY",
    url: "https://openrouter.ai/api/v1/chat/completions",
    modelEnv: "OPENROUTER_MODEL",
    model: "meta-llama/llama-3.3-70b-instruct",
    body: (model, prompt) => ({ model, messages: [{ role: "system", content: "You are an expert collaborator for IN-K. Separate verified facts, assumptions and items requiring verification. Answer in Korean unless asked otherwise." }, { role: "user", content: prompt }] }),
    parse: data => data.choices?.[0]?.message?.content
  }
};

function safeEqual(a, b) {
  if (!a || !b) return false;
  const aa = Buffer.from(a), bb = Buffer.from(b);
  return aa.length === bb.length && crypto.timingSafeEqual(aa, bb);
}

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  if (req.method !== "POST") return res.status(405).json({ error: "POST only" });
  const expected = process.env.ADMIN_ACCESS_TOKEN;
  const supplied = (req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  if (!expected || !safeEqual(supplied, expected)) return res.status(401).json({ error: "관리자 인증 실패. 배포 환경변수 ADMIN_ACCESS_TOKEN을 확인하세요." });

  const { provider, prompt } = req.body || {};
  if (!PROVIDERS[provider]) return res.status(400).json({ error: "지원하지 않는 provider입니다." });
  if (typeof prompt !== "string" || !prompt.trim() || prompt.length > 16000) return res.status(400).json({ error: "작업 지시는 1~16,000자여야 합니다." });

  const config = PROVIDERS[provider];
  const apiKey = process.env[config.env];
  if (!apiKey) return res.status(503).json({ error: config.env + " 환경변수가 설정되지 않았습니다." });
  const model = process.env[config.modelEnv] || config.model;
  const url = provider === "gemini"
    ? "https://generativelanguage.googleapis.com/v1beta/models/" + encodeURIComponent(model) + ":generateContent?key=" + encodeURIComponent(apiKey)
    : config.url;
  const headers = provider === "gemini"
    ? { "Content-Type": "application/json" }
    : { "Content-Type": "application/json", "Authorization": "Bearer " + apiKey, ...(config.headers || {}) };

  try {
    const upstream = await fetch(url, { method: "POST", headers, body: JSON.stringify(config.body(model, prompt)), signal: AbortSignal.timeout(55000) });
    const data = await upstream.json().catch(() => ({}));
    if (!upstream.ok) {
      const message = data.error?.message || data.message || ("Provider returned HTTP " + upstream.status);
      return res.status(502).json({ error: message.slice(0, 700) });
    }
    const text = config.parse(data);
    if (!text) return res.status(502).json({ error: "AI 제공사 응답에서 텍스트를 찾지 못했습니다." });
    return res.status(200).json({ provider, model, text });
  } catch (error) {
    return res.status(502).json({ error: "AI 제공사 연결 오류: " + String(error.message || error).slice(0, 300) });
  }
};