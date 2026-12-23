import express from 'express';
import multer from 'multer';
import { spawn } from 'child_process';
import fs from 'fs';
import path from 'path';
import os from 'os';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const upload = multer({ dest: path.join(os.tmpdir(), 'relo-uploads') });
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

function run(cmd, args) {
  return new Promise((resolve, reject) => {
    const p = spawn(cmd, args, { stdio: ['ignore', 'pipe', 'pipe'] });
    let err = '';
    p.stderr.on('data', d => { err += d.toString(); if (err.length > 12000) err = err.slice(-12000); });
    p.on('close', code => code === 0 ? resolve(err) : reject(new Error(err || `${cmd} exited ${code}`)));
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

const uploadFields = upload.fields([{ name: 'video', maxCount: 1 }, { name: 'music', maxCount: 1 }]);

app.post('/api/render', uploadFields, async (req, res) => {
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
    const start = Math.max(0, parseFloat(req.body.start || '0') || 0);
    const duration = Math.max(0, Math.min(300, parseFloat(req.body.duration || '0') || 0));
    const zoom = req.body.zoom === '1' || req.body.zoom === 'true';
    const grade = ['none','cinematic','warm','cool','bw','fade'].includes(req.body.grade) ? req.body.grade : 'cinematic';
    const position = ['bottom','center','top'].includes(req.body.position) ? req.body.position : 'bottom';
    const textSize = ['m','l','xl'].includes(req.body.textSize) ? req.body.textSize : 'l';
    const quality = ['fast','high'].includes(req.body.quality) ? req.body.quality : 'fast';
    const musicVol = Math.max(0, Math.min(1, parseFloat(req.body.musicVol || '0.25') || 0.25));

    const sizeMul = textSize === 'm' ? 0.85 : textSize === 'xl' ? 1.15 : 1;
    design.size = Math.round(design.size * sizeMul);
    design.subSize = Math.round(design.subSize * sizeMul);
    let yTitle = Math.round(H * 0.72);
    let ySub = Math.round(H * 0.86);
    if (position === 'center') { yTitle = Math.round(H * 0.46); ySub = Math.round(H * 0.60); }
    if (position === 'top') { yTitle = Math.round(H * 0.18); ySub = Math.round(H * 0.32); }

    await makeOverlay({ title, subtitle, design, width: W, height: H, outPath: overlay, yTitle, ySub });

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

    const vf = filters.join(',') + ',overlay=0:0[vout]';
    const args = ['-y'];
    if (start > 0) args.push('-ss', String(start));
    args.push('-i', input, '-i', overlay);
    if (music) args.push('-i', music);
    if (duration > 0) args.push('-t', String(duration));

    const hasAudio = await new Promise((resolve) => {
      const p = spawn('ffprobe', ['-v','error','-select_streams','a','-show_entries','stream=codec_type','-of','csv=p=0', input]);
      let outp=''; p.stdout.on('data',d=>outp+=d.toString()); p.on('close',()=>resolve(outp.includes('audio')));
    });

    if (music) {
      if (hasAudio) {
        args.push('-filter_complex', `${vf};[0:a]volume=1.0[a0];[2:a]volume=${musicVol}[a1];[a0][a1]amix=inputs=2:duration=first:dropout_transition=2[aout]`);
        args.push('-map','[vout]','-map','[aout]');
      } else {
        args.push('-filter_complex', `${vf};[1:a]volume=${musicVol}[aout]`);
        args.push('-map','[vout]','-map','[aout]');
      }
    } else {
      args.push('-filter_complex', vf);
      args.push('-map','[vout]');
      if (hasAudio) args.push('-map','0:a?');
    }

    args.push('-c:v','libx264','-preset', quality === 'high' ? 'medium' : 'veryfast','-crf', quality === 'high' ? '20' : '23','-movflags','+faststart');
    if (music || hasAudio) args.push('-c:a','aac','-b:a','160k');
    args.push('-shortest', out);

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
  }
});

app.listen(PORT, () => console.log(`Relo running at http://localhost:${PORT}`));
