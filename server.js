import express from 'express';
import multer from 'multer';
import { spawn } from 'child_process';
import fs from 'fs';
import path from 'path';
import os from 'os';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname));
const app = express();
const upload = multer({ dest: path.join(os.tmpdir(), 'relo-uploads') });
const uploadFields = upload.fields([{ name: 'video', maxCount: 1 }, { name: 'music', maxCount: 1 }]);
const PORT = process.env.PORT || 4173;

app.use(express.json());
app.use(express.static(__dirname));

const DESIGNS = {
  bold:    { name: 'Bold Caption',  fg:'#FFFFFF', box:'#000000', boxAlpha:0.58, size:74, subSize:40 },
  clean:   { name: 'Clean Creator', fg:'#FFFFFF', box:'#000000', boxAlpha:0.28, size:62, subSize:36 },
  neon:    { name: 'Neon Pop',      fg:'#D7FF5F', box:'#0A0A0A', boxAlpha:0.72, size:76, subSize:42 },
  minimal: { name: 'Minimal Pro',   fg:'#FFFFFF', box:'#000000', boxAlpha:0.00, size:60, subSize:36 },
  punch:   { name: 'Podcast Punch', fg:'#FFFFFF', box:'#C62828', boxAlpha:0.85, size:72, subSize:40 },
  gold:    { name: 'Creator Gold',  fg:'#FFD54A', box:'#111111', boxAlpha:0.62, size:72, subSize:40 },
  aqua:    { name: 'Aqua Wave',     fg:'#7CF6E6', box:'#041018', boxAlpha:0.62, size:72, subSize:40 },
  sunset:  { name: 'Sunset',        fg:'#FFB38A', box:'#1A0F0A', boxAlpha:0.62, size:72, subSize:40 },
  frost:   { name: 'Frost',         fg:'#EAF6FF', box:'#0C1A24', boxAlpha:0.45, size:66, subSize:38 },
  mono:    { name: 'Mono',          fg:'#111111', box:'#F5F5F2', boxAlpha:0.88, size:70, subSize:40 },
  lime:    { name: 'Lime Punch',    fg:'#111111', box:'#D7FF5F', boxAlpha:0.90, size:72, subSize:40 },
  rose:    { name: 'Rose',          fg:'#FFE3EC', box:'#2A0F18', boxAlpha:0.60, size:70, subSize:40 },
};

function run(cmd, args, opts={}) {
  return new Promise((resolve, reject) => {
    const p = spawn(cmd, args, { stdio: ['ignore', 'pipe', 'pipe'], ...opts });
    let out = '';
    let err = '';
    p.stdout.on('data', d => { out += d.toString(); if (out.length > 200000) out = out.slice(-200000); });
    p.stderr.on('data', d => { err += d.toString(); if (err.length > 12000) err = err.slice(-12000); });
    p.on('close', code => code === 0 ? resolve({out, err}) : reject(new Error(err || out || `${cmd} exited ${code}`)));
  });
}

function safeText(s='') {
  return String(s).replace(/[\r\n]+/g,' ').trim().slice(0, 100);
}

async function makeOverlay({title, subtitle, design, width, height, outPath, yTitle, ySub}) {
  const py = `
from PIL import Image, ImageDraw, ImageFont
import json,sys
cfg=json.loads(sys.argv[1])
W,H=cfg['width'],cfg['height']
img=Image.new('RGBA',(W,H),(0,0,0,0))
draw=ImageDraw.Draw(img)
def font(size):
    for p in ['/System/Library/Fonts/Supplemental/Arial Bold.ttf','/System/Library/Fonts/Supplemental/Arial.ttf','/Library/Fonts/Arial Bold.ttf','/System/Library/Fonts/Helvetica.ttc']:
        try: return ImageFont.truetype(p,size)
        except: pass
    return ImageFont.load_default()
def wrap(text,f,max_w):
    words=text.split()
    lines=[]; cur=''
    for w in words:
        test=(cur+' '+w).strip()
        b=draw.textbbox((0,0),test,font=f)
        if b[2]-b[0] <= max_w or not cur: cur=test
        else: lines.append(cur); cur=w
    if cur: lines.append(cur)
    return lines[:3]
def draw_block(text,size,center_y,box_alpha,fg):
    if not text: return 0
    f=font(size)
    lines=wrap(text,f,int(W*0.86))
    pad_x,pad_y=28,22
    line_h=int(size*1.25)
    block_h=line_h*len(lines)+pad_y*2
    top=int(center_y-block_h/2)
    if box_alpha>0:
        box=Image.new('RGBA',(W,block_h+10),(0,0,0,0))
        bd=ImageDraw.Draw(box)
        bd.rounded_rectangle([int(W*0.06),0,int(W*0.94),block_h],radius=18,fill=(0,0,0,int(255*box_alpha)))
        img.alpha_composite(box,(0,top))
    y=top+pad_y
    for line in lines:
        b=draw.textbbox((0,0),line,font=f)
        tw=b[2]-b[0]
        x=int((W-tw)/2)
        # stroke
        stroke = (0,0,0,220)
        if sum(fg[:3]) / 3 < 140:
            stroke = (255,255,255,180)
        for dx,dy in [(-2,0),(2,0),(0,-2),(0,2),(-2,-2),(2,2),(-2,2),(2,-2)]:
            draw.text((x+dx,y+dy),line,font=f,fill=stroke)
        draw.text((x,y),line,font=f,fill=fg)
        y+=line_h
    return block_h

fg=tuple(int(cfg['fg'].lstrip('#')[i:i+2],16) for i in (0,2,4))+(255,)
title=cfg.get('title','')
sub=cfg.get('subtitle','')
y_title = int(cfg.get('yTitle', int(H*0.72)))
y_sub = int(cfg.get('ySub', int(H*0.86)))
if title:
    draw_block(title,cfg['size'],y_title,cfg['boxAlpha'],fg)
if sub:
    sub_fg = (255,255,255,255)
    try:
        if sum(fg[:3]) / 3 < 140:
            sub_fg = (20,20,20,255)
    except:
        pass
    draw_block(sub,cfg['subSize'],y_sub,0.35,sub_fg)
img.save(cfg['out'])
`;
  const cfg = JSON.stringify({title, subtitle, width, height, out: outPath, yTitle: yTitle || Math.round(height*0.72), ySub: ySub || Math.round(height*0.86), ...design});
  await run('python3', ['-c', py, cfg]);
}

