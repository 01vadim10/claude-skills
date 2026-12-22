/* kit.js: the plumbing a world needs (light that matches its sky, a camera that moves on beats, crisp product screens).
   The world itself, the thing the slide is about, is yours to build. */

/* ---------- random and noise, the same on every run ---------- */
const rng = (seed = 7) => { seed = Math.abs(seed) % 2147483647 || 7; return () => (seed = seed * 16807 % 2147483647) / 2147483647; };
const hash2 = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const noise2 = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = ease.io(x - i), g = ease.io(y - j);
  return mix(mix(hash2(i, j), hash2(i + 1, j), f), mix(hash2(i, j + 1), hash2(i + 1, j + 1), f), g); };
const fbm2 = (x, y) => noise2(x, y) * .55 + noise2(x * 2.1, y * 2.1) * .28 + noise2(x * 4.3, y * 4.3) * .14;
/* Sharp crests and wide valleys, for mountains. 0 to about 1. */
const ridge2 = (x, y) => { let v = 0, a = .55, f = 1, p = 1; for (let i = 0; i < 5; i++) { const n = (1 - Math.abs(noise2(x * f, y * f) * 2 - 1)) ** 2; v += n * a * p; p = n; f *= 2.13; a *= .5; } return v; };

/* ---------- materials, shapes ---------- */
const mat = (color, { rough = .7, metal = 0, glow = 0, tex = null, scale = 1, bump = 1, ...o } = {}) => {
  const m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...(glow ? { emissive: color, emissiveIntensity: glow } : {}), ...o });
  return hazed(tex ? textured(m, tex, scale, bump) : m);
};
/* Haze is brighter towards the sun, exactly like the sky behind it; otherwise far ground ends in a line. LIT is the sky of
   the world being drawn, and a material picks it up when it compiles. */
let LIT = null;
THREE.ShaderChunk.fog_fragment = THREE.ShaderChunk.fog_fragment.replace('gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );', `vec3 hazy = fogColor;
  #ifdef HAZE
    hazy += sunHaze(normalize((vec4(-vViewPosition, 0.)*viewMatrix).xyz));
  #endif
  gl_FragColor.rgb = mix(gl_FragColor.rgb, hazy, fogFactor);`);
const fades = (o, set) => Object.defineProperty(o, 'fade', { get: () => set, set });      // thing.fade(.5) and thing.fade = .5 do the same
const HAZEGLSL = 'uniform vec3 uSunC, uSunD; uniform float uGlow; vec3 sunHaze(vec3 d){ float m = max(dot(d, uSunD), 0.); return uSunC*uGlow*(.16*pow(m, 5.) + .5*pow(m, 60.)); }\n';
const hazed = m => patched(m, () => 'haze' + !!LIT, sh => { if (LIT) { Object.assign(sh.uniforms, { uSunC: LIT.uSunC, uSunD: LIT.uSunD, uGlow: LIT.uGlow }); sh.fragmentShader = '#define HAZE\n' + HAZEGLSL + sh.fragmentShader; } });
/* Changes to a material's shader, one after the other. A scene that sets m.onBeforeCompile adds its own at the end instead of
   wiping out texture and haze. key says which materials may share a program; the scene's own code never does. */
function patched(m, key, fn) {
  if (!m.patches) {
    let own = null, busy = false; const run = (sh, r) => { if (busy) return; busy = true; try { for (const p of m.patches) p.fn(sh, r); own?.call(m, sh, r); } finally { busy = false; } };
    m.patches = []; Object.defineProperty(m, 'onBeforeCompile', { get: () => run, set: f => { own = f; } });
    m.customProgramCacheKey = () => m.patches.map(p => p.key()).join('/') + (own ? m.uuid : '');
    m.clone = () => { const c = Object.getPrototypeOf(m).clone.call(m); for (const p of m.patches) patched(c, p.key, p.fn); if (own) c.onBeforeCompile = own; return c; };
  }
  m.patches.push({ key, fn });
  return m;
}
/* Surface texture computed in the shader. Each line: colour contrast, relief in metres, change in roughness, finest detail per metre, pattern. */
const TEX = {
  wood: [.55, .004, .25, 30, 'float g = tn(p*vec3(.7, 3., 3.)); return mix(.5 + .5*sin((p.y + p.z)*11. + g*10.), tn(p*vec3(4., 60., 60.)), .5);'],
  paper: [.12, .0012, 0, 90, 'return tn(p*55.)*.5 + tn(p*vec3(20., 130., 130.))*.5;'],
  stone: [.6, .012, .2, 26, 'float a = tn(p*1.3)*.4 + tn(p*4.1)*.26 + tn(p*13.)*.2 + tn(p*41.)*.14; return a - .16*(1. - smoothstep(0., .035, abs(tn(p*.9 + 1.6*tn(p*2.7)) - .5)))*smoothstep(.5, .7, tn(p*.6 + 9.));'],
  plaster: [.2, .008, .1, 20, 'return tn(p*1.1)*.45 + tn(p*8.)*.35 + tn(p*45.)*.2;'],
  fabric: [.45, .006, 0, 45, 'vec3 q = p*75.; return .5 + .3*sin(q.x)*sin(q.y + q.z) + .3*(tn(p*14.) - .5);'],
  cloth: [.18, .008, .05, 50, 'vec3 q = p + .09*vec3(tn(p*5.), tn(p*5. + 5.), tn(p*5. + 9.)); float r = 1. - abs(2.*tn(q*vec3(9., 4., 9.)) - 1.); return r*r*.74 + tn(q*vec3(24., 10., 24.))*.2 + tn(p*170.)*.06;'],
  metal: [.08, .0006, .5, 90, 'return tn(p*vec3(2.5, 190., 190.));'],
  tile: [.4, .02, .35, 5, 'vec3 a = abs(vTn); vec2 u = a.y > .7 ? p.xz : a.x > .7 ? p.zy : p.xy; vec2 c = abs(fract(u) - .5); return (.45 + .4*th(vec3(floor(u), 3.)))*(1. - smoothstep(.465, .485, max(c.x, c.y)));'],
};
function textured(m, kind, scale, bump) {
  const t = TEX[kind]; if (!t) throw new Error('No texture "' + kind + '". There are: ' + Object.keys(TEX).join(', '));
  const n = x => Number(x).toFixed(6);
  return patched(m, () => 'tex' + kind, sh => {              // scale and bump are uniforms, so wood of every size is one shader
    Object.assign(sh.uniforms, { uTexS: { value: scale }, uTexB: { value: t[1] * bump / scale } });
    sh.vertexShader = 'uniform float uTexS; varying vec3 vTp, vTn;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vTp = position*uTexS; vTn = normal;
      #ifdef USE_INSTANCING
        vTp += vec3(1.37, 2.11, .73)*float(gl_InstanceID);
      #endif`);
    sh.fragmentShader = `uniform float uTexB; varying vec3 vTp, vTn; float th(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7)))*43758.5453); }
      float tn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f); vec2 e = vec2(0., 1.);
        return mix(mix(mix(th(i), th(i + e.yxx), f.x), mix(th(i + e.xyx), th(i + e.yyx), f.x), f.y), mix(mix(th(i + e.xxy), th(i + e.yxy), f.x), mix(th(i + e.xyy), th(i + e.yyy), f.x), f.y), f.z); }
      float tx(vec3 p){ ${t[4]} }
    ` + sh.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        float tw = length(fwidth(vTp))*${n(t[3])}, tk = 1./(1. + tw*tw), t0 = tx(vTp);      // detail finer than a pixel fades out instead of shimmering
        diffuseColor.rgb *= max(0., 1. + (t0 - .5)*tk*${n(t[0])});`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = clamp(roughnessFactor + (t0 - .5)*tk*${n(t[2])}, .04, 1.);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float dt = dot(sx, r1);
          vec2 dh = vec2(tx(vTp + dFdx(vTp)) - t0, tx(vTp + dFdy(vTp)) - t0)*tk*uTexB;
          normal = normalize(abs(dt)*normal - sign(dt)*(dh.x*r1 + dh.y*r2)); }`);
  });
}
/* Several geometries as one, so that a whole tree or chair can be one instance. Move the parts first: g.rotateX(..).translate(..). */
function merged(...parts) {
  const out = new THREE.BufferGeometry(), all = parts.flat().map(g => g.index ? g.toNonIndexed() : g);
  for (const k of ['position', 'normal', 'uv']) { const a = new Float32Array(all.reduce((n, g) => n + g.attributes[k].array.length, 0)); let o = 0;
    for (const g of all) { a.set(g.attributes[k].array, o); o += g.attributes[k].array.length; }
    out.setAttribute(k, new THREE.BufferAttribute(a, all[0].attributes[k].itemSize)); }
  return out;
}
/* Light that adds up, without hiding the sky in a mirror. */
const ADD = { blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, transparent: true, depthWrite: false };
const mesh = (geometry, material, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geometry, material); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; return m; };
const group = (...kids) => { const g = new THREE.Group(); if (kids.length) g.add(...kids); return g; };
function roundRect(w, h, r) {
  const s = new THREE.Shape(), x = w / 2, y = h / 2, q = Math.min(r, x, y);
  s.moveTo(-x + q, -y); s.lineTo(x - q, -y); s.quadraticCurveTo(x, -y, x, -y + q); s.lineTo(x, y - q); s.quadraticCurveTo(x, y, x - q, y);
  s.lineTo(-x + q, y); s.quadraticCurveTo(-x, y, -x, y - q); s.lineTo(-x, -y + q); s.quadraticCurveTo(-x, -y, -x + q, -y);
  return s;
}
/* An SVG path (a logo) or a list of [x, y] points (a border), y down as on a screen, as a Shape w wide and centred, ready for
   ExtrudeGeometry. A path of several parts becomes a list of Shapes; a part inside another one is a hole in it. */
