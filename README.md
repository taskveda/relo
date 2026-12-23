<p align="center">
  <img alt="Relo" src="./relo-logo.png" width="180">
</p>

<h1 align="center">Relo</h1>
<p align="center"><strong>Turn raw clips into finished shorts. Locally.</strong></p>

<p align="center">
  <a href="https://github.com/taskveda/relo/stargazers"><img alt="GitHub stars" src="https://img.shields.io/github/stars/taskveda/relo?style=flat&color=7DD3FC&labelColor=0F172A&logo=github"></a>
  <a href="https://github.com/taskveda/relo/actions"><img alt="CI" src="https://img.shields.io/badge/CI-GitHub_Actions-7DD3FC?labelColor=0F172A&logo=githubactions&logoColor=white"></a>
  <a href="#requirements"><img alt="Node.js" src="https://img.shields.io/badge/Node.js-18%2B-7DD3FC?labelColor=0F172A&logo=node.js&logoColor=white"></a>
  <a href="#requirements"><img alt="ffmpeg" src="https://img.shields.io/badge/ffmpeg-required-EFEADF?labelColor=0F172A&logo=ffmpeg&logoColor=white"></a>
  <a href="LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-7DD3FC?labelColor=0F172A"></a>
</p>

<p align="center">
Free, local AI video skill that turns raw clips into finished shorts on your computer.<br/>
No account. No paywall. Unlimited exports.
</p>

<p align="center">
  <img src="./relo-mascots.png" alt="Relo mascots" width="720">
</p>

Relo is a local video engine + MCP server that turns raw clips into finished shorts. It runs on your machine (ffmpeg + Pillow) — no cloud account, no subscription, no export limits.

## Why Relo

- **Local-first** — renders on your computer. Your clips stay on your machine.
- **Free & unlimited** — no account, no paywall, unlimited exports.
- **MCP-ready** — plug into AI workflows with the included MCP server.
- **Style-driven** — apply designs/grades, zoom, trim, music, silence cut, SFX, and captions.

## What it includes

- `server.js` — local render engine/API (`/api/render`, `/api/designs`)
- `mcp-server.js` — MCP server exposing Relo tools (`relo_status`, `relo_list_styles`, `relo_render`, `relo_analyze`, `relo_clone_style`)
- `index.html` / `studio.html` — landing page & studio UI
- `SKILL.md` — agent instructions

## Requirements

- Node.js 18+
- ffmpeg
- Python 3 + Pillow (`pip install pillow`)

## Run the local engine

```bash
git clone https://github.com/taskveda/relo.git
cd relo
npm install
node server.js
```

Engine: `http://localhost:4173`

## Use as MCP (local)

Add to your MCP client config:

```json
{
  "mcpServers": {
    "relo": {
      "command": "node",
      "args": ["/absolute/path/to/relo/mcp-server.js"]
    }
  }
}
```

### MCP tools

- `relo_status` — check engine status
- `relo_list_styles` — list styles/options
- `relo_render` — render a clip into an MP4 (styles, grade, zoom, trim, music, silence cut, SFX, captions text)
- `relo_analyze` — analyze clip duration/aspect/audio/silence segments
- `relo_clone_style` — clone-style lite (suggest settings from reference video)

## Render API

`POST /api/render` (multipart/form-data)

Fields: `video` (required), `music` (optional), `title`, `subtitle`, `design`, `aspect`, `grade`, `position`, `textSize`, `start`, `duration`, `zoom`, `quality`.

## Your data

Relo renders locally. Your video files are processed on your machine by the local engine.

## Star History

If Relo saved you some editing time, a ⭐ helps the next person find it.

<a href="https://star-history.com/#taskveda/relo&Date">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://api.star-history.com/svg?repos=taskveda/relo&type=Date&theme=dark">
    <source media="(prefers-color-scheme: light)" srcset="https://api.star-history.com/svg?repos=taskveda/relo&type=Date">
    <img alt="Star History Chart" src="https://api.star-history.com/svg?repos=taskveda/relo&type=Date" width="600">
  </picture>
</a>

## License

[MIT](LICENSE) © Relo contributors.

Relo is an original local project inspired by the MCP-style editing workflow. It is not OrionEdits and does not include OrionEdits proprietary backend/services.