app.get('/api/designs', (_req,res) => {
  res.json({ designs: Object.entries(DESIGNS).map(([id,v])=>({id,name:v.name})) });
});

async function probeVideo(input){
  try {
    const out = await new Promise((resolve, reject) => {
      const p = spawn('ffprobe',['-v','error','-show_entries','format=duration,size','-show_streams','-of','json',input], {stdio:['ignore','pipe','pipe']});
      let o='',e=''; p.stdout.on('data',d=>o+=d.toString()); p.stderr.on('data',d=>e+=d.toString());
      p.on('close', code => code===0 ? resolve(o) : reject(new Error(e||'ffprobe failed')));
    });
    const j = JSON.parse(out||'{}');
    const v = (j.streams||[]).find(x=>x.codec_type==='video') || {};
    const a = (j.streams||[]).find(x=>x.codec_type==='audio') || {};
    return {
      duration: parseFloat(j.format?.duration||v.duration||0)||0,
      width: v.width||0, height: v.height||0,
      fps: v.r_frame_rate || '',
      hasAudio: !!a.codec_type,
      size: parseInt(j.format?.size||0,10)||0,
    };
  } catch { return { duration:0,width:0,height:0,hasAudio:false,size:0 }; }
}

async function detectSilences(input, noise='-30dB', minDur=0.35){
  try {
    const p = await new Promise((resolve) => {
      const pr = spawn('ffmpeg',['-hide_banner','-i',input,'-af',`silencedetect=noise=${noise}:d=${minDur}`,'-f','null','-']);
      let err=''; pr.stderr.on('data',d=>{err+=d.toString(); if(err.length>30000) err=err.slice(-30000);});
      pr.on('close',()=>resolve(err));
    });
    const silences=[]; let cur={};
    for (const line of p.split('\n')){
      let m=line.match(/silence_start: ([0-9.]+)/); if(m){cur.start=parseFloat(m[1]);}
      m=line.match(/silence_end: ([0-9.]+) \| silence_duration: ([0-9.]+)/); if(m){cur.end=parseFloat(m[1]); cur.duration=parseFloat(m[2]); silences.push({...cur}); cur={};}
    }
    return silences;
  } catch { return []; }
}

function keepSegments(duration, silences, pad=0.12){
  const keeps=[]; let pos=0;
  for (const s of silences){
    const start=Math.max(0,(s.start||0)+pad);
    const end=Math.max(start,(s.end||duration)-pad);
    if (start-pos >= 0.25) keeps.push({start:pos,end:start});
    pos=Math.max(pos,end);
  }
  if (duration-pos >= 0.25) keeps.push({start:pos,end:duration});
  return keeps.filter(k=>k.end-k.start>=0.25);
}

function makeSfxWav(type, outPath){
  // generate simple local sfx with ffmpeg
  const filters = {
    pop: "sine=f=180:duration=0.08,afade=t=in:st=0:d=0.01,afade=t=out:st=0.03:d=0.05,volume=0.7",
    whoosh: "anoisesrc=d=0.22:c=white:r=44100:a=0.2,afade=t=in:st=0:d=0.04,afade=t=out:st=0.08:d=0.14,highpass=f=800,lowpass=f=5000,volume=0.35",
    click: "sine=f=1200:duration=0.03,afade=t=out:st=0:d=0.03,volume=0.4",
    riser: "aevalsrc=sin(2*PI*(220+t*1200)*t):s=44100:d=0.35,afade=t=in:st=0:d=0.05,afade=t=out:st=0.2:d=0.15,volume=0.25"
  };
  const f = filters[type] || filters.pop;
  return run('ffmpeg',['-y','-f','lavfi','-i',f,'-ac','2',outPath]);
}

