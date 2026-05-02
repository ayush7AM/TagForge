# TagForge — Text Annotation Studio

> AI-powered text annotation tool for building high-quality NLP training datasets.

![License](https://img.shields.io/badge/license-MIT-blue)
![Node](https://img.shields.io/badge/node-%3E%3D18-green)

## Overview

TagForge helps ML engineers and data teams build labeled datasets for LLM fine-tuning. Enter any text — customer feedback, reviews, support tickets — and the AI auto-labels it with **sentiment** and **intent** tags. Manually correct the labels, then export the annotated dataset as JSON or CSV.

### Features

- 🤖 **AI Auto-Labeling** — Powered by Gemini 2.5 Flash Lite via OpenRouter
- 🏷️ **Multi-Label Annotation** — Sentiment (positive/negative/neutral/mixed) + Intent (question/request/complaint/feedback)
- ✏️ **Human-in-the-Loop** — Click to override any AI-assigned label
- 📊 **Live Stats** — Real-time sentiment & intent distribution charts
- 💾 **Persistent Storage** — Annotations saved to localStorage (database in Phase 4)
- ⬇️ **Export** — Download annotated datasets as JSON with metadata envelope
- ⌨️ **Keyboard Shortcuts** — Ctrl+Enter to add, Ctrl+E to export
- 🔐 **Secure** — API key server-side, JWT auth, rate limiting
- 🌙 **Dark Mode** — Toggle between light and dark themes
- ♿ **Accessible** — WCAG 2.1 AA compliant interactive elements

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | Vite + Vanilla JS |
| Backend | Node.js + Express |
| AI | OpenRouter → Gemini 2.5 Flash Lite |
| Auth | Supabase Auth (email/password + JWT) |
| Database | Supabase PostgreSQL *(Phase 4)* |
| Hosting | Vercel (frontend) + Railway (backend) |

## Getting Started

### Prerequisites

- Node.js ≥ 18
- npm ≥ 9
- An [OpenRouter](https://openrouter.ai) API key
- A [Supabase](https://supabase.com) project (free tier)

### 1. Clone & Install

```bash
git clone https://github.com/YOUR_USERNAME/TagForge.git
cd TagForge

# Install server dependencies
cd server && npm install

# Install client dependencies
cd ../client && npm install
```

### 2. Configure Environment

**Server** (`server/.env`):
```env
PORT=3001
OPENROUTER_API_KEY=sk-or-v1-your-key-here
OPENROUTER_MODEL=google/gemini-2.5-flash-lite
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SERVICE_KEY=your-service-role-key
SUPABASE_JWT_SECRET=your-jwt-secret
CORS_ORIGIN=http://localhost:5173
NODE_ENV=development
```

**Client** (`client/.env.local`):
```env
VITE_API_BASE_URL=http://localhost:3001
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key
```

### 3. Run Development Servers

```bash
# Terminal 1 — Backend
cd server && npm run dev

# Terminal 2 — Frontend
cd client && npm run dev
```

Open [http://localhost:5173](http://localhost:5173) in your browser.

## Project Structure

```
TagForge/
├── client/                 # Vite frontend
│   ├── src/
│   │   ├── main.js         # App entry point
│   │   ├── styles/         # CSS design system
│   │   ├── state.js        # Reactive state + localStorage
│   │   ├── api.js          # Backend API client
│   │   ├── render.js       # DOM rendering
│   │   ├── export.js       # JSON/CSV export
│   │   ├── auth.js         # Supabase auth
│   │   ├── toast.js        # Notification system
│   │   ├── shortcuts.js    # Keyboard shortcuts
│   │   └── utils.js        # Helpers
│   └── index.html
├── server/                 # Express backend
│   ├── index.js            # Server entry
│   ├── routes/             # API routes
│   └── middleware/         # Auth, rate-limit, validation
├── .gitignore
└── README.md
```

## Deployment

- **Frontend**: Deploy `client/` to [Vercel](https://vercel.com)
- **Backend**: Deploy `server/` to [Railway](https://railway.app)

Set environment variables in each platform's dashboard.

## License

MIT
