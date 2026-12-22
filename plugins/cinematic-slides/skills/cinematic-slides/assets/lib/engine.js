/* engine.js: stage, text, finishing passes, presenter controls.
   A deck never needs to edit this file. What a scene can use is listed in references/api.md. */

const VW = 1920, VH = 1080;                       // the design space; always fitted inside the window
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const mix = (a, b, t) => a + (b - a) * t;
const ease = {
  lin: t => t,
  io: t => t * t * (3 - 2 * t),
  in: t => t * t * t,
  out: t => 1 - (1 - t) ** 3,
  io3: t => t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2,
  back: t => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2,
};
const num = (x, d = 0) => Number(x).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
const usd = (x, d = 0) => '$' + num(x, d);
const $ = q => document.querySelector(q);
const CHECK = /[?&]check\b/.test(location.search);  // scripts/deck.mjs check drives the clock itself
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 1;
const C = new Proxy(THEME.colors ?? {}, { get(own, name) { if (typeof name === 'string' && !(name in own) && name !== 'toJSON') fail(where, 'THEME.colors has no "' + name + '" (there are: ' + Object.keys(own).join(', ') + ')'); return own[name]; } });

/* ---------- facts: every number lives once, in theme.js ---------- */
const touched = new Set(); let deep = 0;                  // which facts a scene reads, so the notes can say where its numbers come from
const F = new Proxy({}, {
  get(_, key) {
    if (typeof key === 'symbol') return undefined;
    const f = FACTS[key];
    if (!f) throw new Error('No fact named "' + key + '" in theme.js');
    if (!deep) touched.add(key);
    if (typeof f.v !== 'function') return f.v;
    deep++; try { return f.v(F); } finally { deep--; }
  },
});
const isYear = (v, means) => Number.isInteger(v) && v >= 1000 && v < 2200 && /\byear\b/i.test(means) && !/\b(a|per|each|every) year\b/i.test(means);   // 1569, not 1,569
// A computed number brings the numbers it is made of: "why 14?" is answered by the two areas behind it, and where they come from.
const madeOf = k => { const from = []; if (typeof FACTS[k].v === 'function') { deep++; try { FACTS[k].v(new Proxy({}, { get: (_, n) => { if (FACTS[n]) from.push(n); return F[n]; } })); } finally { deep--; } } return [k, ...from.flatMap(madeOf)]; };
const factLines = def => [...new Set([...def.facts ?? []].flatMap(madeOf))].map(k => { const v = F[k], means = FACTS[k].means ?? ''; return (typeof v === 'number' && !isYear(v, means) ? v.toLocaleString('en-US') : v) + ': ' + means + ' (' + (FACTS[k].src ?? 'no source') + ')'; });

/* ---------- errors: one broken scene must not take the talk down ---------- */
const errors = [];
let where = 'boot';
function fail(at, e) {
  const m = at + ': ' + (e?.message ?? e);
  if (errors.includes(m)) return;
  errors.push(m);
  console.error('[deck] ' + m + (e?.stack ? '\n' + e.stack : ''));
}

/* ---------- renderer ---------- */
const canvas = $('#stage');
const R = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
R.autoClear = false;
R.shadowMap.enabled = true;
R.shadowMap.type = THREE.PCFShadowMap;
// All shadows share one material, and three.js puts each object's picture on it. Unless the picture cuts holes it changes nothing, but
// it asks for another shader, which would then be built in the middle of the talk.
THREE.Object3D.prototype.onBeforeShadow = (r, object, cam, light, geometry, depth) => { if (!depth.alphaTest) depth.map = depth.alphaMap = null; };
/* Shadows that are sharp where things touch and soft further away, as from a real lamp. three's own filter shows steps on
   a projector. Sixteen looks around find out how far above this pixel the shadow is cast; what lies in full light stops there.
   Every block of 2 x 2 pixels shares one even spiral of 64 points, turned from block to block: no steps, no lines, no grain.
   shadow.radius is the softening per unit of depth, see world({ soften }). */