async function buildSfxTrack(events, duration, outPath){
  // events: [{type, at}]
  if(!events.length) return null;
  const tmp=os.tmpdir();
  const inputs=[]; const parts=[];
  for (let i=0;i<events.length;i++){
    const e=events[i];
    const p=path.join(tmp,`relo-sfx-${Date.now()}-${i}-${e.type}.wav`);
    await makeSfxWav(e.type,p);
    inputs.push('-i',p);
    const delay=Math.max(0,Math.round((e.at||0)*1000));
    parts.push(`[${i}:a]adelay=${delay}|${delay}[s${i}]`);
  }
  const mix = parts.map((_,i)=>`[s${i}]`).join('') + `amix=inputs=${events.length}:normalize=0,atrim=0:${Math.max(duration,1)},volume=1[a]`;
  const args=['-y', ...inputs.join(' ').split(' '), '-filter_complex', parts.join(';') + ';' + mix, '-map','[a]', outPath];
  await run('ffmpeg', args);
  for (const f of inputs.filter(x=>x!=='-i')) { try{fs.unlinkSync(f);}catch{} }
  return outPath;
}

function parseTimedCaptions(inputText, totalDuration=10){
  const text = String(inputText||'').replace(/\r/g,'').trim();
  if(!text) return [];
  // JSON segments [{start,end,text}] or whisper json
  try {
    const j = JSON.parse(text);
    const arr = Array.isArray(j) ? j : (Array.isArray(j.segments) ? j.segments : (Array.isArray(j.words) ? j.words : null));
    if (arr) {
      // if words, group into chunks
      if (arr.length && arr[0].word && !arr[0].text) {
        return groupWordsToCaptions(arr.map(w=>({word:String(w.word||'').trim(), start:+(w.start||0), end:+(w.end||((+w.start||0)+0.3))})), 4);
      }
      return arr.map(s=>({start:+(s.start||0), end:+(s.end||((+s.start||0)+2)), text:String(s.text||s.word||'').trim()})).filter(s=>s.text && s.end>s.start);
    }
  } catch {}
  // SRT/VTT
  if (/-->/.test(text)) {
    const blocks = text.replace(/^WEBVTT.*\n+/,'').split(/\n\n+/);
    const out=[];
    for (const b of blocks){
      const lines=b.split('\n').map(x=>x.trim()).filter(Boolean);
      const tline = lines.find(l=>l.includes('-->'));
      if(!tline) continue;
      const m=tline.match(/(\d+:)?(\d+):(\d+)[,.](\d+)\s*-->\s*(\d+:)?(\d+):(\d+)[,.](\d+)/);
      if(!m) continue;
      const p=(h,mi,s,ms)=>((parseInt(h||'0')*3600)+(parseInt(mi)*60)+parseInt(s)+(parseInt(ms)/1000));
      const start=p(m[1],m[2],m[3],m[4]); const end=p(m[5],m[6],m[7],m[8]);
      const txt = lines.filter(l=>l!==tline && !/^\d+$/.test(l)).join(' ').trim();
      if(txt) out.push({start,end,text:txt});
    }
    if(out.length) return out;
  }
  // plain text -> timed chunks
  const words = text.split(/\s+/).filter(Boolean);
  const chunks=[]; let cur=[]; 
  for (const w of words){ cur.push(w); if(cur.length>=4){ chunks.push(cur.join(' ')); cur=[]; } }
  if(cur.length) chunks.push(cur.join(' '));
  const dur = Math.max(1.0, Math.min(2.4, (totalDuration||chunks.length*1.6)/Math.max(1,chunks.length)));
  let t=0;
  return chunks.map(c=>{ const s=t; const e=t+dur; t=e; return {start:s,end:e,text:c}; });
}

function groupWordsToCaptions(words, n=4){
  const out=[]; let cur=[]; 
  for (const w of words){
    if(!w.word) continue;
    cur.push(w);
    if (cur.length >= n){
      out.push({start:cur[0].start, end:cur[cur.length-1].end || (cur[cur.length-1].start+0.3), text:cur.map(x=>x.word).join(' ').trim()});
      cur=[];
    }
  }
  if(cur.length) out.push({start:cur[0].start, end:cur[cur.length-1].end || (cur[cur.length-1].start+0.4), text:cur.map(x=>x.word).join(' ').trim()});
  return out.filter(x=>x.text);
}

