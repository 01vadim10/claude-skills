---
name: "cinematic-slides"
description: "Build cinematic talk decks where every slide is a live WebGL scene with timed beats, shader transitions, speaker notes and presenter keys, published as one HTML artifact."
---

# Cinematic slides

A deck in this style is a short film that the presenter steps through. Each slide is a full-window, real-time scene (three.js / GLSL) with one or two lines of large type over it. The picture makes the argument. A slide is a set of **beats**: each click starts a timed animation, such as a reveal or a change to the world. Shader **transitions** link the scenes: paper tears, folds, a wave of water, split-flap tiles, a print slam. There is no visible chrome until the presenter calls it up (notes, overview grid, help).

Use this skill when the person asks for this style ("cinematic", "like The Last Boring Slide", "every slide a 3D scene", "a talk that feels like a film"). For an ordinary editable deck, use the Slides artifact type, and for a PowerPoint file, use the pptx skill. Say once that a deck in this style can't be edited in a slide editor. Changes come back to you.

## 1. Shape the talk before any code

1. Get the topic, the audience, the length and the one thing the room should leave with. If there is no topic, ask one question. Otherwise draft.
2. Write the spine: 8–14 scenes, one claim each. Each scene needs a **world**, a physical metaphor that shows the claim working. A good world shows the idea happening (two worlds split by a line you can drag; slides piling up along an exponential curve). A bad world is decoration behind the text.
3. Put the plan in the reply as a compact table (id · world · words on screen · beats · transition) and keep going, unless the person asked to review it first.
4. Every fact, date, number and quotation must be real and checkable. Put the source in a small second line under the claim. Never invent quotes or results. Mark any placeholder content as a placeholder.

### Signature devices (use one or two per talk, not all)
- **The boring frame.** Open or close on a deliberately dull template slide: Arial on white, "Any questions?", a selection box with handles. Then break it: the slide tilts one degree, gets torn, folds into an object, or the selection box grows to take in the whole screen.
- **You are here.** A recap scene that lays every earlier slide out as a thumbnail (from snapshots) along a curve or path. The camera flies back down it.
- **Drag the line.** One scene has a control the presenter can use if someone asks, such as a split divider or a slider. It eases back to its scripted value on the next beat.
- **Typewriter in the template.** Text that types into the dull slide, deletes itself and retypes as a different question.

## 2. Visual language

- **Stage.** All layout uses a 1920×1080 design space, fitted (contain) inside any screen. The 3D world fills the whole window. Text and HUD stay inside the 16:9 box.
- **Type.** The display face is a serif such as Newsreader at 72–108px, line height 1.12–1.17, sentence case, ending with a period. Body and source lines are Geist at 30–36px. The HUD and page numbers use Geist Mono (or JetBrains Mono 700). For one-off moods use Anton (poster), Unbounded 300 (wide, calm) or a pixel face (Silkscreen / Pixelify Sans). Load fonts from Google Fonts only.
- **Words.** At most two lines and about eight words per line, so the claim is quiet and short: "Same power. / Different aim." "You are here." "It is not decided yet." Set it top-left at x≈120, y≈150–240, or opposite the subject of the picture. Reveal it word by word with a rise. Source lines arrive with a blur-in.
- **Picture.** Build everything procedurally, since remote images are blocked: noise, SDFs, instanced geometry, terrain from fbm, water with Fresnel, volumetric-ish clouds at reduced resolution. Use a low warm key light, a sky gradient, aerial perspective/fog, soft shadows and baked AO where cheap. Keep something moving at all times (wind on grass, ripples, drifting particles). The camera drifts slowly, with mouse parallax of a few percent.
- **Grade.** Each scene goes through ACES tone mapping (or `tone:'none'` for flat/template scenes), then light bloom, vignette 0.12–0.2, grain 0.012–0.02 and exposure ~0.85–1.
- **HUD.** A tiny page label per beat (`page:'3'`, or `'∞'` for timeless scenes) in mono, coloured to suit the scene.
- **Audio (optional).** Synthesize everything with WebAudio and use no files. Short cues on beats (shimmer, type tick, select click, sub thump, creak) and quiet ambient beds (wind, hum) driven by scene parameters. Start audio only after the first click, and toggle it with M.

