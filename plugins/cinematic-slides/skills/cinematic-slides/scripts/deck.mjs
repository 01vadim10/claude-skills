#!/usr/bin/env node
// Build and check a cinematic deck. No dependencies: Node 20+ and any Chromium browser.
//   node deck.mjs new <dir>                 start a deck folder (theme.js, scenes/, img/, lib/)
//   node deck.mjs build <dir>               write <dir>/dist/index.html, one page (three.js and web fonts come from the net when it opens)
//   node deck.mjs check <dir>               build, then draw every beat, transition and window shape, and audit them
//        --only id,id   just these scenes, drawn larger      --motion   frames from inside each beat, not only its end
//        --out <dir>    where sheets and report.md go (default <dir>/check)
//   node deck.mjs shot <dir> id id--2 id--2@35    full-size stills: a scene, its 2nd beat, 35% into that beat
//   node deck.mjs play <dir>                press through the finished page in real time, like a presenter
//   node deck.mjs compare <before> <after>  what is different: numbers, words, notes, pictures. Each a built page or a deck folder
//   node deck.mjs unpack <file.html> <dir>  turn a built page back into a deck folder, to revise it
//   node deck.mjs update <dir>              give an older deck the engine of this version (its lib/ moves to lib-old/)
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url)), ASSETS = path.join(HERE, '..', 'assets');
const LIB = ['engine.js', 'transitions.js', 'kit.js'];
// What a page may load once it is an artifact on claude.ai. There anything else fails without a word, so here it is an error.
const CDN = 'https://cdnjs.cloudflare.com https://cdn.jsdelivr.net/npm/ https://unpkg.com', HOSTING = "default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval' blob: " + CDN + "; style-src 'unsafe-inline' https://fonts.googleapis.com " + CDN + "; font-src data: https://fonts.gstatic.com " + CDN + "; img-src data: blob:; media-src data: blob:; connect-src data: blob:; worker-src blob:";
const MIME = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.gif': 'image/gif', '.avif': 'image/avif', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.otf': 'font/otf' };
const shown = p => { const r = path.relative(process.cwd(), path.resolve(p)) || '.'; return r.startsWith('..') ? path.resolve(p) : r; };      // the shorter way to write a path
const die = m => { console.error('✗ ' + m); process.exit(1); };
const read = f => fs.readFileSync(f, 'utf8');
/* A deck can come from somebody else, so nothing in it, no path, link or name, may lead to a file outside its folder. */
const inside = (dir, f) => { const p = path.join(dir, f), to = fs.existsSync(p) ? path.relative(fs.realpathSync(dir), fs.realpathSync(p)) : path.relative(dir, p); return /^\.\.([\\/]|$)/.test(to) || path.isAbsolute(to) ? die(f + ' leads out of the deck folder: put the file itself there') : p; };
const put = (f, data) => { fs.rmSync(f, { force: true }); fs.writeFileSync(f, data); };      // a link in the way is replaced, not followed
const VERSION = /globalThis\.deck = \{ v: '([\d.]+)'/.exec(read(path.join(ASSETS, 'lib/engine.js')))[1];      // audit.js has to work with every engine that has the same first number
const dataUri = f => 'data:' + (MIME[path.extname(f).toLowerCase()] ?? die('Unknown file type: ' + f)) + ';base64,' + fs.readFileSync(f).toString('base64');
const copy = (from, to) => { fs.mkdirSync(to, { recursive: true }); for (const f of fs.readdirSync(from, { withFileTypes: true })) { const a = path.join(from, f.name), b = path.join(to, f.name); f.isDirectory() ? copy(a, b) : fs.writeFileSync(b, fs.readFileSync(a)); } };      // not cpSync: an installed skill can be read-only, its copies must not be
const esc = s => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

/* ---------- new ---------- */
function create(dir) {
  if (fs.existsSync(dir) && fs.readdirSync(dir).length) die(dir + ' is not empty');
  copy(path.join(ASSETS, 'starter'), dir); copy(path.join(ASSETS, 'lib'), path.join(dir, 'lib')); fs.mkdirSync(path.join(dir, 'img'), { recursive: true });
  console.log('Deck folder: ' + dir + '\nEdit theme.js, replace the two example scenes in scenes/, put pictures in img/, then: node ' + shown(fileURLToPath(import.meta.url)) + ' check ' + shown(dir));
}

/* ---------- update ---------- */
function update(dir) {
  if (!fs.existsSync(path.join(dir, 'theme.js'))) die('No theme.js in ' + dir);
  const lib = path.join(dir, 'lib'), fresh = path.join(ASSETS, 'lib'), had = fs.existsSync(lib);
  if (had && fs.readdirSync(fresh).every(f => fs.existsSync(path.join(lib, f)) && read(path.join(lib, f)) === read(path.join(fresh, f)))) return console.log('lib/ in ' + dir + ' already is version ' + VERSION + ', nothing to do');
  let old = 'lib-old'; for (let n = 2; fs.existsSync(path.join(dir, old)); n++) old = 'lib-old-' + n;      // the engine a deck started with is never overwritten
  if (had) fs.renameSync(lib, path.join(dir, old));
  copy(fresh, lib);
  console.log('lib/ in ' + dir + ' is now version ' + VERSION + (had ? ', and the one before is in ' + old + '/' : '') + '. Light and shadows can shift: compare it with the page from before, and look at every slide.');
}

/* ---------- reading a deck without running it: the page somebody wants revised can be anybody's, so its code only ever runs in the browser ---------- */
const PIECE = /\s+|\/\/.*|\/\*[\s\S]*?\*\/|(?<str>'(?:[^'\\\n]|\\[\s\S])*'|"(?:[^"\\\n]|\\[\s\S])*")|(?<num>0[xob][\da-f_]+|(?:\d[\d_]*\.?[\d_]*|\.\d[\d_]*)(?:e[+-]?\d+)?)|(?<name>[\p{L}$_][\p{L}\p{N}$_]*)|(?<sign>=>|\.{3}|[\s\S])/iuy;
const PATTERN = /(?:[^\/\\\n[]|\\.|\[(?:[^\]\\\n]|\\.)*\])+\/\w*/y;
const cooked = s => s.replace(/\\(?:u\{([\da-fA-F]+)\}|u([\da-fA-F]{4})|x([\da-fA-F]{2})|(\r?\n)|([\s\S]))/g, (_, a, b, c, line, ch) => a || b || c ? String.fromCodePoint(parseInt(a || b || c, 16)) : line ? '' : { n: '\n', t: '\t', r: '\r', b: '\b', f: '\f', v: '\v', 0: '\0' }[ch] ?? ch);
/* JavaScript as a list of strings, numbers, names and signs, each with its place. A template has kind 'text', and v lists its words and, as lists, the code between them. */
function tokens(code, i = 0, inside = false) {
  const out = []; let depth = 0;
  while (i < code.length) {
    const at = i; PIECE.lastIndex = i; const { str, num, name, sign } = PIECE.exec(code).groups; i = PIECE.lastIndex;
    if (str) out.push({ kind: 'str', v: cooked(str.slice(1, -1)), at });
    else if (num) out.push({ kind: 'num', v: +num.replace(/_/g, ''), at });
    else if (name) out.push({ kind: 'name', v: name, at });
    else if (sign === '`') {
      const v = []; for (let from = i; i < code.length; i += code[i] === '\\' ? 2 : 1) {
        const end = code[i] === '`'; if (!end && !code.startsWith('${', i)) continue;
        v.push(cooked(code.slice(from, i))); if (end) { i++; break; }
        const [code2, next] = tokens(code, i + 2, true); v.push(code2); from = next; i = next - 1;
      }
      out.push({ kind: 'text', v, at });
    } else if (sign === '/' && (!out.length || (out.at(-1).kind === 'sign' ? !/[)\]}]/.test(out.at(-1).v) : /^(return|typeof|case|in|of)$/.test(out.at(-1).v))) && (PATTERN.lastIndex = i, PATTERN.test(code))) i = PATTERN.lastIndex;
    else if (sign) { if (inside && sign === '}' && !depth) return [out, i]; depth += (sign === '{') - (sign === '}'); out.push({ kind: 'sign', v: sign, at }); }
  }
  return inside ? [out, i] : out;
}
/* The values that stand at the top of a file: const THEME = { ... }. Strings, numbers, lists, objects, sums of strings and names of other
   such values are read; whatever needs the code to run is COMPUTED. */