async function transcribeWithWhisper(input){
  // uses mlx_whisper (Apple Silicon) from local venv
  const venvPy = path.join(ROOT, '.venv', 'bin', 'python');
  const py = fs.existsSync(venvPy) ? venvPy : 'python3';
  // ensure extension for ffmpeg decoder
  let src = input;
  let tmpCopy = null;
  if (!path.extname(input)) {
    tmpCopy = input + '.mp4';
    try { fs.copyFileSync(input, tmpCopy); src = tmpCopy; } catch {}
  }
  const code = `import json, sys
try:
    import mlx_whisper
    r = mlx_whisper.transcribe(sys.argv[1], path_or_hf_repo='mlx-community/whisper-tiny-mlx', word_timestamps=True)
    words=[]
    segs=[]
    for s in r.get('segments',[]):
        seg={'start':float(s.get('start',0) or 0),'end':float(s.get('end',0) or 0),'text':(s.get('text') or '').strip()}
        segs.append(seg)
        for w in s.get('words',[]):
            words.append({'word':(w.get('word') or '').strip(),'start':float(w.get('start',0) or 0),'end':float(w.get('end',0) or 0)})
    print(json.dumps({'text':(r.get('text') or '').strip(),'segments':segs,'words':words}))
except Exception as e:
    import traceback
    print(json.dumps({'error':str(e), 'trace': traceback.format_exc()[-500:]}))
`;
  const tmpPy = path.join(os.tmpdir(), `relo-transcribe-${Date.now()}.py`);
  fs.writeFileSync(tmpPy, code);
  try {
    const {out, err} = await run(py, [tmpPy, src]);
    const raw = String(out || '').trim();
    const line = raw.split('\n').filter(Boolean).pop() || '{}';
    let j;
    try { j = JSON.parse(line); } catch { throw new Error('Transcribe parse failed: ' + raw.slice(-300) + ' | err:' + String(err||'').slice(-300)); }
    if (j.error) throw new Error(j.error);
    return { text: j.text || '', segments: Array.isArray(j.segments)?j.segments:[], words: Array.isArray(j.words)?j.words:[] };
  } finally {
    try{fs.unlinkSync(tmpPy);}catch{}
    if (tmpCopy) { try{fs.unlinkSync(tmpCopy);}catch{} }
  }
}

function computeWordCutSegments(words, duration, pad=0.08, maxGap=0.45){
  // keep spans where words exist; remove long gaps
  const cleaned = (words||[]).filter(w=>String(w.word||'').trim() && isFinite(w.start) && isFinite(w.end)).sort((a,b)=>a.start-b.start);
  if (!cleaned.length) return [];
  const segs=[];
  let s=Math.max(0, cleaned[0].start - pad);
  let e=Math.min(duration||cleaned[0].end, cleaned[0].end + pad);
  for (let i=1;i<cleaned.length;i++){
    const w=cleaned[i];
    const gap = w.start - e;
    if (gap > maxGap){
      segs.push({start:s,end:Math.max(s,e)});
      s=Math.max(0, w.start - pad);
    }
    e=Math.max(e, Math.min(duration||w.end+pad, w.end + pad));
  }
  segs.push({start:s,end:Math.max(s, Math.min(duration||e, e))});
  return segs.filter(x=>x.end-x.start>=0.25);
}

async function renderCutFromSegments(input, segments, outPath){
  // cut and concat segments using ffmpeg filter_complex
  if(!segments.length) throw new Error('No segments to keep');
  const segs = segments.slice(0,60); // safety
  const hasAudio = await new Promise((resolve) => {
    const p = spawn('ffprobe', ['-v','error','-select_streams','a','-show_entries','stream=codec_type','-of','csv=p=0', input]);
    let outp=''; p.stdout.on('data',d=>outp+=d.toString()); p.on('close',()=>resolve(outp.includes('audio')));
  });
  let parts, concat, args;
  if (hasAudio) {
    parts = segs.map((s,i)=>`[0:v]trim=start=${s.start.toFixed(3)}:end=${s.end.toFixed(3)},setpts=PTS-STARTPTS[v${i}];[0:a]atrim=start=${s.start.toFixed(3)}:end=${s.end.toFixed(3)},asetpts=PTS-STARTPTS[a${i}]`).join(';');
    concat = segs.map((_,i)=>`[v${i}][a${i}]`).join('') + `concat=n=${segs.length}:v=1:a=1[v][a]`;
    args=['-y','-i',input,'-filter_complex', parts+';'+concat, '-map','[v]','-map','[a]','-c:v','libx264','-preset','veryfast','-crf','23','-c:a','aac','-b:a','160k','-movflags','+faststart', outPath];
  } else {
    parts = segs.map((s,i)=>`[0:v]trim=start=${s.start.toFixed(3)}:end=${s.end.toFixed(3)},setpts=PTS-STARTPTS[v${i}]`).join(';');
    concat = segs.map((_,i)=>`[v${i}]`).join('') + `concat=n=${segs.length}:v=1:a=0[v]`;
    args=['-y','-i',input,'-filter_complex', parts+';'+concat, '-map','[v]','-c:v','libx264','-preset','veryfast','-crf','23','-movflags','+faststart', outPath];
  }
  await run('ffmpeg', args);
  return outPath;
}