THREE.ShaderChunk.shadowmap_pars_fragment = THREE.ShaderChunk.shadowmap_pars_fragment.replace(
  /(#if defined\( SHADOWMAP_TYPE_PCF \))[\s\S]*?(#elif defined\( SHADOWMAP_TYPE_PCF_SOFT \))/, (_, a, b) => a + `
    vec2 px = 1./shadowMapSize, slope = vec2(0.), cell = mod(floor(gl_FragCoord.xy), 2.); vec3 sx = dFdx(shadowCoord.xyz), sy = dFdy(shadowCoord.xyz); float det = sx.x*sy.y - sx.y*sy.x;
    if(abs(det) > 1e-14) slope = clamp(vec2(sy.y*sx.z - sx.y*sy.z, sx.x*sy.z - sy.x*sx.z)/det, -4., 4.);
    float gap = min(dot(abs(slope), px)*.4, .0002) + 3e-5;           // a surface lies across half a texel of its own shadow map. normalBias gives it room; more would let light in where things touch
    float z0 = shadowCoord.z, part = cell.x + cell.y*2., turn = fract(52.9829189*fract(dot(floor(gl_FragCoord.xy*.5), vec2(.06711056, .00583715))))*6.2831853, seek = clamp(shadowRadius*.04, 2., 22.), hits = 0., mid = 0., Z[16];
    for(int i = 0; i < 16; i++){ float j = float(i)*4. + part, t = j*2.39996 + turn; vec2 o = vec2(cos(t), sin(t))*j/63.*seek*px;
      float z = unpackRGBAToDepth(texture2D(shadowMap, shadowCoord.xy + o)); Z[i] = z < min(z0 + dot(slope, o) - gap, .9999) ? z : 2.; if(Z[i] < 1.5){ hits += 1.; mid += z; } }
    shadow = 1.;
    if(hits > .5){                                         // what stands close and what stands far away each get their own softness
      mid /= hits; vec2 near = vec2(0.), far = vec2(0.); for(int i = 0; i < 16; i++) if(Z[i] < 1.5){ if(Z[i] >= mid) near += vec2(Z[i], 1.); else far += vec2(Z[i], 1.); }
      near.x /= max(near.y, 1.); far.x = far.y > 0. ? far.x/far.y : near.x;
      float a = clamp((z0 - near.x)*shadowRadius, 1.7, seek), b = clamp((z0 - far.x)*shadowRadius, 1.7, seek), lo = mix(far.x, near.x, .25), hi = mix(far.x, near.x, .75), dark = 0.;
      a = mix(a, b, smoothstep(.5, .8, far.y/hits));       // the map only knows the first thing in the way: a sliver of something close, half hidden behind something far, would be a dark scratch
      for(int i = 0; i < 16; i++){ float j = float(i)*4. + part, t = j*2.39996 + turn; vec2 o = vec2(cos(t), sin(t))*sqrt((j + .5)/64.)*px;
        float p = unpackRGBAToDepth(texture2D(shadowMap, shadowCoord.xy + o*a)), q = unpackRGBAToDepth(texture2D(shadowMap, shadowCoord.xy + o*b));
        bool dp = p < z0 + dot(slope, o*a) - gap, dq = q < z0 + dot(slope, o*b) - gap;
        if((dp && (p >= lo || dq)) || (dq && q <= hi)) dark += 1.; }                       // dark in both, though in neither layer's own: still dark, or light leaks in between
      shadow = 1. - dark/16.;
    }
    cell -= .5; shadow -= dFdx(shadow)*cell.x; shadow -= dFdy(shadow)*cell.y;      // four neighbours share their samples
    vec2 rim = min(shadowCoord.xy, 1. - shadowCoord.xy); float in2 = smoothstep(.004, .04, min(rim.x, rim.y));      // no line where the shadow map ends
    shadow = in2 > 0. ? mix(1., clamp(shadow, 0., 1.), in2) : 1.;
  ` + b);
const broken = new Set();                                 // finishing passes and transitions this graphics driver cannot compile: done without
R.debug.onShaderError = (gl, program, vs, fs) => {
  broken.add(where); const sc = scenes.find(s => s.def.id === where); if (sc) sc.dead = true;      // its words stay, on a plain ground
  for (const sh of [vs, fs]) {
    if (gl.getShaderParameter(sh, gl.COMPILE_STATUS)) continue;
    const log = gl.getShaderInfoLog(sh).trim(), line = /0:(\d+)/.exec(log)?.[1];
    const src = line && gl.getShaderSource(sh).split('\n')[line - 1]?.trim().slice(0, 220);
    return fail(where, 'shader: ' + log.split('\n').slice(0, 3).join(' | ') + (src ? '  in  ' + src : ''));
  }
  fail(where, 'shader link: ' + gl.getProgramInfoLog(program));
};
canvas.addEventListener('webglcontextlost', e => e.preventDefault());
// The place in the talk and the watch go along in window.name: a page in a sandboxed frame has no address of its own to keep them in.
canvas.addEventListener('webglcontextrestored', () => { if (scenes[cur]) window.name = 'deck#' + spot() + '@' + (began == null ? '' : Math.round((performance.now() - began) / 1000)) + '|' + window.name; location.reload(); });

const target = ({ hdr = false, depth = false, samples = 0, w = 1, h = 1 } = {}) => new THREE.WebGLRenderTarget(w, h, {
  type: hdr ? THREE.HalfFloatType : THREE.UnsignedByteType, depthBuffer: depth, samples });
const clear = (color = 0, alpha = 1) => { R.setClearColor(color, alpha); R.clear(); };

const QUAD = new THREE.PlaneGeometry(2, 2), QCAM = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
/* A full-window fragment shader. uT (seconds) and uA (window aspect) are filled in if you declare them. */
function pass(frag, uniforms = {}) {
  const u = { uT: { value: 0 }, uA: { value: 16 / 9 } };
  for (const k in uniforms) u[k] = { value: uniforms[k] };
  const m = new THREE.ShaderMaterial({ uniforms: u, fragmentShader: frag, depthTest: false, depthWrite: false,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }' });
  const sc = new THREE.Scene();
  sc.add(new THREE.Mesh(QUAD, m));
  return { u, render(out) {
    u.uT.value = clock * (calm || .25);
    u.uA.value = canvas.width / canvas.height;
    R.setRenderTarget(out ?? null);
    R.render(sc, QCAM);
  } };
}
/* One flat colour. clear() alone is not enough: a multisampled target reaches its texture only when something is drawn. */
const flood = pass('uniform vec3 uC; void main(){ gl_FragColor = vec4(uC, 1.); }', { uC: new THREE.Color() });
const fill = (out, color = 0) => { flood.u.uC.value.set(color); flood.render(out); };
/* Prepend to a shader that needs noise: h21, vnoise, fbm, and lin() for sRGB colours typed as numbers. */
const NOISE = `
float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(h21(i), h21(i+vec2(1.,0.)), f.x), mix(h21(i+vec2(0.,1.)), h21(i+vec2(1.,1.)), f.x), f.y); }
float fbm(vec2 p){ float a = .5, s = 0.; for(int i=0;i<5;i++){ s += a*vnoise(p); p = p*2.03 + 17.1; a *= .5; } return s; }
vec3 lin(vec3 c){ return pow(max(c, 0.), vec3(2.2)); }
`;

/* ---------- text ---------- */
/* Text is painted on a 2D canvas inside the frame, so transitions tear and wash the words with the picture. */
const MG = document.createElement('canvas').getContext('2d');
const ROLES = { title: { by: 'word', reveal: 'rise', halo: .4 }, number: { by: 'line', reveal: 'rise', halo: .3 }, body: { by: 'line', reveal: 'rise', halo: .6 },
  label: { by: 'line', reveal: 'fade', halo: .7 }, source: { by: 'line', reveal: 'blur', halo: .6 } };

function setFont(g, it, em, size) {
  const f = em ? { ...it, ...it.em } : it;
  g.font = (f.italic ? 'italic ' : '') + (f.weight ?? 400) + ' ' + size * (em ? it.em.scale ?? 1 : 1) + 'px "' + f.font + '", system-ui, sans-serif';
  g.letterSpacing = (f.track ?? 0) * size + 'px';
}
/* Chinese, Japanese and Thai are written without spaces. The browser knows where their words end; punctuation stays with its word. */
const NOSPACE = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}\p{Script=Khmer}\p{Script=Lao}]/u, SEG = Intl.Segmenter && new Intl.Segmenter(undefined, { granularity: 'word' });
const segments = t => SEG ? [...SEG.segment(t)] : [...t].map(c => ({ segment: c, isWordLike: /\p{L}/u.test(c) }));
function pieces(t) {
  if (!NOSPACE.test(t)) return t.split(/(?<= )/);
  const out = [];
  for (const { segment: s } of segments(t)) (/^[\p{P}\p{Z}]/u.test(s) && !/^[\p{Ps}\p{Pi}]/u.test(s) && out.length) || /[\p{Ps}\p{Pi}]$/u.test(out.at(-1) ?? '') ? out[out.length - 1] += s : out.push(s);
  return out;
}
const countWords = t => NOSPACE.test(t) ? segments(t).filter(s => s.isWordLike).length : t.split(/\s+/).filter(Boolean).length;
/* '*' switches emphasis on and off. Lines break at \n, and at width w when there is one. */
function breakLines(it, size) {
  let em = false;
  const rows = [], max = it.w ?? Infinity;
  for (const para of it.str.split('\n')) {
    let row = { words: [], w: 0 };
    for (const word of pieces(para)) {
      const runs = [];
      word.split('*').forEach((t, i) => { if (i) em = !em; if (t) runs.push({ t, em }); });
      let w = 0, tight = 0;
      runs.forEach((r, i) => { setFont(MG, it, r.em, size); r.w = MG.measureText(r.t).width; w += r.w;
        tight += i === runs.length - 1 ? MG.measureText(r.t.trimEnd()).width : r.w; });
      if (row.words.length && row.w + tight > max) { rows.push(row); row = { words: [], w: 0 }; }
      row.words.push({ runs, w });
      row.ink = row.w + tight;
      row.w += w;
    }
    rows.push(row);
  }
  return rows;
}
let faces = 0; document.fonts.addEventListener?.('loadingdone', () => { faces++; });      // a font that arrives late: measure and paint again
function layout(it) {
  const key = faces + '|' + it.str + '|' + it.size + '|' + it.w + '|' + it.x;
  if (it.lay?.key === key) return it.lay;
  // Room to the safe edge. A line that is too long shrinks instead of running off the screen; check reports it.
  const room = it.w ?? (it.on ? 760 : it.align === 'center' ? 2 * Math.min(it.x - 96, 1824 - it.x) : it.align === 'right' ? it.x - 96 : 1824 - it.x);
  let size = it.size, rows, w;
  for (let n = 0; n < 8; n++) {
    rows = breakLines(it, size);
    w = Math.max(...rows.map(r => r.ink ?? 0));
    if (w <= room + 1) break;
    size *= Math.max(.75, room / w);
  }
  return it.lay = { key, rows, w, size, h: rows.length * size * it.leading, shrunk: size / it.size };
}

function textLayer(def) {
  const items = [], cols = [], paints = [], ink = THEME.ink[def.ground ?? 'dark'];
  function add(role, str, o = {}, col) {
    const t = THEME.type[role], was = !col && o.replace, it = { role, str: String(str), x: 120, y: 160, align: 'left', leading: 1.15, ...ROLES[role], color: role === 'source' ? ink.soft : ink.text, accent: ink.accent, ...t, ...(was ? { x: was.x, y: was.y, align: was.align, w: was.w } : {}),
      in: [0, .5, 1.7], p: 0, q: 1, dx: 0, dy: 0, ...o };
    it.em = { ...(role === 'title' || role === 'number' ? THEME.type.em : { weight: 600 }), ...o.em };
    it.haloColor ??= (def.ground === 'light' ? 'rgba(255,255,255,' : 'rgba(0,0,0,') + it.halo + ')';
    for (const k of ['in', 'out']) if (it[k]?.[0] >= def.beats.length) fail(def.id, '"' + it.str.slice(0, 30) + '" has ' + k + ': [' + it[k].join(', ') + '], ' + noBeat(def));
    if (it.replace) it.replace.out ??= [it.in[0], Math.max(0, it.in[1] - .35), it.in[1] + .1];
    if (col) { it.col = col; it.x = col.x; it.w ??= col.w; it.align = col.align; col.items.push(it); }
    it.show = p => { it.manual = clamp(p); return it; };
    it.set = s => { it.str = String(s); return it; };
    items.push(it);
    return it;
  }
  const methods = col => Object.fromEntries(['title', 'number', 'body', 'label', 'source'].map(r => [r, (s, o) => add(r, s, o, col)]));
  function place(s) {
    for (const col of cols) {
      let y = 0;
      for (const it of col.items) {
        const h = layout(it).h;
        if (it.replace?.col === col) { it.top = it.replace.top; y = Math.max(y, it.top + h + col.gap); continue; }
        it.top = y + (it.gap ?? 0);
        y = it.top + h + col.gap;
      }
      const base = col.from === 'bottom' ? col.y - (y - col.gap) : col.from === 'middle' ? col.y - (y - col.gap) / 2 : col.y;
      for (const it of col.items) it.Y = base + it.top;
    }
    for (const it of items) {
      it.p = it.manual ?? (it.in ? it.in[0] < def.beats.length ? s.k(...it.in, ease.lin) : 0 : 1);
      it.q = it.out && it.out[0] < def.beats.length ? 1 - s.k(...it.out) : 1;
      const lay = layout(it);
      if (it.on) {                                        // pinned to a point in the world, kept inside the safe area
        let pt; try { pt = typeof it.on === 'function' ? it.on(s) : it.on[0].proj(it.on[1], it.on[2], it.on[3]); if (!pt) throw new Error('on: gives no place for the label "' + it.str.slice(0, 30) + '", it has to return { x, y }'); }
        catch (e) { fail(def.id, e); it.on = null; it.gone = true; it.X = it.x; it.Y = it.y; it.box = { x: it.x, y: it.y, w: lay.w, h: lay.h }; continue; }
        it.pin = pt; it.gone = !!pt.back || !Number.isFinite(pt.x + pt.y);
        const off = it.align === 'center' ? lay.w / 2 : it.align === 'right' ? lay.w : 0;
        it.X = clamp(pt.x + it.dx, 96 + off, 1824 - lay.w + off);
        it.Y = clamp(pt.y + it.dy - lay.h / 2, 110, 990 - lay.h);
      } else {
        it.X = it.x + it.dx;
        it.Y = it.col ? it.Y + it.dy : it.y + it.dy;
      }
      it.box = { x: it.X - (it.align === 'center' ? lay.w / 2 : it.align === 'right' ? lay.w : 0), y: it.Y, w: lay.w, h: lay.h };
    }
  }
  return {
    ...methods(), items, ink, place,
    column(o = {}) { const col = { x: 120, y: 150, w: 900, gap: 28, align: 'left', from: 'top', items: [], ...o }; cols.push(col); return methods(col); },
    /* fn(g, s) paints on the 1920x1080 text canvas every frame. Uploading it costs a few ms, so prefer the world. */
    paint(fn) { paints.push(fn); return fn; },
    paints,
  };
}

/* ground = true paints only what lies under the letters (plate, halo): check uses it to measure real contrast. */
function paintText(g, it, ground) {
  const { rows, size } = it.lay, words = it.by === 'word', away = ground ? 9000 : 0;
  const units = words ? rows.reduce((a, r) => a + r.words.length, 0) : rows.length;
  let u = 0;
  if (it.on && it.leader && !ground) {                               // a thin line from the label to what it names
    const b = it.box, px = clamp(it.pin.x, b.x, b.x + b.w), py = it.pin.y < b.y ? b.y - 4 : it.pin.y > b.y + b.h ? b.y + b.h + 4 : it.pin.y;
    g.globalAlpha = it.p * it.q * .8; g.strokeStyle = g.fillStyle = it.color; g.lineWidth = 2;
    g.beginPath(); g.moveTo(px, py); g.lineTo(mix(px, it.pin.x, it.p), mix(py, it.pin.y, it.p)); g.stroke();
    g.beginPath(); g.arc(it.pin.x, it.pin.y, 5, 0, 7); g.fill();
  }
  if (it.plate) {                                         // a solid ground for words on a busy picture
    const b = it.box, m = size * .45;
    g.globalAlpha = clamp(it.p * 2) * it.q; g.fillStyle = it.plate;
    g.beginPath(); g.roundRect(b.x - m, b.y - m * .5, b.w + m * 2, b.h + m, THEME.radius ?? 8); g.fill();
  }
  if (it.halo && !it.plate) {                             // a soft shade around the letters keeps them readable on a picture
    g.shadowColor = it.haloColor; g.shadowBlur = Math.min(size * .55, 48) * textScale; g.shadowOffsetX = away * textScale;
  }
  rows.forEach((row, r) => {
    const y = it.Y + (r + .5) * size * it.leading;
    let x = it.X - (it.align === 'center' ? row.ink / 2 : it.align === 'right' ? row.ink : 0);
    for (const word of row.words) {
      const a = ease.out(clamp(it.p * (1 + (units - 1) * .45) - u * .45)) * it.q;
      if (words) u++;
      for (const run of word.runs) {
        setFont(g, it, run.em, size);
        g.fillStyle = run.em ? it.em.color ?? it.accent : it.color;
        g.globalAlpha = a;
        if (it.reveal === 'blur' && a < 1) g.filter = 'blur(' + ((1 - a) * 10).toFixed(1) + 'px)';
        if (a > .003 && !(ground && it.plate)) g.fillText(run.t, x - away, y + (it.reveal === 'rise' ? (1 - ease.out(clamp(it.p * 1.2))) * size * .3 : 0));
        if (it.reveal === 'blur') g.filter = 'none';
        x += run.w;
      }
    }
    if (!words) u++;
  });
  g.letterSpacing = '0px'; g.shadowColor = 'transparent'; g.shadowBlur = g.shadowOffsetX = 0;
}

/* Kicker top left, logo top right, page number bottom right. hud:false on a scene hides all three. */
function hudItems(sc) {
  if (sc.def.hud === false) return [];
  const ink = sc.L.ink, t = THEME.type.page ?? THEME.type.source, out = [];
  if (sc.def.kick) out.push({ role: 'kicker', str: sc.def.kick, x: 120, y: 62, ...THEME.type.kicker });
  if (THEME.logo) out.push({ role: 'logo', str: THEME.logo.name ?? '', x: 1800, y: 62, right: true, ...THEME.type.logo });
  if (THEME.page !== false) out.push({ role: 'page', str: String(sc.def.page ?? SCENES.indexOf(sc.def) + 1), x: 1800, y: 1020, right: true });
  for (const o of out) {
    const f = { ...t, ...o };
    f.color ??= ink[f.role === 'logo' ? 'text' : 'soft'];
    setFont(MG, f, false, f.size);
    f.mark = f.role === 'logo' && THEME.logo.img ? (THEME.logo.size ?? 40) : 0;
    const w = MG.measureText(f.str).width + (f.mark ? f.mark + (f.str ? 14 : 0) : 0), x = f.right ? f.x - w : f.x;
    f.box = { x, y: f.y - Math.max(f.size, f.mark) / 2, w, h: Math.max(f.size, f.mark) };
    Object.assign(o, f);
  }
  return out;
}
function paintHud(g, o, sc, ground) {
  const away = ground ? 9000 : 0;
  if (o.mark && !ground) {
    const im = pic((sc.def.ground === 'light' && THEME.logo.lightImg) || THEME.logo.img), k = o.mark / Math.max(im.width, im.height);
    g.globalAlpha = 1;
    g.drawImage(im, o.box.x + (o.mark - im.width * k) / 2, o.y - im.height * k / 2, im.width * k, im.height * k);
  }
  setFont(g, o, false, o.size);
  g.globalAlpha = o.role === 'page' ? .75 : 1;
  g.fillStyle = o.color;
  g.shadowColor = sc.def.ground === 'light' ? 'rgba(255,255,255,.7)' : 'rgba(0,0,0,.6)'; g.shadowBlur = 14 * textScale; g.shadowOffsetX = away * textScale;
  g.fillText(o.str, o.box.x + (o.mark ? o.mark + 14 : 0) - away, o.y);
  g.letterSpacing = '0px'; g.shadowColor = 'transparent'; g.shadowBlur = g.shadowOffsetX = 0;
}

/* Two canvases are enough: one for the slide on stage, one for the slide leaving. */
const slots = [0, 1].map(() => {
  const c = document.createElement('canvas'), tex = new THREE.CanvasTexture(c);
  tex.generateMipmaps = false;
  tex.minFilter = THREE.LinearFilter;
  return { c, g: c.getContext('2d'), tex, owner: null, sig: '' };
});
let textScale = 1;
function textTexture(sc, s, ground) {
  const other = tr && !tr.frozen ? scenes[tr.from === scenes.indexOf(sc) ? cur : tr.from] : null;
  let slot = slots.find(x => x.owner === sc);
  if (!slot) { slot = slots.find(x => x.owner !== other) ?? slots[0]; slot.owner = sc; slot.sig = ''; }
  const { c, g } = slot, W = Math.round(VW * textScale);
  if (c.width !== W) { c.width = W; c.height = Math.round(VH * textScale); slot.sig = ''; slot.tex.dispose(); }
  sc.L.place(s);
  const live = sc.L.paints.length ? clock : 0;
  const sig = (ground ? 'ground' : '') + faces + '/' + live + sc.L.items.map(it => it.p * it.q <= 0 || it.gone ? '' : [it.str, it.p.toFixed(3), it.q.toFixed(3), it.X.toFixed(1), it.Y.toFixed(1), it.color, it.pin?.x.toFixed(0)].join()).join('|');
  if (sig === slot.sig) return slot.tex;
  slot.sig = sig;
  g.setTransform(textScale, 0, 0, textScale, 0, 0);
  g.clearRect(0, 0, VW, VH);
  g.textBaseline = 'middle';
  for (const fn of [...sc.L.paints]) { g.save(); try { fn(g, s); } catch (e) { fail(sc.def.id, e); sc.L.paints.splice(sc.L.paints.indexOf(fn), 1); } g.restore(); }
  for (const it of sc.L.items) if (it.p * it.q > 0 && !it.gone) paintText(g, it, ground);
  for (const o of hudItems(sc)) paintHud(g, o, sc, ground);
  g.globalAlpha = 1;
  slot.tex.needsUpdate = true;
  return slot.tex;
}

/* ---------- finishing: bloom, tone, grade, then the words on top ---------- */
/* One NaN pixel (pow of a negative number, 0/0) becomes a black or white square once it is blurred, so both passes drop it. */
const SAFEPX = 'vec3 sane(vec3 c){ uvec3 b = floatBitsToUint(c) & 0x7fffffffu; return any(greaterThanEqual(b, uvec3(0x7f800000u))) ? vec3(0.) : c; } ';
const BLUR = SAFEPX + `uniform sampler2D t; uniform vec2 d; uniform float th; varying vec2 vUv;
void main(){ vec3 c = vec3(0.); float w = 0.;
  for(int i=-6;i<=6;i++){ float k = exp(-float(i*i)/14.); vec3 s = min(sane(texture2D(t, vUv + d*float(i)).rgb), vec3(8.));
    float l = max(s.r, max(s.g, s.b)); c += s*max(l-th, 0.)/max(l, 1e-4)*k; w += k; }
  gl_FragColor = vec4(c/w, 1.); }`;
const HDR = target({ hdr: true, depth: true, samples: 4 }), A = target(), B = target();
const N1 = target({ hdr: true }), N2 = target({ hdr: true }), W1 = target({ hdr: true }), W2 = target({ hdr: true }), D1 = target({ hdr: true }), D2 = target({ hdr: true }), G1 = target({ hdr: true });
HDR.depthTexture = new THREE.DepthTexture(1, 1);
const blur = pass(BLUR, { t: null, d: new THREE.Vector2(), th: .9 });
function blurInto(src, mid, dst, th) {
  blur.u.t.value = src.texture; blur.u.d.value.set(1.6 / mid.width, 0); blur.u.th.value = th; blur.render(mid);
  blur.u.t.value = mid.texture; blur.u.d.value.set(0, 1.6 / dst.height); blur.u.th.value = 0; blur.render(dst);
}
/* What a camera does with depth: sharp at the distance it is focused on, round soft discs in front of and behind it. */
const lensPass = pass(SAFEPX + `uniform sampler2D tC, tZ; uniform vec2 uZ, uR; uniform float uF, uK; varying vec2 vUv;
float far(vec2 p){ return 2.*uZ.x*uZ.y/(uZ.y + uZ.x - (texture2D(tZ, p).r*2. - 1.)*(uZ.y - uZ.x)); }
float disc(float z){ return clamp(abs(1. - uF/z)*uK, 0., 1.); }
void main(){ float z0 = far(vUv), c0 = disc(z0), n = 1., near = 0., turn;
  vec2 g = mod(floor(gl_FragCoord.xy), 4.), g2 = floor(g/2.); g = mod(g, 2.); turn = (4.*mod(2.*g.x + 3.*g.y, 4.) + mod(2.*g2.x + 3.*g2.y, 4.))*.3927;      // sixteen turned patterns, which smoothPass adds up to one
  vec3 c = min(sane(texture2D(tC, vUv).rgb), vec3(12.));
  for(int i = 1; i < 48; i++){ float t = float(i)*2.39996 + turn, r = sqrt(float(i)/48.); vec2 p = vUv + vec2(cos(t), sin(t))*r*uR; float z = far(p), s = disc(z);
    if(z > z0) s = min(s, c0*1.5);
    float m = smoothstep(r - .08, r + .08, s); c += mix(c/n, min(sane(texture2D(tC, p).rgb), vec3(12.)), m); if(z < z0*.97) near += m; n += 1.; }
  gl_FragColor = vec4(c/n, max(smoothstep(.03, .2, c0), clamp(near/n*2.5, 0., 1.))); }`, { tC: null, tZ: null, uZ: new THREE.Vector2(), uR: new THREE.Vector2(), uF: 1, uK: 0 });
const smoothPass = pass('uniform sampler2D t; uniform vec2 d; varying vec2 vUv; void main(){ vec4 c = vec4(0.); for(float x = -1.5; x < 1.; x += 2.) for(float y = -1.5; y < 1.; y += 2.) c += texture2D(t, vUv + vec2(x, y)*d); gl_FragColor = c/4.; }', { t: null, d: new THREE.Vector2() });
/* Shafts of light from the sun, between whatever stands in front of it. */
const raysPass = pass('uniform sampler2D tN; uniform vec2 uSun; varying vec2 vUv; void main(){ vec2 p = vUv, d = (uSun - vUv)/40.; vec3 c = vec3(0.); float k = 1.; for(int i = 0; i < 40; i++){ p += d; c += clamp(texture2D(tN, p).rgb - .9, 0., 2.)*k; k *= .96; } gl_FragColor = vec4(c/20., 1.); }',
  { tN: null, uSun: new THREE.Vector2() });
const TONES = { none: 0, aces: 1, neutral: 2 };
const POST = { tone: 'neutral', exposure: 1, bloom: .35, vignette: .12, grain: .012, rays: 0, shade: null };
const finish = pass(SAFEPX + `uniform sampler2D tS, tT, tN, tW, tD, tG; uniform float uT, uTone, uExp, uVig, uGrain, uBloom, uText, uLens, uRays; uniform vec4 uBox, uCrop, uShade, uShadeC; varying vec2 vUv;
vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14), 0., 1.); }
/* Khronos PBR Neutral: keeps brand colours and screenshots as they are, and only rolls off highlights. */
vec3 neutral(vec3 c){ float x = min(c.r, min(c.g, c.b)); c -= x < .08 ? x - 6.25*x*x : .04; float p = max(c.r, max(c.g, c.b)); if(p < .76) return max(c, 0.);
  float n = 1. - .0576/(p + .24 - .76); c *= n/p; return mix(c, vec3(n), 1. - 1./(.15*(p - n) + 1.)); }
