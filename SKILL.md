---
name: relo-video-studio
description: Use Relo, a local free MCP-style video skill, to turn raw clips into finished shorts. Use when the user asks to make/edit a reel/short/tiktok from a clip, apply a Relo style, cut silences, add captions/SFX, clone a style, or render/export a video.
---

# Relo (Local MCP-style Video Skill)

Relo is a local, free video engine + MCP server that turns raw clips into finished shorts on your computer.

## What it can do
- Render styled shorts (12 styles, 9:16/16:9, grade, zoom, text position/size)
- Silence-based cut (ffmpeg silencedetect, trims leading/trailing silence)
- Caption/text overlay (caption text fallback rendered as styled title)
- SFX mix (local generated pop/whoosh/click/auto)
- Music mix
- Analyze clip (duration/aspect/audio/silences)
- Clone-style lite (suggest settings from reference video)
- MCP tools for AI apps

## Run engine
```bash
cd ~/relo-site && node server.js
```

## MCP tools
- `relo_status`
- `relo_list_styles`
- `relo_render`
- `relo_analyze`
- `relo_clone_style`

## Render API
POST `http://localhost:4173/api/render` (multipart)
Fields: video, music, title, subtitle, captions, design, aspect, grade, position, textSize, start, duration, zoom, quality, silenceCut, sfx, noiseDb, minSilence

## Notes
- Local/free/unlimited.
- Silence cut is ffmpeg-based (not word-level AI transcript cut unless you provide transcript/captions text workflow).
- Caption burn-in uses styled overlay fallback when ffmpeg libass is unavailable.