async function makeCaptionOverlays(captions, design, W, H, yPos, tmpDir, id, totalDur=10){
  const py = `
from PIL import Image, ImageDraw, ImageFont
import json,sys,os
cfg=json.loads(sys.argv[1])
W,H=cfg['W'],cfg['H']
def font(size):
    for p in ['/System/Library/Fonts/Supplemental/Arial Bold.ttf','/System/Library/Fonts/Supplemental/Arial.ttf','/Library/Fonts/Arial Bold.ttf','/System/Library/Fonts/Helvetica.ttc']:
        try: return ImageFont.truetype(p,size)
        except: pass
    return ImageFont.load_default()
def wrap(draw,text,f,max_w):
    words=text.split(); lines=[]; cur=''
    for w in words:
        test=(cur+' '+w).strip()
        b=draw.textbbox((0,0),test,font=f)
        if b[2]-b[0] <= max_w or not cur: cur=test
        else: lines.append(cur); cur=w
    if cur: lines.append(cur)
    return lines[:3]
fg=tuple(int(cfg['fg'].lstrip('#')[i:i+2],16) for i in (0,2,4))+(255,)
sub_fg=(255,255,255,255) if sum(fg[:3])/3>=140 else (20,20,20,255)
stroke=(0,0,0,220) if sum(fg[:3])/3>=140 else (255,255,255,180)
for i,c in enumerate(cfg['captions']):
    img=Image.new('RGBA',(W,H),(0,0,0,0))
    draw=ImageDraw.Draw(img)
    text=c['text']
    size=cfg['size']
    f=font(size)
    lines=wrap(draw,text,f,int(W*0.86))
    pad_x,pad_y=28,22
    line_h=int(size*1.25)
    block_h=line_h*len(lines)+pad_y*2
    top=int(cfg['y']-block_h/2)
    if cfg['boxAlpha']>0:
        box=Image.new('RGBA',(W,block_h+10),(0,0,0,0))
        bd=ImageDraw.Draw(box)
        bd.rounded_rectangle([int(W*0.06),0,int(W*0.94),block_h],radius=18,fill=(0,0,0,int(255*cfg['boxAlpha'])))
        img.alpha_composite(box,(0,top))
    y=top+pad_y
    for line in lines:
        b=draw.textbbox((0,0),line,font=f); tw=b[2]-b[0]; x=int((W-tw)/2)
        for dx,dy in [(-2,0),(2,0),(0,-2),(0,2),(-2,-2),(2,2),(-2,2),(2,-2)]:
            draw.text((x+dx,y+dy),line,font=f,fill=stroke)
        draw.text((x,y),line,font=f,fill=fg)
        y+=line_h
    out=os.path.join(cfg['dir'], f"{cfg['id']}-cap-{i}.png")
    img.save(out)
# transparent empty frame
Image.new('RGBA',(W,H),(0,0,0,0)).save(os.path.join(cfg['dir'], f"{cfg['id']}-cap-empty.png"))
`;
  const cfg = JSON.stringify({W,H,fg:design.fg,boxAlpha:design.boxAlpha,size:Math.round((design.size||72)*0.8),y:yPos,captions,captionsCount:captions.length,dir:tmpDir,id});
  await run('python3',['-c',py,cfg]);

  // build a single caption timeline video (black bg, colorkeyed) so we overlay once
  const listPath = path.join(tmpDir, `relo-caps-${id}.txt`);
  const empty = path.join(tmpDir, `${id}-cap-empty.png`);
  // make black-bg versions (for colorkey)
  // regenerate as black background by converting alpha over black via ffmpeg later; simpler: rebuild PNGs on black bg
  const py2 = `
from PIL import Image
import json,sys,os
cfg=json.loads(sys.argv[1])
W,H=cfg['W'],cfg['H']
for i in range(cfg['n']):
    p=os.path.join(cfg['dir'], f"{cfg['id']}-cap-{i}.png")
    if os.path.exists(p):
        img=Image.open(p).convert('RGBA')
        bg=Image.new('RGBA',(W,H),(2,2,2,255))
        bg.alpha_composite(img)
        bg.convert('RGB').save(p.replace('.png','.jpg'), quality=95)
Image.new('RGB',(W,H),(2,2,2)).save(os.path.join(cfg['dir'], f"{cfg['id']}-cap-empty.jpg"), quality=95)
`;
  await run('python3',['-c',py2, JSON.stringify({W,H,dir:tmpDir,id,n:captions.length})]);

  const emptyJpg = path.join(tmpDir, `${id}-cap-empty.jpg`);
  const entries = [];
  let t = 0;
  for (let i=0;i<captions.length;i++){
    const c = captions[i];
    const start = Math.max(0, +c.start||0);
    const end = Math.max(start+0.2, +c.end|| (start+1.5));
    if (start > t) entries.push({file: emptyJpg, dur: start - t});
    entries.push({file: path.join(tmpDir, `${id}-cap-${i}.jpg`), dur: Math.max(0.2, end - Math.max(t,start))});
    t = Math.max(t, end);
  }
  if (t < totalDur) entries.push({file: emptyJpg, dur: Math.max(0.1, totalDur - t)});
  if (!entries.length) entries.push({file: emptyJpg, dur: Math.max(0.1,totalDur)});
  let list = '';
  for (const e of entries){ list += `file '${e.file.replace(/'/g,"'\\''")}'\n` + `duration ${e.dur.toFixed(3)}\n`; }
  const last = entries[entries.length-1];
  list += `file '${last.file.replace(/'/g,"'\\''")}'\n`;
  fs.writeFileSync(listPath, list);
  const outVid = path.join(tmpDir, `relo-caps-${id}.mp4`);
  await run('ffmpeg',['-y','-f','concat','-safe','0','-i',listPath,'-vf','fps=30,format=yuv420p','-c:v','libx264','-preset','veryfast','-crf','23','-t', String(totalDur), outVid]);
  // clean
  for (let i=0;i<captions.length;i++){ try{fs.unlinkSync(path.join(tmpDir, `${id}-cap-${i}.png`));}catch{} try{fs.unlinkSync(path.join(tmpDir, `${id}-cap-${i}.jpg`));}catch{} }
  try{fs.unlinkSync(empty);}catch{}; try{fs.unlinkSync(emptyJpg);}catch{}; try{fs.unlinkSync(listPath);}catch{}
  return { video: outVid, colorkey: true };
}