function shapeOf(d, w = 6, steps = 260) {
  let parts;
  if (typeof d === 'string') {
    const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'), long = s => { p.setAttribute('d', s); return p.getTotalLength(); };
    const starts = [...d.matchAll(/m/gi)].map(m => m.index), ends = starts.map((_, i) => long(d.slice(0, starts[i + 1]))), n = long(d);      // every M begins a part
    parts = ends.map((b, i) => { const a = ends[i - 1] ?? 0, m = Math.max(24, Math.round(steps * (b - a) / n)); return b - a < n * 1e-5 ? [] : Array.from({ length: m }, (_, j) => p.getPointAtLength(a + (b - a) * (i && !j ? 1e-4 : j / m))); }).filter(q => q.length);
  } else parts = [d.map(([x, y]) => ({ x, y }))];
  const xs = parts.flat().map(a => a.x), ys = parts.flat().map(a => a.y);
  const x0 = Math.min(...xs), y0 = Math.min(...ys), W = Math.max(...xs) - x0, H = Math.max(...ys) - y0, k = w / W;
  // points on a straight run add nothing, and make bevels fold over themselves
  const turn = (a, b, c) => Math.abs((b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x)), points = q => { const keep = q.filter((b, i) => turn(q.at(i - 1), b, q[(i + 1) % q.length]) > 1e-4 * W * W / q.length); return (keep.length > 2 ? keep : q).map(a => new THREE.Vector2((a.x - x0 - W / 2) * k, (H / 2 - a.y + y0) * k)); };
  const has = (q, { x, y }) => q.reduce((is, a, i) => { const b = q.at(i - 1); return (a.y > y) !== (b.y > y) && x < (b.x - a.x) * (y - a.y) / (b.y - a.y) + a.x ? !is : is; }, false);
  const around = parts.map(q => parts.filter(o => o !== q && has(o, q[0]))), shapes = parts.map((q, i) => around[i].length % 2 ? null : new THREE.Shape(points(q)));
  parts.forEach((q, i) => { if (!shapes[i]) shapes[parts.indexOf(around[i].find(o => around[parts.indexOf(o)].length === around[i].length - 1))]?.holes.push(new THREE.Path(points(q))); });
  const out = shapes.filter(Boolean); return out.length === 1 ? out[0] : out;
}
/* A box with rounded corners and a small bevel. The bevel catches the light, which is what makes it look like an object. */
function slab(w, h, d, r = .06, bevel = Math.min(.02, d / 4, w / 4, h / 4)) {
  bevel = Math.min(bevel, d * .49, w * .49, h * .49);      // more would turn it inside out
  const g = new THREE.ExtrudeGeometry(roundRect(w - bevel * 2, h - bevel * 2, r), { depth: d - bevel * 2, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 6 });
  return g.translate(0, 0, -d / 2 + bevel);
}
/* n copies in one draw call. place(o, i) sets o.position / rotation / scale and may return a colour ('#rrggbb' or a THREE.Color; a
   number is ignored, because (o, i) => o.position.y = 2 returns one by accident). Call .each(fn) again to move them. */
function instances(geometry, material, n, place) {
  n = Math.max(0, Math.round(n));
  const m = new THREE.InstancedMesh(geometry, material, n), o = new THREE.Object3D(), c = new THREE.Color();
  m.castShadow = m.receiveShadow = true; m.frustumCulled = false;
  m.each = fn => {
    for (let i = 0; i < n; i++) {
      o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); o.scale.setScalar(1);
      const color = fn(o, i);
      o.updateMatrix(); m.setMatrixAt(i, o.matrix);
      if (typeof color === 'string' || color?.isColor) m.setColorAt(i, c.set(color));
    }
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  };
  m.each(place);
  return m;
}

/* ---------- pictures in the world ---------- */
const textureOf = source => { const t = new THREE.CanvasTexture(source); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
const flat = (map, o = {}) => new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, fog: false, ...o });
function sheet(px, py) { const c = document.createElement('canvas'); c.width = Math.max(2, Math.round(px)); c.height = Math.max(2, Math.round(py)); return [c, c.getContext('2d')]; }

/* Words, numbers or marks on an object: draw(g, W, H) paints a w x h plane. Lay it just in front of the surface;
   text mapped onto a cylinder or box face usually ends up rotated or mirrored. */
function decal(w, h, draw, { px = 512, lit = false } = {}) {
  const [c, g] = sheet(px, px * h / w), t = textureOf(c), redo = fn => { g.clearRect(0, 0, c.width, c.height); g.textAlign = 'center'; g.textBaseline = 'middle'; fn(g, c.width, c.height); t.needsUpdate = true; };
  redo(draw);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), lit ? mat('#ffffff', { map: t, transparent: true, rough: .8 }) : flat(t));
  m.renderOrder = 3; m.receiveShadow = lit; m.redraw = fn => redo(draw = fn);
  document.fonts.addEventListener?.('loadingdone', () => redo(draw));      // lettered with a font that came late
  return m;
}
/* Paint only the blurred shadow of what is drawn 2000 px to the left. Works in Safari, whose canvas has no filter. */
function softly(g, blur, k) { g.shadowColor = 'rgba(0,0,0,' + k + ')'; g.shadowBlur = blur; g.shadowOffsetX = 2000; g.fillStyle = '#000'; }
/* A product screen from img/: rounded corners, thin edge, soft shadow. .fade(k) and .size {w, h}.
   crop: [x, y, w, h] in the picture's own pixels lifts out one detail, large enough to read from the back row. */
function screenshot(name, { w = 6, radius = .012, shadow = .5, crop = null } = {}) {
  const im = pic(name), [cx, cy, cw, ch] = crop ?? [0, 0, im.width || 1600, im.height || 900], W = clamp(cw * (crop ? 2 : 1), 1200, 2400), H = W * ch / cw, h = w * H / W;
  const [c, g] = sheet(W, H); g.imageSmoothingQuality = 'high'; g.beginPath(); g.roundRect(0, 0, W, H, W * radius); g.clip(); g.drawImage(im, cx, cy, cw, ch, 0, 0, W, H);
  g.lineWidth = Math.max(2, W * .0016); g.strokeStyle = 'rgba(0,0,0,.16)'; g.beginPath(); g.roundRect(0, 0, W, H, W * radius); g.stroke();
  const face = new THREE.Mesh(new THREE.PlaneGeometry(w, h), flat(textureOf(c))), out = group(face);
  face.renderOrder = 2; face.userData.pic = name; out.size = { w, h };
  const [d, q] = sheet(512, 512 * h / w); softly(q, 34, shadow); q.fillRect(66 - 2000, 66, 380, d.height - 132);
  const solid = new THREE.Mesh(face.geometry, new THREE.MeshBasicMaterial({ colorWrite: false })); solid.renderOrder = 2.5; out.add(solid);   // tells the lens how far away it is
  const shade = new THREE.Mesh(new THREE.PlaneGeometry(w * 1.32, h * 1.32), flat(textureOf(d)));
  shade.position.set(0, -h * .05, -.06); shade.renderOrder = 1; out.add(shade);
  fades(out, k => { face.material.opacity = shade.material.opacity = k; out.visible = k > .002; solid.visible = k > .5; });
  return out;
}
/* A photo from img/ cropped to fill w x h, like CSS object-fit: cover. */
function photo(name, w, h) {
  const im = pic(name), a = w / h, b = im.width / im.height, sw = b > a ? im.height * a : im.width, sh = b > a ? im.height : im.width / a;
  const [c, g] = sheet(Math.min(sw, 2400), Math.min(sw, 2400) / a); g.drawImage(im, (im.width - sw) / 2, (im.height - sh) / 2, sw, sh, 0, 0, c.width, c.height);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), flat(textureOf(c))); m.userData = { pic: name, photo: true };
  return m;
}
/* A round light that really reaches zero at its edge, so no square shows. through: true keeps a floor from cutting it in half. */
let glowMap;
function glow(color, size = 2, power = 1, through = false) {
  if (!glowMap) { const [c, g] = sheet(256, 256), r = g.createRadialGradient(128, 128, 0, 128, 128, 127); for (let i = 0; i <= 10; i++) r.addColorStop(i / 10, 'rgba(255,255,255,' + ((1 - i / 10) ** 2.6).toFixed(4) + ')'); g.fillStyle = r; g.fillRect(0, 0, 256, 256); glowMap = new THREE.CanvasTexture(c); }
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowMap, color: new THREE.Color(color).multiplyScalar(power), ...ADD, depthTest: !through, fog: false }));
  s.scale.setScalar(size); if (through) s.renderOrder = 5;
  return s;
}
/* A soft dark patch under an object. Things without one look as if they float. */
function contact(w, d, k = .5) {
  const [c, g] = sheet(256, 256); softly(g, 52, k); g.beginPath(); g.ellipse(128 - 2000, 128, 78, 78, 0, 0, 7); g.fill();
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w * 1.6, d * 1.6), flat(new THREE.CanvasTexture(c))); m.rotation.x = -Math.PI / 2; m.position.y = .012; m.renderOrder = 1;
  return m;
}

