// Runs inside the page during "deck.mjs check". It draws slides with the deck's own engine and measures them.
globalThis.audit = (() => {
  const d = deck; d.PIC ??= {}; d.countWords ??= t => t.trim().split(/\s+/).length;      // an older engine lacks them
  const { R, THREE, scenes, VW, VH } = d, lastOf = sc => sc.def.beats.length - 1;
  const probe = d.target({ w: 480, h: 270 }), bad = d.target({ w: 1920, h: 1080 });
  const nan = d.pass('uniform sampler2D t; varying vec2 vUv; void main(){ uvec3 b = floatBitsToUint(texture2D(t, vUv).rgb) & 0x7fffffffu; gl_FragColor = vec4(any(greaterThanEqual(b, uvec3(0x7f800000u))) ? 1. : 0.); }', { t: null });
  const lin = v => { v /= 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; };
  const lum = (r, g, b) => .2126 * lin(r) + .7152 * lin(g) + .0722 * lin(b), ratio = (a, b) => (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
  const inkCtx = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  const inkOf = css => { inkCtx.clearRect(0, 0, 1, 1); inkCtx.fillStyle = '#000'; inkCtx.fillStyle = css; inkCtx.fillRect(0, 0, 1, 1); const p = inkCtx.getImageData(0, 0, 1, 1).data; return [p[0], p[1], p[2], p[3] / 255]; };
  /* How well a colour reads on one point of the picture. A see-through colour takes on some of what is behind it. */
  const reads = ([r, g, b, a], [x, y, z]) => ratio(lum(x + (r - x) * a, y + (g - y) * a, z + (b - z) * a), lum(x, y, z));
  const plain = s => s.replace(/\*/g, '').replace(/\s+/g, ' ').trim(), minutesOf = (list = scenes) => list.reduce((s, sc) => s + sc.def.beats.reduce((a, _, b) => a + d.beatSeconds(sc.def, b), 0), 0) / 60;
  const short = s => '"' + s.replace(/\*/g, '').replace(/\s+/g, ' ').slice(0, 44) + '"';

  function show(i, beat, at) {
    d.jump(i, beat);
    if (at != null) { const sc = scenes[i]; sc.clocks[beat] = at * (sc.def.beats[beat].dur ?? 3); d.advance(sc, 0); d.advance(sc, 1 / 60); return; }
    for (let n = 0; n < 8; n++) d.tick(1 / 30);
  }
  function grab(sc, text) {
    const px = new Uint8Array(480 * 270 * 4);
    d.draw(sc, probe, { text });
    R.readRenderTargetPixels(probe, 0, 0, 480, 270, px);
    return px;
  }
  const boxesOf = sc => {
    const s = d.stateOf(sc); sc.L.place(s);
    return [...sc.L.items.filter(it => it.p * it.q > .5 && !it.gone && it.str.trim()).map(it => ({ ...it.box, role: it.role, str: it.str, size: it.lay.size, shrunk: it.lay.shrunk, rows: it.lay.rows.length, color: it.color, plate: it.plate,
      accent: it.str.includes('*') ? it.em.color ?? it.accent : null })), ...d.hudItems(sc).map(o => ({ ...o.box, role: o.role, str: o.str || 'logo', size: o.size, color: o.color, hud: true }))];
  };
  const diff = (a, b) => { let s = 0; for (let i = 0; i < a.length; i += 4) s += Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]); return s / (a.length * .75) / 255; };
  const seen = {}, even = [], widest = {}, shown = new Set(), unseen = new Map(), names = new Map(Object.entries(d.PIC).map(([name, im]) => [im, name]));
  /* How large does each picture from img/ get on the slide, in px along its longer side? A product screen nobody can read is decoration. */
  function measure(sc) {
    const w = sc.inst.world, v = new THREE.Vector3();
    w?.sc.traverse(o => {
      const name = o.userData.pic ?? names.get(o.material?.map?.image); if (!name || !o.isMesh) return;
      for (let p = o; p; p = p.parent) if (!p.visible) return;
      if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
      const { min, max } = o.geometry.boundingBox, at = [[min.x, min.y], [max.x, min.y], [min.x, max.y], [max.x, max.y]].map(([x, y]) => { v.set(x, y, max.z).applyMatrix4(o.matrixWorld).project(w.cam); return [Math.max(-1, Math.min(1, v.x)) * VW / 2, Math.max(-1, Math.min(1, v.y)) * VH / 2, v.z]; });
      const span = k => Math.max(...at.map(p => p[k])) - Math.min(...at.map(p => p[k])), px = Math.round(Math.max(span(0), span(1)));
      if (at.every(p => p[2] < 1) && px > (widest[name]?.px ?? 0)) widest[name] = { px, at: sc.def.id, photo: o.userData.photo };
    });
  }
  /* How much of the picture is one even colour, with no light, texture or depth in it. Film stills stay under 15%, diagrams reach 40%. */
  function evenShare(px) {
    const M = []; let n = 0;
    for (let y = 0; y < 27; y++) for (let x = 0; x < 48; x++) { let m = 0, q = 0; for (let j = 0; j < 10; j++) for (let i = 0; i < 10; i++) { const k = ((y * 10 + j) * 480 + x * 10 + i) * 4, l = .2126 * px[k] + .7152 * px[k + 1] + .0722 * px[k + 2]; m += l; q += l * l; } m /= 100; M.push([m, Math.sqrt(Math.max(0, q / 100 - m * m))]); }
    for (let y = 0; y < 27; y++) for (let x = 0; x < 48; x++) { const [m, sd] = M[y * 48 + x], fine = m < 50 ? .4 + .6 * m / 50 : 1, near = [x && M[y * 48 + x - 1], x < 47 && M[y * 48 + x + 1], y && M[(y - 1) * 48 + x], y < 26 && M[(y + 1) * 48 + x]].filter(Boolean); if (sd < 1.8 * fine && near.every(o => Math.abs(o[0] - m) < 2 * fine)) n++; }
    return n / (48 * 27);
  }

  /* One settled beat: is everything readable, apart, on screen, alive? */
  function beat(i, b) {
    const sc = scenes[i], out = [], add = (level, msg) => out.push({ level, msg });
    show(i, b); measure(sc);
    const boxes = boxesOf(sc), px = grab(sc, false), under = grab(sc, 'ground');
    for (const it of sc.L.items) if (it.p * it.q > .5) it.gone ? it.on && unseen.set(it, sc.def.id) : shown.add(it);
    nan.u.t.value = d.HDR.texture; nan.render(bad);
    const flags = new Uint8Array(1920 * 1080 * 4); R.readRenderTargetPixels(bad, 0, 0, 1920, 1080, flags);
    let holes = 0; for (let n = 0; n < flags.length; n += 4) if (flags[n]) holes++;
    if (holes) add(holes > 20 ? 'error' : 'warn', holes + ' broken pixels (NaN or infinity): look for pow() of a negative number, division by zero, normalize() of a zero vector');

    for (const t of boxes) {
      const x0 = Math.max(0, Math.floor(t.x / 4)), x1 = Math.min(479, Math.ceil((t.x + t.w) / 4)), y0 = Math.max(0, Math.floor((t.y + t.h * .1) / 4)), y1 = Math.min(269, Math.ceil((t.y + t.h * .9) / 4)), L = [];
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const k = ((269 - y) * 480 + x) * 4; L.push([under[k], under[k + 1], under[k + 2]]); }
      const need = t.size >= 32 ? 3 : 4.5;
      for (const [c, what] of [[t.color, ''], [t.accent, ' (the emphasised words)']]) {
        if (!c || !L.length) continue;
        const ink = inkOf(c), r = L.map(l => reads(ink, l)).sort((p, q) => p - q)[Math.floor(L.length * .1)];
        if (r < need) add(t.role === 'page' ? 'note' : r < need * .72 && !t.hud ? 'error' : 'warn', 'hard to read' + what + ', contrast ' + r.toFixed(1) + ':1, needs ' + need + ': ' + short(t.str) + (t.hud ? ' [' + t.role + '; ground: ' + (sc.def.ground ?? 'dark') + ']' : ''));
      }
      // A headline laid across the outline of a thing reads badly even when the contrast is fine.
      if (!t.plate && t.role !== 'label' && !t.hud) {
        const L8 = (x, y) => { const k = ((269 - y) * 480 + x) * 4; return (px[k] * .3 + px[k + 1] * .59 + px[k + 2] * .11) / 255; }; let edges = 0;
        for (let y = y0; y <= y1; y++) for (let x = x0; x < x1 - 1; x++) if (Math.abs(L8(x, y) - L8(x + 2, y)) > .1 || (y < y1 - 1 && Math.abs(L8(x, y) - L8(x, y + 2)) > .1)) edges++;
        const share = edges / ((x1 - x0) * (y1 - y0) || 1);
        if (share > .08) add('warn', 'busy picture behind ' + short(t.str) + ': move one of them, or calm the picture (post.shade)');
      }
      if (t.hud) continue;
      if (t.x < 0 || t.x + t.w > VW || t.y < 0 || t.y + t.h > VH) add('error', 'runs off the screen: ' + short(t.str));
      else if (t.x < 60 || t.x + t.w > VW - 60 || t.y < 40 || t.y + t.h > VH - 40) add('warn', 'too close to the edge: ' + short(t.str));
      if (t.size < 24) add('error', 'too small for a room, ' + Math.round(t.size) + ' px, needs 24: ' + short(t.str));
      if (t.shrunk < .9) add('warn', 'was shrunk to ' + Math.round(t.shrunk * 100) + '% to fit; shorten it or give it more room: ' + short(t.str));
      if (t.role === 'title' && (t.rows > 3 || d.countWords(t.str) > 14)) add('warn', 'long headline: ' + short(t.str));
    }
    for (let p = 0; p < boxes.length; p++) for (let q = p + 1; q < boxes.length; q++) {
      const a = boxes[p], c = boxes[q], pad = t => Math.min(t.h * .12, 14), w = Math.min(a.x + a.w, c.x + c.w) - Math.max(a.x, c.x), h = Math.min(a.y + a.h - pad(a), c.y + c.h - pad(c)) - Math.max(a.y + pad(a), c.y + pad(c));
      if (w > 2 && h > 2) add('error', 'words on top of words: ' + short(a.str) + ' and ' + short(c.str));
    }
    const words = boxes.filter(t => !t.hud).reduce((n, t) => n + d.countWords(t.str), 0);
    if (words > 45) add('warn', words + ' words on screen; people will read instead of listening');
    if (!boxes.some(t => !t.hud) && !sc.def.wordless) add('note', 'no words on screen (fine if meant: set wordless: true)');

    const flat = evenShare(px); even.push({ i, id: sc.def.id, flat, meant: !!sc.def.flat });
    if (flat > .35 && !sc.def.flat) add('warn', Math.round(flat * 100) + '% of the picture is one even colour, so it looks like a diagram, not a film: give it a surface, a low light with shadows, air, or something near and out of focus (worlds.md, "From clean to cinematic"; set flat: true if it is meant)');
    const full = grab(sc, true); let mean = 0; for (let n = 0; n < full.length; n += 4) mean += (.2126 * full[n] + .7152 * full[n + 1] + .0722 * full[n + 2]) / 255 / (480 * 270);
    if (mean < .055) add('warn', 'very dark (average ' + (mean * 100).toFixed(1) + '%); a projector in a lit room will show almost nothing');
    for (let n = 0; n < 45; n++) d.tick(1 / 30);
    if (!sc.def.still && diff(px, grab(sc, false)) < .0004) add('warn', 'nothing moves once the beat has finished (set still: true if that is meant)');
    if (b > 0 && seen[i + ':' + (b - 1)] && diff(seen[i + ':' + (b - 1)], full) < .002) add('warn', 'this click changes almost nothing on screen');
    seen[i + ':' + b] = full;
    return out;
  }

  /* Things that only show when the talk is taken as a whole. */
  function whole(only) {
    const out = [], ids = new Set();
    scenes.forEach((sc, i) => {
      const f = sc.def, add = (level, msg) => out.push({ level, at: f.id, msg });
      if (ids.has(f.id)) add('error', 'two scenes share this id'); ids.add(f.id);
      if (only && !only.includes(f.id)) return;
      if (!/^[a-z][a-z0-9-]*$/.test(f.id) || /--|^(settings|sidebar|customize|upgrade|downloads|comment-)/.test(f.id)) add('error', 'id must be lower-case letters, digits and single hyphens, and not a claude.ai panel name');
      if (i && f.enterWith && !d.T[f.enterWith]) add('error', 'unknown transition "' + f.enterWith + '" (known: ' + Object.keys(d.T).join(', ') + ')');
      if (i > 1 && f.enterWith && f.enterWith !== 'fade' && f.enterWith !== 'cut' && f.enterWith === scenes[i - 1].def.enterWith) add('warn', 'same transition as the slide before it (' + f.enterWith + ')');
      if ((f.notes ?? []).length !== f.beats.length) add('error', f.beats.length + ' beats but ' + (f.notes ?? []).length + ' notes');
      (f.notes ?? []).forEach((n, b) => { if (d.countWords(n.replace(/\([^)]*\)/g, '')) < 4) add('warn', 'note ' + (b + 1) + ' says almost nothing; it has to work for someone reading the deck alone'); });
      const all = [f.title, f.kick ?? '', ...(f.notes ?? []), ...sc.L.items.map(t => t.str)].join('\n'), junk = /lorem ipsum|example scene/i.exec(all) ?? /\bNaN\b|\[object/.exec(all), maybe = /placeholder/i.exec(all) ?? /\b(TODO|TBD|XXX|undefined)\b/.exec(all);
      if (junk) add('error', 'left-over text: "' + junk[0] + '"'); else if (maybe) add('warn', 'is this left over? "' + maybe[0] + '"');
    });
    for (const [it, at] of unseen) if (!shown.has(it)) out.push({ level: 'error', at, msg: 'the label ' + short(it.str) + ' never shows: the place it is pinned to (on) is behind the camera whenever the label is there' });
    const dull = even.filter(e => e.flat > .2 && !e.meant), ids2 = [...new Set(dull.map(e => e.id))];
    if (!only && even.length > 5 && dull.length > even.length / 3) out.push({ level: 'warn', at: 'picture', msg: dull.length + ' of ' + even.length + ' clicks show a mostly even, flat picture (' + ids2.join(', ') + '). The talk will feel like an infographic; make at least half of these a lit place' });
    for (const [name, p] of Object.entries(d.PIC)) if (p.width * p.height > 9e6) out.push({ level: 'warn', at: 'img/' + name, msg: p.width + ' x ' + p.height + ' pixels: 2400 wide is plenty, more only makes the page slow to open' });
    if (!only) for (const [name, m] of Object.entries(widest)) if (m.px < (m.photo ? 300 : 700)) out.push({ level: 'warn', at: m.at, msg: 'img/' + name + ' is never larger than ' + m.px + ' px of ' + VW + (m.photo ? ', so nobody can tell what is on it: bring it closer' : ', so nobody can read it: go in close in one beat, or lift the part that matters out with crop') });
    const total = minutesOf(), want = d.THEME.minutes;
    if (!only && want && (total > want || total < want * .7)) out.push({ level: 'warn', at: 'length', msg: 'the notes take about ' + total.toFixed(1) + ' min to say and the talk has ' + want + (total > want ? ': cut, a talk also needs room for pauses' : '') });
    for (const [k, starter] of [['title', /talk title/i], ['about', /two to four plain sentences/i]]) if (!only && (!d.THEME[k] || starter.test(d.THEME[k]))) out.push({ level: 'error', at: 'theme', msg: 'THEME.' + k + (d.THEME[k] ? ' is still the starter text' : ' is missing') });
    return out;
  }

  /* Forward through everything, back again, first and last. */
  function walk() {
    const out = [], want = scenes.flatMap((sc, i) => sc.def.beats.map((_, b) => i + ':' + b)), at = () => { const s = d.state(); return s.cur + ':' + s.beat; };
    const rest = () => { for (let n = 0; n < 80 && d.state().tr; n++) d.tick(.1); d.tick(1 / 30); d.render(null); };
    const key = k => { dispatchEvent(new KeyboardEvent('keydown', { key: k })); rest(); };
    d.jump(0, 0);
    for (const w of want.slice(1)) { key('ArrowRight'); if (at() !== w) { out.push('→ reached ' + at() + ' instead of ' + w); break; } }
    key('ArrowRight'); if (at() !== want.at(-1)) out.push('→ on the last slide moved to ' + at());
    for (const w of want.slice(0, -1).reverse()) { key('ArrowLeft'); if (at() !== w) { out.push('← reached ' + at() + ' instead of ' + w); break; } }
    key('End'); if (d.state().cur !== scenes.length - 1) out.push('End did not go to the last slide');
    key('Home'); if (d.state().cur !== 0) out.push('Home did not go to the first slide');
    return out;
  }
  function cost() {
    const one = new Uint8Array(4), gl = R.getContext(), flush = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, one);
    return scenes.map((sc, i) => { show(i, lastOf(sc)); d.render(null); flush(); const t = performance.now(); for (let n = 0; n < 16; n++) { d.tick(1 / 60); d.render(null); } flush(); return { id: sc.def.id, ms: (performance.now() - t) / 16 }; });
  }

  /* Contact sheets. */
  function paper(n, cols, w, h) {
    const c = document.createElement('canvas'), g = c.getContext('2d'), pad = 10, bar = 30; let k = 0;
    c.width = cols * (w + pad) + pad; c.height = Math.ceil(n / cols) * (h + bar + pad) + pad;
    g.fillStyle = '#2a2d33'; g.fillRect(0, 0, c.width, c.height); g.font = '600 19px system-ui, sans-serif'; g.textBaseline = 'middle';
    return { add(label, from = d.canvas) { const x = pad + (k % cols) * (w + pad), y = pad + Math.floor(k / cols) * (h + bar + pad); k++; g.imageSmoothingQuality = 'high'; g.drawImage(from, x, y + bar, w, h); g.fillStyle = '#fff'; g.fillText(label, x + 2, y + bar / 2 + 1, w - 4); }, url: () => c.toDataURL('image/jpeg', .86) };
  }
  function sheet(shots, cols, w) {
    const p = paper(shots.length, cols, w, w * 9 / 16);
    for (const s of shots) { const f = scenes[s.i].def; show(s.i, s.beat, s.at); d.render(null); p.add((s.i + 1) + ' ' + f.id + '  ' + (s.beat + 1) + '/' + f.beats.length + (s.at != null ? '  at ' + Math.round(s.at * 100) + '%' : '')); }
    return p.url();
  }
  function transitions() {
    if (scenes.length < 2) return '';
    const p = paper((scenes.length - 1) * 3, 6, 310, 174);
    for (let i = 1; i < scenes.length; i++) for (const k of [.25, .5, .75]) { d.mid(i, k); d.tick(0); d.render(null); p.add(scenes[i].def.id + '  ' + (scenes[i].def.enterWith ?? 'fade') + ' ' + k * 100 + '%'); }
    d.endTr();
    return p.url();
  }
  function windows(w, h) {
    const tall = h > w, tw = tall ? 230 : 620, p = paper(scenes.length, tall ? 7 : 3, tw, tw * h / w);
    scenes.forEach((sc, i) => { show(i, lastOf(sc)); d.render(null); p.add((i + 1) + ' ' + sc.def.id); });
    return p.url();
  }
  function open(name) {
    for (const id of ['notes', 'grid', 'help']) document.getElementById(id).classList.remove('on');
    let at = [0, 0], most = 0; scenes.forEach((sc, i) => (sc.def.notes ?? []).forEach((n, b) => { if (n.length > most) { most = n.length; at = [i, b]; } }));
    show(...at); d.render(null);
    dispatchEvent(new KeyboardEvent('keydown', { key: { notes: 'n', grid: 'g', help: 'h' }[name] })); d.go(at[0], { beat: at[1] }); d.render(null);
  }

  /* Which numbers does the talk use, and where does each come from? */
  const ones = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'], tens = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
  const spell = n => n < 20 ? ones[n] : n < 100 ? tens[Math.floor(n / 10)] + (n % 10 ? '-' + ones[n % 10] : '') : '';
  const MONTH = '(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|June?|July?|Aug(?:ust)?|Sept?(?:ember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\\b';
  const DATE = new RegExp('(?:\\d{1,2}(?:st|nd|rd|th)? )?\\b' + MONTH + '\\.?(?: \\d{1,2}(?:st|nd|rd|th)?\\b)?(?:,? \\d{4})?|\\b\\d{1,2}:\\d{2}\\b', 'g');
  const TIMES = { k: 1e3, thousand: 1e3, m: 1e6, mn: 1e6, million: 1e6, bn: 1e9, billion: 1e9 };
  const DIGITS = /([$€£¥]\s?)?(\d+(?:,\d+)*(?:\.\d+)?|\.\d+)(\s?(?:%|×|€|£|(?:percent|per cent|k|thousand|mn?|million|bn|billion|x)\b))?/gi;
  const SMALL = new Map([...Array(99).keys()].map(n => [spell(n + 1), n + 1]).reverse()), COUNT = [...SMALL.keys()].join('|'), LARGE = ' (?:hundred|thousand|million|billion)';
  const SPELT = new RegExp('\\b(?:a dozen|(?:an?|' + COUNT + ')' + LARGE + '(?:' + LARGE + '|(?: and)? (?:' + COUNT + ')(?:' + LARGE + ')?)*|(?:' + COUNT + '))\\b', 'gi');
  const worth = words => { let sum = 0, n = 0; for (const w of words.toLowerCase().split(' ')) if (w === 'dozen') n = 12; else if (w === 'hundred') n = (n || 1) * 100; else if (TIMES[w]) { sum += (n || 1) * TIMES[w]; n = 0; } else n += SMALL.get(w) ?? 0; return sum + n; };
  /* Every number a text says: how it is written, what it can be worth, and whether a small one matters too, as in $9, 5% or 3 million. */
  function numbersIn(text) {
    const out = [], dates = [...text.matchAll(DATE)].map(m => [m.index, m.index + m[0].length]);
    for (const { 0: m, 1: money, 2: digits, 3: unit = '', index } of text.matchAll(DIGITS)) {
      const n = +digits.replace(/,/g, ''), u = unit.trim().toLowerCase(), k = TIMES[u] ?? 1, places = (digits.split('.')[1] ?? '').length, is = (x, by) => (x / by).toFixed(places) === n.toFixed(places);
      out.push({ said: m.trim(), big: (!!(money || u) || n > 12) && !dates.some(([from, to]) => index >= from && index < to), fits: x => x === n || (k > 1 && is(x, k)) || (Math.abs(x) < 1 && (Math.abs(x * 100 - n) < 1e-6 || (/^(%|per ?cent)$/.test(u) && is(x, .01)))) });      // a share of .29 may be said as 29%, but 29 people are not 2,900
    }
    for (const [m] of text.matchAll(SPELT)) { const n = worth(m); out.push({ said: m.toLowerCase(), big: n > 12 || n === 12 && /dozen/i.test(m), fits: x => x === n }); }
    return out;
  }
  function facts() {
    const issues = [], known = Object.keys(d.FACTS).map(name => { const f = d.FACTS[name]; let v; try { v = d.F[name]; } catch (e) { v = '?'; } const nums = typeof v === 'number' ? [v] : (String(v).match(/\d[\d,]*(\.\d+)?/g) ?? []).map(x => +x.replace(/,/g, '')); return { name, f, v, nums, on: new Set(), into: [] }; });
    for (const k of known) {
      if (typeof k.f.v === 'string' && /^[\d.,\s]+$/.test(k.f.v)) issues.push({ level: 'error', at: 'facts', msg: k.name + ' is text, so sums with it go wrong: write v: ' + k.f.v.replace(/[,\s]/g, '') + ' without quotes' });
      if (!k.f.src) issues.push({ level: 'error', at: 'facts', msg: k.name + ' has no source (src)' });
      if (!k.f.means) issues.push({ level: 'error', at: 'facts', msg: k.name + ' does not say what it means (means): a cap, a goal, a measurement, a guess?' });
    }
    scenes.forEach((sc, i) => {
      const loose = new Map();
      for (const [text, where] of [[sc.def.kick, ''], ...sc.L.items.map(t => [plain(t.str), '']), [sc.def.title, ' (title)'], ...(sc.def.notes ?? []).map(n => [n, ' (note)'])])
        for (const { said, big, fits } of numbersIn(text ?? '')) { const hit = known.filter(k => k.nums.some(fits)); hit.forEach(k => k.on.add(i + 1)); if (!hit.length && big && !loose.has(said)) loose.set(said, where); }
      if (loose.size) issues.push({ level: 'note', at: sc.def.id, msg: 'numbers that are not in FACTS: ' + [...loose].map(l => l.join('')).join(', ') });
    });
    scenes.forEach((sc, i) => sc.def.facts?.forEach?.(name => known.find(k => k.name === name)?.on.add(i + 1)));      // read by the scene, for a sum or a shape
    for (const k of known) if (typeof k.f.v === 'function') try { k.f.v(new Proxy({}, { get: (_, q) => { known.find(x => x.name === q)?.into.push(k.name); return d.F[q]; } })); } catch {}      // read by another number
    for (const k of known) if (!k.on.size && !k.into.length) issues.push({ level: 'note', at: 'facts', msg: k.name + ' (' + k.v + ') is not used on any slide' });
    return { issues, sums: known.filter(k => typeof k.f.v === 'function').map(k => k.name), table: known.map(k => [k.name, k.v, k.f.means ?? '', k.f.src ?? '', k.on.size ? [...k.on].sort((x, y) => x - y).join(', ') : k.into.length ? 'for ' + [...new Set(k.into)].join(', ') : '']) };
  }
  function info() {
    const gl = R.getContext(), x = gl.getExtension('WEBGL_debug_renderer_info'), name = x ? gl.getParameter(x.UNMASKED_RENDERER_WEBGL) : '', sec = Math.round(minutesOf() * 60);
    return { software: /swiftshader|llvmpipe|software/i.test(name), minutes: d.THEME.minutes ?? null, length: Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0'), title: d.THEME.title ?? '', about: d.THEME.about ?? '',
      scenes: scenes.map((sc, i) => ({ id: sc.def.id, beats: sc.def.beats.length, title: sc.def.title, kick: sc.def.kick ?? '', enter: i ? sc.def.enterWith ?? 'fade' : '', seconds: sc.def.beats.map(b => b.dur ?? 3), words: sc.L.items.map(t => plain(t.str)).filter(Boolean) })) };
  }
  /* For compare: what one finished beat shows and says, and pictures of both decks next to each other. */
  function look(i, b) {
    const sc = scenes[i]; show(i, b); const px = grab(sc, true); let raw = ''; for (let n = 0; n < px.length; n += 4) raw += String.fromCharCode(px[n], px[n + 1], px[n + 2]);
    return { words: boxesOf(sc).filter(t => !t.hud).map(t => plain(t.str)), note: sc.def.notes?.[b] ?? '', px: btoa(raw), dead: !!sc.dead };
  }
  /* For compare: does anything still say an old number, as digits, as a word or in short form? olds: [{ v, names }]. code: what the scenes
     write by hand, [place, words] or [place, 'price = 45', 'price']. */
  const say = n => n < 100 ? spell(n) : n < 1000 ? spell(Math.floor(n / 100)) + ' hundred' + (n % 100 ? '(?: and)? ' + spell(n % 100) : '') : say(Math.floor(n / 1000)) + ' thousand' + (n % 1000 ? ',?(?: and)? ' + say(n % 1000) : '');
  const SHARES = { .25: '(?:a|one) quarter|quarter of', .5: 'half', .75: 'three[- ]quarters', .33: '(?:a|one)[- ]third', .67: 'two[- ]thirds', .2: '(?:a|one)[- ]fifth', .1: '(?:a|one)[- ]tenth' };
  function formsOf(v) {
    if (typeof v !== 'number') return [String(v).replace(/[.*+?^${()|[\]\\]/g, '\\$&')];
    const digits = x => { const [a, b] = String(+x.toFixed(6)).split('.'); return a.replace(/\B(?=(\d{3})+$)/g, ',?') + (b ? '\\.' + b + '0*' : '(?:\\.0+)?'); }, short = (k, name) => v < k ? [] : [2, 3].map(p => digits(+(v / k).toPrecision(p)) + ' ?(?:' + name + ')');
    return [digits(v), ...(v > 0 && v < 1 ? [2, 3].map(p => digits(+(v * 100).toPrecision(p)) + ' ?(?:%|per ?cent)') : []), ...(SHARES[+v.toFixed(2)] ? [SHARES[+v.toFixed(2)]] : []), ...(v === 12 ? ['a dozen'] : []),
      ...(Number.isInteger(v) && v > 0 && v < 1e6 ? [say(v).replace(/-/g, '[- ]').replace(/^one (?=hundred|thousand)/, '(?:one|an?) ')] : []), ...(v > 1e3 && v < 1e4 && v % 1e3 && v % 100 === 0 ? [spell(v / 100).replace('-', '[- ]') + ' hundred'] : []), ...short(1e3, 'k|thousand'), ...short(1e6, 'mn?|million'), ...short(1e9, 'bn?|billion')];
  }
  function traces(olds, code = []) {
    const texts = [['title of the talk', d.THEME.title], ['about', d.THEME.about], ...scenes.flatMap(({ def, L }) => [[def.id + ', title', def.title], [def.id + ', kicker', def.kick], ...L.items.map(t => [def.id, t.str]), ...(def.notes ?? []).map((n, b) => [def.id + ' beat ' + (b + 1) + ', note', n])])].map(([at, t]) => [at, plain(t ?? '')]);
    const drawn = code.map(([at, t, name]) => [at, plain(t), name]).filter(([, t, name]) => name || !texts.some(([, u]) => u.includes(t))), out = [];      // a string that is part of a text above has been looked at
    olds.forEach(({ v, names }, i) => {
      const re = new RegExp('(?<![\\w.,#])(?:' + formsOf(v).join('|') + ')(?![\\w]|[.,]\\d)', 'i'), ours = name => /price|cost|fee|rate|total|count|share|percent|amount|people|number/i.test(name) || name.length > 2 && names.some(n => n.toLowerCase().includes(name.toLowerCase()) || name.toLowerCase().includes(n.toLowerCase()));
      for (const [at, t, name] of [...texts, ...drawn]) { const m = (!name || ours(name)) && re.exec(t); if (!m) continue; const from = Math.max(0, m.index - 34), to = m.index + m[0].length + 34; out.push([i, at + ': "' + (from ? '... ' : '') + t.slice(from, to).trim() + (to < t.length ? ' ...' : '') + '"']); }
    });
    return [...new Map(out.map(o => [o.join(), o])).values()];
  }
  async function pairs(list) { const p = paper(list.length, 2, 800, 450); for (const [label, uri] of list) { const im = new Image(); im.src = uri; await im.decode(); p.add(label, im); } return p.url(); }
  const still = (i, b, at) => { show(i, b, at); d.render(null); return d.canvas.toDataURL('image/jpeg', .92); };
  return { info, beat, whole, walk, cost, sheet, still, look, traces, pairs, transitions, windows, open, facts };
})(); 0