const COMPUTED = Symbol('computed'), WORDS = new Map([['true', true], ['false', false], ['null', null], ['undefined', undefined]]);
function values(code) {
  const known = new Map(), all = tokens(code);
  const reader = T => {
    let i = 0; const sign = v => T[i]?.kind === 'sign' && T[i].v === v && ++i > 0;
    const skip = () => { for (let d = 0; i < T.length; i++) { const v = T[i].kind === 'sign' ? T[i].v : ''; if (!d && /^[,;)\]}]$/.test(v)) return; d += /^[([{]$/.test(v) - /^[)\]}]$/.test(v); } };
    const item = () => { const v = value(); if (i >= T.length || (T[i].kind === 'sign' && /^[,)\]}]$/.test(T[i].v))) return v; skip(); return COMPUTED; };
    const value = () => { let v = term(); while (v !== COMPUTED && sign('+')) { const w = term(); v = w === COMPUTED ? w : v + w; } return v; };
    const term = () => {
      const t = T[i++]; if (!t) return COMPUTED;
      if (t.kind === 'str' || t.kind === 'num') return t.v;
      if (t.kind === 'text') { const all = t.v.map(p => typeof p === 'string' ? p : reader(p).item()); return all.includes(COMPUTED) ? COMPUTED : all.join(''); }
      if (t.kind === 'name') { let v = WORDS.has(t.v) ? WORDS.get(t.v) : known.has(t.v) ? known.get(t.v) : COMPUTED; while (v !== COMPUTED && sign('.')) v = Object.hasOwn(Object(v), T[i++]?.v) ? v[T[i - 1].v] : COMPUTED; return v; }
      if (t.v === '-') { const v = term(); return typeof v === 'number' ? -v : COMPUTED; }
      if (t.v === '(') { const v = value(); return sign(')') ? v : COMPUTED; }
      if (t.v === '[') { const a = []; while (i < T.length && !sign(']')) { const more = sign('...'), v = item(); more ? a.push(...Array.isArray(v) ? v : [COMPUTED]) : a.push(v); sign(','); } return a; }
      if (t.v !== '{') return COMPUTED;
      const o = Object.create(null); while (i < T.length && !sign('}')) {
        if (sign('...')) { const v = item(); if (v !== COMPUTED) Object.assign(o, v); } else { const key = T[i++].v; if (sign(':')) o[key] = item(); else if (T[i]?.kind === 'sign' && /^[,}]$/.test(T[i].v)) o[key] = known.has(key) ? known.get(key) : COMPUTED; else skip(); }
        sign(',');
      }
      return o;
    };
    // const a = 1, b = 2: a value counts when nothing but the next one, a semicolon or a new statement follows
    const declared = () => { do { const n = T[i++]?.v; if (!sign('=')) return; const v = value(), t = T[i]; known.set(n, !t || (t.kind === 'sign' ? /^[,;]$/.test(t.v) : !/^(in|instanceof)$/.test(t.v)) ? v : COMPUTED); } while (sign(',')); };
    return { item, declared };
  };
  let depth = 0; all.forEach((t, n) => { if (!depth && t.kind === 'name' && /^(const|let|var)$/.test(t.v)) reader(all.slice(n + 1)).declared(); if (t.kind === 'sign') depth += /^[([{]$/.test(t.v) - /^[)\]}]$/.test(t.v); });
  return known;
}
function themeOf(code) {
  const T = values(code).get('THEME'), plain = v => v !== COMPUTED && (typeof v !== 'object' || v === null || Object.values(v).every(plain)), out = {};
  if (!T || typeof T !== 'object') die('theme.js needs: const THEME = { ... }');
  for (const k of ['title', 'about', 'fonts', 'fontFiles', 'ui']) { if (!plain(T[k])) die('theme.js: write THEME.' + k + ' out, without calls or conditions. title, about, fonts, fontFiles and ui are read without running the code'); out[k] = T[k]; }
  return out;
}
/* The deck's own files, as they stand in a built page. */
const filesOf = html => [...html.replace(/<\\\/script/gi, '</script').replace(/<\\!--/g, '<!--').matchAll(/^\/\/@file (.+)\n([\s\S]*?)\n\/\/@end$/gm)].map(([, f, body]) => [f.trim(), body]);