app.get('/api/analyze', async (req,res)=>{
  // lightweight analyze via query ?path= not supported; use POST in real use
  res.json({ ok:true, note:'POST /api/analyze with multipart video' });
});

app.post('/api/analyze', uploadFields, async (req,res)=>{
  const input=req.files?.video?.[0]?.path;
  if(!input) return res.status(400).json({error:'Upload a video file.'});
  try {
    const info=await probeVideo(input);
    const silences=await detectSilences(input,'-30dB',0.35);
    const keeps=keepSegments(info.duration||0,silences,0.12);
    res.json({ ok:true, ...info, silences: silences.slice(0,50), keepSegments: keeps.slice(0,100) });
  } catch(e){
    res.status(500).json({error:'Analyze failed', detail:String(e.message||e).slice(-300)});
  } finally { fs.unlink(input,()=>{}); }
});

app.post('/api/transcribe', uploadFields, async (req,res)=>{
  const input=req.files?.video?.[0]?.path;
  if(!input) return res.status(400).json({error:'Upload a video file.'});
  const ext = path.extname(req.files?.video?.[0]?.originalname || '') || '.mp4';
  const input2 = input + ext;
  try {
    try{fs.copyFileSync(input, input2);}catch{ /* fallback */ }
    const src = fs.existsSync(input2) ? input2 : input;
    const t = await transcribeWithWhisper(src);
    const info = await probeVideo(src);
    const segments = t.segments || [];
    const words = t.words || [];
    const cutSegments = computeWordCutSegments(words, info.duration || 0, 0.08, 0.45);
    res.json({ ok:true, text:t.text||'', segments, words, suggestedCutSegments: cutSegments, duration: info.duration });
  } catch(e){
    res.status(500).json({error:'Transcribe failed', detail:String(e.message||e).slice(-500)});
  } finally { fs.unlink(input,()=>{}); try{fs.unlinkSync(input2);}catch{} }
});

app.post('/api/clone-style', uploadFields, async (req,res)=>{
  const input=req.files?.video?.[0]?.path;
  if(!input) return res.status(400).json({error:'Upload a reference video file.'});
  try {
    const info=await probeVideo(input);
    const aspect = info.width && info.height ? (info.width >= info.height ? '16:9':'9:16') : '9:16';
    // simple heuristics "clone" (style preset suggestion)
    const suggestion = {
      aspect,
      design: aspect==='9:16' ? 'bold' : 'clean',
      grade: 'cinematic',
      position: 'bottom',
      textSize: 'l',
      zoom: 1,
      quality: 'fast',
      notes: 'Style clone lite: inferred aspect and suggested defaults from reference video.'
    };
    res.json({ ok:true, reference: info, suggestion });
  } catch(e){
    res.status(500).json({error:'Clone-style failed', detail:String(e.message||e).slice(-300)});
  } finally { fs.unlink(input,()=>{}); }
});

