#!/usr/bin/env node
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import { spawn } from 'child_process';
import fs from 'fs';
import path from 'path';
import os from 'os';

const DESIGNS = {
  bold:'Bold Caption', clean:'Clean Creator', neon:'Neon Pop', minimal:'Minimal Pro',
  punch:'Podcast Punch', gold:'Creator Gold', aqua:'Aqua Wave', sunset:'Sunset',
  frost:'Frost', mono:'Mono', lime:'Lime Punch', rose:'Rose'
};

function run(cmd, args, opts={}) {
  return new Promise((resolve, reject) => {
    const p = spawn(cmd, args, { stdio: ['ignore','pipe','pipe'], ...opts });
    let out='', err='';
    p.stdout.on('data', d => out += d.toString());
    p.stderr.on('data', d => { err += d.toString(); if (err.length > 12000) err = err.slice(-12000); });
    p.on('close', code => code === 0 ? resolve({out,err}) : reject(new Error(err || out || `${cmd} exited ${code}`)));
  });
}

async function ensureServer() {
  try {
    const res = await fetch('http://localhost:4173/api/designs');
    if (res.ok) return { running: true };
  } catch {}
  return { running: false };
}

const server = new McpServer({ name: 'relo', version: '1.0.0' });

server.tool(
  'relo_status',
  'Check if the local Relo render engine is running.',
  {},
  async () => {
    const s = await ensureServer();
    return { content: [{ type: 'text', text: JSON.stringify({ engine: s.running ? 'running' : 'not_running', url: 'http://localhost:4173', start: 'cd ~/relo-site && node server.js' }, null, 2) }] };
  }
);

server.tool(
  'relo_list_styles',
  'List available Relo video styles and render options.',
  {},
  async () => {
    return { content: [{ type: 'text', text: JSON.stringify({
      styles: Object.entries(DESIGNS).map(([id,name])=>({id,name})),
      aspect: ['9:16','16:9'],
      grade: ['cinematic','warm','cool','bw','fade','none'],
      position: ['bottom','center','top'],
      textSize: ['m','l','xl'],
      quality: ['fast','high'],
      zoom: [0,1]
    }, null, 2) }] };
  }
);

server.tool(
  'relo_render',
  'Render a finished short video locally from a raw clip using Relo. Supports transcript cut (word-level via Whisper), auto captions, silence cut, SFX, styles, zoom, grade, trim. Returns output file path.',
  {
    input_video_path: z.string().describe('Absolute path to the source video file'),
    output_path: z.string().optional().describe('Where to save MP4. Defaults to ~/Desktop/relo-export-<ts>.mp4'),
    title: z.string().optional().default(''),
    subtitle: z.string().optional().default(''),
    captions: z.string().optional().default('').describe('Transcript/caption text (plain text, SRT/VTT, or JSON segments/words)'),
    autoCaptions: z.number().optional().default(0).describe('1 to auto-transcribe and burn timed captions'),
    transcriptCut: z.number().optional().default(0).describe('1 to auto-transcribe and cut dead gaps word-by-word'),
    design: z.enum(['bold','clean','neon','minimal','punch','gold','aqua','sunset','frost','mono','lime','rose']).optional().default('bold'),
    aspect: z.enum(['9:16','16:9']).optional().default('9:16'),
    grade: z.enum(['cinematic','warm','cool','bw','fade','none']).optional().default('cinematic'),
    position: z.enum(['bottom','center','top']).optional().default('bottom'),
    textSize: z.enum(['m','l','xl']).optional().default('l'),
    start: z.number().optional().default(0),
    duration: z.number().optional().default(0),
    zoom: z.number().optional().default(0),
    quality: z.enum(['fast','high']).optional().default('fast'),
    silenceCut: z.number().optional().default(0).describe('1 to trim leading/trailing silence (ffmpeg silencedetect)'),
    sfx: z.enum(['none','pop','whoosh','auto']).optional().default('none'),
    music_path: z.string().optional().describe('Optional background music file path'),
  },
  async (args) => {
    const input = args.input_video_path;
    if (!fs.existsSync(input)) throw new Error(`Input video not found: ${input}`);
    if (args.music_path && !fs.existsSync(args.music_path)) throw new Error(`Music file not found: ${args.music_path}`);

    const status = await ensureServer();
    if (!status.running) {
      // start server
      const child = spawn('node', ['server.js'], { cwd: path.resolve(path.dirname(new URL(import.meta.url).pathname)), detached: true, stdio: 'ignore' });
      child.unref();
      // wait for it
      let ok = false;
      for (let i=0;i<20;i++) {
        await new Promise(r=>setTimeout(r,300));
        try { const res = await fetch('http://localhost:4173/api/designs'); if (res.ok) { ok=true; break; } } catch {}
      }
      if (!ok) throw new Error('Could not start Relo engine. Run: cd ~/relo-site && node server.js');
    }

    const outPath = args.output_path || path.join(os.homedir(), 'Desktop', `relo-export-${Date.now()}.mp4`);
    fs.mkdirSync(path.dirname(outPath), { recursive: true });

    const fd = new FormData();
    fd.append('video', new Blob([fs.readFileSync(input)]), path.basename(input));
    if (args.music_path) fd.append('music', new Blob([fs.readFileSync(args.music_path)]), path.basename(args.music_path));
    fd.append('title', args.title || '');
    fd.append('subtitle', args.subtitle || '');
    fd.append('captions', args.captions || '');
    fd.append('autoCaptions', String(args.autoCaptions || 0));
    fd.append('transcriptCut', String(args.transcriptCut || 0));
    fd.append('design', args.design || 'bold');
    fd.append('aspect', args.aspect || '9:16');
    fd.append('grade', args.grade || 'cinematic');
    fd.append('position', args.position || 'bottom');
    fd.append('textSize', args.textSize || 'l');
    fd.append('start', String(args.start || 0));
    fd.append('duration', String(args.duration || 0));
    fd.append('zoom', String(args.zoom || 0));
    fd.append('quality', args.quality || 'fast');
    fd.append('silenceCut', String(args.silenceCut || 0));
    fd.append('sfx', args.sfx || 'none');

    const res = await fetch('http://localhost:4173/api/render', { method: 'POST', body: fd });
    if (!res.ok) {
      let msg = 'Render failed';
      try { const j = await res.json(); msg = j.detail || j.error || msg; } catch {}
      throw new Error(msg);
    }
    const buf = Buffer.from(await res.arrayBuffer());
    fs.writeFileSync(outPath, buf);
    return { content: [{ type: 'text', text: JSON.stringify({ ok: true, output: outPath, bytes: buf.length, style: args.design, aspect: args.aspect }, null, 2) }] };
  }
);