/* ---------- soft round points: stars, sparks, city lights, a swarm that forms a logo ---------- */
/* place(p, i) sets p.x, p.y, p.z, p.size, p.color, and p.to = [x, y, z] when the point travels: o.k = 0 to 1. o.fade(k), o.wobble = metres. */
function points(n, place, { size = .08, color = '#ffffff', power = 1, additive = true } = {}) {
  n = Math.max(0, Math.round(n));
  const P = new Float32Array(n * 3), Q = new Float32Array(n * 3), K = new Float32Array(n * 3), Z = new Float32Array(n), D = new Float32Array(n), c = new THREE.Color(), r = rng(n + 3);
  for (let i = 0; i < n; i++) {
    const p = { x: 0, y: 0, z: 0, size, color, to: null }; place(p, i);
    P.set([p.x, p.y, p.z], i * 3); Q.set(p.to ?? [p.x, p.y, p.z], i * 3); c.set(p.color); K.set([c.r, c.g, c.b], i * 3); Z[i] = p.size; D[i] = r();
  }
  const g = new THREE.BufferGeometry();
  for (const [k, a, s] of [['position', P, 3], ['aTo', Q, 3], ['aC', K, 3], ['aZ', Z, 1], ['aD', D, 1]]) g.setAttribute(k, new THREE.BufferAttribute(a, s));
  const u = { uK: { value: 0 }, uH: { value: 1080 }, uP: { value: power }, uT: { value: 0 }, uWob: { value: 0 }, uFade: { value: 1 } };
  const m = new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, ...(additive ? ADD : {}),
    vertexShader: `attribute vec3 aTo, aC; attribute float aZ, aD; uniform float uK, uH, uT, uWob; varying vec3 vC;
      void main(){ float k = clamp(uK*1.6 - aD*.6, 0., 1.); k = k*k*(3. - 2.*k); vec3 q = mix(position, aTo, k); q += sin(vec3(1.3, 1.7, 2.1)*(uT + aD*40.))*(uWob + .6*k*(1. - k));
      vC = aC; vec4 v = modelViewMatrix*vec4(q, 1.); gl_Position = projectionMatrix*v; gl_PointSize = clamp(aZ*projectionMatrix[1][1]*uH*.5/max(-v.z, .01), 1.2, 256.); }`,
    fragmentShader: `uniform float uP, uFade; varying vec3 vC; void main(){ float d = length(gl_PointCoord - .5)*2.; float a = clamp(1. - d, 0., 1.); a = a*a*(3. - 2.*a)*uFade; if(a < .004) discard; gl_FragColor = vec4(vC*uP, a); }` });
  const o = new THREE.Points(g, m); o.frustumCulled = false; o.renderOrder = 4;
  o.onBeforeRender = r3 => { u.uH.value = r3.getRenderTarget()?.height ?? canvas.height; u.uT.value = clock * (calm || .25); };
  fades(o, v => { u.uFade.value = v; o.visible = v > .002; });
  Object.defineProperties(o, { k: { get: () => u.uK.value, set: v => { u.uK.value = v; } }, wobble: { get: () => u.uWob.value, set: v => { u.uWob.value = v; } } });
  return o;
}
/* n positions [x, y, 0] spread over whatever draw(g, W, H) paints: a word, a logo, a map outline. The drawing is w wide. */
function sampleDrawing(draw, n, w = 6, aspect = 2) {
  const [c, g] = sheet(480, 480 / aspect), r = rng(11), hits = []; g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; draw(g, c.width, c.height);
  const d = g.getImageData(0, 0, c.width, c.height).data;
  for (let i = 0; i < c.width * c.height; i++) if (d[i * 4 + 3] > 120) hits.push(i);
  return Array.from({ length: n }, () => { const i = hits[Math.floor(r() * hits.length)] ?? 0; return [((i % c.width + r()) / c.width - .5) * w, (.5 - (Math.floor(i / c.width) + r()) / c.height) * w / aspect, 0]; });
}
const dust = (n = 260, box = [16, 7, 14], color = '#ffffff') => { const r = rng(5), p = points(n, q => { q.x = (r() - .5) * box[0]; q.y = r() * box[1]; q.z = (r() - .5) * box[2]; q.size = .015 + r() * .03; }, { color, power: .5 }); p.wobble = .25; return p; };

/* ---------- sky, light, camera ---------- */
/* A small picture of another slide, for a "you are here" recap. Set recap: true on the scene that uses it. */
function card(id, w = 3.2) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w * 9 / 16), new THREE.MeshBasicMaterial({ color: '#8a909a', fog: false }));
  m.onBeforeRender = () => { if (!m.material.map && snaps[id]) { m.material.map = textureOf(snaps[id]); m.material.color.set('#ffffff'); m.material.needsUpdate = true; } };
  return m;
}
const SKYGLSL = NOISE + HAZEGLSL + `uniform vec3 uTop, uHor, uLow; uniform float uDisc, uCloud, uSkyT;
vec3 skyC(vec3 d){ vec3 c = d.y > 0. ? mix(uHor, uTop, pow(clamp(d.y, 0., 1.), .46)*smoothstep(0., .08, d.y)) : mix(uHor, uLow, smoothstep(0., .5, -d.y));
  float m = max(dot(d, uSunD), 0.);
  if(uCloud > 0. && d.y > .012){                           // clouds: thinner towards the sun means lit, thicker means in its own shade
    vec2 q = d.xz/(d.y + .13)*1.05 + vec2(uSkyT*.011, 3.); float big = fbm(q), f = big*.76 + fbm(q*3.6 + 7.)*.24, body = smoothstep(.45, .66, f);
    float lit = clamp((big - fbm(q + normalize(uSunD.xz + 1e-4)*.2))*3.4 + .66 - .3*body, 0., 1.);
    c = mix(c, mix(mix(uHor, uTop, .3)*.8, uHor*1.02 + uSunC*(.13 + .35*pow(m, 5.)), lit), body*uCloud*smoothstep(.012, .13, d.y)); }
  c += sunHaze(d) + uSunC*uDisc*9.*smoothstep(.99935, .9997, m);
  return c; }
`;
const LOOKS = {
  day: { top: '#3d83bf', horizon: '#cfe2ec', sun: '#ffefd2', power: 3.6, dir: [7, 5, 3.5], amb: .65, glow: .5, disc: 0, clouds: .7, fog: [28, 140] },
  dusk: { top: '#1b2750', horizon: '#d98d63', sun: '#ffae74', power: 3, dir: [-7, 2, -7], amb: .6, glow: .9, disc: 1, clouds: .5, fog: [12, 95] },
  night: { top: '#050914', horizon: '#16264a', sun: '#a9c1ff', power: .9, dir: [-4, 7, 4], amb: .5, glow: .1, disc: 0, clouds: 0, stars: 900, fog: [16, 95] },
  studio: { top: '#d3dbe2', horizon: '#f1f3f5', sun: '#fff6ea', power: 3, dir: [6, 5.5, 4], amb: .6, glow: 0, disc: 0, clouds: 0, soft: true, fog: [20, 90] },
};
let SKYMIX = null;
/* One light set-up per world: sky, fog, sun and reflections all come from the same few colours, so the ground meets
   the sky without a band. Any key of a look can be overridden: world({ look: 'day', top: C.pool, horizon: C.tile }). */
