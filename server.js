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

function parseTranscriptToAss(text, W, H, styleName='bold'){
  // very small caption generator: split words into lines and show chunks
  const clean = String(text||'').replace(/\r/g,'').trim();
  if(!clean) return null;
  const words = clean.split(/\s+/).filter(Boolean);
  const chunks=[]; let cur=[]; 
  for (const w of words){ cur.push(w); if(cur.length>=4){ chunks.push(cur.join(' ')); cur=[]; } }
  if(cur.length) chunks.push(cur.join(' '));
  const dur = Math.max(1.2, Math.min(2.2, 8/Math.max(1,chunks.length)));
  const style = (DESIGNS[styleName]||DESIGNS.bold);
  const primary = style.fg.replace('#','');
  const bb = primary.length===6 ? `&H00${primary.slice(4,6)}${primary.slice(2,4)}${primary.slice(0,2)}` : '&H00FFFFFF';
  const header = `[Script Info]\nScriptType: v4.00+\nPlayResX: ${W}\nPlayResY: ${H}\n\n[V4+ Styles]\nFormat: Name,Fontname,Fontsize,PrimaryColour,SecondaryColour,OutlineColour,BackColour,Bold,Italic,Underline,StrikeOut,ScaleX,ScaleY,Spacing,Angle,BorderStyle,Outline,Shadow,Alignment,MarginL,MarginR,MarginV,Encoding\nStyle: Relo,Arial,${Math.round((style.size||72)*0.75)},${bb},&H000000FF,&H00000000,&H64000000,1,0,0,0,100,100,0,0,3,2,0,2,60,60,90,1\n\n[Events]\nFormat: Layer,Start,End,Style,Name,MarginL,MarginR,MarginV,Effect,Text\n`;
  let t=0; let body='';
  for (const c of chunks){
    const s=t; const e=t+dur; t=e;
    const fmt = (x)=>{const hh=Math.floor(x/3600), mm=Math.floor((x%3600)/60), ss=Math.floor(x%60), cs=Math.floor((x%1)*100); return `${hh}:${String(mm).padStart(2,'0')}:${String(ss).padStart(2,'0')}.${String(cs).padStart(2,'0')}`;};
    const txt = c.replace(/,/g,' ').replace(/\n/g,' ');
    body += `Dialogue: 0,${fmt(s)},${fmt(e)},Relo,,0,0,0,,{\\fad(80,80)}${txt}\n`;
  }
  return header+body;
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

    // silence-cut (lite): trim leading/trailing silence
    if (silenceCut) {
      const info = await probeVideo(input);
      const silences = await detectSilences(input, noiseDb, minSilence);
      const keeps = keepSegments(info.duration || 0, silences, 0.12);
      if (keeps.length) {
        // use the main keep window (largest segment) for robustness
        const main = keeps.sort((a,b)=>(b.end-b.start)-(a.end-a.start))[0];
        if (start === 0 && duration === 0) { start = main.start; duration = Math.max(0, main.end - main.start); }
      }
    }

    // captions: ffmpeg build may not have libass; fall back to using transcript as title text
    let captionsAsTitle = '';
    if (captionsText && !title && !subtitle) {
      const words = captionsText.split(/\s+/).filter(Boolean);
      captionsAsTitle = words.slice(0,8).join(' ');
      // keep full captions for potential future use
    }
    const assPath = null; // libass not guaranteed in this ffmpeg build

    const overlayTitle = title || captionsAsTitle || '';
    await makeOverlay({ title: overlayTitle, subtitle, design, width: W, height: H, outPath: overlay, yTitle, ySub });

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

    let vf = filters.join(',') + ',overlay=0:0';
    vf += '[vout]';

    const args = ['-y'];
    if (start > 0) args.push('-ss', String(start));
    args.push('-i', input, '-i', overlay);
    if (music) args.push('-i', music);
    if (duration > 0) args.push('-t', String(duration));

    const hasAudio = await new Promise((resolve) => {
      const p = spawn('ffprobe', ['-v','error','-select_streams','a','-show_entries','stream=codec_type','-of','csv=p=0', input]);
      let outp=''; p.stdout.on('data',d=>outp+=d.toString()); p.on('close',()=>resolve(outp.includes('audio')));
    });

    let filterScriptPath = null;
    const useFilterScript = false;
    let sfxPath = null;
    if (sfx !== 'none') {
      sfxPath = path.join(tmp, `relo-sfx-${id}.wav`);
      const renderDur = duration > 0 ? duration : Math.max(1, (await probeVideo(input)).duration - start);
      const events = [];
      if (sfx === 'pop' || sfx === 'auto') events.push({type:'pop', at:0.15});
      if (sfx === 'whoosh' || sfx === 'auto') events.push({type:'whoosh', at:Math.min(0.8, Math.max(0.2, renderDur*0.15))});
      if (sfx === 'auto') {
        for (let t=2.0; t < renderDur-0.3; t+=2.0) events.push({type:'click', at:t});
      }
      await buildSfxTrack(events, renderDur, sfxPath);
    }

    if (music && sfxPath) {
      // video + original? + music + sfx
      const aLabels = [];
      let filter = `${vf};`;
      let idx = 2; // 0 video 1 overlay 2 music 3 sfx
      if (hasAudio) { filter += `[0:a]volume=1.0[a0];`; aLabels.push('[a0]'); }
      filter += `[2:a]volume=${musicVol}[m];`; aLabels.push('[m]');
      filter += `[3:a]volume=0.8[sfx];`; aLabels.push('[sfx]');
      filter += `${aLabels.join('')}amix=inputs=${aLabels.length}:duration=first:dropout_transition=2[aout]`;
      args.push('-i', sfxPath);
      // rebuild args properly: need sfx as input after music
      // easier: handle by constructing full args below
      // (fallthrough won't work) 
    }

    // simpler audio graph handling
    if (music && sfxPath) {
      // rebuild
      const args2 = ['-y'];
      if (start > 0) args2.push('-ss', String(start));
      args2.push('-i', input, '-i', overlay, '-i', music, '-i', sfxPath);
      if (duration > 0) args2.push('-t', String(duration));
      let filter = `${vf};`;
      const aLabels=[];
      if (hasAudio) { filter += `[0:a]volume=1.0[a0];`; aLabels.push('[a0]'); }
      filter += `[2:a]volume=${musicVol}[m];[3:a]volume=0.8[sfx];`; aLabels.push('[m]','[sfx]');
      filter += `${aLabels.join('')}amix=inputs=${aLabels.length}:duration=first:dropout_transition=2[aout]`;
      args2.push('-filter_complex', filter, '-map','[vout]','-map','[aout]');
      args2.push('-c:v','libx264','-preset', quality === 'high' ? 'medium' : 'veryfast','-crf', quality === 'high' ? '20' : '23','-movflags','+faststart','-c:a','aac','-b:a','160k','-shortest', out);
      await run('ffmpeg', args2);
    } else if (music) {
      if (hasAudio) {
        args.push('-filter_complex', `${vf};[0:a]volume=1.0[a0];[2:a]volume=${musicVol}[a1];[a0][a1]amix=inputs=2:duration=first:dropout_transition=2[aout]`);
        args.push('-map','[vout]','-map','[aout]');
      } else {
        args.push('-filter_complex', `${vf};[1:a]volume=${musicVol}[aout]`);
        args.push('-map','[vout]','-map','[aout]');
      }
      args.push('-c:v','libx264','-preset', quality === 'high' ? 'medium' : 'veryfast','-crf', quality === 'high' ? '20' : '23','-movflags','+faststart','-c:a','aac','-b:a','160k','-shortest', out);
      await run('ffmpeg', args);
    } else if (sfxPath) {
      args.push('-i', sfxPath);
      let filter = `${vf};`;
      const aLabels=[];
      if (hasAudio) { filter += `[0:a]volume=1.0[a0];`; aLabels.push('[a0]'); }
      filter += `[2:a]volume=0.8[sfx];`; aLabels.push('[sfx]');
      filter += `${aLabels.join('')}amix=inputs=${aLabels.length}:duration=first:dropout_transition=2[aout]`;
      args.push('-filter_complex', filter, '-map','[vout]','-map','[aout]');
      args.push('-c:v','libx264','-preset', quality === 'high' ? 'medium' : 'veryfast','-crf', quality === 'high' ? '20' : '23','-movflags','+faststart','-c:a','aac','-b:a','160k','-shortest', out);
      await run('ffmpeg', args);
    } else {
      args.push('-filter_complex', vf);
      args.push('-map','[vout]');
      if (hasAudio) args.push('-map','0:a?');
      args.push('-c:v','libx264','-preset', quality === 'high' ? 'medium' : 'veryfast','-crf', quality === 'high' ? '20' : '23','-movflags','+faststart');
      if (hasAudio) args.push('-c:a','aac','-b:a','160k');
      args.push('-shortest', out);
      await run('ffmpeg', args);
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
    try{ if (assPath) fs.unlinkSync(assPath);}catch{}
    try{ if (sfxPath) fs.unlinkSync(sfxPath);}catch{}
  }
});

app.listen(PORT, () => console.log(`Relo running at http://localhost:${PORT}`));