app.post('/api/render', upload.fields([{ name: 'video', maxCount: 1 }, { name: 'music', maxCount: 1 }]), async (req, res) => {
  const input = req.files?.video?.[0]?.path;
  const music = req.files?.music?.[0]?.path;
  if (!input) return res.status(400).json({ error: 'Upload a video file.' });
  const tmp = os.tmpdir();
  const id = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const overlay = path.join(tmp, `relo-overlay-${id}.png`);
  const out = path.join(tmp, `relo-${id}.mp4`);
  try {
    const design = { ...(DESIGNS[req.body.design] || DESIGNS.bold) };
    const title = safeText(req.body.title || '');
    const subtitle = safeText(req.body.subtitle || '');
    const aspect = req.body.aspect === '16:9' ? '16:9' : '9:16';
    const W = aspect === '16:9' ? 1920 : 1080;
    const H = aspect === '16:9' ? 1080 : 1920;
    let start = Math.max(0, parseFloat(req.body.start || '0') || 0);
    let duration = Math.max(0, Math.min(300, parseFloat(req.body.duration || '0') || 0));
    const zoom = req.body.zoom === '1' || req.body.zoom === 'true';
    const grade = ['none','cinematic','warm','cool','bw','fade'].includes(req.body.grade) ? req.body.grade : 'cinematic';
    const position = ['bottom','center','top'].includes(req.body.position) ? req.body.position : 'bottom';
    const textSize = ['m','l','xl'].includes(req.body.textSize) ? req.body.textSize : 'l';
    const quality = ['fast','high'].includes(req.body.quality) ? req.body.quality : 'fast';
    const musicVol = Math.max(0, Math.min(1, parseFloat(req.body.musicVol || '0.25') || 0.25));
    const silenceCut = req.body.silenceCut === '1' || req.body.silenceCut === 'true';
    const transcriptCut = req.body.transcriptCut === '1' || req.body.transcriptCut === 'true';
    const autoCaptions = req.body.autoCaptions === '1' || req.body.autoCaptions === 'true';
    const noiseDb = String(req.body.noiseDb || '-30dB');
    const minSilence = Math.max(0.1, parseFloat(req.body.minSilence || '0.35') || 0.35);
    const captionsText = String(req.body.captions || '').trim();
    const sfx = ['none','pop','whoosh','auto'].includes(req.body.sfx) ? req.body.sfx : 'none';

    const sizeMul = textSize === 'm' ? 0.85 : textSize === 'xl' ? 1.15 : 1;
    design.size = Math.round(design.size * sizeMul);
    design.subSize = Math.round(design.subSize * sizeMul);
    let yTitle = Math.round(H * 0.72);
    let ySub = Math.round(H * 0.86);
    if (position === 'center') { yTitle = Math.round(H * 0.46); ySub = Math.round(H * 0.60); }
    if (position === 'top') { yTitle = Math.round(H * 0.18); ySub = Math.round(H * 0.32); }

    let workInput = input;
    let transcript = null;
    let transcriptWords = [];
    let transcriptSegments = [];

    // transcript-based cut (word-level) and/or auto captions
    if (transcriptCut || (autoCaptions && !captionsText)) {
      try {
        transcript = await transcribeWithWhisper(input);
        transcriptWords = transcript.words || [];
        transcriptSegments = transcript.segments || [];
        if (transcriptCut && transcriptWords.length) {
          const info = await probeVideo(input);
          const cutSegs = computeWordCutSegments(transcriptWords, info.duration || 0, 0.08, 0.45);
          if (cutSegs.length > 0) {
            const cutPath = path.join(tmp, `relo-cut-${id}.mp4`);
            await renderCutFromSegments(input, cutSegs, cutPath);
            workInput = cutPath;
            start = 0; duration = 0; // new timeline
          }
        }
      } catch (e) {
        console.error('Transcript pipeline warning:', e.message || e);
      }
    }

    // silence-cut (lite): only when no transcript cut
    if (silenceCut && !(transcriptCut && workInput !== input)) {
      const info = await probeVideo(workInput);
      const silences = await detectSilences(workInput, noiseDb, minSilence);
      const keeps = keepSegments(info.duration || 0, silences, 0.12);
      if (keeps.length) {
        const main = keeps.sort((a,b)=>(b.end-b.start)-(a.end-a.start))[0];
        if (start === 0 && duration === 0) { start = main.start; duration = Math.max(0, main.end - main.start); }
      }
    }

    // captions source priority: explicit captionsText -> auto transcript
    let captionSource = captionsText;
    let timedCaptions = [];
    if (captionSource) {
      const infoC = await probeVideo(workInput);
      timedCaptions = parseTimedCaptions(captionSource, duration || infoC.duration || 30);
    } else if (autoCaptions && transcript) {
      if (transcriptWords && transcriptWords.length && workInput === input) {
        timedCaptions = groupWordsToCaptions(transcriptWords.map(w=>({word:String(w.word||'').trim(), start:+w.start||0, end:+w.end||((+w.start||0)+0.3)})), 4);
      } else if (transcriptSegments && transcriptSegments.length) {
        // cut changed timeline; place segments sequentially by text
        const info2 = await probeVideo(workInput);
        const total = duration || info2.duration || 30;
        timedCaptions = parseTimedCaptions(transcript.text || transcriptSegments.map(s=>s.text).join(' '), total);
      } else if (transcript.text) {
        const info2 = await probeVideo(workInput);
        timedCaptions = parseTimedCaptions(transcript.text, duration || info2.duration || 30);
      }
    }

    const overlayTitle = title || (!timedCaptions.length && (captionSource || transcript?.text) ? String(captionSource || transcript?.text || '').split(/\s+/).slice(0,8).join(' ') : '');
    await makeOverlay({ title: overlayTitle, subtitle, design, width: W, height: H, outPath: overlay, yTitle, ySub });

    const captionOverlays = timedCaptions.length ? await makeCaptionOverlays(timedCaptions.slice(0,60), design, W, H, ySub, tmp, id, (duration || (await probeVideo(workInput)).duration || 10)) : null;
    const captionVideo = captionOverlays && captionOverlays.video ? captionOverlays.video : null;

    const filters = [`scale=${W}:${H}:force_original_aspect_ratio=increase`,`crop=${W}:${H}`];
    if (zoom) {
      // subtle slow zoom in
      filters.push("zoompan=z='min(zoom+0.0008,1.06)':d=1:x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':s=" + W + "x" + H + ",fps=30");
    } else {
      filters.push('fps=30');
    }
    if (grade === 'cinematic') filters.push('eq=contrast=1.06:saturation=1.12:brightness=-0.01');
    if (grade === 'warm') filters.push('eq=contrast=1.04:saturation=1.18:gamma_r=1.03:gamma_b=0.97');
    if (grade === 'cool') filters.push('eq=contrast=1.04:saturation=1.05:gamma_r=0.97:gamma_b=1.04');
    if (grade === 'bw') filters.push('hue=s=0,eq=contrast=1.08');
    if (grade === 'fade') filters.push('eq=contrast=1.02:saturation=1.05:brightness=0.01','format=yuv420p');
    filters.push('format=yuv420p');

    const hasAudio = await new Promise((resolve) => {
      const p = spawn('ffprobe', ['-v','error','-select_streams','a','-show_entries','stream=codec_type','-of','csv=p=0', workInput]);
      let outp=''; p.stdout.on('data',d=>outp+=d.toString()); p.on('close',()=>resolve(outp.includes('audio')));
    });

    let sfxPath = null;
    if (sfx !== 'none') {
      sfxPath = path.join(tmp, `relo-sfx-${id}.wav`);
      const renderDur = duration > 0 ? duration : Math.max(1, (await probeVideo(workInput)).duration - start);
      const events = [];
      if (sfx === 'pop' || sfx === 'auto') events.push({type:'pop', at:0.15});
      if (sfx === 'whoosh' || sfx === 'auto') events.push({type:'whoosh', at:Math.min(0.8, Math.max(0.2, renderDur*0.15))});
      if (sfx === 'auto') {
        for (let t=2.0; t < renderDur-0.3; t+=2.0) events.push({type:'click', at:t});
      }
      await buildSfxTrack(events, renderDur, sfxPath);
    }

    // build inputs: 0 video, 1 base overlay, then music, then sfx (caption video is a second pass for reliability)
    const renderDur = duration > 0 ? duration : Math.max(1, (await probeVideo(workInput)).duration - start);
    const args = ['-y'];
    if (start > 0) args.push('-ss', String(start));
    args.push('-i', workInput);
    args.push('-i', overlay);
    let musicIdx = -1, sfxIdx = -1;
    const baseCount = 2;
    if (music) { musicIdx = baseCount; args.push('-i', music); }
    if (sfxPath) { sfxIdx = baseCount + (music ? 1 : 0); args.push('-i', sfxPath); }
    if (duration > 0) args.push('-t', String(duration));
    else args.push('-t', String(renderDur));

    let vgraph = `[0:v]${filters.join(',')}[v0];[v0][1:v]overlay=0:0:eof_action=repeat[vout]`;
    let agraph = '';
    const aLabels = [];
    if (hasAudio) { agraph += `;[0:a]volume=1.0[a0]`; aLabels.push('[a0]'); }
    if (musicIdx >= 0) { agraph += `;[${musicIdx}:a]volume=${musicVol}[am]`; aLabels.push('[am]'); }
    if (sfxIdx >= 0) { agraph += `;[${sfxIdx}:a]volume=0.8[asfx]`; aLabels.push('[asfx]'); }
    if (aLabels.length > 1) {
      agraph += `;${aLabels.join('')}amix=inputs=${aLabels.length}:duration=first:dropout_transition=2[aout]`;
    } else if (aLabels.length === 1) {
      agraph += `;${aLabels[0]}anull[aout]`;
    }

    const filter = vgraph + agraph;
    args.push('-filter_complex', filter, '-map','[vout]');
    if (aLabels.length) args.push('-map','[aout]');
    args.push('-c:v','libx264','-preset', quality === 'high' ? 'medium' : 'veryfast','-crf', quality === 'high' ? '20' : '23','-movflags','+faststart');
    if (aLabels.length) args.push('-c:a','aac','-b:a','160k');
    args.push('-shortest', out);

    await run('ffmpeg', args);

    // pass 2: burn timed captions (single overlay) if present
    if (captionVideo && fs.existsSync(out)) {
      const out2 = path.join(tmp, `relo-cap-${id}.mp4`);
      const capArgs = ['-y','-i', out, '-i', captionVideo, '-filter_complex', "[1:v]colorkey=0x020202:0.08:0.0[cap];[0:v][cap]overlay=0:0:eof_action=repeat[vout]", '-map','[vout]','-map','0:a?','-c:v','libx264','-preset', quality === 'high' ? 'medium' : 'veryfast','-crf', quality === 'high' ? '20' : '23','-c:a','copy','-movflags','+faststart', out2];
      await run('ffmpeg', capArgs);
      try{fs.unlinkSync(out);}catch{}
      fs.renameSync(out2, out);
    }

    await run('ffmpeg', args);

    res.setHeader('Content-Type','video/mp4');
    res.setHeader('Content-Disposition', 'attachment; filename="relo-export.mp4"');
    fs.createReadStream(out).on('close', ()=>{ fs.unlink(out, ()=>{}); }).pipe(res);
  } catch (e) {
    console.error(e);
    const msg = String(e.message || '');
    res.status(500).json({ error: 'Render failed. Try a shorter clip or different file.' , detail: msg.slice(-500) });
  } finally {
    fs.unlink(input, ()=>{});
    if (music) fs.unlink(music, ()=>{});
    fs.unlink(overlay, ()=>{});
    try{ if (typeof workInput !== 'undefined' && workInput && workInput !== input) fs.unlinkSync(workInput);}catch{}
    try{ if (typeof assPath !== 'undefined' && assPath) fs.unlinkSync(assPath);}catch{}
    try{ if (typeof sfxPath !== 'undefined' && sfxPath) fs.unlinkSync(sfxPath);}catch{}
    try{ if (typeof captionVideo !== 'undefined' && captionVideo) fs.unlinkSync(captionVideo);}catch{}
  }
});

app.listen(PORT, () => console.log(`Relo running at http://localhost:${PORT}`));
