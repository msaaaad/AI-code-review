# 🤖 AI Code Reviewer

An AI-powered GitHub Pull Request reviewer built with **Node.js**, **TypeScript**, and **OpenRouter** (free models). Automatically reviews PRs when opened or updated, posts inline comments, and submits an overall review score.

---

## ✨ Features

- 🔍 **Automatic PR review** on open, reopen, and push
- 💬 **Inline comments** on specific lines with severity labels
- 📊 **Scored reviews** (1–10) with approve/request-changes/comment
- 🔒 **Webhook signature verification** (HMAC SHA-256)
- 🆓 **100% free** using OpenRouter free models (Gemini 2.0 Flash)
- 🐳 **Docker ready** for easy deployment

---

## 🏗️ Project Structure

```
src/
├── config/         # Env var validation (Zod)
├── controllers/    # Route handlers
├── middlewares/    # Webhook verification
├── routes/         # Express routes
├── services/
│   ├── github.service.ts      # GitHub API calls
│   ├── openrouter.service.ts  # AI review via OpenRouter
│   └── review.service.ts      # Orchestration logic
├── types/          # TypeScript interfaces
├── utils/          # Logger (Winston)
├── app.ts          # Express app
└── index.ts        # Entry point
```

---

## 🚀 Quick Start

### 1. Clone & Install
```bash
git clone https://github.com/yourname/ai-code-reviewer
cd ai-code-reviewer
npm install
```

### 2. Configure Environment
```bash
cp .env.example .env
```

Fill in your `.env`:
| Variable | Where to get it |
|---|---|
| `GITHUB_WEBHOOK_SECRET` | Any random string — set same in GitHub webhook |
| `GITHUB_TOKEN` | GitHub → Settings → Developer Settings → Personal Access Tokens |
| `OPENROUTER_API_KEY` | [openrouter.ai](https://openrouter.ai) → Keys |

### 3. Run Locally
```bash
npm run dev
```

### 4. Expose via Ngrok (for local testing)
```bash
ngrok http 3000
# Copy the https URL → use as webhook URL in GitHub
```

---

## 🔧 GitHub Webhook Setup

1. Go to your GitHub repo → **Settings → Webhooks → Add webhook**
2. **Payload URL:** `https://your-domain.com/api/webhook`
3. **Content type:** `application/json`
4. **Secret:** same value as `GITHUB_WEBHOOK_SECRET`
5. **Events:** Select **Pull requests** only
6. Click **Add webhook**

---

## 🐳 Deploy with Docker

```bash
docker-compose up -d
```

Or on any server:
```bash
docker build -t ai-code-reviewer .
docker run -d -p 3000:3000 --env-file .env ai-code-reviewer
```

---

## 🆓 Free Models on OpenRouter

| Model | Notes |
|---|---|
| `google/gemini-2.0-flash-exp:free` | ✅ Recommended — fast, great code understanding |
| `meta-llama/llama-3.3-70b-instruct:free` | Strong alternative |
| `deepseek/deepseek-r1:free` | Best reasoning, slower |

Change model in `.env`: `OPENROUTER_MODEL=model-name-here`

---

## 📡 API Endpoints

| Method | Path | Description |
|---|---|---|
| `GET` | `/api/health` | Health check |
| `POST` | `/api/webhook` | GitHub webhook receiver |

---

## 🛠️ Tech Stack

- **Runtime:** Node.js 20 + TypeScript
- **Framework:** Express.js
- **AI:** OpenRouter (free models)
- **GitHub:** REST API v3
- **Logging:** Winston
- **Validation:** Zod
- **Container:** Docker
