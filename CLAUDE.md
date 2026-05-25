# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

- `npm start` — runs the local Express server (`node server.js`) on port 3000.
- No test runner, linter, or build step is configured. `npm test` is a placeholder that exits with an error.
- The repo is **not** a git repository; do not assume git history is available.
- Deployment target is Vercel (configured via `vercel.json`); `.vercel/` is present locally.

## Architecture

Game Hub is a Roblox-developer community website. The codebase has two *parallel* server implementations that must be kept in sync, plus a static frontend and an embedded Unity MCP project.

### Two parallel backends (this is the most important thing to understand)

1. **`server.js`** — a monolithic Express server used for local development (`npm start`). Stores data in **in-memory module-level variables** (`storedDocs`, `storedEvents`, `storedIdeas`, `storedProfiles`, etc.). Data is lost on restart.
2. **`api/*.js`** — Vercel serverless function handlers used in production. Each handler uses **Redis** (via `redis` package, URL from `STORAGE_URL` / `KV_URL` / `REDIS_URL`) for persistence. Each file lazy-initializes its own `redisClient` at cold start.

Both implementations expose the same routes and the same JSON shapes. **Adding or changing an endpoint requires editing both** — the frontend in `public/` is environment-agnostic and hits the same paths in either case.

Shared concerns are duplicated, not imported:
- Rate limiting (60 req/min/IP) is implemented separately in `server.js` and `api/_helpers.js`.
- Auth helpers (`getUserFromCookies`, `signToken`, `parseBody`) live in `api/_helpers.js` for serverless and inline in `server.js` for local.
- `chat.js` uses a stricter 15 req/min limit instead of the default 60.

### Vercel rewrites and consolidated route handlers

`vercel.json` rewrites collapse many public paths onto a few handler files via a `?route=` query param:

- `api/community.js` handles `profiles`, `leaderboards`, `comments`, `achievements`, `shared-scripts`, `qa`, `portfolios`, `mentors`, `showcase`.
- `api/system.js` handles `notifications`, `analytics`, `gotw`, `gamejams`.

Both handlers route via `getRoute(req)` which checks `?route=`, then `x-matched-path`, then the URL path. **When adding a new sub-route under one of these consolidated handlers, you must update three places**: the rewrite list in `vercel.json`, the `getRoute` mapping inside the handler, and the dispatch switch at the top of the handler's `module.exports`.

Path-based routes (`api/auth.js`, `api/events.js`, `api/ideas.js`, `api/docs.js`, `api/commissions.js`, `api/chat.js`, `api/group-rank.js`, `api/group-info.js`, `api/game-data.js`) live as their own files.

### Auth

Roblox OAuth 2.0 with PKCE. Login flow lives at `/auth/login` → Roblox → `/auth/callback`. On success, a JWT signed with `SESSION_SECRET` is set as the `auth_token` HttpOnly cookie (24h expiry). Admin authorization is **identity-based**: `ADMIN_IDS` (comma-separated Roblox user IDs in env) is checked against `user.id` from the JWT.

The hardcoded Roblox group is `GROUP_ID = '1101700227'` in both `server.js` and `api/_helpers.js`.

### Frontend

`public/` is plain static HTML/CSS/JS — no framework, no build step. Served by Express in dev (`app.use(express.static('public'))`) and directly by Vercel in prod. `script.js` is the shared client script. PWA: `sw.js` + `manifest.json`. Mini arcade games live in `public/games/*.js`.

### Chat (`api/chat.js`)

The user provides their **own** Anthropic API key client-side; the server proxies to `@anthropic-ai/sdk` and never stores the key. A single `open_page` tool lets Claude navigate the user. If Claude returns only a tool-use block with no text, the handler does a follow-up call so the user gets both navigation and a written reply.

### Unity MCP server (`unity-mcp-server/`)

A self-contained MCP server project bundled inside this repo. Uses ESM (`"type": "module"`) — different module system than the rest of the codebase, which is CommonJS. Has its own `package.json`, scripts (`npm start`, `npm run dev`, `npm run pack`), and dependencies. Treat it as an unrelated subproject unless the task is specifically about it.

## Conventions and gotchas

- **CommonJS throughout the main project** (`"type": "commonjs"` in root `package.json`). The Unity MCP subproject is the exception (ESM).
- **Body parsing in `api/`** has a 100KB cap (`parseBody(req, 102400)`); requests over the limit return 413.
- **CSP** in `server.js` allows inline scripts/styles, `cdn.jsdelivr.net`, Google Fonts, YouTube embeds, and Roblox APIs (`apis.roblox.com`, `thumbnails.roblox.com`). Vercel sends a separate static set of headers from `vercel.json` (no CSP there).
- **Storage env vars are checked in priority order**: `STORAGE_URL` → `KV_URL` → `REDIS_URL`. If none is set, serverless handlers degrade to returning empty arrays/null rather than crashing.
- **`.env` is gitignored** and contains live credentials (Roblox OAuth, Roblox API keys, JWT secret). Never log it, commit it, or include its contents in output.
- **`SESSION_SECRET` falls back to a dev default** in both implementations if unset; production must set it.
