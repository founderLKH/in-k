# IN-K AI Command Center

Responsive admin dashboard added without changing the existing IN-K homepage.

## Architecture
- Static dashboard: `/command-center/index.html`
- Serverless API: `/api/ai.js`, `/api/health.js`
- Hosting: Vercel (recommended for the API). GitHub Pages cannot safely store provider API keys or run server-side API routes.
- Git branch: `feat/ai-command-center-v1`

## Supported API providers
- OpenAI / ChatGPT API
- Anthropic / Claude API
- Google Gemini API
- DeepSeek API
- OpenRouter (can route to supported Meta Llama models)

A mobile app or consumer subscription is not automatically connected by installing its app. Claude Duet, Meta AI consumer app, Muse, Pickle, Bard-branded app and Google Lens need their exact product identity and supported API/connector before they can be automated. Google Bard has been superseded by Gemini as Google's AI product. GitHub is managed separately through the GitHub repository/PR workflow.

## Deploy
1. Import `founderLKH/in-k` into Vercel.
2. Set the project root to repository root and deploy the branch or merge this PR to main.
3. In Vercel Project Settings > Environment Variables, add:
   - `ADMIN_ACCESS_TOKEN` (long random secret, 32+ characters)
   - `OPENAI_API_KEY`
   - `ANTHROPIC_API_KEY`
   - `GEMINI_API_KEY`
   - `DEEPSEEK_API_KEY`
   - `OPENROUTER_API_KEY`
4. Optional model overrides:
   - `OPENAI_MODEL` (default: gpt-4.1-mini)
   - `ANTHROPIC_MODEL` (default: claude-3-7-sonnet-latest)
   - `GEMINI_MODEL` (default: gemini-2.5-flash)
   - `DEEPSEEK_MODEL` (default: deepseek-chat)
   - `OPENROUTER_MODEL` (default: meta-llama/llama-3.3-70b-instruct)
5. Redeploy after adding environment variables.
6. Open `https://YOUR-VERCEL-DOMAIN/command-center/`, enter ADMIN_ACCESS_TOKEN and test one provider first.

## Connect the existing GitHub Pages site
Do not add API keys to the public GitHub Pages repository. The current static homepage remains on GitHub Pages. The dashboard and API are hosted on Vercel from this same repository. Optional custom domain or subdomain can be configured in Vercel DNS settings. For example, use a dedicated admin subdomain rather than exposing the command center in the public navigation.

## Security checklist
- Never commit real API keys or ADMIN_ACCESS_TOKEN.
- Keep API keys only in Vercel environment variables.
- Use a long random ADMIN_ACCESS_TOKEN and rotate it if exposed.
- Restrict Vercel deployment access with Vercel Authentication or Cloudflare Access for an additional login layer.
- Do not send passport numbers, bank data, passwords, private medical information or other sensitive personal data to model APIs.
- AI output is advisory. Review facts, sources, code and translations before publishing.
- The current version uses bearer-token admin access and does not provide a full user-management system, durable audit log, or production-grade per-user rate limiting. Add these before inviting multiple admins.

## Local development
Install Node.js 20+, then:
```bash
npm install -g vercel
vercel dev
```
Set environment variables locally in an untracked `.env.local` file. Never commit it.

## Current limits
- The dashboard sends one prompt to selected providers in parallel and displays independent outputs.
- It does not automatically create an agent-to-agent debate, call the consumer mobile apps, or deploy generated code.
- GitHub source control remains via pull requests and human approval.
- Provider API charges are separate from consumer app subscriptions.