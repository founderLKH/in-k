module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.status(200).json({
    ok: true,
    service: "in-k-ai-command-center",
    providers: ["openai", "anthropic", "gemini", "deepseek", "openrouter"],
    note: "Health check does not verify provider API keys."
  });
};