function world(o = {}) {
  const k = { fov: 34, area: 14, drift: 1, soften: .07, blur: 0, shots: [{ from: [0, 3, 12], at: [0, 1, 0] }], ...LOOKS[o.look ?? 'day'], ...o };
  const sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(k.fov, 16 / 9, .1, 700), dir = new THREE.Vector3(...k.dir).normalize(), col = x => new THREE.Color(x);
  const skyU = { uTop: { value: col(k.top) }, uHor: { value: col(k.horizon) }, uLow: { value: col(k.low ?? k.horizon) }, uSunC: { value: col(k.sun) }, uSunD: { value: dir }, uGlow: { value: k.glow }, uDisc: { value: 0 }, uCloud: { value: k.clouds }, uSkyT: { value: 0 } };
  const dome = new THREE.Mesh(new THREE.SphereGeometry(500, 40, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: skyU,
    vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }',
    fragmentShader: SKYGLSL + 'varying vec3 vD; void main(){ gl_FragColor = vec4(max(skyC(normalize(vD)), 0.), 1.); }' }));
  dome.renderOrder = -10; dome.frustumCulled = false;
  // Reflections and ambient light are baked from the same sky, once.
  const room = new THREE.Scene(), boxes = []; room.add(new THREE.Mesh(dome.geometry, dome.material));
  if (k.soft) for (const [x, y, z, s, p] of [[-7, 6, 5, 6, 5], [8, 5, 2, 4, 3], [0, 9, -6, 8, 2]]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(s, s), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); room.add(m); boxes.push([m.material.color, p]); }
  const bake = (gain = 1) => { boxes.forEach(([c, p]) => c.setScalar(p * gain)); skyU.uDisc.value = 0; const pm = new THREE.PMREMGenerator(R), t = pm.fromScene(room, .02, .1, 700).texture; pm.dispose(); skyU.uDisc.value = k.disc; return t; };
  const sky = sc.environment = bake(), skies = new Map(); sc.environmentIntensity = k.amb;
  let half = null, halfAt = '', stars = null;             // the sky between two skies: both are laid out alike, so mixing them is enough
  const between = (next, e, name) => {
    if (!half) { half = target({ hdr: true, w: sky.image.width, h: sky.image.height }); half.texture.mapping = sky.mapping; }
    if (halfAt !== name + e) { halfAt = name + e; SKYMIX ??= pass('uniform sampler2D tA, tB; uniform float uK; varying vec2 vUv; void main(){ gl_FragColor = mix(texture2D(tA, vUv), texture2D(tB, vUv), uK); }', { tA: null, tB: null, uK: 0 }); SKYMIX.u.tA.value = sky; SKYMIX.u.tB.value = next; SKYMIX.u.uK.value = e; SKYMIX.render(half); }
    return half.texture;
  };
  if (!k.back) sc.add(dome);
  if (k.fog && (!k.back || o.fog)) sc.fog = new THREE.Fog(k.horizon, ...k.fog);
  const sun = new THREE.DirectionalLight(k.sun, k.power), a = k.area;
  sun.position.copy(dir).multiplyScalar(40); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = 0; sun.shadow.normalBias = a / 1300; sun.shadow.radius = k.soften * 89 * 2048 / (2 * a);
  Object.assign(sun.shadow.camera, { left: -a, right: a, top: a, bottom: -a, near: 1, far: 90 });
  const fill = new THREE.HemisphereLight('#ffffff', '#ffffff', 0);
  sc.add(sun, sun.target, fill);
  if (k.stars) { const r = rng(9); stars = points(k.stars <= 1 ? k.stars * 900 : k.stars, p => { const t = r() * 6.283, y = .06 + r() * .9, q = Math.sqrt(1 - y * y); p.x = Math.cos(t) * q * 420; p.y = y * 420; p.z = Math.sin(t) * q * 420; p.size = .7 + r() ** 4 * 2.6; }, { color: '#dfe8ff', power: 1.1 }); stars.renderOrder = -9; dome.add(stars); }

  const pos = new THREE.Vector3(), eye = new THREE.Vector3(), tmp = new THREE.Vector3(), ink = new THREE.Color();
  let aspect = 16 / 9, fov = k.fov, shift = [0, 0], mir = null;
  /* Draws the world once more as seen from below the surface. Whatever is under the surface is cut off by bending the
     near plane onto it. The picture comes out swapped left to right, which the shaders undo. */
  function reflect() {
    const c = mir.cam, e = c.projectionMatrix.elements, pl = mir.plane, n = pl.normal;
    c.position.copy(cam.position); c.position.y = 2 * mir.y - c.position.y;
    c.up.set(0, 1, 0).transformDirection(cam.matrixWorld); c.up.y *= -1;
    tmp.set(0, 0, -1).transformDirection(cam.matrixWorld); tmp.y *= -1; c.lookAt(tmp.add(c.position)); c.updateMatrixWorld();
    c.projectionMatrix.copy(cam.projectionMatrix); e[8] *= -1;
    pl.set(tmp.set(0, 1, 0), .04 - mir.y).applyMatrix4(c.matrixWorldInverse);      // a little overlap, or ripples open a gap at the shore
    const t = 2 / (n.x * (Math.sign(n.x) + e[8]) / e[0] + n.y * (Math.sign(n.y) + e[9]) / e[5] - n.z + pl.constant * (1 + e[10]) / e[14]);
    e[2] = n.x * t; e[6] = n.y * t; e[10] = n.z * t + 1; e[14] = pl.constant * t;
    const off = [dome, ...mir.hide].filter(o => o.visible); off.forEach(o => { o.visible = false; });
    R.setRenderTarget(mir.rt); clear(0, 0); R.render(sc, c);
    off.forEach(o => { o.visible = true; });
  }
  function lens() {                                       // on a tall window the view widens, so the 16:9 framing stays visible
    cam.aspect = aspect;
    cam.fov = aspect < 16 / 9 ? 2 * Math.atan(Math.tan(fov * Math.PI / 360) * (16 / 9) / aspect) * 180 / Math.PI : fov;
    cam.updateProjectionMatrix();
    const m = Math.min(1, (16 / 9) / aspect), n = Math.min(1, aspect / (16 / 9));
    cam.projectionMatrix.elements[8] = -shift[0] * m; cam.projectionMatrix.elements[9] = -shift[1] * n;
    cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
  }
  const w = {
    sc, cam, sun, dome, look: k, focus: { d: 1, k: 0 },
    add(...things) { sc.add(...things); return things[0]; },
    /* The camera glides from shot to shot, one per beat: { from, at, fov, shift: [x, y], blur, focus }. shift moves the
       subject aside (0.3 = right of centre) to leave room for words. blur (0 to 1) opens the lens: what is not as far away
       as at (or focus: [x, y, z]) goes soft. shots[0].start is where beat 1 begins. null: the camera stays where it is. */
    update(s) {
      const seq = k.shots, lead = seq.find(Boolean) ?? {}, first = lead.start ? { ...lead, ...lead.start } : lead;
      let p = first.from ?? [0, 3, 12], t = first.at ?? [0, 1, 0], f = first.fov ?? k.fov, x = first.shift ?? [0, 0], bl = first.blur ?? k.blur, fo = first.focus ?? t;
      for (let b = first === lead ? 1 : 0; b < seq.length && b <= s.beat; b++) {
        const q = seq[b]; if (!q) continue;
        const e = s.k(b, q.t0 ?? 0, q.t1 ?? s.dur(b), q.ease ?? ease.io3);
        p = p.map((v, i) => mix(v, (q.from ?? p)[i], e)); t = t.map((v, i) => mix(v, (q.at ?? t)[i], e)); f = mix(f, q.fov ?? f, e); x = x.map((v, i) => mix(v, (q.shift ?? x)[i], e));
        bl = mix(bl, q.blur ?? bl, e); fo = fo.map((v, i) => mix(v, (q.focus ?? q.at ?? fo)[i], e));
      }
      pos.set(...p); eye.set(...t);
      const d = pos.distanceTo(eye) * .012 * k.drift * calm;
      tmp.subVectors(eye, pos).cross(cam.up).normalize();
      pos.addScaledVector(tmp, (Math.sin(s.t * .19) + s.mouse.x * 1.8) * d); pos.y += (Math.sin(s.t * .13 + 1) * .5 + s.mouse.y) * d;
      cam.position.copy(pos); cam.lookAt(eye); cam.updateMatrixWorld();
      dome.position.copy(pos); fov = f; shift = x; skyU.uSkyT.value = s.t; lens();
      w.focus.k = bl; w.focus.d = Math.max(.2, -tmp.set(...fo).applyMatrix4(cam.matrixWorldInverse).z);
    },
    /* Change the light of the whole world: w.mood({ top, horizon, low, sun, power, amb, glow }, k) with k from 0 to 1. The new sky is
       baked too, while the page loads, so metal has it to reflect. After four skies per world a plain light from above and below stands in. */
    mood(to, e) {
      const set = e => { for (const [u, was, is] of [['uTop', k.top, to.top], ['uHor', k.horizon, to.horizon], ['uLow', k.low ?? k.horizon, to.low ?? k.low ?? to.horizon], ['uSunC', k.sun, to.sun]]) skyU[u].value.set(was).lerp(ink.set(is ?? was), e); skyU.uGlow.value = mix(k.glow, to.glow ?? k.glow, e); };
      const name = [to.top, to.horizon, to.low, to.sun, to.glow].join(); if (!compiling && !skies.has(name) && skies.size < 4) { set(1); const t = bake((to.power ?? k.power) / k.power); skies.set(name, t); between(t, .5, name); }
      const next = skies.get(name), amb = mix(k.amb, to.amb ?? k.amb, e), plain = next ? 0 : e, top = ink.set(to.top ?? k.top), light = top.r * .21 + top.g * .72 + top.b * .07;
      set(e); if (sc.fog) sc.fog.color.copy(skyU.uHor.value); sun.color.copy(skyU.uSunC.value); sun.intensity = mix(k.power, to.power ?? k.power, e);
      sc.environment = !next || e <= 0 ? sky : e >= 1 ? next : between(next, e, name); sc.environmentIntensity = amb * (1 - plain); if (stars) stars.fade = light > .04 ? 1 - e : 1;
      fill.color.copy(skyU.uTop.value).lerp(skyU.uHor.value, .5); fill.groundColor.copy(skyU.uHor.value).multiplyScalar(.5); fill.intensity = Math.PI * amb * plain;
    },
    /* Off stage a world gives its shadow maps back, so a long talk does not fill a phone's memory. */
    sleep() { sc.traverse(o => { if (o.shadow?.map) { o.shadow.map.dispose(); o.shadow.map = null; } }); mir?.rt.dispose(); half?.dispose(); halfAt = ''; },
    /* What a flat surface at height y shows. water() and polish() call this; one height per world. */
    mirror(y, surface) {
      mir ??= { y, hide: [], cam: new THREE.PerspectiveCamera(), plane: new THREE.Plane(), rt: target({ hdr: true, depth: true, samples: HDR.samples }), u: { uMir: { value: null }, uMirS: { value: new THREE.Vector2(1, 1) } } };
      mir.u.uMir.value = mir.rt.texture; mir.hide.push(surface);
      return mir.u;
    },
    resize(W, H) { aspect = W / H; lens(); if (!mir) return;
      if (mir.rt.samples !== HDR.samples) { mir.rt.dispose(); mir.rt.samples = HDR.samples; }      // as many samples as the picture itself, or the driver builds every shader twice
      mir.rt.setSize(Math.ceil(W / 2), Math.ceil(H / 2)); mir.u.uMirS.value.set(W, H); },
    render(out) {
      LIT = skyU;
      if (mir && cam.position.y > mir.y) { reflect(); R.shadowMap.autoUpdate = false; }   // the shadows were just drawn, once is enough
      R.setRenderTarget(out);
      if (k.back) { k.back.render(out); R.clearDepth(); } else clear(k.horizon);
      R.setRenderTarget(out); R.render(sc, cam); R.shadowMap.autoUpdate = true; LIT = null;
    },
    sunAt() {                                             // where the sun stands in the window, and how much of it counts
      const v = tmp.copy(dir).multiplyScalar(400).add(cam.position).project(cam);
      return v.z > 1 ? null : { x: v.x * .5 + .5, y: v.y * .5 + .5, k: clamp(1.6 - Math.max(Math.abs(v.x), Math.abs(v.y)) * .6) };
    },
    proj(x, y, z) {                                       // a point in the world, in stage px
      const v = tmp.set(x, y, z).project(cam), b = finish.u.uBox.value;
      return { x: (v.x * .5 + .5 - b.x) / b.z * VW, y: (.5 - v.y * .5 - b.y) / b.w * VH, back: v.z > 1 };
    },
  };
  return w;
}