server.tool(
  'relo_analyze',
  'Analyze a raw clip for duration/aspect/audio and silence segments (transcript/cut helper).',
  { input_video_path: z.string().describe('Absolute path to source video') },
  async (args) => {
    const input = args.input_video_path;
    if (!fs.existsSync(input)) throw new Error(`Input video not found: ${input}`);
    const status = await ensureServer();
    if (!status.running) {
      const child = spawn('node', ['server.js'], { cwd: path.resolve(path.dirname(new URL(import.meta.url).pathname)), detached: true, stdio: 'ignore' });
      child.unref();
      for (let i=0;i<20;i++) { await new Promise(r=>setTimeout(r,300)); try { const res = await fetch('http://localhost:4173/api/designs'); if (res.ok) break; } catch {} }
    }
    const fd = new FormData();
    fd.append('video', new Blob([fs.readFileSync(input)]), path.basename(input));
    const res = await fetch('http://localhost:4173/api/analyze', { method:'POST', body: fd });
    const j = await res.json();
    return { content: [{ type:'text', text: JSON.stringify(j, null, 2) }] };
  }
);

server.tool(
  'relo_transcribe',
  'Transcribe a video with word timestamps (local Whisper/mlx-whisper). Returns text, segments, words, and suggested cut segments.',
  { input_video_path: z.string().describe('Absolute path to source video') },
  async (args) => {
    const input = args.input_video_path;
    if (!fs.existsSync(input)) throw new Error(`Input video not found: ${input}`);
    const status = await ensureServer();
    if (!status.running) {
      const child = spawn('node', ['server.js'], { cwd: path.resolve(path.dirname(new URL(import.meta.url).pathname)), detached: true, stdio: 'ignore' });
      child.unref();
      for (let i=0;i<20;i++) { await new Promise(r=>setTimeout(r,300)); try { const res = await fetch('http://localhost:4173/api/designs'); if (res.ok) break; } catch {} }
    }
    const fd = new FormData();
    fd.append('video', new Blob([fs.readFileSync(input)]), path.basename(input));
    const res = await fetch('http://localhost:4173/api/transcribe', { method:'POST', body: fd });
    const j = await res.json();
    return { content: [{ type:'text', text: JSON.stringify(j, null, 2) }] };
  }
);

server.tool(
  'relo_clone_style',
  'Clone-style lite: analyze a reference video and suggest Relo style/settings to mimic its format/feel.',
  { reference_video_path: z.string().describe('Absolute path to reference video') },
  async (args) => {
    const input = args.reference_video_path;
    if (!fs.existsSync(input)) throw new Error(`Reference video not found: ${input}`);
    const status = await ensureServer();
    if (!status.running) {
      const child = spawn('node', ['server.js'], { cwd: path.resolve(path.dirname(new URL(import.meta.url).pathname)), detached: true, stdio: 'ignore' });
      child.unref();
      for (let i=0;i<20;i++) { await new Promise(r=>setTimeout(r,300)); try { const res = await fetch('http://localhost:4173/api/designs'); if (res.ok) break; } catch {} }
    }
    const fd = new FormData();
    fd.append('video', new Blob([fs.readFileSync(input)]), path.basename(input));
    const res = await fetch('http://localhost:4173/api/clone-style', { method:'POST', body: fd });
    const j = await res.json();
    return { content: [{ type:'text', text: JSON.stringify(j, null, 2) }] };
  }
);

const transport = new StdioServerTransport();
await server.connect(transport);