float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)))*43758.5453); }
void main(){
  vec2 pv = uCrop.xy + vUv*uCrop.zw;
  vec2 st = (vUv - uBox.xy)/uBox.zw, q = vUv - .5;
  vec3 c = max(sane(texture2D(tS, pv).rgb), 0.);
  if(uLens > .5){ vec4 l = texture2D(tD, pv + .5/vec2(textureSize(tD, 0))); c = mix(c, l.rgb, l.a); }
  c += (texture2D(tN, pv).rgb*.65 + texture2D(tW, pv).rgb*.6)*uBloom;
  if(uRays > 0.) c += texture2D(tG, pv).rgb*uRays;
  c *= uExp;
  c = uTone < .5 ? clamp(c, 0., 1.) : uTone < 1.5 ? aces(c) : clamp(neutral(c), 0., 1.);
  c = mix(c*12.92, 1.055*pow(max(c, vec3(.0031308)), vec3(1./2.4)) - .055, step(.0031308, c));
  vec2 e = (st - uShade.xy)/max(uShade.zw, vec2(1e-3));
  c = mix(c, uShadeC.rgb, uShadeC.a*exp(-dot(e, e)*1.5));
  c *= 1. - uVig*dot(q, q)*2.;
  c += (h(vUv*913. + fract(uT)) - .5)*max(uGrain, .006);
  vec4 t = uText > .5 && all(greaterThanEqual(st, vec2(0.))) && all(lessThanEqual(st, vec2(1.))) ? texture2D(tT, st) : vec4(0.);
  gl_FragColor = vec4(mix(c, t.rgb, t.a), 1.);
}`, { tS: null, tT: null, tN: null, tW: null, tD: null, tG: null, uLens: 0, uRays: 0, uTone: 2, uExp: 1, uVig: .12, uGrain: .012, uBloom: .35, uText: 1,
  uBox: new THREE.Vector4(0, 0, 1, 1), uCrop: new THREE.Vector4(0, 0, 1, 1), uShade: new THREE.Vector4(), uShadeC: new THREE.Vector4() });

/* ---------- scenes ---------- */
const SCENES = [], scenes = [];
const scene = def => {
  def.id ??= 'scene-' + (SCENES.length + 1); def.title ??= def.id; def.notes ??= []; if (!def.beats?.length) def.beats = [{}];
  def.facts = new Set(touched); touched.clear(); SCENES.push(def);
};
let cur = 0, tr = null, clock = 0, dt = 0, began = null, auto = false;
const mouse = { x: 0, y: 0 }, aimAt = { x: 0, y: 0 }, snaps = {};

const noteSeconds = (def, b) => countWords((def.notes[b] ?? '').replace(/\([^)]*\)/g, '')) / 2.4;
const beatSeconds = (def, b) => Math.max(def.beats[b].dur ?? 3, noteSeconds(def, b)) + 1;

const noBeat = def => 'but the last beat is ' + (def.beats.length - 1) + ' (beats count from 0)';
/* What a scene sees. Everything on stage should be a function of this, so stepping back shows the finished slide. */
const stateOf = sc => ({
  beat: sc.beat, bt: sc.clocks[sc.beat], t: clock * (calm || .25), dt, mouse, enter: 1, exit: 0,
  at: b => b > sc.beat ? 0 : sc.clocks[b],
  k: (b, t0 = 0, t1 = 1, e = ease.io) => b >= sc.def.beats.length ? (fail(sc.def.id, 's.k asks for beat ' + b + ', ' + noBeat(sc.def)), 0) : b > sc.beat ? 0 : e(clamp((sc.clocks[b] - t0) / Math.max(1e-4, t1 - t0))),
  dur: b => sc.def.beats[b]?.dur ?? 3,
  ...sc.extra,                                            // enter or exit, while the slide comes or goes
});
const settle = (sc, beat) => { sc.beat = beat; sc.extra = null; sc.clocks = sc.def.beats.map((_, b) => b <= beat ? 1e4 : 0); };
const restart = sc => { sc.beat = 0; sc.extra = null; sc.clocks = sc.def.beats.map(() => 0); };
function kill(sc, e) { fail(sc.def.id, e); sc.dead = true; }
/* Everything a scene brings along runs through here: when it throws, that slide falls back to its words and the talk goes on. */
function safely(sc, fn) { if (sc.dead) return; where = sc.def.id; try { return fn(sc.inst); } catch (e) { kill(sc, e); } }

function advance(sc, seconds, extra = null) {
  sc.extra = extra;
  // Beats already left behind finish at triple speed, so clicking early never makes the picture jump.
  sc.clocks = sc.clocks.map((c, b) => b > sc.beat ? 0 : c + seconds * (b < sc.beat ? 3 : 1));
  safely(sc, inst => { const s = stateOf(sc); inst.world?.update(s); inst.update?.(s); });
}
function draw(sc, out, { text = true, pinned = false } = {}) {
  const s = stateOf(sc), post = { ...POST, ...sc.def.post }, u = finish.u;
  const w = sc.dead ? null : sc.inst.world; let blurred = w?.focus?.k > .01 && !broken.has('lens'), sunny = post.rays > 0 && !broken.has('rays') && w?.sunAt?.();
  HDR.resolveDepthBuffer = blurred;
  safely(sc, inst => inst.render ? inst.render(HDR, s) : inst.world ? inst.world.render(HDR) : fill(HDR, sc.def.back));
  if (sc.dead) { fill(HDR, sc.def.ground === 'light' ? '#e9eaec' : '#15181e'); blurred = sunny = false; }
  where = 'finish';
  if (post.bloom > 0 || sunny) { blurInto(HDR, N1, N2, .9); blurInto(N2, W1, W2, 0); }
  u.uLens.value = +blurred; u.uRays.value = sunny ? post.rays * sunny.k : 0; u.tD.value = D2.texture; u.tG.value = G1.texture;
  if (blurred) {
    const l = lensPass.u; l.tC.value = HDR.texture; l.tZ.value = HDR.depthTexture; l.uZ.value.set(w.cam.near, w.cam.far); l.uF.value = w.focus.d; l.uK.value = w.focus.k;
    where = 'lens'; l.uR.value.set(.02 * canvas.height / canvas.width, .02); lensPass.render(D1);
    smoothPass.u.t.value = D1.texture; smoothPass.u.d.value.set(1 / D1.width, 1 / D1.height); smoothPass.render(D2);
  }
  if (sunny) { where = 'rays'; raysPass.u.tN.value = N2.texture; raysPass.u.uSun.value.set(sunny.x, sunny.y); raysPass.render(G1); }
  u.tS.value = HDR.texture; u.tN.value = N2.texture; u.tW.value = W2.texture;
  u.tT.value = !text ? null : pinned ? slots.find(x => x.owner === sc).tex : textTexture(sc, s, text === 'ground'); u.uText.value = text ? 1 : 0;
  u.uTone.value = TONES[post.tone] ?? 2; u.uExp.value = post.exposure; u.uVig.value = post.vignette; u.uGrain.value = post.grain; u.uBloom.value = post.bloom;
  if (post.shade) {                                       // {x, y, rx, ry, k, color}: calms the picture behind the words, in stage px
    const h = post.shade, c = new THREE.Color(h.color ?? (sc.def.ground === 'light' ? '#ffffff' : '#000000')).convertLinearToSRGB();
    u.uShade.value.set(h.x / VW, 1 - h.y / VH, h.rx / VW, h.ry / VH); u.uShadeC.value.set(c.r, c.g, c.b, h.k ?? .5);
  } else u.uShadeC.value.w = 0;
  where = 'finish'; finish.render(out);
}
const SNAP = target({ w: 480, h: 270 });
function snap(sc) {
  const box = finish.u.uBox.value, crop = finish.u.uCrop.value, px = new Uint8Array(480 * 270 * 4);
  textTexture(sc, stateOf(sc));                           // pins labels while the window's own framing still applies
  crop.copy(box); box.set(0, 0, 1, 1); draw(sc, SNAP, { pinned: true }); box.copy(crop); crop.set(0, 0, 1, 1);
  R.readRenderTargetPixels(SNAP, 0, 0, 480, 270, px);
  const c = document.createElement('canvas'), g = c.getContext('2d'), im = g.createImageData(480, 270);
  c.width = 480; c.height = 270;
  for (let y = 0; y < 270; y++) im.data.set(px.subarray((269 - y) * 1920, (270 - y) * 1920), y * 1920);
  g.putImageData(im, 0, 0);
  snaps[sc.def.id] = c;
}

/* ---------- moving through the talk ---------- */
const lastBeat = sc => sc.def.beats.length - 1;
const spot = () => scenes[cur].def.id + (scenes[cur].beat ? '--' + (scenes[cur].beat + 1) : '');
function hash() { try { history.replaceState(null, '', '#' + spot()); } catch {} }
function endTr() {
  if (!tr) return;
  const from = !tr.frozen && scenes[tr.from]; tr = null;
  if (from) { safely(from, inst => inst.exit?.()); from.inst.world?.sleep(); }
}
function freeze(seconds = .35) { draw(scenes[cur], A); tr = { frozen: true, from: cur, kind: 'fade', t: 0, dur: seconds }; }
function go(i, { beat = 0, settled = false } = {}) {
  i = clamp(i, 0, scenes.length - 1);
  if (i === cur) { if (beat !== scenes[cur].beat) { endTr(); freeze(); settle(scenes[cur], beat); hash(); ui(); } return; }
  endTr();
  const sc = scenes[i], kind = !calm || settled || !T[sc.def.enterWith] || broken.has(sc.def.enterWith) ? 'fade' : sc.def.enterWith;
  settled ? settle(sc, beat) : restart(sc); sc.extra = { enter: 0 };
  safely(sc, inst => inst.enter?.(stateOf(sc)));
  tr = { from: cur, kind, t: 0, dur: !calm ? .4 : settled ? .5 : T[kind].dur };
  cur = i;
  hash(); ui();
}
function next() {
  began ??= performance.now(); $('#hint').classList.add('gone'); cue();
  if (tr && !tr.frozen) return endTr();
  const sc = scenes[cur];
  if (sc.beat < lastBeat(sc)) { sc.beat++; sc.clocks[sc.beat] = 0; hash(); ui(); }
  else if (cur < scenes.length - 1) go(cur + 1);
  else auto = false;
}
function prev() {
  auto = false; endTr();
  const sc = scenes[cur];
  if (sc.beat > 0) { freeze(); settle(sc, sc.beat - 1); hash(); ui(); }
  else if (cur > 0) go(cur - 1, { settled: true, beat: lastBeat(scenes[cur - 1]) });
}
function tick(seconds) {
  dt = seconds; clock += dt;
  const e = 1 - Math.exp(-dt * 3);
  mouse.x += (aimAt.x * calm - mouse.x) * e; mouse.y += (aimAt.y * calm - mouse.y) * e;
  if (tr) { tr.t += dt; if (tr.t >= tr.dur) endTr(); }
  const p = tr ? clamp(tr.t / tr.dur) : 1;
  if (tr && !tr.frozen) advance(scenes[tr.from], dt, { exit: p });
  advance(scenes[cur], dt, { enter: tr && !tr.frozen ? p : 1 });
  if (auto && !tr && scenes[cur].clocks[scenes[cur].beat] > beatSeconds(scenes[cur].def, scenes[cur].beat)) next();
}
function render(out = null) {
  if (!tr) return draw(scenes[cur], out);
  if (broken.has(tr.kind)) tr.kind = 'fade';
  const t = T[tr.kind], u = transitionPass(tr.kind).u, from = scenes[tr.from], to = scenes[cur];
  if (!tr.frozen) draw(from, A);
  draw(to, B);
  u.tA.value = A.texture; u.tB.value = B.texture; u.p.value = clamp(tr.t / tr.dur); u.uAsp.value = canvas.width / canvas.height;
  if (t.rect) {                                           // portal transitions land on a place inside one of the two scenes
    const host = t.rect === 'to' ? to : from, r = safely(host, inst => inst.anchor?.(stateOf(host))) ?? { x: 960, y: 540, w: 480, h: 270 }, b = finish.u.uBox.value;
    u.uRect.value.set(b.x + (r.x / VW) * b.z, b.y + (1 - r.y / VH) * b.w, r.w / VW * b.z, r.h / VH * b.w);
  }
  where = tr.kind; transitionPass(tr.kind).render(out);
}

let last = 0, quality = 1, level = 0, gaps = [], trial = null, slowAt = .026, pacedAt = 0, calmFor = 0, patience = 8;
/* A slow laptop gets fewer pixels, not fewer frames. When two steps down do not shorten the frames, the display is what is
   slow (a projector at 30 Hz), and the pixels come back. They also come back, one step at a time, when the frames have been
   smooth for a while, so a hiccup does not blur the rest of the talk. After a try that fails, the next one waits twice as long. */
function pace(gap) {
  if (tr || gap <= 0 || gap > .25 || gaps.push(gap) < 45) return;
  const g = gaps.sort((a, b) => a - b)[22], use = n => { level = n; quality = .82 ** n; resize(); }; gaps = [];
  if (pacedAt !== cur) { pacedAt = cur; trial = null; calmFor = 0; patience = Math.max(8, patience / 2); }
  if (g * 1.5 < slowAt) slowAt = Math.max(.026, g * 1.25);      // the slow display has gone
  if (g <= slowAt) { if (trial?.up) patience = 8; trial = null; if (level && ++calmFor >= patience) { calmFor = 0; trial = { up: true }; use(level - 1); } return; }
  calmFor = 0;
  if (trial?.up) { trial = null; patience *= 2; return use(level + 1); }
  if (trial && g < trial.g * .85) trial = null;
  if (trial && (trial.n === 2 || level === 4)) { const { from } = trial; trial = null; slowAt = g * 1.25; return use(from); }
  if (level < 4) { trial = { g: trial?.g ?? g, n: (trial?.n ?? 0) + 1, from: trial?.from ?? level }; use(level + 1); }
}
function loop(now) {
  requestAnimationFrame(loop);
  const gap = (now - last) / 1000; last = now;
  pace(gap); tick(clamp(gap, 0, .1)); render();
}
function resize() {
  const w = innerWidth, h = innerHeight, box = finish.u.uBox.value, s = Math.min(w / VW, h / VH);
  R.setPixelRatio(Math.min(devicePixelRatio, 1.75) * quality);
  R.setSize(w, h, false);
  const W = canvas.width, H = canvas.height, samples = w * h * Math.min(devicePixelRatio, 1.75) ** 2 > 2.6e6 ? 2 : 4;      // not from quality: another number means new shaders
  if (HDR.samples !== samples) { HDR.dispose(); HDR.samples = samples; }
  for (const t of [HDR, A, B]) t.setSize(W, H);
  for (const [t, d] of [[N1, 4], [N2, 4], [W1, 16], [W2, 16], [D1, 2], [D2, 2], [G1, 4]]) t.setSize(Math.max(1, Math.round(W / d)), Math.max(1, Math.round(H / d)));
  box.set((1 - VW * s / w) / 2, (1 - VH * s / h) / 2, VW * s / w, VH * s / h);
  textScale = clamp(Math.ceil(W * box.z / VW * 4) / 4, 1, 2);
  for (const sc of scenes) safely(sc, inst => { inst.world?.resize(W, H); inst.resize?.(W, H); });
}

/* ---------- panels ---------- */
const mmss = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
const put = (q, t) => { const e = $(q); if (e.textContent !== t) e.textContent = t; };
function ui() {
  const sc = scenes[cur];
  if (!sc) return;
  let plan = 0;                                           // the watch starts with the first click, so the plan leaves the first beat out too
  scenes.forEach((x, i) => x.def.beats.forEach((_, b) => { if (i + b && (i < cur || (i === cur && b < sc.beat))) plan += beatSeconds(x.def, b); }));
  put('#notes p', sc.def.notes?.[sc.beat] ?? ''); put('#notes small', factLines(sc.def).join('\n'));
  put('#notes .meta', (cur + 1) + '/' + scenes.length + ' · beat ' + (sc.beat + 1) + '/' + sc.def.beats.length + ' · ' + mmss(began == null ? 0 : (performance.now() - began) / 1000) + ' (plan ' + mmss(plan) + ')');
}
const open = id => $('#' + id).classList.contains('on');
function toggle(id, on = !open(id)) {
  if (id === 'grid' && on) buildGrid();
  $('#' + id).classList.toggle('on', on);
  if (id === 'grid') on ? $('#grid [aria-current=true]')?.focus() : canvas.focus();
}
function buildGrid() {
  $('#grid').replaceChildren(...scenes.map((sc, i) => {
    const b = document.createElement('button'), im = new Image(), t = document.createElement('span');
    im.src = snaps[sc.def.id].toDataURL('image/jpeg', .85); im.alt = ''; t.textContent = (i + 1) + '. ' + sc.def.title;
    b.append(im, t); b.setAttribute('aria-current', i === cur);
    b.onclick = () => { toggle('grid', false); go(i); };
    return b;
  }));
}
/* The whole talk as plain text: for screen readers and search, and what is left to read when the deck cannot start. */
function buildTranscript() {
  $('#transcript').replaceChildren(...SCENES.map((def, i) => {
    const s = document.createElement('section'), h = document.createElement('h2');
    h.textContent = (i + 1) + '. ' + def.title;
    s.append(h, ...[...new Set((scenes[i]?.L.items ?? []).map(it => it.str.replace(/\*/g, '').replace(/\n/g, ' ')))].concat(def.notes ?? [], factLines(def)).map(t => { const p = document.createElement('p'); p.textContent = t; return p; }));
    return s;
  }));
}

/* ---------- sound: off until M, everything synthesised ---------- */
let audio = null, sounding = false;
function sound() {
  sounding = !sounding;
  try {
    if (!audio) {
      const c = new AudioContext(), b = c.createBuffer(1, c.sampleRate * 4, c.sampleRate), d = b.getChannelData(0);
      for (let i = 0, v = 0; i < d.length; i++) { v = v * .98 + (Math.random() * 2 - 1) * .02; d[i] = v * 4; }
      const n = c.createBufferSource(), f = c.createBiquadFilter(), bed = c.createGain(), main = c.createGain();
      n.buffer = b; n.loop = true; f.type = 'lowpass'; f.frequency.value = 420; bed.gain.value = .12; main.gain.value = 0;
      n.connect(f).connect(bed).connect(main).connect(c.destination); n.start();
      audio = { c, main };
    }
    audio.c.resume?.()?.catch?.(() => {});
    audio.main.gain.setTargetAtTime(+sounding, audio.c.currentTime, .4);
  } catch {}
}
function cue(from = 110, to = 46, seconds = .4, level = .2) {
  if (!sounding || !audio) return;
  const { c, main } = audio, o = c.createOscillator(), g = c.createGain(), t = c.currentTime;
  o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + seconds * .55);
  g.gain.setValueAtTime(level, t); g.gain.exponentialRampToValueAtTime(.001, t + seconds);
  o.connect(g).connect(main); o.start(t); o.stop(t + seconds + .02);
}

/* ---------- keys and pointer ---------- */
function onKey(e) {
  if (!scenes[cur]?.inst || e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.repeat && !open('grid')) return e.preventDefault();      // a key held down moves one step
  const k = e.key.length > 1 ? e.key : (/[^\x00-\x7f]/.test(e.key) && /^Key(\w)/.exec(e.code)?.[1] || e.key).toLowerCase();      // N is the same key on a Greek or Russian keyboard
  if (open('grid')) {
    const all = [...document.querySelectorAll('#grid button')], at = all.indexOf(document.activeElement);
    const cols = all.filter(b => b.offsetTop === all[0].offsetTop).length, step = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: cols, ArrowUp: -cols }[k];
    if (step) all[clamp(at + step, 0, all.length - 1)].focus();
    else if (k === 'Enter' || k === ' ') all[Math.max(at, 0)].click();
    else if (k === 'Escape' || k === 'g' || k === 'o') toggle('grid', false);
    else return;
    return e.preventDefault();
  }
  if (k === 'ArrowRight' || k === ' ' || k === 'PageDown' || k === 'Enter') { auto = false; next(); }
  else if (k === 'ArrowLeft' || k === 'PageUp' || k === 'Backspace') prev();
  else if (k === 'Home') go(0);
  else if (k === 'End') go(scenes.length - 1);
  else if (k === 'n') toggle('notes');
  else if (k === 'g' || k === 'o') toggle('grid');
  else if (k === 'h' || k === '?') toggle('help');
  else if (k === 'Escape') { toggle('help', false); toggle('notes', false); }
  else if (k === 'm') sound();
  else if (k === 'p') { auto = !auto; if (auto) next(); }
  else if (k === 'f') (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.())?.catch?.(() => {});
  else return;
  e.preventDefault();
}
const stageXY = e => { const b = finish.u.uBox.value; return [(e.clientX / innerWidth - b.x) / b.z * VW, (e.clientY / innerHeight - b.y) / b.w * VH]; };
function wireInput() {
  let down = null, idle;
  addEventListener('keydown', onKey);
  addEventListener('resize', resize);
  addEventListener('hashchange', openHash);
  if (matchMedia('(hover: none)').matches) { $('#hint').textContent = 'Tap to move on, swipe right to go back, swipe up for notes.'; $('#notes').onclick = () => toggle('notes', false); }
  const tell = (type, e) => scenes[cur] && safely(scenes[cur], inst => inst.pointer?.(type, ...stageXY(e)));
  canvas.addEventListener('pointerdown', e => { if (e.button || !e.isPrimary) return; down = tell('down', e) ? null : { x: e.clientX, y: e.clientY }; });
  addEventListener('pointerup', e => {
    if (e.button || !e.isPrimary) return;
    tell('up', e);
    if (!down) return;
    const dx = e.clientX - down.x, dy = down.y - e.clientY; down = null; auto = false;
    dy > 60 && dy > Math.abs(dx) ? toggle('notes', true) : dx > 60 ? prev() : next();      // swipe right goes back, up opens the notes; anything else goes on
  });
  addEventListener('pointermove', e => {
    aimAt.x = e.clientX / innerWidth * 2 - 1; aimAt.y = 1 - e.clientY / innerHeight * 2;
    tell('move', e);
    document.body.classList.remove('idle'); clearTimeout(idle);
    idle = setTimeout(() => document.body.classList.add('idle'), 2000);
  });
  setInterval(ui, 1000);
}
function openHash() {
  const [id, beat] = location.hash.slice(1).split('--'), i = scenes.findIndex(s => s.def.id === id);
  if (i < 0 || (i === cur && scenes[cur].beat === (beat || 1) - 1)) return;
  beat ? go(i, { settled: true, beat: clamp(beat - 1, 0, lastBeat(scenes[i])) }) : go(i);
}

/* ---------- start ---------- */
const PIC = {};
const pic = name => { const p = PIC[name.normalize('NFC')]; if (!p) throw new Error('No image named "' + name + '" in img/'); return p; };
const breathe = () => new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = r; c.port2.postMessage(0); });   // unlike a timer, not slowed down in a background tab
const within = (promise, seconds, what) => Promise.race([promise, new Promise((_, no) => setTimeout(() => no(new Error(what + ' took longer than ' + seconds + ' s')), seconds * 1000))]);
/* A driver builds a shader in two steps: when it gets it, and when something is first drawn with it. Handed over all at once it
   works on several at a time, which more than halves the first start on a computer. */
let compiling = false;
async function compile(kinds, progress) {
  const real = R.render, t0 = performance.now(); R.render = (sc, cam) => { R.compile(sc, cam); }; compiling = true;
  try {
    for (const sc of scenes) {
      sc.fresh = new Set([lastBeat(sc)]);                    // the beats that need shaders of their own, such as one where a light is off
      for (let b = lastBeat(sc); b >= 0; b--) { const n = R.info.programs.length; settle(sc, b); advance(sc, 1 / 60); draw(sc, null, { text: false }); if (R.info.programs.length > n) sc.fresh.add(b); }
      restart(sc);
    }
    for (const k of kinds) transitionPass(k).render(null);
  } finally { R.render = real; compiling = false; }
  for (let n = 0; n < R.info.programs.length && performance.now() - t0 < 60e3; await new Promise(r => setTimeout(r, 30))) { n = R.info.programs.filter(p => p.isReady()).length; progress(n / R.info.programs.length); }
}
/* The second step: everything in the scene once, seen or not, so that nothing stutters when it appears. Lights stay as they
   are, because another number of lights means other shaders. */
function drawAll(sc) {
  const world = sc.inst.world?.sc, keep = new Set(), was = [];
  world?.traverse(o => { if (o.isLight) for (let p = o; p; p = p.parent) keep.add(p); });
  world?.traverse(o => { if (!keep.has(o)) { was.push([o, o.visible, o.frustumCulled]); o.visible = true; o.frustumCulled = false; } });
  draw(sc, null, { text: false });
  for (const [o, visible, culled] of was) { o.visible = visible; o.frustumCulled = culled; }
}
async function boot() {
  const bar = $('#load i'), at = k => { bar.style.width = k * 100 + '%'; };
  const slow = setTimeout(() => put('#load p', 'Preparing the pictures. This takes longest the first time on a computer.'), 4000);
  try {
    const wanted = new Set();
    for (const t of Object.values(THEME.type)) for (const f of t.em ? [t, t.em] : [t]) if (f.font) wanted.add((f.italic ? 'italic ' : '') + (f.weight ?? 400) + ' 40px "' + f.font + '"');
    for (const f of THEME.type.em?.font ? [] : [THEME.type.em ?? {}]) wanted.add((f.italic ? 'italic ' : '') + (f.weight ?? THEME.type.title.weight ?? 400) + ' 40px "' + THEME.type.title.font + '"');
    for (const r of ['body', 'label', 'source']) wanted.add('600 40px "' + THEME.type[r].font + '"');
    // the other faces the page declares: a scene may letter a sign with them, and a canvas does not wait for a font
    const more = new Set([...document.fonts].map(f => (/italic|oblique/.test(f.style) ? 'italic ' : '') + (parseInt(f.weight) || (f.weight === 'bold' ? 700 : 400)) + ' 40px "' + f.family.replace(/["']/g, '') + '"').filter(f => !wanted.has(f)));
    // A web font comes in pieces, one per alphabet: ask for every letter this page uses, or the first words are measured in another font.
    const letters = 'Aa0 ' + [...new Set([...document.querySelectorAll('script[type=module]')].map(s => s.textContent).join('').match(/[^\x00-\x7f]/g))].join('');
    await Promise.all([...wanted].map(async f => { const got = await within(document.fonts.load(f, letters), 8, f).catch(() => []); if (!got.length) fail('fonts', 'not loaded: ' + f); }).concat([...more].map(f => within(document.fonts.load(f, letters), 8, f).catch(() => {}))));
    await Promise.all(Object.entries(IMG).map(async ([name, src]) => { const im = new Image(); im.src = src; try { await im.decode(); PIC[name] = im; } catch { fail('images', 'cannot read ' + name); } }));
    for (const [i, def] of SCENES.entries()) {
      const sc = { def, inst: {}, L: textLayer(def), dead: false };
      restart(sc); where = def.id; if (CHECK) console.debug('[deck] building ' + def.id);
      try {
        touched.clear();
        const made = def.create(sc.L) ?? {};
        sc.inst = made.sc && made.cam ? { world: made } : made;
        await within(Promise.resolve(sc.inst.init?.()), 15, 'init()');
        for (const k of touched) def.facts.add(k);
      } catch (e) { kill(sc, e); }
      scenes.push(sc);
      at((i + 1) / SCENES.length * .2);
      await breathe();
    }
    if (CHECK) console.debug('[deck] building the pictures');
    resize();
    const kinds = new Set(['fade', ...SCENES.map(d => d.enterWith).filter(k => T[k])]);
    await compile(kinds, k => at(.2 + k * .3));
    // Draw every slide once, finished: its shaders are ready then, and the overview has its pictures.
    for (const [i, sc] of scenes.entries()) {
      for (const b of [...sc.fresh].sort((x, y) => x - y)) { settle(sc, b); advance(sc, 1 / 60); drawAll(sc); }
      for (const k of touched) sc.def.facts.add(k); touched.clear();
      snap(sc); restart(sc); sc.inst.world?.sleep();
      at(.5 + (i + 1) / scenes.length * .5);
      await breathe();
    }
    for (const k of kinds) { where = k; transitionPass(k).render(null); }
    for (const sc of scenes) if (sc.def.recap) { settle(sc, lastBeat(sc)); advance(sc, 1 / 60); snap(sc); restart(sc); }
    const kept = /^deck#(.+?)@(\d*)\|(.*)$/s.exec(window.name), [id, beat] = (kept?.[1] ?? location.hash.slice(1)).split('--'), i = scenes.findIndex(s => s.def.id === id);
    if (kept) { window.name = kept[3]; if (kept[2]) began = performance.now() - kept[2] * 1000; }
    cur = Math.max(0, i);
    if (i >= 0 && beat) settle(scenes[cur], clamp(beat - 1, 0, lastBeat(scenes[cur])));
    safely(scenes[cur], inst => inst.enter?.(stateOf(scenes[cur])));
    buildTranscript(); ui(); clearTimeout(slow); $('#load').remove(); canvas.focus();
    if (!CHECK) { wireInput(); resize(); setTimeout(() => $('#hint').classList.add('on'), 3500); setTimeout(() => { $('#hint').classList.add('quiet'); document.body.classList.add('idle'); }, 10500); requestAnimationFrame(t => { last = t; loop(t); }); }
    else addEventListener('keydown', onKey);
  } catch (e) {
    clearTimeout(slow); fail('boot', e);
    put('#load p', 'This talk could not start: ' + (e.message ?? e));
    try { buildTranscript(); $('#transcript').classList.add('on'); } catch {}
  }
  globalThis.deck = { v: '1.1', ready: true, THREE, R, T, F, FACTS, THEME, SCENES, scenes, errors, VW, VH, HDR, canvas, finish, target, pass, SAFEPX, PIC, countWords, quality: () => quality,
    state: () => ({ cur, beat: scenes[cur]?.beat, tr: tr?.kind ?? null }), beatSeconds, settle, advance, draw, tick, render, resize, next, prev, go, endTr, hudItems, stateOf,
    jump(i, beat) { endTr(); cur = i; settle(scenes[i], beat); ui(); }, mid(i, p) { endTr(); cur = i - 1; settle(scenes[i - 1], lastBeat(scenes[i - 1])); go(i); tr.t = tr.dur * p; scenes[i].clocks[0] = tr.t; } };
}