/* Floor or land that fades into the horizon. Pass height(x, z) for hills, and tint(x, y, z, up) => colour to paint them:
   up is 1 on flat ground and 0 on a cliff, so snow, rock and grass find their own place. */
function ground(color, { y = 0, size = 500, rough = .95, height = null, tint = null, detail = 220, span = 90, ...o } = {}) {
  const g = new THREE.PlaneGeometry(height ? span : size, height ? span : size, height ? detail : 1, height ? detail : 1).rotateX(-Math.PI / 2);
  if (height) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, height(p.getX(i), p.getZ(i))); g.computeVertexNormals(); }
  if (tint) { const p = g.attributes.position, q = g.attributes.normal, a = new Float32Array(p.count * 3), c = new THREE.Color();
    for (let i = 0; i < p.count; i++) c.set(tint(p.getX(i), p.getY(i), p.getZ(i), q.getY(i))).toArray(a, i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(a, 3)); o.vertexColors = true; }
  const m = mesh(g, mat(tint ? '#ffffff' : color, { rough, ...o }), 0, y, 0); m.castShadow = !!height;
  return m;
}
/* Water that shows the sky and everything standing in or over it. Ripples die out with distance, which stops the far water
   from shimmering. mirror: false leaves the things out, for a scene that is already heavy. */
function water(w, { y = 0, color = '#0b3a4a', ripple = 1, size = 700, scale = 1, mirror = true } = {}) {
  const u = { ...w.dome.material.uniforms, uMir: { value: null }, uMirS: { value: new THREE.Vector2(1, 1) }, uDeep: { value: new THREE.Color(color) }, uRip: { value: ripple }, uSc: { value: scale }, uFog: { value: new THREE.Vector2(w.sc.fog?.near ?? 60, w.sc.fog?.far ?? 300) } };
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: u,
    vertexShader: 'varying vec3 vW; void main(){ vec4 q = modelMatrix*vec4(position, 1.); vW = q.xyz; gl_Position = projectionMatrix*viewMatrix*q; }',
    fragmentShader: (mirror ? '#define MIRROR\n' : '') + SKYGLSL + `uniform sampler2D uMir; uniform vec3 uDeep; uniform float uRip, uSc; uniform vec2 uFog, uMirS; varying vec3 vW;
      float hgt(vec2 p){ return fbm(p*.55 + uSkyT*vec2(.10, .06)) + .5*fbm(p*1.3 - uSkyT*vec2(.08, .13)); }
      void main(){ vec3 v = vW - cameraPosition; float d = length(v); v /= d; vec2 p = vW.xz*uSc; float amp = uRip*.55/(1. + d*.05*uSc), e = .02 + d*.004;
        float a = hgt(p); vec3 nn = normalize(vec3((a - hgt(p + vec2(e, 0.)))/e*amp*.35, 1., (a - hgt(p + vec2(0., e)))/e*amp*.35));
        vec3 r = reflect(v, nn); r.y = abs(r.y) + .01; r = normalize(r); float f = .05 + .95*pow(clamp(1. - max(dot(-v, nn), 0.), 0., 1.), 4.);
        vec3 s = min(skyC(r), vec3(3.)); float g = max(dot(r, uSunD), 0.), open = 1.;
        #ifdef MIRROR
          vec2 mu = gl_FragCoord.xy/uMirS; mu.x = 1. - mu.x; vec4 o = texture2D(uMir, clamp(mu + nn.xz*vec2(.10, .22), .001, .999)); open = 1. - clamp(o.a, 0., 1.); s = s*open + o.rgb;
        #endif
        vec3 c = mix(uDeep*(.6 + .5*max(uSunD.y, 0.)), s, clamp(f, 0., 1.)); c += uSunC*open*min(pow(g, 260.)*4. + pow(g, 36.)*.22, 5.)*uRip;
        gl_FragColor = vec4(mix(max(c, 0.), uHor + sunHaze(v), smoothstep(uFog.x, uFog.y, d)), 1.); }` }));
  m.position.y = y;
  if (mirror) Object.assign(m.material.uniforms, w.mirror(y, m));
  return m;
}
/* Makes a floor shine: polish(w, w.add(ground('#20303a')), { k: .4 }). It shows what stands on it, blurred like real stone or lacquer. */
function polish(w, floor, { k = .4, blur = 1 } = {}) {
  const u = w.mirror(floor.position.y, floor);
  patched(floor.material, () => 'polish', sh => {
    Object.assign(sh.uniforms, u, { uShine: { value: new THREE.Vector2(k, blur) } });
    sh.fragmentShader = 'uniform sampler2D uMir; uniform vec2 uMirS, uShine;\n' + sh.fragmentShader.replace('#include <opaque_fragment>', `
      vec2 mu = gl_FragCoord.xy/uMirS; mu.x = 1. - mu.x; mu += (normal - viewMatrix[1].xyz).xy*.05; float mh = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233)))*43758.5453); vec4 mc = vec4(0.);
      for(int i = 0; i < 10; i++){ float q = (float(i) + mh)/10.; vec2 o = vec2(sin(q*37.7), q*2. - 1.)*vec2(.005, .016)*uShine.y; mc += texture2D(uMir, clamp(mu + o, .001, .999))/10.; }
      float mf = uShine.x*(.3 + .7*pow(1. - saturate(dot(normal, normalize(vViewPosition))), 3.));
      outgoingLight = outgoingLight*(1. - mf*saturate(mc.a)) + mc.rgb*mf;
      #include <opaque_fragment>`);
  });
  return floor;
}
/* Low drifting mist: wide soft sheets that always face the camera. Lower k until you only notice it when it is gone. */
function mist({ color = '#ffffff', n = 14, box = [40, 1.5, 30], at = [0, .8, -8], size = 14, k = .14, seed = 3 } = {}) {
  const r = rng(seed), g = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(2, 2)), a = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) a.set([at[0] + (r() - .5) * box[0], at[1] + (r() - .5) * box[1], at[2] + (r() - .5) * box[2], r() * 90], i * 4);
  g.setAttribute('aC', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = n;
  const u = { uC: { value: new THREE.Color(color) }, uK: { value: k }, uS: { value: size }, uM: { value: 0 } };
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false,
    vertexShader: 'attribute vec4 aC; uniform float uS, uM; varying vec2 vP; varying float vF, vZ; void main(){ vP = position.xy; vF = aC.w; vec4 q = viewMatrix*vec4(aC.xyz + vec3(sin(uM*.07 + aC.w)*2.5, 0., 0.), 1.); q.xy += position.xy*vec2(uS, uS*.3); vZ = -q.z; gl_Position = projectionMatrix*q; }',
    fragmentShader: NOISE + 'uniform vec3 uC; uniform float uK, uM; varying vec2 vP; varying float vF, vZ; void main(){ float a = smoothstep(1., .1, length(vP)); a *= a*(.35 + fbm(vP*vec2(3.2, 1.6) + vF + uM*.03)); gl_FragColor = vec4(uC, a*uK*smoothstep(.5, 5., vZ)); }' }));
  m.frustumCulled = false; m.renderOrder = 4; m.onBeforeRender = () => { u.uM.value = clock * (calm || .25); };
  fades(m, v => { u.uK.value = k * v; });
  return m;
}
/* A lamp: light that falls from one point on another, with the air lit up along the way. r is the radius of the pool of
   light, air how visible the beam is, power: 0 gives a beam alone (sun through a window). .fade(k) dims it. */
