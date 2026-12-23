# Relo

Relo is a free, local AI video skill that turns raw clips into finished shorts on your computer.

- No account
- No paywall
- Unlimited exports
- Local rendering (ffmpeg + Pillow)

## What it includes

- `server.js` — local render engine/API (`/api/render`, `/api/designs`)
- `mcp-server.js` — MCP server exposing Relo tools (`relo_status`, `relo_list_styles`, `relo_render`)
- `index.html` — landing page
- `SKILL.md` (copy of skill) — agent instructions

## Requirements

- Node.js 18+
- ffmpeg
- Python 3 + Pillow (`pip install pillow`)

## Run the local engine

```bash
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
      "args": ["/absolute/path/to/relo-site/mcp-server.js"]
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

## Notes

Relo is an original local project inspired by the MCP-style editing workflow. It is not OrionEdits and does not include OrionEdits proprietary backend/services.