## 3. Transitions catalog

Each transition is a full-screen shader taking `tA` (outgoing frame), `tB` (incoming frame) and `p` (0→1). Each scene names its own with `enterWith`. Choose one that fits the shift in content, never use the same one twice in a row, and keep the length between 1.0 and 3.4 s.

| name | what happens | good for |
|---|---|---|
| fade | plain crossfade | anything; the reduced-motion fallback |
| tear | the slide rips top to bottom along a wobbly line; the halves curl away with paper fibres, a white torn core and a drop shadow; scraps fall | breaking from the template |
| fold | the slide creases and folds into a paper object, which flies to an anchor in the next scene | turning an idea into a thing |
| wash | a wave sweeps across, foam at the lip, then drains down to B, leaving drops and rivulets | reset, a new chapter |
| flaps | a split-flap board flips tile by tile in a diagonal wave, with an occasional junk face | lists, time, departures |
| slam | B presses onto A like a print: zoom-in contact, shake, a ripple ring, ink taking unevenly | an emphatic statement |
| daybreak | A dissolves into bokeh discs, which shrink to specks as B comes into focus | hope, future, scale |
| line | a CRT collapse to a glowing horizontal line, which then opens into B | an abrupt cut, "switch off" |
| portal-in / portal-out | the slide becomes a quad in 3D perspective that shrinks into, or grows out of, a place in the next scene | zooming into or out of a context |

Build the special transitions as needed. Fade ships in the skeleton below. For a stateful one (fold, portal), the scene may expose `anchor(s)` or `portal.in(s)/out(s)` to say where in its world the slide lands.

## 4. Architecture

One self-contained `index.html`. three.js comes in through an import map from `cdn.jsdelivr.net/npm/three@0.170.0`, fonts come from Google Fonts, and everything else is inline. No remote images and no fetch to other hosts.

Render path per frame: each live scene renders HDR linear into `HDR`. The **finish** pass tone-maps it, grades it and composites the scene's text canvas, writing display-ready output to the screen or to A/B. During a transition both scenes render to A and B, and the transition pass draws to the screen. Text lives in a canvas texture inside the frame, so transitions tear or fold the words with the picture.

### Scene contract

```js
{
  id:'futures', title:'Two aims',            // id is also the #hash (letters, digits, hyphens)
  enterWith:'tear',                          // transition used to arrive here
  post:{tone:'aces', exposure:.9, vignette:.16, grain:.016},
  hud:{color:'#ffffff', font:'Geist Mono'},
  beats:[{dur:5, hold:6, page:'∞'}, {dur:4, hold:5, page:'∞'}], // dur = animation length, hold = rehearsal hold
  notes:['What to say on beat 1. (Stage directions in parentheses.)', 'Beat 2 …'],
  create(ctx, L){            // ctx = {THREE,R,pass,target,clamp,ease,clear,VW,VH}; L = this scene's text layer
    const title=L.text('Same power.', {x:120,y:148,size:76,font:'Newsreader',by:'word'});
    return {
      async init(){},                         // heavy setup; runs during the loading bar
      enter(s){}, exit(){}, resize(w,h){},
      pointer(type,x,y){ return false },      // stage coords; return true if handled (stops click-to-advance)
      update(s){ title.show(s.k(0, 0, 1.8)); }, // s.k(beat,t0,t1,ease) → 0..1 progress of a keyframe in that beat
      render(out,s){ /* draw HDR linear into `out`; R.autoClear is false, so clear yourself */ }
    };
  }
}
```

The state `s` contains `beat`, `bt` (seconds into the beat), `t` (global seconds), `dt`, `mouse` (-1..1), `enter` / `exit` (transition progress), `at(beat)` (seconds into that beat: 0 before it, large after it) and `k(...)`. When the presenter steps backwards, the beat is set to "settled" (bt large), so the slide shows its finished state at once.