function lamp(from, to, { r = 1.6, r0 = .1, color = '#ffe3b8', power = 200, air = .25, edge = .7, shadow = true } = {}) {
  const a = new THREE.Vector3(...from), d = new THREE.Vector3(...to).sub(a), h = d.length(), u = { uC: { value: new THREE.Color(color) }, uK: { value: air } }, out = group();
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r0, r, h, 160, 1, true).translate(0, -h / 2, 0), new THREE.ShaderMaterial({ uniforms: u, ...ADD, side: THREE.DoubleSide,
    vertexShader: 'varying vec3 vN, vV; varying float vL; void main(){ vec4 q = modelViewMatrix*vec4(position, 1.); vN = normalMatrix*normal; vV = -q.xyz; vL = uv.y; gl_Position = projectionMatrix*q; }',
    fragmentShader: 'uniform vec3 uC; uniform float uK; varying vec3 vN, vV; varying float vL; void main(){ float e = abs(dot(normalize(vN), normalize(vV))); gl_FragColor = vec4(uC*uK*e*e*vL*vL, 1.); }' }));
  m.position.copy(a); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), d.normalize()); m.renderOrder = 4; if (air) out.add(m);
  let s; if (power) { s = new THREE.SpotLight(color, power, 0, Math.atan(r * 1.15 / h), edge, 2); s.position.copy(a); s.target.position.set(...to); s.castShadow = shadow; s.shadow.mapSize.set(1024, 1024); s.shadow.bias = 0; s.shadow.normalBias = .004; out.add(s, s.target); }
  fades(out, v => { u.uK.value = air * v; if (s) s.intensity = power * v; });
  return out;
}
/* Any shape you can give a distance for, as one smooth surface: d(x, y, z) is the way to the surface in metres, negative
   inside. box: two corners around it, cell: how fine. For what has no edges: people, animals, fruit, stones, hands. */
function sculpt(d, [lo, hi], cell = .02) {
  const [ox, oy, oz] = lo, [X, Y, Z] = lo.map((v, i) => Math.ceil((hi[i] - v) / cell) + 2), V = new Float32Array(X * Y * Z), id = new Int32Array(X * Y * Z), at = (i, j, k) => i + X * (j + Y * k), P = [], N = [], ix = [], v = new Float32Array(8);
  for (let K = 0; K < Z; K += 4) for (let J = 0; J < Y; J += 4) for (let I = 0; I < X; I += 4) {
    const c = d(ox + (I + 1.5) * cell, oy + (J + 1.5) * cell, oz + (K + 1.5) * cell), far = Math.abs(c) > cell * 4;      // no surface in this block of 4 x 4 x 4
    for (let k = K; k < Math.min(K + 4, Z); k++) for (let j = J; j < Math.min(J + 4, Y); j++) for (let i = I; i < Math.min(I + 4, X); i++) V[at(i, j, k)] = far ? c : d(ox + i * cell, oy + j * cell, oz + k * cell);
  }
  for (let k = 0; k < Z - 1; k++) for (let j = 0; j < Y - 1; j++) for (let i = 0; i < X - 1; i++) {
    let m = 0, x = 0, y = 0, z = 0, n = 0; for (let c = 0; c < 8; c++) { v[c] = V[at(i + (c & 1), j + (c >> 1 & 1), k + (c >> 2))]; if (v[c] < 0) m |= 1 << c; }
    if (m === 0 || m === 255) continue;
    for (let a = 0; a < 8; a++) for (const s of [1, 2, 4]) { const b = a | s; if (b === a || (v[a] < 0) === (v[b] < 0)) continue; const t = v[a] / (v[a] - v[b]); x += (a & 1) + (s === 1 ? t : 0); y += (a >> 1 & 1) + (s === 2 ? t : 0); z += (a >> 2) + (s === 4 ? t : 0); n++; }
    x = ox + (i + x / n) * cell; y = oy + (j + y / n) * cell; z = oz + (k + z / n) * cell;
    const e = cell * .3, p = d(x + e, y - e, z - e), q = d(x - e, y - e, z + e), r = d(x - e, y + e, z - e), s = d(x + e, y + e, z + e), g = [p - q - r + s, r - p - q + s, q - p - r + s], l = Math.hypot(...g) || 1, off = clamp((p + q + r + s) / 4, -cell * .4, cell * .4);
    id[at(i, j, k)] = P.length / 3; P.push(x - g[0] / l * off, y - g[1] / l * off, z - g[2] / l * off); N.push(g[0] / l, g[1] / l, g[2] / l);
  }
  for (let k = 1; k < Z - 1; k++) for (let j = 1; j < Y - 1; j++) for (let i = 1; i < X - 1; i++) {
    const o = at(i, j, k), s = V[o] < 0;
    for (const [step, u, w] of [[1, X, X * Y], [X, X * Y, 1], [X * Y, 1, X]]) if (s !== V[o + step] < 0) { const [a, b, c, e] = [o, o - u, o - u - w, o - w].map(n => id[n]); s ? ix.push(a, b, c, a, c, e) : ix.push(a, c, b, a, e, c); }
  }
  const g = new THREE.BufferGeometry(); g.setIndex(ix);
  for (const [name, a, n] of [['position', P, 3], ['normal', N, 3], ['uv', new Float32Array(P.length / 3 * 2), 2]]) g.setAttribute(name, new THREE.Float32BufferAttribute(a, n));
  return g;
}
/* Distances to build with. bone: a round stick from a to b, r0 and r1 thick. egg: an ellipsoid. melt: two shapes that run
   into each other. cutAt: a shape cut off by another. */
const bone = (x, y, z, a, b, r0, r1 = r0) => { const u = b[0] - a[0], v = b[1] - a[1], w = b[2] - a[2], p = x - a[0], q = y - a[1], r = z - a[2], t = clamp((p * u + q * v + r * w) / (u * u + v * v + w * w || 1)); return Math.hypot(p - u * t, q - v * t, r - w * t) - r0 - (r1 - r0) * t; };
const egg = (x, y, z, c, r) => { const a = (x - c[0]) / r[0], b = (y - c[1]) / r[1], d = (z - c[2]) / r[2], k = Math.hypot(a, b, d), l = Math.hypot(a / r[0], b / r[1], d / r[2]); return l ? k * (k - 1) / l : -Math.min(...r); };
const melt = (a, b, k = .03) => { k = Math.max(k, 1e-6); const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k / 4; };
const cutAt = (a, b, k = .02) => -melt(-a, -b, k);           // a without everything where b is above 0, with a rounded edge

/* A person, 1.75 m tall, on y = 0, facing +z. pose: stand, walk, sit (on a seat .46 high), desk (sitting, hands on a table),
   phone, point, or your own entry in POSES. cut: short, long, bun or bald. Meant for the middle distance, lit from behind or
   from one side: the face is only hinted at. */
