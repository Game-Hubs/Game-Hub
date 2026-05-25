# Game - Hub

A Roblox-developer community website with free tools, tutorials, learning paths and a desktop voice changer.

Live at **[gamehubsofficial.com](https://gamehubsofficial.com)**.

## What's in this repo

| Path | What it is |
|---|---|
| `public/` | Static frontend (HTML / CSS / JS, no framework, no build step) |
| `server.js` | Express server used for local development (`npm start`) |
| `api/` | Vercel serverless function handlers — production backend with Redis storage |
| `voice-app/` | Electron desktop voice changer (built with `npm run build:win`) |
| `unity-mcp-server/` | Standalone MCP server for Unity Editor integration |
| `scripts/` | Build & release helpers (e.g. `release-voice-app.py`) |

## Local development

```bash
npm install
npm start          # http://localhost:3000
```

## Deploying

```bash
vercel --prod --yes
```

## Releasing a new voice-changer build

```bash
npm run release:voice:patch   # bumps version, builds, updates voice.html
```

The Windows installer attaches to a GitHub Release on this repo. Direct download from `github.com/Game-Hubs/Game-Hub/releases/latest`.

## Tech

Vanilla HTML/CSS/JS · Node.js + Express · Vercel · Roblox OAuth 2.0 (PKCE) · Redis · Electron · MCP

## License

UNLICENSED — see individual files for any sub-project licenses.