### Presenter keys
→ / Space / PageDown / click: next beat, or the next scene after the last beat. ← / PageUp: previous beat, settled. N: notes panel (note text, scene x/N, beat b/B, talk timer). G: overview grid of snapshots and titles (click to jump). F: fullscreen. ? or H: help. Home / End. M: mute. The cursor hides after 2 s idle. Call fullscreen and audio only from a key or click handler, and catch refusals.

### Skeleton (start here, then add scenes)

```html
<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>TALK TITLE</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Newsreader:ital,opsz,wght@0,6..72,400;0,6..72,600;1,6..72,400&family=Geist:wght@400;500&family=Geist+Mono:wght@500&display=block">
<style>
html,body{margin:0;height:100%;overflow:hidden;background:#000;color:#f2f4f8;font:15px/1.5 Geist,system-ui,sans-serif}
#stage{position:fixed;inset:0;width:100%;height:100%;display:block;outline:none;touch-action:none}
body.idle{cursor:none}
.panel{position:fixed;background:rgba(16,18,24,.92);padding:18px 24px;display:none}
.panel.on{display:grid}
#notes{left:0;right:0;bottom:0;grid-template-columns:minmax(0,1fr) auto;gap:8px 32px}
#notes p{margin:0;max-width:70ch;font-size:18px;white-space:pre-line}
#notes .meta{color:#a4abb8;font-variant-numeric:tabular-nums;white-space:nowrap}
#grid{inset:0;overflow:auto;padding:40px;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:22px;align-content:start;background:rgba(12,13,17,.96)}
#grid button{all:unset;cursor:pointer;display:grid;gap:8px;color:#a4abb8}
#grid img,#grid i{display:block;width:100%;aspect-ratio:16/9;background:#222;outline:2px solid transparent;outline-offset:3px}
#grid button:focus-visible img,#grid button[aria-current=true] img,#grid button[aria-current=true] i{outline-color:#2b5cff}
#help{right:24px;bottom:24px;grid-template-columns:auto auto;gap:4px 20px}#help span{color:#a4abb8}
#load{position:fixed;inset:0;display:grid;place-content:center;gap:14px;background:#fff;color:#404040;font:18px Arial,sans-serif}
#load p{margin:0;text-align:center}#load div{width:min(320px,70vw);height:14px;border:1px solid #9a9a9a;background:#eee}#load i{display:block;height:100%;width:0;background:#3f6fb5}
@media (prefers-reduced-motion:reduce){*{transition:none!important}}
</style></head><body>
<canvas id="stage" tabindex="0" aria-label="Presentation"></canvas>
<div id="load"><p>Loading presentation…</p><div><i></i></div></div>
<div id="notes" class="panel" aria-live="polite"><p></p><span class="meta"></span></div>
<div id="grid" class="panel"></div>
<div id="help" class="panel"><b>→ / click</b><span>next</span><b>←</b><span>back</span><b>N</b><span>notes</span><b>G</b><span>overview</span><b>F</b><span>fullscreen</span><b>M</b><span>sound</span></div>
<script type="importmap">{"imports":{"three":"https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js"}}</script>
<script type="module">
import * as THREE from 'three';
const VW=1920,VH=1080,clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
const ease={lin:t=>t,io:t=>t*t*(3-2*t),out3:t=>1-(1-t)**3,io3:t=>t<.5?4*t*t*t:1-(-2*t+2)**3/2};
const FONTS=['400 72px Newsreader','italic 400 72px Newsreader','400 32px Geist','500 24px "Geist Mono"'];

/* ================= SCENES: the talk ================= */
const SCENES=[{
  id:'horizon',title:'The horizon moves',enterWith:'fade',post:{tone:'aces',exposure:1,vignette:.16,grain:.016},
  beats:[{dur:4,hold:4,page:'1'},{dur:3,hold:6,page:'1'}],
  notes:['Open on the horizon. Let it run before you speak.','(Click.) Every time we get closer, it moves.'],
  create(ctx,L){
    const sky=ctx.pass(`uniform float uT,uLift; varying vec2 vUv;
      void main(){ float h=vUv.y-.42-.04*sin(vUv.x*6.+uT*.2)*uLift; vec3 c=mix(vec3(.9,.55,.35),vec3(.05,.08,.2),smoothstep(-.05,.6,h));
        c+=vec3(2.2,1.3,.6)*exp(-abs(h)*40.)*(.6+.4*uLift); c*=h<0.?.25:1.; gl_FragColor=vec4(c,1.); }`,{uT:0,uLift:0});
    const a=L.text('The horizon\nkeeps moving.',{x:120,y:200,size:96,font:'Newsreader',by:'word'});
    const b=L.text('Placeholder source line, year',{x:123,y:330,size:30,font:'Geist',color:'#d8dbe2',style:'blur'});
    return{update(s){ sky.u.uT.value=s.t; sky.u.uLift.value=s.k(1,0,3,ctx.ease.io); a.show(s.k(0,1.2,3)); b.show(s.k(1,.4,1.6)); },
           render(out){ sky.render(out); }};
  }}];

/* ================= ENGINE ================= */
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches,$=q=>document.querySelector(q);
const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const canvas=$('#stage'),R=new THREE.WebGLRenderer({canvas,antialias:false,powerPreference:'high-performance'});R.autoClear=false;
const dpr=()=>Math.min(devicePixelRatio,1.75);
const target=(o={})=>new THREE.WebGLRenderTarget(1,1,{type:o.hdr?THREE.HalfFloatType:THREE.UnsignedByteType,depthBuffer:!!o.depth,samples:o.samples||0});
const HDR=target({hdr:1,depth:1,samples:4}),A=target(),B=target(),SNAP=target();SNAP.setSize(384,216);
const QC=new THREE.OrthographicCamera(-1,1,1,-1,0,1),VS='varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
function pass(frag,un={}){for(const k in un)un[k]={value:un[k]};const m=new THREE.ShaderMaterial({uniforms:un,vertexShader:VS,fragmentShader:frag,depthTest:false,depthWrite:false});
  const s=new THREE.Scene();s.add(new THREE.Mesh(new THREE.PlaneGeometry(2,2),m));return{u:m.uniforms,render(out){R.setRenderTarget(out??null);R.render(s,QC);}};}
function textLayer(){const c=document.createElement('canvas');c.width=VW;c.height=VH;const g=c.getContext('2d'),tex=new THREE.CanvasTexture(c),items=[];
  tex.generateMipmaps=false;tex.minFilter=THREE.LinearFilter;
  return{tex,text(str,o){const it={str,x:120,y:160,size:72,font:'Newsreader',weight:400,italic:false,color:'#fff',align:'left',leading:1.15,style:'rise',by:'line',p:0,...o};
      it.show=(p,opt)=>{it.p=clamp(p);if(opt)Object.assign(it,opt);return it};it.set=s=>{it.str=s;return it};items.push(it);return it;},
    draw(){g.clearRect(0,0,VW,VH);for(const it of items){if(it.p<=0)continue;
      g.font=`${it.italic?'italic ':''}${it.weight} ${it.size}px "${it.font}"`;g.fillStyle=it.color;g.textBaseline='middle';
      const lines=it.str.split('\n'),units=it.by==='word'?lines.flatMap(l=>l.split(' ')):lines,n=units.length,st=.45;let u=0;
      lines.forEach((line,li)=>{const y=it.y+li*it.size*it.leading,lw=g.measureText(line).width;let x=it.x-(it.align==='center'?lw/2:it.align==='right'?lw:0);
        for(const w of it.by==='word'?line.split(' '):[line]){const a=ease.out3(clamp(it.p*(1+(n-1)*st)-u*st));u++;g.globalAlpha=a;
          if(it.style==='blur'&&'filter' in g)g.filter=`blur(${(1-a)*10}px)`;g.fillText(w,x,y+(it.style==='rise'?(1-a)*it.size*.35:0));g.filter='none';
          x+=g.measureText(w+' ').width;}});}
      g.globalAlpha=1;tex.needsUpdate=true;}};}
const finish=pass(`uniform sampler2D tS,tT; uniform float uTone,uExp,uVig,uGrain,uTime; uniform vec4 uBox; varying vec2 vUv;
  vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);} float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
  void main(){ vec3 c=texture2D(tS,vUv).rgb*uExp; c=uTone>.5?aces(c):clamp(c,0.,1.); c=pow(c,vec3(1./2.2)); vec2 q=vUv-.5; c*=1.-uVig*dot(q,q)*2.; c+=(h(vUv*1e3+uTime)-.5)*uGrain;
    vec2 tu=(vUv-uBox.xy)/uBox.zw; vec4 t=all(greaterThanEqual(tu,vec2(0.)))&&all(lessThanEqual(tu,vec2(1.)))?texture2D(tT,tu):vec4(0.); gl_FragColor=vec4(mix(c,t.rgb,t.a),1.); }`,
  {tS:null,tT:null,uTone:1,uExp:1,uVig:.15,uGrain:.015,uTime:0,uBox:new THREE.Vector4(0,0,1,1)});
const T={fade:{dur:1.1,frag:'uniform sampler2D tA,tB; uniform float p; varying vec2 vUv; void main(){ gl_FragColor=mix(texture2D(tA,vUv),texture2D(tB,vUv),smoothstep(0.,1.,p)); }'}};
for(const k in T)T[k].pass=pass(T[k].frag,{tA:null,tB:null,p:0,uAsp:1,uTime:0});
const ctx={THREE,R,pass,target,clamp,ease,VW,VH,clear(c=0,a=1){R.setClearColor(c,a);R.clear();}};
let scenes=[],cur=0,tr=null,clock=0,dt=0,last=0,started=null;const mouse={x:0,y:0},snaps={};
const S=(sc,x={})=>{const b=sc.beat,bt=sc.bt;return{beat:b,bt,t:clock,dt,mouse,enter:1,exit:0,at:k=>k<b?1e4:k>b?0:bt,
  k:(k,t0,t1,e=ease.lin)=>k<b?1:k>b?0:e(clamp((bt-t0)/Math.max(1e-4,t1-t0))),...x};};
function draw(sc,out){const p=sc.def.post||{};sc.inst.render(HDR,S(sc));sc.text.draw();const u=finish.u;
  u.tS.value=HDR.texture;u.tT.value=sc.text.tex;u.uTone.value=p.tone==='none'?0:1;u.uExp.value=p.exposure??1;u.uVig.value=p.vignette??.15;u.uGrain.value=p.grain??.015;u.uTime.value=clock;finish.render(out);}
function snap(sc){draw(sc,SNAP);const px=new Uint8Array(384*216*4);R.readRenderTargetPixels(SNAP,0,0,384,216,px);const c=document.createElement('canvas');c.width=384;c.height=216;
  const g=c.getContext('2d'),im=g.createImageData(384,216);for(let y=0;y<216;y++)im.data.set(px.subarray((215-y)*1536,(216-y)*1536),y*1536);g.putImageData(im,0,0);snaps[sc.def.id]=c.toDataURL('image/jpeg',.8);}
function endTr(){if(!tr)return;scenes[tr.from].inst.exit?.();tr=null;}
function go(i,{settle=false,beat=0}={}){i=clamp(i,0,scenes.length-1);if(i===cur)return;endTr();snap(scenes[cur]);
  const sc=scenes[i];sc.beat=beat;sc.bt=settle?1e4:0;sc.inst.enter?.(S(sc));const kind=reduce||!T[sc.def.enterWith]?'fade':sc.def.enterWith;
  tr={from:cur,to:i,kind,p:0,dur:reduce?.4:T[kind].dur};cur=i;history.replaceState(null,'','#'+sc.def.id);ui();}
function next(){started??=clock;if(tr)return endTr();const sc=scenes[cur];if(sc.beat<sc.def.beats.length-1){sc.beat++;sc.bt=0;ui();}else go(cur+1);}
function prev(){endTr();const sc=scenes[cur];if(sc.beat>0){sc.beat--;sc.bt=1e4;ui();}else if(cur>0)go(cur-1,{settle:true,beat:scenes[cur-1].def.beats.length-1});}
function frame(now){dt=Math.min(.1,(now-last)/1000);last=now;clock+=dt;
  for(const i of tr?[tr.from,tr.to]:[cur]){const sc=scenes[i];sc.bt+=dt;sc.inst.update(S(sc,{enter:i===cur&&tr?tr.p:1,exit:tr&&i===tr.from?tr.p:0}));}
  if(tr){tr.p+=dt/tr.dur;draw(scenes[tr.from],A);draw(scenes[tr.to],B);const P=T[tr.kind].pass;P.u.tA.value=A.texture;P.u.tB.value=B.texture;P.u.p.value=clamp(tr.p);
    P.u.uAsp.value=canvas.width/canvas.height;P.u.uTime.value=clock;P.render(null);if(tr.p>=1)endTr();}else draw(scenes[cur],null);
  requestAnimationFrame(frame);}
const box=()=>finish.u.uBox.value;
function resize(){const w=innerWidth,h=innerHeight;R.setPixelRatio(dpr());R.setSize(w,h,false);const W=canvas.width,H=canvas.height;
  for(const t of[HDR,A,B])t.setSize(W,H);const s=Math.min(w/VW,h/VH);box().set((1-VW*s/w)/2,(1-VH*s/h)/2,VW*s/w,VH*s/h);scenes.forEach(sc=>sc.inst.resize?.(W,H));}
const tog=(id,f)=>{const e=$('#'+id),on=f??!e.classList.contains('on');e.classList.toggle('on',on);if(id==='grid'&&on){buildGrid();e.querySelector('[aria-current=true]')?.focus();}};
function buildGrid(){$('#grid').innerHTML=scenes.map((sc,i)=>`<button data-i="${i}" aria-current="${i===cur}">${snaps[sc.def.id]?`<img alt="" src="${snaps[sc.def.id]}">`:'<i></i>'}<span>${i+1}. ${esc(sc.def.title)}</span></button>`).join('');}
$('#grid').onclick=e=>{const b=e.target.closest('button');if(b){tog('grid',false);go(+b.dataset.i);canvas.focus();}};
const mmss=s=>`${Math.floor(s/60)}:${String(Math.floor(s%60)).padStart(2,'0')}`;
function ui(){const sc=scenes[cur];$('#notes p').textContent=sc.def.notes?.[sc.beat]||'';
  $('#notes .meta').textContent=`${cur+1}/${scenes.length} · beat ${sc.beat+1}/${sc.def.beats.length} · ${mmss(started==null?0:clock-started)}`;}
setInterval(()=>scenes.length&&ui(),1000);
addEventListener('keydown',e=>{const k=e.key;
  if(['ArrowRight',' ','PageDown','Enter'].includes(k))next();else if(['ArrowLeft','PageUp','Backspace'].includes(k))prev();
  else if(/^[nN]$/.test(k))tog('notes');else if(/^[gGoO]$/.test(k))tog('grid');else if(k==='Escape')tog('grid',false);
  else if(/^[fF]$/.test(k))(document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen?.())?.catch?.(()=>{});
  else if(k==='?'||/^[hH]$/.test(k))tog('help');else if(k==='Home')go(0);else if(k==='End')go(scenes.length-1);else return;e.preventDefault();});
const stageXY=e=>{const b=box();return[(e.clientX/innerWidth-b.x)/b.z*VW,(e.clientY/innerHeight-b.y)/b.w*VH];};
canvas.addEventListener('pointerdown',e=>{if(!scenes[cur].inst.pointer?.('down',...stageXY(e)))next();});
let idle;addEventListener('pointermove',e=>{mouse.x=e.clientX/innerWidth*2-1;mouse.y=1-e.clientY/innerHeight*2;scenes[cur]?.inst.pointer?.('move',...stageXY(e));
  document.body.classList.remove('idle');clearTimeout(idle);idle=setTimeout(()=>document.body.classList.add('idle'),2000);});
addEventListener('pointerup',e=>scenes[cur]?.inst.pointer?.('up',...stageXY(e)));addEventListener('resize',resize);
(async()=>{const bar=$('#load i');await Promise.all(FONTS.map(f=>document.fonts.load(f).catch(()=>{})));
  scenes=SCENES.map(def=>({def,beat:0,bt:0}));
  for(const[i,sc]of scenes.entries()){sc.text=textLayer();sc.inst=sc.def.create(ctx,sc.text);await sc.inst.init?.();bar.style.width=(i+1)/scenes.length*100+'%';await new Promise(r=>setTimeout(r));}
  cur=Math.max(0,scenes.findIndex(s=>'#'+s.def.id===location.hash));resize();scenes[cur].inst.enter?.(S(scenes[cur]));ui();$('#load').remove();canvas.focus();
  requestAnimationFrame(t=>{last=t;frame(t);});})();
</script></body></html>
```

