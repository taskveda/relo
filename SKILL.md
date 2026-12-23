---
name: relo-video-studio
description: Use Relo, a local free MCP-style video skill, to turn raw clips into finished shorts. Use when the user asks to make/edit a reel/short/tiktok from a clip, apply a Relo style, render/export a video, or run Relo in an AI workflow.
---

# Relo (Local MCP-style Video Skill)

Relo is a local, free video skill/engine that turns a raw clip into a finished short on your computer. No account, no paywall, unlimited exports.

## What Relo does
- Takes a raw video clip
- Applies a style (caption/text look + color + motion)
- Exports an MP4 locally
- Can rerender with changes (text/style/trim/format/music)

## Run the local engine
```bash
cd ~/relo-site && node server.js
```
Engine runs at `http://localhost:4173`.

## Agent workflow (use this)
1. Confirm inputs:
   - clip path
   - goal (hook/caption)
   - format: 9:16 (default) or 16:9
   - style
2. Make sure engine is running (`node server.js` in `~/relo-site`).
3. Render with API.
4. Return output file to user.
5. If user asks for changes, rerender with updated params.

## Render API
POST `http://localhost:4173/api/render` (multipart/form-data)

Fields:
- `video` (file, required)
- `music` (file, optional)
- `title` (string)
- `subtitle` (string)
- `design` = bold|clean|neon|minimal|punch|gold|aqua|sunset|frost|mono|lime|rose
- `aspect` = 9:16|16:9
- `grade` = cinematic|warm|cool|bw|fade|none
- `position` = bottom|center|top
- `textSize` = m|l|xl
- `start` = seconds
- `duration` = seconds (0 = full)
- `zoom` = 0|1
- `quality` = fast|high

Example:
```bash
curl -s -o ~/Desktop/relo-out.mp4 \
  -F "video=@/path/to/clip.mp4" \
  -F "title=YOUR HOOK" \
  -F "subtitle=short subtitle" \
  -F "design=bold" \
  -F "aspect=9:16" \
  -F "grade=cinematic" \
  -F "position=bottom" \
  -F "textSize=l" \
  -F "start=0" \
  -F "duration=0" \
  -F "zoom=1" \
  -F "quality=fast" \
  http://localhost:4173/api/render
```

## Style presets
- Hook/punchy: `bold`, `punch`, `lime`
- Clean talking: `clean`, `minimal`, `frost`
- Energetic: `neon`, `aqua`, `rose`
- Premium: `gold`, `mono`, `sunset`

## Rules
- Keep it local and free.
- Do not claim OrionEdits’ proprietary MCP/backend.
- Do not add a web studio flow unless user asks; prefer AI/command workflow.
- If render fails, check server is running and ffmpeg/Pillow exist, then retry.