const POSES = {                                           // right elbow, hand, knee, ankle, then the left ones; hips; how far the head bows
  stand: [[.25, 1.115, -.05], [.255, .87, .035], [.1, .5, .01], [.1, .09, -.04], [-.255, 1.12, -.035], [-.25, .88, .08], [-.105, .5, .075], [-.15, .09, .07], .92, .05],
  walk: [[.24, 1.13, .07], [.21, .95, .29], [.09, .5, -.07], [.09, .17, -.38], [-.25, 1.14, -.13], [-.26, .91, -.1], [-.09, .53, .18], [-.09, .09, .31], .92, .05],
  sit: [[.25, 1.14, .07], [.13, .99, .32], [.1, .5, .43], [.11, .09, .42], [-.25, 1.14, .07], [-.13, .98, .31], [-.1, .5, .43], [-.13, .09, .34], .53, .15],
  desk: [[.26, 1.14, .14], [.17, 1.13, .42], [.1, .5, .43], [.11, .09, .42], [-.26, 1.14, .14], [-.17, 1.13, .42], [-.1, .5, .43], [-.13, .09, .34], .53, .2],
  phone: [[.225, 1.12, .07], [.06, 1.24, .31], [.1, .5, .02], [.1, .09, -.03], [-.255, 1.12, -.035], [-.25, .88, .06], [-.1, .5, .07], [-.14, .09, .07], .92, .4],
  point: [[.4, 1.4, .14], [.63, 1.53, .25], [.1, .5, .03], [.11, .09, -.02], [-.25, 1.12, -.02], [-.26, .88, .08], [-.1, .5, .06], [-.14, .09, .05], .92, 0],
};
function limb(a, b, r0, r1 = r0) {
  const d = new THREE.Vector3(...b).sub(new THREE.Vector3(...a)), n = d.length(), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  return [new THREE.CylinderGeometry(r1, r0, n, 14, 1, true).translate(0, n / 2, 0).applyQuaternion(q).translate(...a), new THREE.SphereGeometry(r0, 14, 10).translate(...a), new THREE.SphereGeometry(r1, 14, 10).translate(...b)];
}
/* Half width, half depth and forward lean of the clothed trunk at each height above the hips' .92. */
const TRUNK = [[.79, .197, .144, 0], [.92, .187, .138, -.004], [1.06, .156, .114, .004], [1.2, .168, .122, .008], [1.32, .176, .116, 0], [1.4, .15, .09, -.014], [1.46, .068, .068, -.016], [1.52, .04, .05, -.01]];
const figures = {};
function bodyOf(pose, cut = 'short', cell = .017) {
  const P = POSES[pose]; if (!P) throw new Error('No pose "' + pose + '". There are: ' + Object.keys(POSES).join(', '));
  const key = JSON.stringify([P, cut, cell]); if (figures[key]) return figures[key];
  const low = .92 - P[8], up = ([x, y, z]) => [x, y - low, z], fold = (x, y, z) => Math.sin(x * 29 + y * 8 + 2.2 * Math.sin(z * 19 + y * 6)) * Math.sin(y * 21 + 2.6 * Math.sin(x * 13 + z * 11));      // creases in cloth
  const span = (...p) => { const lo = [0, 1, 2].map(i => Math.min(...p.map(q => q[i])) - .11), hi = [0, 1, 2].map(i => Math.max(...p.map(q => q[i])) + .11); return [lo, hi]; };
  const arms = [1, -1].map(s => { const e = up(P[s > 0 ? 0 : 4]), h = up(P[s > 0 ? 1 : 5]), l = Math.hypot(h[0] - e[0], h[1] - e[1], h[2] - e[2]) || 1, d = [0, 1, 2].map(i => (h[i] - e[i]) / l); return { s, e, h, d, sh: up([s * .17, 1.37, -.012]), wr: h.map((v, i) => v - d[i] * .045) }; });
  const trunk = (x, y, z) => { const h = y + low; let i = 0; while (i < TRUNK.length - 2 && h > TRUNK[i + 1][0]) i++; const a = TRUNK[i], b = TRUNK[i + 1], o = TRUNK[Math.max(i - 1, 0)], e = TRUNK[Math.min(i + 2, TRUNK.length - 1)], t = clamp((h - a[0]) / (b[0] - a[0])), at = n => a[n] + .5 * t * (b[n] - o[n] + t * (2 * o[n] - 5 * a[n] + 4 * b[n] - e[n] + t * (3 * (a[n] - b[n]) + e[n] - o[n]))), w = at(1), q = at(2), zz = z - at(3), k = Math.hypot(x / w, zz / q); return cutAt(cutAt((k - 1) * Math.min(w, q) * (k > .3 ? k / Math.hypot(x / w / w, zz / q / q) / Math.min(w, q) : 1), TRUNK[0][0] - h, .03), h - 1.505, .02); };
  const top = (x, y, z) => { let d = trunk(x, y, z); for (const a of arms) { d = melt(d, bone(x, y, z, up([a.s * .03, 1.45, -.02]), a.sh, .045, .06), .05); d = melt(d, cutAt(melt(bone(x, y, z, a.sh, a.e, .06, .049), bone(x, y, z, a.e, a.wr, .047, .036), .02), (x - a.wr[0]) * a.d[0] + (y - a.wr[1]) * a.d[1] + (z - a.wr[2]) * a.d[2] - .012, .014), .004 + .045 * clamp((y + low - 1.2) / .14)); } return d < .04 ? d + .0045 * fold(x, y, z) : d; };
  const legs2 = [1, -1].map(s => ({ s, k: P[s > 0 ? 2 : 6], f: P[s > 0 ? 3 : 7], hip: [s * .088, P[8] - .02, 0] }));
  const legs = (x, y, z) => { let d = egg(x, y, z, [0, P[8] - .01, -.006], [.15, .11, .1]); for (const l of legs2) d = melt(d, melt(bone(x, y, z, l.hip, l.k, .076, .062), bone(x, y, z, l.k, l.f, .06, .051), .02), .045); for (const l of legs2) d = Math.max(d, l.f[1] - .03 - y > 0 && Math.abs(x - l.f[0]) < .09 && Math.abs(z - l.f[2]) < .12 ? l.f[1] - .03 - y : -1); return d < .04 ? d + .004 * fold(x + 3, y * 1.3, z) : d; };
  const shoe = l => { const [x0, y0, z0] = l.f, g = y0 < .3, heel = [x0, g ? Math.max(.04, y0 - .055) : y0 - .05, z0 - .035], ball = [x0 * 1.05, g ? .036 : y0 - .06, z0 + .08], toe = [x0 * 1.09, g ? .03 : y0 - .066, z0 + .15]; return (x, y, z) => Math.max(melt(melt(bone(x, y, z, heel, ball, .04, .038), bone(x, y, z, ball, toe, .038, .028), .02), bone(x, y, z, heel, l.f, .036, .04), .03), g ? .004 - y : -1); };
  const c = Math.cos(P[9]), s = Math.sin(P[9]), bowed = f => (x, y, z) => { const v = y + low - 1.5; return f(x, v * c + z * s + 1.5, z * c - v * s); };      // the head turns about the neck
  const skull = (x, y, z) => melt(egg(x, y, z, [0, 1.662, -.01], [.077, .086, .096]), egg(x, y, z, [0, 1.588, .024], [.053, .058, .06]), .05);
  const face = (x, y, z) => { let d = skull(x, y, z); const a = Math.abs(x); d = melt(d, egg(a, y, z, [.03, 1.597, .04], [.034, .036, .036]), .04); d = melt(d, bone(a, y, z, [0, 1.6635, .0815], [.04, 1.662, .064], .009), .03);      // cheeks, brows
    d = cutAt(d, -egg(a, y, z, [.031, 1.641, .1], [.022, .012, .018]), .028); d = melt(d, bone(x, y, z, [0, 1.65, .081], [0, 1.614, .098], .006, .0095), .02);                                                // sockets, nose
    d = melt(d, bone(a, y, z, [0, 1.585, .083], [.016, 1.583, .077], .0042, .002), .012); d = melt(d, bone(a, y, z, [0, 1.575, .081], [.012, 1.5765, .077], .0048, .0025), .009); d = melt(d, egg(x, y, z, [0, 1.549, .062], [.024, .018, .02]), .03);      // lips, chin
    d = melt(d, egg(a, y, z, [.079, 1.632, -.004], [.009, .03, .018]), .008); return melt(d, bone(x, y, z, [0, 1.5 - .06 * c - .014 * s, .06 * s - .014 * c], [0, 1.57, -.006], .054, .05), .03); };      // the foot of the neck stays in the collar
  const front = (x, y) => { let a = .03, b = .13; for (let i = 0; i < 14; i++) { const m = (a + b) / 2; face(x, y, m) < 0 ? a = m : b = m; } return a; };                       // where the face is, for what lies on it
  const line = (...p) => p.slice(1).flatMap((q, i) => { const o = p[i]; return [1, -1].map(s => { const a = [s * o[0], o[1], front(o[0], o[1])], b = [s * q[0], q[1], front(q[0], q[1])], v = new THREE.Vector3(...b).sub(new THREE.Vector3(...a)); return new THREE.CapsuleGeometry((o[2] + q[2]) / 2, v.length(), 3, 8).rotateZ(-Math.PI / 2).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), v.clone().normalize())).translate(...a.map((n, j) => (n + b[j]) / 2)); }); });
  const brow = [...line([.014, 1.6635, .0026], [.026, 1.6665, .0026], [.038, 1.666, .002], [.047, 1.662, .0014]), ...line([.0225, 1.6415, .002], [.031, 1.6425, .0042], [.0395, 1.6415, .002])].map(g => g.translate(0, -1.5, 0).rotateX(P[9]).translate(0, 1.5 - low, 0));
  const hair = (x, y, z) => { const line = .82 * (y - 1.698) - .57 * (z - .07) + .3 * x * Math.abs(x), a = Math.atan2(x, z + .03); let d = egg(x, y, z, [0, 1.664, -.016], [.079, .089, .096]) - .003 - .015 * clamp(line / .06) - .003 * Math.sin(a * 7 + y * 45 + 2 * Math.sin(a * 3)); d = -melt(-d, line, .006); if (z < .02 && y < 1.67 && y > 1.52) { const q = y - 1.546 - 22 * x * x; d = melt(d, cutAt(cutAt(face(x, y, z) - .007 * clamp(q / .035), -q, .004), z + .012, .01), .012); } if (cut === 'long') d = melt(d, egg(x, y, z, [0, 1.56, -.062], [.082, .15, .055]) + .002 * Math.sin(x * 160), .03); if (cut === 'bun') d = melt(d, egg(x, y, z, [0, 1.715, -.115], [.038, .036, .036]), .015); return d; };
  const hand = a => { let n = [-a.s * Math.abs(a.d[1]), Math.abs(a.d[1]) - 1, 0], k = n[0] * a.d[0] + n[1] * a.d[1] + n[2] * a.d[2]; n = n.map((v, i) => v - a.d[i] * k); const l = Math.hypot(...n) || 1; n = n.map(v => v / l); const w = [a.d[1] * n[2] - a.d[2] * n[1], a.d[2] * n[0] - a.d[0] * n[2], a.d[0] * n[1] - a.d[1] * n[0]], sg = (w[2] + w[1] * .6 + w[0] * -a.s * .3) < 0 ? -1 : 1, o = (u, v, t) => a.h.map((q, i) => q + a.d[i] * u + w[i] * sg * v + n[i] * t);
    const rays = [[-.026, .064, .009], [-.009, .078, .0098], [.009, .074, .0095], [.025, .058, .0085]].map(([v, u, r]) => [o(.012, v * .9, 0), o(u * .62, v * 1.05, .004), o(u, v * 1.08, .02), r]), th = [o(-.028, .022, .004), o(.008, .045, .014), o(.034, .047, .022)], c1 = o(-.03, 0, 0), c2 = o(.012, .012, 0), c3 = o(.012, -.014, 0);
    return (x, y, z) => { let d = melt(bone(x, y, z, a.wr, c1, .026, .024), melt(bone(x, y, z, c1, c2, .021, .0165), bone(x, y, z, c1, c3, .021, .0165), .02), .02); for (const r of rays) d = melt(d, Math.min(bone(x, y, z, r[0], r[1], r[3]), bone(x, y, z, r[1], r[2], r[3], r[3] * .85)), .008); return melt(d, Math.min(bone(x, y, z, th[0], th[1], .013, .011), bone(x, y, z, th[1], th[2], .011, .0095)), .012); }; };
  const Y = 1.5 - low, H = [[-.13, Y - .09, -.2], [.13, Y + .29, .16]], fine = cell * (cell > .03 ? .5 : .36);
  return figures[key] = { top: sculpt(top, span([-.2, Y, -.1], [.2, .8 - low, .1], ...arms.flatMap(a => [a.sh, a.e, a.wr])), cell),
    legs: sculpt(legs, span([-.2, P[8] + .06, -.06], [.2, P[8] - .1, .06], ...legs2.flatMap(l => [l.k, l.f])), cell),
    skin: merged(sculpt(bowed(face), H, fine), arms.map(a => sculpt(hand(a), [a.h.map(v => v - .1), a.h.map(v => v + .1)], cell * .42))),
    hair: merged(brow, cut === 'bald' ? [] : sculpt(bowed(hair), H, cell * .5)), shoes: merged(legs2.map(l => sculpt(shoe(l), [[l.f[0] - .08, l.f[1] - .11, l.f[2] - .1], [l.f[0] + .08, l.f[1] + .05, l.f[2] + .2]], cell * .65))) };
}
function person({ pose = 'stand', color = '#26303a', legs = '#171c22', skin = '#a57d63', hair = '#1b1512', shoes = '#14110f', cut = 'short', size = 1 } = {}) {
  const b = bodyOf(pose, cut), g = group(mesh(b.top, mat(color, { rough: .9, tex: 'cloth' })), mesh(b.legs, mat(legs, { rough: .9, tex: 'cloth' })), mesh(b.skin, mat(skin, { rough: .55 })), mesh(b.shoes, mat(shoes, { rough: .5 })), mesh(b.hair, mat(hair, { rough: .62, tex: 'cloth', scale: 6, bump: 2 })));
  g.scale.setScalar(size); return g;
}
/* The same figure as one shape, coarser, for a crowd: instances(personShape('walk'), mat('#1b2229'), 40, (o, i) => ...). */
const personShape = (pose, cut = 'short') => { const b = bodyOf(pose, cut, .042); return merged(b.top, b.legs, b.skin, b.shoes, b.hair); };
/* A phone, tablet or laptop with a real screen from img/, standing on y = 0 and facing +z. w is the width of the screen.
   The screen lights what is near it (light: 0 turns that off). crop as in screenshot(). .fade(k) switches the screen on. */