For a 3D scene, build a `THREE.Scene` and camera in `create`, then in `render(out)` call `R.setRenderTarget(out); ctx.clear(0x000000); R.render(scene, camera)`. Hex colours given to `new THREE.Color()` are converted to linear automatically. Colours written straight into a shader should be linear values.

## 5. Build order

1. Write the plan (section 1). Then write the skeleton to `index.html` in the working folder with the Write tool.
2. Add scenes one at a time: the world first, then its beats, then its text and notes. Keep each scene's shaders and helpers inside its `create`.
3. Add the transitions the plan needs, each as an entry in `T` (`dur`, `frag`, optional per-frame uniforms). Check the engine's shared uniforms (`tA`, `tB`, `p`, `uAsp`, `uTime`) before adding a new one.
4. Add audio last, if wanted.
5. Publish with the Artifact tool's publish-from-files (title = the talk's title, icon `slides`). Republish the same artifact for revisions. Only open the artifact emulator to look at it if the person asks to see how it renders.

## 6. Performance and robustness

- Cap the pixel ratio at 1.75. Above ~2.6 MP, drop MSAA to 2 samples. Render clouds, volumetrics and reflections at 0.4–0.5 scale and reproject them across frames.
- Use instancing for anything numerous (grass, houses, birds, tiles). Bake heightfield shadows and AO once in `init`, behind the loading bar.
- Under `prefers-reduced-motion`, every transition becomes a 0.4 s fade, camera drift stops and particles slow down.
- One shader compile error blanks the deck, so keep GLSL simple, declare before use and test each scene as it is added. Keep the whole file under 16 MiB; inline nothing large except fonts you can't get from Google.
- Never use alert/confirm, downloads or remote images; the artifact frame blocks them.

## 7. Speaker notes

Write one note per beat as words the presenter will actually say: first person, plain, short. Put stage directions in parentheses: "(Wait for the ride to stop.)", "(Press next and look at the screen, not at the room.)". If a scene has a hidden interaction, the note says how to use it if someone asks.

## 8. Before you call it done

- [ ] Each scene has one claim, a world that shows it, at most two lines of large type and a source line where there is a fact
- [ ] Beats play forward and land settled when stepping back; the last beat of the last scene doesn't crash next()
- [ ] No transition repeats twice in a row; reduced motion falls back to fade
- [ ] N, G, F, ?, Home, End and click all work; the grid shows snapshots of visited scenes
- [ ] Text sits inside the 16:9 box on a phone-shaped window and on an ultrawide one
- [ ] Facts and dates are real; placeholder content is marked as placeholder