/* ---------- build ---------- */
const tooBig = mb => 'the page is ' + mb.toFixed(1) + ' MB and an artifact can have 16: make the pictures smaller (1600 px wide WebP or JPEG)';
/* Gives the page back, and writes it to dist/ unless write is false. */
function build(dir, write = true) {
  const at = f => inside(dir, f);
  if (!fs.existsSync(at('theme.js'))) die('No theme.js in ' + dir + ' (start with: deck.mjs new <dir>)');
  const lib = f => read(fs.existsSync(at('lib/' + f)) ? at('lib/' + f) : path.join(ASSETS, 'lib', f));
  const sceneFiles = fs.readdirSync(at('scenes')).filter(f => f.endsWith('.js')).sort().map(f => 'scenes/' + f);
  if (!sceneFiles.length) die('No scenes in ' + at('scenes'));
  const own = ['theme.js', ...(fs.existsSync(at('shared.js')) ? ['shared.js'] : []), ...sceneFiles];
  const src = Object.fromEntries(own.map(f => [f, read(at(f))]));
  let broken = 0;
  for (const f of own) try { new vm.Script('(async function(){' + src[f] + '\n})', { filename: f }); }
    catch (e) { broken++; console.error('✗ ' + (e.stack.split('\n').slice(0, 3).join('\n  ')) + '\n  ' + e.message); }
  if (broken) process.exit(1);
  const theme = themeOf(src['theme.js']);

  const all = Object.values(src).join('\n'), notes = [];
  const pictures = fs.existsSync(at('img')) ? fs.readdirSync(at('img')).filter(f => MIME[path.extname(f).toLowerCase()] && !f.startsWith('.')) : [];
  const name = f => f.normalize('NFC'), said = name(all).replace(/\\(['"`])/g, '$1'), used = pictures.filter(f => said.includes(name(f)));      // é can be one letter or two, and a quote can be escaped
  for (const f of pictures.filter(f => !used.includes(f))) notes.push('img/' + f + ' is not used by any scene, left out');
  for (const f of used) { const kb = fs.statSync(at('img/' + f)).size / 1024; if (kb > 900) notes.push('img/' + f + ' is ' + Math.round(kb) + ' KB; 1600 px wide WebP or JPEG is plenty'); }
  const loaded = [...(theme.fonts ?? []).map(f => f.split(':')[0].replace(/\+/g, ' ')), ...(theme.fontFiles ?? []).map(f => f.family)], anywhere = /^(Arial|Helvetica|Georgia|Times|Verdana|Courier)/;
  const missing = [...new Set([...all.matchAll(/px\s+["']?([A-Z][\w ]*?)["'`,]/g)].map(m => m[1]))].filter(f => !loaded.includes(f) && !anywhere.test(f));
  if (missing.length) notes.push('scenes write with ' + missing.join(', ') + ', which THEME.fonts does not load, so other computers will show another font');
  const IMG = 'const IMG = {\n' + used.map(f => JSON.stringify(name(f)) + ': ' + JSON.stringify(dataUri(at('img/' + f)))).join(',\n') + '\n};';

  const part = (f, code) => '//@file ' + f + '\n' + code.trim() + '\n//@end\n';
  const code = [
    part('theme.js', src['theme.js']), '//@img\n' + IMG + '\n//@end\n',
    ...LIB.map(f => part('lib/' + f, lib(f))),
    '{\n' + (src['shared.js'] ? part('shared.js', src['shared.js']) + 'touched.clear();\n' : '') + sceneFiles.map(f => '{\n' + part(f, src[f]) + '}\n').join('') + '}\n',      // a helper may have the name of something in lib/
  ].join('\n').replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--');              // either would end the script early
  const faces = (theme.fontFiles ?? []).map(f => '/*@font ' + f.file + '*/@font-face{font-family:"' + f.family + '";font-weight:' + (f.weight ?? 400) + ';font-style:' + (f.style ?? 'normal') + ';font-display:block;src:url(' + dataUri(at(f.file)) + ')}').join('\n');
  const fonts = (theme.fonts?.length ? '<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>\n<link rel="stylesheet" href="https://fonts.googleapis.com/css2?' + theme.fonts.map(f => 'family=' + f.replace(/ /g, '+')).join('&amp;') + '&amp;display=block">' : '') + (faces ? '\n<style>\n' + faces + '\n</style>' : '');
  const ui = { bg: '#0f1115', text: '#f2f4f8', soft: '#a4abb8', accent: '#7fb2ff', font: 'system-ui', ...theme.ui };
  const fill = { title: esc(theme.title), about: esc(theme.about), fonts, code, ...Object.fromEntries(Object.entries(ui).map(([k, v]) => ['ui.' + k, k === 'font' && v !== 'system-ui' ? "'" + v + "'" : v])) };
  const html = lib('shell.html').replace(/\{\{([\w.]+)\}\}/g, (_, k) => fill[k] ?? die('shell.html asks for unknown {{' + k + '}}'));
  if (!write) return html;
  const out = at('dist/index.html');
  fs.mkdirSync(at('dist'), { recursive: true });
  put(out, html);
  const mb = Buffer.byteLength(html) / 1048576;
  if (mb > 15) notes.push(tooBig(mb));
  if ((theme.about ?? '').length > 600) notes.push('THEME.about is over 600 characters');
  console.log('built ' + out + ' (' + sceneFiles.length + ' scenes, ' + mb.toFixed(2) + ' MB)' + notes.map(n => '\n  note: ' + n).join(''));
  return html;
}

/* ---------- unpack ---------- */
function unpack(file, dir) {
  if (fs.existsSync(dir) && fs.readdirSync(dir).length) die(dir + ' is not empty');
  const html = read(file), files = filesOf(html), all = files.map(([f, body]) => [f, body + '\n', /^(theme\.js|shared\.js|scenes\/[^/]+\.js|lib\/(engine|transitions|kit)\.js)$/]);
  if (!files.length) die(file + ' was not built by deck.mjs');
  const img = html.match(/^\/\/@img\nconst IMG = ([\s\S]*?);\n\/\/@end$/m), picture = /\.(png|jpe?g|webp|svg|gif|avif)$/i;
  for (const [name, uri] of Object.entries(JSON.parse(img?.[1] ?? '{}'))) all.push(['img/' + name, Buffer.from(uri.split(',')[1], 'base64'), picture]);
  for (const [, f, data] of html.matchAll(/^\/\*@font (.+?)\*\/@font-face\{[^}]*?base64,([^)]+)\)/gm)) all.push([f, Buffer.from(data, 'base64'), /\.(woff2?|ttf|otf)$/i]);
  // the names come from the page, so nothing is written before all of them are the names of deck files, in this folder and not hidden
  for (const [f, , kind] of all) if (!kind.test(f) || f.split('/').some(p => !/^[^.\\:\0][^\\:\0]*$/.test(p))) die('This page brings a file that is not part of a deck: ' + f);
  for (const [f, body] of all) { const p = path.join(dir, f); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, body); }
  fs.writeFileSync(path.join(dir, 'lib/shell.html'), read(path.join(ASSETS, 'lib/shell.html')));
  console.log('unpacked ' + files.length + ' files into ' + dir);
}

/* ---------- a small Chrome DevTools client ---------- */
function findBrowser() {
  const cache = path.join(os.homedir(), process.platform === 'darwin' ? 'Library/Caches/ms-playwright' : '.cache/ms-playwright'), seen = [];
  if (fs.existsSync(cache)) for (const d of fs.readdirSync(cache).filter(d => d.startsWith('chromium')).sort().reverse())
    for (const p of ['chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing', 'chrome-mac/Chromium.app/Contents/MacOS/Chromium', 'chrome-linux/chrome', 'chrome-linux64/chrome', 'chrome-headless-shell-linux64/chrome-headless-shell', 'chrome-win/chrome.exe']) seen.push(path.join(cache, d, p));
  const mac = n => '/Applications/' + n + '.app/Contents/MacOS/' + n, bin = n => (process.env.PATH ?? '').split(path.delimiter).map(d => path.join(d, n));
  const win = ['Google/Chrome/Application/chrome.exe', 'Microsoft/Edge/Application/msedge.exe'].flatMap(p => [process.env.PROGRAMFILES, process.env['PROGRAMFILES(X86)'], process.env.LOCALAPPDATA].filter(Boolean).map(d => path.join(d, p)));
  return [process.env.CHROME_PATH, mac('Google Chrome'), mac('Chromium'), mac('Brave Browser'), mac('Microsoft Edge'), ...['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser', 'brave-browser', 'microsoft-edge'].flatMap(bin), ...win, ...seen]
    .find(p => p && fs.existsSync(p)) ?? die('No Chromium browser found. Install Chrome, or set CHROME_PATH.');
}
const wait = ms => new Promise(r => setTimeout(r, ms));
let spoke = Date.now();
const progress = t => { if (Date.now() - spoke > 12000) { spoke = Date.now(); console.error('  ... ' + t); } };      // a slow machine should not look like a hung one
/* Talks to the browser over a pipe, not a port: when this process ends, however it ends, the browser goes too. */
async function browser() {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'deck-check-'));
  const child = spawn(findBrowser(), ['--headless=new', '--remote-debugging-pipe', '--user-data-dir=' + home, '--no-first-run', '--no-default-browser-check', '--hide-scrollbars', '--mute-audio',
    '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--force-color-profile=srgb', ...(process.getuid?.() === 0 ? ['--no-sandbox'] : []), 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe', 'pipe', 'pipe'] }), [, , words, to, from] = child.stdio;
  const close = () => { child.kill('SIGKILL'); for (const pipe of [words, to, from]) pipe.destroy(); try { fs.rmSync(home, { recursive: true, force: true, maxRetries: 9, retryDelay: 50 }); } catch {} };
  process.once('exit', close); for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.once(s, () => process.exit(1));
  let id = 0, gone = null, log = '', rest = []; const waiting = new Map(), heard = [];
  const lost = why => { gone ??= why; for (const w of waiting.values()) w.no(new Error(gone)); waiting.clear(); };
  words.on('data', d => { log = (log + d).slice(-3000); }); to.on('error', () => {});
  child.on('error', e => lost('the browser did not start: ' + e.message));
  // not 'close': Chrome's own updater inherits a pipe and holds it open for minutes after the browser has gone
  child.on('exit', () => setTimeout(() => lost('the browser closed. Its last words:\n  ' + (log.trim().split('\n').slice(-3).join('\n  ') || '(none)')), 300).unref());
  from.on('data', d => {                                  // one message ends with a zero byte
    for (let n; (n = d.indexOf(0)) >= 0; d = d.subarray(n + 1)) { const m = JSON.parse(Buffer.concat([...rest, d.subarray(0, n)])); rest = []; const w = waiting.get(m.id); waiting.delete(m.id); w ? m.error ? w.no(new Error(m.error.message)) : w.ok(m.result) : heard.forEach(f => f(m.method, m.params)); }
    if (d.length) rest.push(d);
  });
  const send = (method, params = {}, sessionId, seconds = 180) => new Promise((ok, no) => {
    if (gone) return no(new Error(gone));
    const n = ++id, late = setTimeout(() => { waiting.delete(n); no(new Error('no answer from the page for ' + seconds + ' s')); }, seconds * 1000), end = f => v => { clearTimeout(late); f(v); };
    waiting.set(n, { ok: end(ok), no: end(no) }); to.write(JSON.stringify({ id: n, method, params, sessionId }) + '\0');
  });
  const { targetId } = await send('Target.createTarget', { url: 'about:blank' }), { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
  const cmd = (m, p, seconds) => send(m, p, sessionId, seconds);
  await cmd('Runtime.enable'); await cmd('Page.enable'); await cmd('Log.enable');
  return { cmd, close, on: f => heard.push(f),
    size: (width, height) => cmd('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false }),
    async run(expression, seconds) { const r = await cmd('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }, seconds); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text); return r.result.value; } };
}

/* ---------- a page on stage: served under the artifact rules, opened, and listened to ---------- */
async function stage(input, o, name, query = '') {
  const isPage = input.endsWith('.html'); if (isPage && !/^\/\/@file /m.test(read(input))) throw new Error(input + ' was not built by deck.mjs');
  const html = isPage ? read(input) : build(input, !o.dry), out = o.out ?? inside(isPage ? path.dirname(input) : input, name);
  const server = http.createServer((q, r) => { q.url.startsWith('/?') || q.url === '/' ? (r.setHeader('content-type', 'text/html; charset=utf-8'), r.setHeader('content-security-policy', HOSTING), r.end(html)) : (r.statusCode = 404, r.end()); });
  await new Promise(ok => server.listen(0, '127.0.0.1', ok));
  let building = 'the page'; const b = await browser(), said = [], hints = new Set(), say = t => { if (!said.includes(t)) said.push(t); }, words = p => p.args.map(a => a.value ?? a.description ?? '').join(' '), done = () => { b.close(); server.close(); server.closeAllConnections?.(); };
  const blocked = t => /Content Security Policy/.test(t) && 'an artifact page may not load ' + (/(https?|wss?):[^'"\s]+/.exec(t)?.[0].replace(/\.$/, '') ?? 'this') + ': put pictures in img/, take scripts and data from cdn.jsdelivr.net/npm with import';
  b.on((m, p) => {
    if (m === 'Runtime.consoleAPICalled' && p.type === 'debug') building = /^\[deck\] building (.+)/.exec(p.args[0]?.value)?.[1] ?? building;
    if (m === 'Runtime.exceptionThrown') say(p.exceptionDetails.exception?.description ?? p.exceptionDetails.text);
    if (m === 'Runtime.consoleAPICalled' && p.type === 'error') say(words(p));
    if (m === 'Runtime.consoleAPICalled' && p.type === 'warning' && /^THREE\.(Material|Color)\b/.test(words(p))) hints.add(words(p) + ' (while building ' + building + ')');      // mat(undefined) and the like
    if (m === 'Log.entryAdded' && p.entry.level === 'error' && !/favicon/.test(p.entry.url ?? '')) say(blocked(p.entry.text) || p.entry.text + ' ' + (p.entry.url ?? ''));
  });
  try {
    fs.mkdirSync(out, { recursive: true });
    await b.size(1920, 1080);
    // Now and then Google hands out the same font in a file with slightly wider letters. For compare, the second page gets the font list of the first.
    if (o.fonts) {
      b.on(async (m, p) => {
        if (m !== 'Fetch.requestPaused') return; const url = p.request.url, id = { requestId: p.requestId };
        try {
          if (o.fonts.has(url)) return await b.cmd('Fetch.fulfillRequest', { ...id, responseCode: 200, responseHeaders: [{ name: 'content-type', value: 'text/css; charset=utf-8' }, { name: 'access-control-allow-origin', value: '*' }], body: o.fonts.get(url) });
          if (p.responseStatusCode === 200) { const r = await b.cmd('Fetch.getResponseBody', id); o.fonts.set(url, r.base64Encoded ? r.body : Buffer.from(r.body).toString('base64')); }
        } catch {}
        b.cmd('Fetch.continueRequest', id).catch(() => {});
      });
      await b.cmd('Fetch.enable', { patterns: [{ urlPattern: 'https://fonts.googleapis.com/*', requestStage: o.fonts.size ? 'Request' : 'Response' }] });
    }
    const dropped = (what = '') => said.some(s => /net::ERR_(TIMED_OUT|CONNECTION|NETWORK|NAME|INTERNET|QUIC|HTTP2|SOCKET|EMPTY)/.test(s) && s.includes(what)); let t0;
    for (let go = 1; go < 4; go++) {                        // the third time a talk may start without its fonts, as it would on that network. Without the library it cannot
      said.length = 0; t0 = Date.now();
      await b.cmd('Page.navigate', { url: 'http://127.0.0.1:' + server.address().port + '/' + query });
      while (!await b.run('!!globalThis.deck?.ready', 60).catch(e => { if (/no answer|browser closed/.test(e.message)) throw new Error(e.message + ' while it was building "' + building + '"' + (/no answer/.test(e.message) ? ': a loop that never ends?' : '')); })) {
        progress('building ' + building);
        if (dropped(go < 3 ? '' : 'cdn.jsdelivr.net') || Date.now() - t0 > 120000 || (Date.now() - t0 > 4000 && said.length && !await b.run('!!document.querySelector("#load")').catch(() => true))) break;
        if (said.some(s => /Failed to (fetch|resolve)|SyntaxError|ReferenceError.*before init/.test(s))) break;
        await wait(150);
      }
      if (!dropped() || go === 3) break;
      console.error('  the network dropped a font or the 3D library, trying again'); await wait(1500);
    }
    if (!await b.run('!!globalThis.deck?.scenes?.length')) { for (const s of said) console.error('✗ ' + s.split('\n').slice(0, 4).join('\n  ')); throw new Error('the deck did not start' + (said.length ? '' : ' (is cdn.jsdelivr.net reachable?)')); }
    const v = await b.run('deck.v ?? "1"');
    if (query && parseInt(v) !== parseInt(VERSION)) throw new Error('this deck needs engine ' + parseInt(VERSION) + ' and has ' + v + '. ' + (isPage ? 'Unpack it, then update the folder: deck.mjs unpack ' + input + ' <dir>, deck.mjs update <dir>' : 'Update it with: deck.mjs update ' + input));
    if (query && v !== VERSION && !o.quiet) console.log('this deck keeps the engine it was built with (' + v + '; this skill brings ' + VERSION + '). That is fine, no update needed');
    if (query) await b.run(read(path.join(HERE, 'audit.js')));
    return { b, said, hints, v, out, done, ms: Date.now() - t0, html, files: new Map(filesOf(html)), mb: Buffer.byteLength(html) / 1048576 };
  } catch (e) { done(); throw e; }
}

/* ---------- shot: full-size stills ---------- */
async function shot(input, wanted, o) {
  const { b, said, out, done } = await stage(input, o, 'shots', '?check');
  try {
    const info = await b.run('audit.info()');
    for (const w of wanted.length ? wanted : info.scenes.map(s => s.id)) {
      const [, id, beat, at] = /^([\w-]+?)(?:--(\d+))?(?:@(\d+))?$/.exec(w) ?? [], i = info.scenes.findIndex(s => s.id === id);
      if (i < 0) throw new Error('no scene "' + (id ?? w) + '" (scenes: ' + info.scenes.map(s => s.id).join(', ') + ')');
      const n = Math.min(beat ?? info.scenes[i].beats, info.scenes[i].beats), f = path.join(out, id + '--' + n + (at ? '-at' + at : '') + '.jpg');
      put(f, Buffer.from((await b.run('audit.still(' + i + ',' + (n - 1) + (at ? ',' + at / 100 : '') + ')')).split(',')[1], 'base64')); console.log(path.resolve(f));
    }
    const wrong = [...await b.run('deck.errors'), ...said.filter(s => !s.startsWith('[deck]'))];
    for (const e of wrong) console.error('✗ ' + e.split('\n')[0]);
    done(); process.exitCode = wrong.length ? 1 : 0;
  } catch (e) { done(); throw e; }
}

/* ---------- play: the finished page in real time ---------- */
async function play(input, o) {
  const { b, said, done, ms, v } = await stage(input, o, 'check');
  try {
    const want = await b.run('deck.scenes.flatMap((s, i) => s.def.beats.map((x, n) => ({ i, n, id: s.def.id, dur: x.dur ?? 3 })))'), slow = [], late = [], shaders = 'deck.R.info.programs.filter(p => !/Depth|Distance/.test(p.type)).length'; let missed = 0, total = 0, made = await b.run(shaders);
    const state = () => b.run('(({ cur, beat, tr }) => ({ cur, beat, tr }))(deck.state())'), key = async (key, code) => { for (const type of ['keyDown', 'keyUp']) await b.cmd('Input.dispatchKeyEvent', { type, key, code: key, windowsVirtualKeyCode: code }); };
    for (const [k, w] of want.entries()) {
      if (k) await key('ArrowRight', 39);
      const fps = await b.run('new Promise(r => { let n = 0; const t = performance.now(), f = () => { n++; performance.now() - t > ' + Math.min(2600, w.dur * 1000 + 400) + ' ? r(n / (performance.now() - t) * 1000) : requestAnimationFrame(f); }; requestAnimationFrame(f); })');
      for (let n = 0; n < 40 && (await state()).tr; n++) await wait(100);
      const s = await state(); if (s.cur !== w.i || s.beat !== w.n) { missed++; console.error('✗ → reached slide ' + (s.cur + 1) + ' beat ' + (s.beat + 1) + ' instead of ' + w.id + ' beat ' + (w.n + 1)); }
      total += fps; if (fps < 40) slow.push(w.id + ' ' + Math.round(fps) + ' fps');
      const now = await b.run(shaders); if (now > made) late.push(w.id + ' beat ' + (w.n + 1)); made = now;
    }
    for (const e of [...await b.run('deck.errors'), ...said.filter(s => !s.startsWith('[deck]'))]) { missed++; console.error('✗ ' + e.split('\n')[0]); }
    if (late.length && v === VERSION) console.log('! ' + late.join(', ') + ': shaders were built while the slide was on, so it freezes for a moment the first time. Dim lights with intensity or .fade, not with visible, and make every material in create');
    console.log('played ' + want.length + ' steps with the → key: loaded in ' + (ms / 1000).toFixed(1) + ' s, ' + Math.round(total / want.length) + ' frames a second' + (slow.length ? ' (slow: ' + slow.join(', ') + ')' : '') + ', ' + (missed ? missed + ' problems' : 'no errors'));
    done(); process.exitCode = missed ? 1 : 0;
  } catch (e) { done(); throw e; }
}

/* ---------- check ---------- */
const SHEETS = /^(beats-([\w-]+-)?\d+|motion-[\w-]+|transitions|windows-\d+x\d+|panels-(notes|grid|help)|compare-\d+)\.jpg$/;
async function check(input, o) {
  const has = o.out && fs.existsSync(o.out) ? fs.readdirSync(o.out).filter(f => !f.startsWith('.')) : [], ours = has.includes('report.md') ? /^# Check\n/.test(read(path.join(o.out, 'report.md'))) : has.every(f => SHEETS.test(f) || /^[\w-]+--\d+(-at\d+)?\.jpg$/.test(f));
  if (!ours && has.some(f => f === 'report.md' || SHEETS.test(f))) throw new Error(o.out + ' has files of your own that check would overwrite (' + has.find(f => f === 'report.md' || SHEETS.test(f)) + '). Give it an empty folder: --out <dir>');
  const { b, said, hints, out, done, mb } = await stage(input, o, 'check', '?check'), found = [], sheets = [];
  const add = (level, at, msg) => { if (!found.some(f => f.at === at && f.msg === msg)) found.push({ level, at, msg }); };
  const save = async (name, call) => { const uri = await b.run(call); if (!uri) return; const f = path.join(out, SHEETS.test(name) ? name : die('Not the name of a sheet: ' + name)); put(f, Buffer.from(uri.split(',')[1], 'base64')); sheets.push(f); };
  try {
    const info = await b.run('audit.info()'), only = o.only ? o.only.split(',') : null, tag = only ? only.join('-').slice(0, 80) + '-' : '';
    for (const { id } of info.scenes) if (!/^[\w-]+$/.test(id)) throw new Error('"' + id + '" cannot be the id of a scene: it becomes a link and a file name, so only a to z, digits and hyphens');
    for (const id of only ?? []) if (!info.scenes.some(s => s.id === id)) throw new Error('no scene "' + id + '" (scenes: ' + info.scenes.map(s => s.id).join(', ') + ')');
    const picked = info.scenes.map((s, i) => ({ ...s, i })).filter(s => !only || only.includes(s.id));
    // Sheets from the last time go. Those of single scenes stay for ten minutes: they can belong to a check that runs beside this one.
    for (const f of fs.readdirSync(out)) if (SHEETS.test(f) && !f.startsWith('compare') && (only ? f.replace(/\d+\.jpg$/, '') === 'beats-' + tag : !/^(beats-.*-|motion)/.test(f) || Date.now() - fs.lstatSync(path.join(out, f)).mtimeMs > 6e5)) fs.rmSync(path.join(out, f), { force: true });
    if (!only) put(path.join(out, 'report.md'), '# Check\n\nnot finished\n');

    // every beat, finished
    const shots = picked.flatMap(s => Array.from({ length: s.beats }, (_, beat) => ({ i: s.i, id: s.id, beat }))), per = only ? 6 : 12, cols = only ? 2 : 3;
    if (mb > 16) add('error', 'size', tooBig(mb));
    for (const s of shots) for (const f of (progress('drawing ' + s.id + ', ' + (shots.indexOf(s) + 1) + ' of ' + shots.length + ' beats'), await b.run('audit.beat(' + s.i + ',' + s.beat + ')'))) add(f.level, s.id + (picked.find(p => p.i === s.i).beats > 1 ? ' beat ' + (s.beat + 1) : ''), f.msg);
    for (let n = 0; n * per < shots.length; n++) await save('beats-' + tag + (n + 1) + '.jpg', 'audit.sheet(' + JSON.stringify(shots.slice(n * per, n * per + per)) + ',' + cols + ',' + (only ? 960 : 640) + ')');
    if (o.motion) for (const s of picked) await save('motion-' + s.id + '.jpg', 'audit.sheet(' + JSON.stringify(Array.from({ length: s.beats }, (_, beat) => [.12, .35, .65].map(at => ({ i: s.i, beat, at }))).flat()) + ',3,640)');
    for (const f of await b.run('audit.whole(' + JSON.stringify(only) + ')')) add(f.level, f.at, f.msg);
    if (!only) {
      await save('transitions.jpg', 'audit.transitions()');
      for (const f of await b.run('audit.walk()')) add('error', 'navigation', f);
      const cost = info.software ? [] : await b.run('audit.cost()');
      for (const c of cost) if (c.ms > 12) add('warn', c.id, 'heavy: ' + c.ms.toFixed(1) + ' ms a frame on this machine, before a projector laptop gets it (aim for under 8)');
      for (const [w, h] of [[430, 860], [2560, 1080]]) { await b.size(w, h); await b.run('deck.resize()'); await save('windows-' + w + 'x' + h + '.jpg', 'audit.windows(' + w + ',' + h + ')'); }
      await b.size(1920, 1080); await b.run('deck.resize(); audit.open("notes")');
      for (const name of ['notes', 'grid', 'help']) { await b.run('audit.open("' + name + '")'); await wait(120); const f = path.join(out, 'panels-' + name + '.jpg'); put(f, Buffer.from((await b.cmd('Page.captureScreenshot', { format: 'jpeg', quality: 80 })).data, 'base64')); sheets.push(f); }
    }
    for (const e of await b.run('deck.errors')) add('error', e.split(': ')[0], e.slice(e.indexOf(': ') + 2));
    for (const s of said) if (!s.startsWith('[deck]')) add('error', 'console', s.split('\n').slice(0, 2).join(' ').slice(0, 300));
    for (const s of hints) add('warn', 'console', s);

    const facts = await b.run('audit.facts()'), order = { error: 0, warn: 1, note: 2 }, icon = { error: '✗', warn: '!', note: '·' };
    for (const f of facts.issues) if (!only || f.at === 'facts' || only.includes(f.at)) add(f.level, f.at, f.msg);
    found.sort((x, y) => order[x.level] - order[y.level]);
    const count = l => found.filter(f => f.level === l).length;
    const lines = found.map(f => icon[f.level] + ' ' + f.at + ': ' + f.msg);
    const head = picked.length + ' scenes, ' + shots.length + ' beats, about ' + info.length + ' spoken' + (info.minutes ? ' (asked for ' + info.minutes + ' min)' : '') + ' · ' + count('error') + ' to fix, ' + count('warn') + ' to look at';
    if (!only) put(path.join(out, 'report.md'), ['# Check', '', head, '', ...lines.map(l => '- ' + l), '', '## Numbers in this talk', '', '| fact | value | what it means | source | slides |', '|---|---|---|---|---|', ...facts.table.map(r => '| ' + r.map(c => String(c).replace(/\|/g, '/')).join(' | ') + ' |'), ''].join('\n'));
    console.log([head, ...lines, '', 'Look at every sheet:', ...sheets.map(s => '  ' + path.resolve(s)), ...(only ? [] : ['Numbers and their sources: ' + path.resolve(path.join(out, 'report.md'))])].join('\n'));
    done();
    process.exitCode = count('error') ? 1 : 0;
  } catch (e) { done(); throw e; }
}

/* ---------- compare: what is different from the deck people already have? ---------- */
const bit = (x, y) => {                                     // only the part of a long text that differs, with three words around it
  const p = x.split(/\s+/), q = y.split(/\s+/); let s = 0, e = 0;
  while (s < Math.min(p.length, q.length) && p[s] === q[s]) s++; while (e < Math.min(p.length, q.length) - s && p.at(-1 - e) === q.at(-1 - e)) e++;
  return [p, q].map(w => '"' + (s > 3 ? '... ' : '') + w.slice(Math.max(0, s - 3), w.length - Math.max(0, e - 3)).join(' ') + (e > 3 ? ' ...' : '') + '"').join(' → ');
};
/* What the scenes write by hand: strings that can be words in a picture, and numbers that have a name or go through usd() or num(). */
function written(files) {
  const out = [], noWords = /[;{}]|\dpx\b|^#|^(rgb|hsl)a?\(|^M\s*[\d.-]|\.(png|jpe?g|webp|svg|gif|avif|json|woff2?)$/i;
  for (const [f, code] of files) if (/^(shared\.js|scenes\/)/.test(f)) {
    const at = t => f + ' line ' + code.slice(0, t.at).split('\n').length, add = (t, s) => { if (/\S/.test(s) && !noWords.test(s)) out.push([at(t), s]); };
    const walk = T => T.forEach((t, i) => {
      if (t.kind === 'str') add(t, t.v); if (t.kind === 'text') for (const p of t.v) typeof p === 'string' ? add(t, p) : walk(p);
      if (t.kind === 'num' && T[i - 1]?.v === '(' && /^(usd|num)$/.test(T[i - 2]?.v)) out.push([at(t), T[i - 2].v + '(' + t.v + ')']);
      if (t.kind === 'num' && /^[=:]$/.test(T[i - 1]?.v) && T[i - 2]?.kind === 'name') out.push([at(t), T[i - 2].v + ' = ' + t.v, T[i - 2].v]);
    });
    walk(tokens(code));
  }
  return out;
}
async function compare(before, after, o) {
  // both are read and nothing is written to dist/, so "before" can be the page that building "after" would replace
  const folder = !after.endsWith('.html') && after, out = o.out ?? inside(folder || path.dirname(after), 'check'), how = { out, quiet: true, dry: true, fonts: new Map() }, A = await stage(before, how, 'check', '?check'); let B;
  try {
    B = await stage(after, how, 'check', '?check');
    const both = async (x, y = x) => [await A.b.run(x), await B.b.run(y)], [was, now] = await both('audit.info()'), [fa, fb] = await both('audit.facts().table'), sums = await B.b.run('audit.facts().sums');
    const lines = [], shots = [], seen = new Set(), at = (s, n) => s.id + (s.beats > 1 ? ' beat ' + (n + 1) : ''), old = s => was.scenes.find(x => x.id === s.id); let same = 0;
    const changes = (x, y) => [...x.map(w => 'gone "' + w + '"'), ...y.map(w => 'new "' + w + '"')].join(', '), tell = (what, x, y) => { if (x !== y) lines.push(what + ' ' + (x && y ? bit(x, y) : changes(x ? [x] : [], y ? [y] : []))); };
    for (const f of fs.readdirSync(out)) if (/^compare-\d+\.jpg$/.test(f)) fs.rmSync(path.join(out, f));
    for (const r of fb) { const q = fa.find(x => x[0] === r[0]); if (!q) lines.push('number ' + r[0] + ': new, ' + r[1]); else if (String(q[1]) !== String(r[1])) lines.push('number ' + r[0] + ': ' + q[1] + ' → ' + r[1] + (q[3] !== r[3] ? ', source ' + bit(q[3], r[3]) : sums.includes(r[0]) ? '' : ', but its source is still "' + r[3] + '"')); else if (q[2] !== r[2] || q[3] !== r[3]) lines.push('number ' + r[0] + ' (' + r[1] + '): ' + [2, 3].filter(k => q[k] !== r[k]).map(k => bit(q[k], r[k])).join(', ')); }
    for (const q of fa) if (!fb.some(r => r[0] === q[0])) lines.push('number ' + q[0] + ': gone, it was ' + q[1]);
    tell('title of the talk:', was.title, now.title); tell('about:', was.about, now.about);
    const olds = [];                                       // an old value stays suspicious when another number has it now, but it can be right there
    for (const [name, v] of fa) if (!fb.some(r => r[0] === name && String(r[1]) === String(v))) { const o = olds.find(o => String(o.v) === String(v)); o ? o.names.push(name) : olds.push({ v, names: [name], now: fb.filter(r => String(r[1]) === String(v)).map(r => r[0]) }); }
    const left = olds.length ? await B.b.run('audit.traces(' + JSON.stringify(olds) + ', ' + JSON.stringify(written(B.files)) + ')') : [], say = v => typeof v === 'number' ? v.toLocaleString('en-US', { maximumFractionDigits: 6 }) : v;
    // the same beats in the same order in both, so waves and clouds stand where they stood
    const pairs = now.scenes.flatMap((s, i) => old(s) ? Array.from({ length: Math.min(s.beats, old(s).beats) }, (_, n) => ({ s, i, j: was.scenes.indexOf(old(s)), n })) : []);
    for (const { s, i, j, n } of pairs) {
      progress('comparing ' + s.id); const [x, y] = await both('audit.look(' + j + ',' + n + ')', 'audit.look(' + i + ',' + n + ')'), p = Buffer.from(x.px, 'base64'), q = Buffer.from(y.px, 'base64'), what = [], spots = [];
      for (const w of [...x.words, ...y.words]) seen.add(s.id + ' ' + w);
      // two pictures of the same slide are the same to the last bit, so even a small word on a far sign counts
      for (let v = 0; v < 33; v++) for (let u = 0; u < 60; u++) { let sum = 0, most = 0; for (let k = 0; k < 8; k++) for (let c = ((v * 8 + k) * 480 + u * 8) * 3, z = c + 24; c < z; c++) { const d = Math.abs(p[c] - q[c]); sum += d; if (d > most) most = d; } if (sum > 192 || most > 16) spots.push([u, 32 - v]); }
      const gone = x.words.filter(w => !y.words.includes(w)), fresh = y.words.filter(w => !x.words.includes(w));
      if (gone.length && gone.length === fresh.length) gone.forEach((w, k) => what.push('words ' + bit(w, fresh[k]))); else if (gone.length || fresh.length) what.push('words ' + changes(gone, fresh));
      if (x.note !== y.note) what.push('note ' + bit(x.note, y.note));
      if (spots.length) { const mid = k => spots.reduce((a, b) => a + b[k], 0) / spots.length, share = spots.length / 19.8; what.push('picture, ' + (share < 4 ? 'a small part ' + ['at the top', 'in the middle', 'at the bottom'][Math.floor(mid(1) / 11)] + [' left', '', ' right'][Math.floor(mid(0) / 20)] : Math.round(share) + '% of it')); shots.push({ s, i, j, n }); }
      if (x.dead || y.dead) what.push('not drawn ' + (x.dead && y.dead ? 'in either' : x.dead ? 'before' : 'after') + ', see the error');
      what.length ? lines.push(at(s, n) + ': ' + what.join('; ')) : same++;
    }
    for (const s of now.scenes) {
      const q = old(s); if (!q) { lines.push(s.id + ': new slide'); continue; }
      tell(s.id + ', title:', q.title, s.title); tell(s.id + ', kicker:', q.kick, s.kick); tell(s.id + ', comes in with', q.enter, s.enter);
      if (q.beats !== s.beats) lines.push(s.id + ': ' + q.beats + ' beats → ' + s.beats); else if (q.seconds.join() !== s.seconds.join()) lines.push(s.id + ', seconds per beat: ' + q.seconds.join(', ') + ' → ' + s.seconds.join(', '));
      const rest = (x, y) => x.words.filter(w => !y.words.includes(w) && !seen.has(s.id + ' ' + w)), off = rest(q, s), on = rest(s, q); if (off.length || on.length) lines.push(s.id + ', at other moments: ' + changes(off, on));
    }
    for (const s of was.scenes) if (!now.scenes.some(x => x.id === s.id)) lines.push(s.id + ': slide gone');
    const order = (a, b) => a.scenes.map(s => s.id).filter(id => b.scenes.some(s => s.id === id)).join(); if (order(was, now) !== order(now, was)) lines.push('the slides are in another order');
    // code that changed without any effect above: motion inside a beat, a transition, a sound
    const quiet = [...B.files].filter(([f, code]) => { const id = /\bid:\s*['"]([\w-]+)/.exec(code)?.[1]; return A.files.has(f) && A.files.get(f) !== code && (A.v === B.v || !f.startsWith('lib/')) && !(f.startsWith('scenes/') ? lines.some(l => l.split(/[ :,]/)[0] === id) : lines.length); }).map(([f]) => f);
    const sheets = []; for (let k = 0; k < shots.length; k += 6) {
      const list = []; for (const { s, i, j, n } of shots.slice(k, k + 6)) { const [x, y] = await both('audit.still(' + j + ',' + n + ')', 'audit.still(' + i + ',' + n + ')'); list.push([at(s, n) + ', before', x], [at(s, n) + ', after', y]); }
      const f = path.join(out, 'compare-' + (k / 6 + 1) + '.jpg'); put(f, Buffer.from((await B.b.run('audit.pairs(' + JSON.stringify(list) + ')')).split(',')[1], 'base64')); sheets.push(f);
    }
    const errors = async X => [...await X.b.run('deck.errors'), ...X.said.filter(s => !s.startsWith('[deck]'))].map(e => e.split('\n')[0]), [wrongA, wrongB] = [await errors(A), await errors(B)], dist = folder && path.join(folder, 'dist/index.html');
    console.log([...wrongB.map(e => '✗ after: ' + e), ...wrongA.map(e => '! before: ' + e), same + ' of ' + pairs.length + ' beats are the same in words, note and picture' + (A.v !== B.v ? ' (engine ' + A.v + ' → ' + B.v + ', which shifts light and shadows)' : ''), ...(lines.length ? ['', 'Different:', ...lines.map(l => '  ' + l)] : []),
      ...(quiet.length ? ['', 'Changed, but nothing above shows it (motion, timing, sound?): ' + quiet.join(', ')] : []),
      ...(!olds.length ? [] : left.length ? ['', 'Old numbers that something still says:', ...left.map(([k, l]) => '  ' + say(olds[k].v) + (olds[k].now.length ? ' (now also ' + olds[k].now.join(', ') + ', so this can be right)' : '') + ': ' + l)] : ['', 'Nothing says ' + olds.map(o => say(o.v)).join(', ') + ' any more. (Pictures in img/ are not read.)']),
      ...(sheets.length ? ['', 'Look at before and after:', ...sheets.map(s => '  ' + path.resolve(s))] : []), ...(dist && !(fs.existsSync(dist) && read(dist) === B.html) ? ['', dist + ' is not this version yet: deck.mjs build or check writes it'] : [])].join('\n'));
    A.done(); B.done(); process.exitCode = wrongB.length ? 1 : 0;
  } catch (e) { A.done(); B?.done(); throw e; }
}

/* ---------- command line ---------- */
const USAGE = 'Usage: deck.mjs new <dir> | build <dir> | check <dir> [--only id,id] [--motion] [--out dir] | shot <dir> id--beat@percent ... | play <dir> | compare <before> <after> | unpack <file.html> <dir> | update <dir>';
const [cmd, ...rest] = process.argv.slice(2), opt = {}, args = [];
for (let i = 0; i < rest.length; i++) {
  const [, name, value] = /^--([\w-]*)(?:=(.*))?$/.exec(rest[i]) ?? [];
  if (name === undefined) args.push(rest[i]); else if (name === 'motion') opt.motion = true;
  else if (name === 'only' || name === 'out') { opt[name] = value ?? rest[++i]; if (!opt[name] || opt[name].startsWith('--')) die('--' + name + ' needs a value: --' + name + (name === 'only' ? ' id,id' : ' <dir>')); }
  else die('There is no option ' + rest[i] + '\n' + USAGE);
}
try {
  if (cmd === 'new' && args[0]) create(args[0]);
  else if (cmd === 'build' && args[0]) build(args[0]);
  else if (cmd === 'check' && args[0]) await check(args[0], opt);
  else if (cmd === 'shot' && args[0]) await shot(args[0], args.slice(1), opt);
  else if (cmd === 'play' && args[0]) await play(args[0], opt);
  else if (cmd === 'compare' && args[1]) await compare(args[0], args[1], opt);
  else if (cmd === 'unpack' && args[1]) unpack(args[0], args[1]);
  else if (cmd === 'update' && args[0]) update(args[0]);
  else die(USAGE);
} catch (e) { die(e.message); }