function device(kind, name, { w = kind === 'laptop' ? 5 : 2, crop = null, body = '#2a2e34', light = 1, open = 14 } = {}) {
  const s = screenshot(name, { w, crop, shadow: 0, radius: kind === 'phone' ? .085 : .02 }), { h } = s.size, e = w * (kind === 'phone' ? .05 : .035), t = w * (kind === 'phone' ? .085 : .025);
  const metal = mat(body, { rough: .38, metal: .75 }), lid = group(mesh(slab(w + e * 2, h + e * 2, t, w * (kind === 'phone' ? .13 : .035), t * .3), metal), mesh(slab(w + e * 1.3, h + e * 1.3, t * .5, w * (kind === 'phone' ? .115 : .03), .002), mat('#08090b', { rough: .25 }), 0, 0, t * .27), s), out = group(lid);
  s.position.z = t * .53; lid.position.y = h / 2 + e;
  if (kind === 'laptop') {
    const D = w * .7, H = w * .035, base = mesh(slab(w + e * 2, D, H, w * .03, H * .3).rotateX(-Math.PI / 2), metal, 0, H / 2, D / 2), keys = [];
    for (let r = 0; r < 5; r++) for (let c = 0; c < 13; c++) keys.push([(c - 6) * w * .069, H + .002 * w, D * (.14 + r * .1)]);
    const pivot = group(lid); lid.position.y = h / 2 + e; pivot.position.y = H * .8; pivot.rotation.x = -open * Math.PI / 180;
    out.add(pivot, base, instances(slab(w * .06, D * .085, w * .006, w * .008, w * .001).rotateX(-Math.PI / 2), mat('#15171a', { rough: .6 }), keys.length, (o, i) => { o.position.set(...keys[i]); }), mesh(slab(w * .34, D * .3, w * .002, w * .01, w * .0005).rotateX(-Math.PI / 2), mat(body, { rough: .3, metal: .6 }), 0, H, D * .8));
  }
  const [, g] = sheet(16, 16), sum = [0, 0, 0]; g.imageSmoothingQuality = 'high'; g.drawImage(pic(name), 0, 0, 16, 16); g.getImageData(0, 0, 16, 16).data.forEach((v, i) => { if (i % 4 < 3) sum[i % 4] += v / 65280; });
  const lit = new THREE.PointLight(new THREE.Color().setRGB(...sum, THREE.SRGBColorSpace), light * w * w * 1.1, w * 5, 2);
  lit.position.set(0, h * .55, w * .45); if (light) out.add(lit);
  out.size = s.size; out.screen = s; fades(out, v => { s.fade(v); lit.intensity = light * w * w * 1.1 * v; });
  return out;
}
/* Real borders, from the same host as three.js. const land = await atlas('world-atlas@2.0.2/countries-110m.json', 'countries')
   gives [{ id, name, polys: [[outline, ...holes], ...] }] in degrees [lon, lat]. Also 'land'. For the US:
   'us-atlas@3.0.1/states-10m.json' with 'states' or 'nation'. Call it in shared.js or in a scene's init(). */
async function atlas(path, name) {
  const t = (await import('https://cdn.jsdelivr.net/npm/' + path + '/+esm')).default, { scale: s, translate: o } = t.transform;
  const arcs = t.arcs.map(a => { let x = 0, y = 0; return a.map(d => [(x += d[0]) * s[0] + o[0], (y += d[1]) * s[1] + o[1]]); });
  const ring = ids => ids.flatMap((i, n) => { const a = i < 0 ? arcs[~i].slice().reverse() : arcs[i]; return n ? a.slice(1) : a; });
  return t.objects[name].geometries.map(g => ({ id: g.id, name: g.properties?.name, polys: (g.type === 'Polygon' ? [g.arcs] : g.arcs ?? []).map(p => p.map(ring)) }));
}
/* A flat brand ground for scenes that are about a screen or a number, not a place: two colours, a soft light, and a
   pattern of your own. pattern is GLSL that returns 0..1 from vec2 q (x is 0..aspect, y is 0..1) and uT. */
function backdrop({ a = THEME.colors?.dark ?? '#10151d', b = THEME.colors?.brand ?? '#24344a', light = '#ffffff', at = [.8, .85], glow = .12, pattern = '0.', ink = '#ffffff', k = .1 } = {}) {
  const c = x => new THREE.Color(x);
  return pass(NOISE + 'uniform float uT, uA, uGlow, uK; uniform vec3 uX, uY, uL, uI; uniform vec2 uAt; varying vec2 vUv; float pat(vec2 q){ return ' + pattern + '; } ' +
    'void main(){ vec2 q = vec2(vUv.x*uA, vUv.y); float t = clamp((1. - vUv.y)*.6 + vUv.x*.5, 0., 1.); vec3 c = mix(uX, uY, t); c += uL*uGlow*exp(-length((vUv - uAt)*vec2(uA, 1.))*2.4); c = mix(c, uI, clamp(pat(q), 0., 1.)*uK); gl_FragColor = vec4(c, 1.); }',
    { uX: c(a), uY: c(b), uL: c(light), uI: c(ink), uAt: new THREE.Vector2(...at), uGlow: glow, uK: k });
}
