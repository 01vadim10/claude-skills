# Engine reference

Read this before writing the first scene. Everything below is in scope inside `scenes/*.js` and `shared.js`; there is nothing to
import. `THREE` is three.js r170. This page and [worlds.md](worlds.md) are complete: there is no need to read the source in `lib/`.

Contents: [Folder](#the-deck-folder) · [Theme and facts](#themejs) · [A scene](#a-scene) · [Words](#words) · [State](#state-s) ·
[World](#world) · [Kit](#kit) · [Transitions](#transitions) · [Your own shader](#your-own-shader) · [What check reports](#what-check-reports) ·
[Hosting limits](#hosting-limits)

## The deck folder

```
theme.js          THEME (look) and FACTS (numbers). Plain data.
shared.js         optional: helpers that two or more scenes use, own transitions
scenes/NN-id.js   one scene per file, played in file-name order. Each file has its own scope.
img/              pictures; only the ones a scene names are put into the page
lib/              the engine. Leave it alone.
dist/index.html   the built page
check/            contact sheets and report.md from the last check
```
Put the files themselves into the folder: a link or a path that leads out of it is refused.

## theme.js

- `THEME.fonts`: Google Fonts specs. Fonts that Google lacks go in `fonts/` and `THEME.fontFiles`. `build` reads `title, about, fonts, fontFiles, ui` without running the file, so write them out: other constants and `+` are fine, calls and conditions are not.
- `THEME.type`: one style per role: `title, em, number, body, label, source, page`, optional `kicker, logo`. Keys: `font, weight, size, leading, track, italic, color`. `em` is how `*starred*` words differ (font, italic, weight, scale, color). A `color` here beats the one from `THEME.ink`.
- `THEME.colors`: the palette, read in scenes as `C.name`; asking for a name that is not in it is an error. `THEME.ink.dark / .light`: word colours on dark and on light pictures.
- `THEME.ui`: `{ bg, text, soft, accent, font }` for the notes, the overview and the help. Brand these too, the presenter looks at them the whole time.
- `THEME.logo`: `{ img, name, size, lightImg }` or null; `size` is its longer side in px, `lightImg` a version for light pictures. `THEME.wipe`: colour of the wipe band. `THEME.minutes`: planned length. `THEME.about`: search text, under 600 characters.
- `FACTS.name = { v, means, src }`, read as `F.name` in scenes and notes. The notes panel lists the facts a scene reads, with meaning and
  source, so the presenter has the answer to "says who?" one key away. `v` is a number without quotes and may be `F => ...` for anything computed;
  the panel then lists the numbers it is made of as well. Read facts inside scenes, notes and functions: at the top of `shared.js` nobody can tell which slide uses them. For a year, let `means` say so ("year of ..."), or it is shown as 1,569. `num(2900)` → 2,900, `usd(34)` → $34, second argument is decimals.

## A scene

```js
scene({
  id: 'first-timetable',            // a to z, digits, hyphens; also the link to this slide: page#first-timetable
  title: 'The first timetable',     // for the overview and screen readers
  enterWith: 'push-in',             // how it arrives; default fade
  ground: 'dark',                   // is the picture dark or light? picks the word colours
  kick: 'How it works',             // optional small line top left
  post: { tone: 'neutral', exposure: 1, bloom: .35, vignette: .12, grain: .012, rays: 0,     // rays: sun shafts, 0 to 1; they need a sun in the sky (disc: 1)
          shade: { x: 300, y: 300, rx: 900, ry: 500, k: .5 } },   // shade calms the picture behind words; stage px
  beats: [{ dur: 3 }, { dur: 2.5 }],     // one per click; dur = seconds until everything has arrived
  notes: ['...', '...'],                 // one per beat, spoken words
  create(L) {                            // runs once, behind the loading bar
    const w = world({ ... });
    return { world: w,                   // rendered and moved for you
      update(s) {},                      // every frame: set positions, colours, uniforms from s
      pointer(type, x, y) {},            // 'down' 'move' 'up', stage px; return true on down to keep the click
      enter(s) {}, exit() {}, async init() {}, resize(w, h) {},
      anchor: s => ({ x, y, w, h }),     // where portal transitions land; stage px, x and y are the centre
      render(out, s) {} };               // instead of world: draw linear HDR into out yourself
  },
});
```
**Counting beats:** in code the first beat is 0 (`in: [0, ...]`, `s.k(0, ...)`, `s.beat`), in addresses it is 1 (`shot` and links: `first-timetable--2` is the
second beat). The clock of the first beat starts together with the transition, so let what the room should see begin after it. `return w` alone is enough when nothing but the camera moves. Other keys: `hud: false` hides kicker, logo and page number, `page: '∞'`
overrides the number, `recap: true` goes with `card()`. `still: true`, `wordless: true` and `flat: true` tell check that this is on purpose.

## Words

The stage is 1920 × 1080 and always fits the window. Kicker and logo sit at y ≈ 62, the page number at y ≈ 1020, so keep words
between y 120 and 980, x 120 and 1800.

```js
const t = L.column({ x: 120, y: 150, w: 860, gap: 28 });   // from: 'top' | 'middle' | 'bottom' (what y means), align
const a = t.title('Paste the sheet.\nGet the *timetable.*', { in: [0, .4, 1.6] });   // [beat, from second, to second]
t.body('Any columns, any order.', { in: [1, .3, 1.1] });
t.source('Own test, March 2026', { in: [1, .9, 1.5] });
t.title('Now move one.', { replace: a, in: [2, .3, 1.4] });     // same place; the old one leaves by itself
L.label('lane 3', { on: [w, 1.2, 3.1, 0], dx: 40, dy: -120, leader: true, in: [1, 1, 1.8] });   // pinned to a world point
```
- Roles: `title number body label source`. On `L` they take `x, y` (top of the text; `align: 'left' | 'center' | 'right'`); in a column they stack, so a longer line pushes the next one down instead of covering it. Prefer a column whenever two texts belong together.
- `replace` is for a new text in the place of an old one: both in the same column, or both placed by `x, y`. It takes over the place, not the size.
- Options: `in, out` (both `[beat, t0, t1]`; default in is `[0, .5, 1.7]`), `w` (wrap width), `size, color, plate` (solid colour behind), `halo` (0 to 1, soft shade around letters), `by: 'word' | 'line'`, `reveal: 'rise' | 'blur' | 'fade'`, `on, dx, dy, leader`. `on` can be a function returning `{ x, y }`.
- `item.set(text)` changes a text (count-ups), `item.show(p)` takes over its reveal.
- `L.paint((g, s) => ...)` draws with canvas 2D on top. It re-uploads every frame, so use it for things the world can't do.

## State (s)

Everything on stage is a function of `s`. That is what makes stepping back, the overview and check show the finished slide.

- `s.k(beat, t0, t1, ease)`: 0 → 1 between those seconds of that beat; 0 before the beat, 1 long after. Default ease `ease.io`; also `lin in out io3 back`.
- `s.t` seconds since start, for endless motion (waves, drift). `s.beat`, `s.at(beat)` seconds into a beat, `s.mouse.x / .y` (-1 to 1), `s.dt`, `s.enter`, `s.exit`.
- A beat that was clicked away early runs on at three times the speed, and on a finished slide (after stepping back, in the overview, in `check`) every `s.at` is about 10,000. Use `s.k` for anything that ends, and `s.t` for what goes on forever.
- `clamp(x, a, b)`, `mix(a, b, t)`. `SCENES` is the list of all scenes as written, in order: `SCENES.map(d => d.id)`.

## World

```js
const w = world({ look: 'day',            // day | dusk | night | studio
  top: C.pool, horizon: C.tile,           // override any of: top horizon low sun power dir amb glow disc clouds stars soft fog (clouds, stars: 0 to 1)
  dir: [-6, 3, 4], power: 4, amb: .6,     // where the sun stands (low = long shadows), its strength, light from everywhere else
  fov: 34, area: 14,                      // area = how far the sun's shadows reach from [0, 0, 0], in metres: as small as the scene allows
  soften: .07,                            // how fast shadows go soft with distance; .12 for a window or a cloudy day
  drift: 1,                               // camera breathing and mouse parallax; 0 = locked
  shots: [ { start: { from: [0, 6, 20], at: [0, 1, 0] }, from: [0, 3, 12], at: [0, 1, 0], shift: [.3, 0] },   // beat 1
           { from: [2, 2, 7], at: [1, 1, 0], blur: .5, focus: [1, 1, 2] } ] });                               // beat 2
w.add(ground('#d8e6ea'), thing);          // returns the first thing added
w.mood({ top, horizon, low, sun, power, amb, glow }, k);   // move the light of the whole world, k 0 to 1; the same colours every frame, up to four sets a world
w.proj(x, y, z)                           // world point → { x, y, back } in stage px
```
A shot is `{ from, at, fov, shift, blur, focus, t0, t1, ease }`; leave a beat's shot out (or null) to stay put. `shift: [x, y]` slides the picture
(1 = half the window) without changing the perspective. `blur` (0 to 1) is how soft things get in front of and behind `focus`, which is `at`
when you leave it out. `back: backdrop({...})` replaces sky and fog with a flat brand ground.
`w.sc`, `w.cam`, `w.sun` are the three.js objects. Dim a light with `intensity` or `.fade(k)`, never with `visible`: the number of lights is part of
every shader, so switching one off makes the whole scene compile again, and the talk stops for a second.

## Kit

One unit is one metre, y is up, a camera at `[0, 1.6, 8]` looks along -z.

**Shapes and surfaces**

| call | gives |
|---|---|
| `mat(color, { rough, metal, glow, tex, scale, bump, ... })` | material. `tex`: `wood paper stone plaster fabric cloth metal tile` (`fabric` is woven, `cloth` hangs in folds), computed, sharp at any distance; `scale` 2 = twice as fine, `bump` = relief |
| `mesh(geo, mat, x, y, z)` · `group(...)` · `merged(geo, geo, ...)` | mesh with shadows, group, several geometries as one |
| `slab(w, h, d, radius, bevel)` · `limb(a, b, r0, r1)` | box with bevelled edges (w along x, h along y, d along z); a rod with round ends from point a to b, as a list of geometries for `merged` |
| `roundRect(w, h, r)` · `shapeOf(svgPath or [[x, y], ...], w)` | flat shapes, for `ExtrudeGeometry`. y points down, as in the SVG; a path of several parts gives a list of shapes, holes included |
| `instances(geo, mat, n, (o, i) => color?)` | n copies in one draw call, each placed through `o` (position, rotation, scale); return `'#hex'` or a `THREE.Color`. `.each(fn)` moves them |
| `decal(w, h, (g, W, H) => ..., { px, lit })` | words or marks on an object; `lit: true` takes light and shadow; `.redraw(fn)` |
| `sculpt((x, y, z) => distance, [[x0, y0, z0], [x1, y1, z1]], cell)` | one smooth surface for what has no edges: animals, fruit, stones, hands. Build the distance from `bone(x, y, z, a, b, r0, r1)` (a stick from a to b), `egg(x, y, z, centre, radii)`, `melt(d1, d2, k)` (they run into each other over k metres) and `cutAt(d, cut)` (keeps what is inside `cut`; `-cut` takes it away). The box goes around it with some room; `cell` is the fineness, about a hundredth of the size |
| `rng(seed)` · `hash2(x, y)` · `noise2(x, y)` · `fbm2(x, y)` · `ridge2(x, y)` · `sheet(w, h)` · `textureOf(canvas)` | repeatable random (a function to call; one number per x, y), soft noise, mountain crests, `[canvas, context]`, texture |

**Places and light**

| call | gives |
|---|---|
| `ground(color, { height: (x, z) => y, tint: (x, y, z, up) => color, span, detail, tex, y })` | floor or land; `up` is 1 on flat ground and 0 on a cliff. `tint`, `span` (its width) and `detail` only count together with `height` |
| `water(w, { color, ripple, scale, y, mirror })` | water that reflects the sky and what stands in it |
| `polish(w, floor, { k, blur })` | makes a floor reflect: `polish(w, w.add(ground(...)), { k: .4 })`. One reflecting height per world |
| `lamp(from, to, { r, r0, color, power, air, edge, shadow })` | light falling from a point: pool of radius `r`, visible beam (`air`), shadows; `.fade(k)`. `power` grows with the square of the distance: 200 for a hall, 5 for a desk |
| `mist({ color, n, box, at, size, k })` · `dust(n, box, color)` | drifting haze, motes; `mist` has `.fade(k)` |
| `glow(color, size, power, through)` · `contact(w, d, k)` | soft light, soft shadow on the floor |
| `backdrop({ a, b, light, at, glow, pattern, ink, k })` | flat brand ground; `pattern` is GLSL returning 0 to 1 from `q` (x to aspect, y to 1) and `uT` |

**Things**

| call | gives |
|---|---|
| `person({ pose, cut, color, legs, skin, hair, shoes, size })` | a figure 1.75 m tall on y = 0, facing +z, for the middle distance (worlds.md says how to light it). `pose`: `stand walk sit desk phone point` (seats are .46 high). `cut`: `short long bun bald`. Own pose: `POSES.reach ??= [right elbow, hand, knee, ankle, left elbow, hand, knee, ankle, hip height, how far the head bows]`. Joints are `[x, y, z]` in metres above the floor, right is +x; standing is `[.25, 1.12, -.05], [.26, .87, .04], [.1, .5, .01], [.1, .09, -.04], ... .92, .05`. `instances(personShape('walk', 'long'), mat, n, ...)` for a crowd |
| `device('laptop' or 'tablet' or 'phone', name, { w, crop, body, light, open })` | a real screen from `img/` in a device on y = 0, facing +z; `w` is the width of the screen (5 for a laptop, else 2), `open` how many degrees it leans back (14); it lights what is around it |
| `screenshot(name, { w, crop, radius, shadow })` · `photo(name, w, h)` · `pic(name)` | framed screen (or one detail of it), cropped photo, the raw image |
| `points(n, p => { p.x...; p.size; p.color; p.to = [x, y, z] }, { power })` | round points. `.k = 0` to `1` sends them to `p.to`, `.wobble = .1` keeps them trembling (metres), `.fade(k)` dims them. They add light, so on a bright picture they vanish: `additive: false` |
| `sampleDrawing((g, W, H) => ..., n, w, aspect)` | n positions on a drawn word, logo or map |
| `await atlas('world-atlas@2.0.2/countries-110m.json', 'countries')` | real borders, in `init()`: `[{ id, name, polys: [[outline, ...holes], ...] }]` in degrees. US states: `'us-atlas@3.0.1/states-10m.json', 'states'` |
| `card(sceneId, w)` | small picture of another slide, finished, taken while the page loads |

## Transitions

Name one in `enterWith`. Pick what the change of subject means; not the same one twice running. With reduced motion all become a short fade.

| name | seconds | what happens, and when to use it |
|---|---|---|
| `fade` | 1.1 | neutral |
| `cut` | 0 | a hard statement |
| `whip` | .9 | the camera whips aside: meanwhile, somewhere else |
| `push-in` | 1.6 | goes closer: the same thing in detail |
| `wipe` | 1.3 | a band in the brand colour crosses the screen: next point |
| `portal-in` | 1.9 | the old slide shrinks into a place in the new scene, which returns `anchor` |
| `portal-out` | 1.9 | the new scene grows out of a place in the old one, which returns `anchor` |
| `tear` | 2.2 | the slide is ripped like paper: away with this |
| `slam` | 1.3 | stamped down: a verdict |
| `flaps` | 2.2 | a departure board turns over: lists, times |
| `line` | 1.2 | an old TV is switched off |
| `wash` | 2.8 | a wave clears the stage: a new chapter |
| `daybreak` | 2.6 | dissolves into light: the future, a change of scale |

Own ones, in shared.js: `transition('name', { dur: 1.4, frag: 'void main(){ gl_FragColor = mix(texture2D(tA, vUv), texture2D(tB, vUv), p); }' })`.
In scope there: `tA tB p uAsp uT vUv uInk`, `h(vec2)`, `n(vec2)`, `E(a, b, x)` = smoothstep.

## Your own shader

`pass(frag, uniforms)` makes a full-window shader: `{ u, render(out) }`. Declare `varying vec2 vUv`, and `uniform float uT, uA` if you want time and
aspect. Write linear light into `gl_FragColor`; `new THREE.Color('#hex')` as a uniform is already linear. `pass(NOISE + frag)` adds `h21 vnoise fbm lin`. To bend or colour a `mat(...)`, set its `onBeforeCompile` (example: the field in worlds.md); its texture and the haze stay.

## What check reports

`✗` has to be fixed, `!` needs a look and a decision, `·` is information.

- *hard to read*: contrast of the letters against what is really behind them, including halo and plate. Move the words, change `ground`, or use `post.shade`.
- *busy picture behind*: many edges run through the words. Change `shift` or the column, or use `post.shade`.
- *words on top of words*, *runs off the screen*, *was shrunk*, *too small*: layout. A column solves most of it.
- *nothing moves*, *changes almost nothing*: the slide froze, or the click has no visible reason.
- *one even colour*, *mostly even, flat picture*: it will look like a diagram. See "From clean to cinematic" in worlds.md.
- *the notes take about ...*: the talk is too long, has no room for pauses, or fills less than 70% of its time.
- *the label ... never shows*: the point it is pinned to is behind the camera, or `on` returned nothing.
- *THEME.about is still the starter text*, *THEME.colors has no ...*: theme.js is not finished, or a name is misspelt.
- *shader: ...*: compile error with the source line. That scene falls back to its words on a plain ground; the rest of the talk still runs.
- *never larger than ... px*: a screen or photo that is always too small to read from a chair. Go in close in one beat, or lift the part that matters out with `crop`.
- *left-over text*, *is this left over?*: starter wording or a placeholder. The question mark means it may be meant.
- *is text, so sums with it go wrong*: a fact written as `'34'`. Leave the quotes out.
- *this deck keeps the engine it was built with*: only information, there is nothing to do.
- *numbers that are not in FACTS*: either a number that needs a source, or a harmless one (a room number). Dates, times and plain numbers up to 12 are not listed.
- *heavy*: too slow. Fewer shadows and draw calls, `instances`, smaller loops in shaders.

`compare` puts both decks through the same beats and writes into neither. Exit code 1 means the new one has errors.

- *its source is still ...*: the value of a fact is new and its `src` is not.
- *picture, 6% of it*, *picture, a small part at the top left*: how much of the slide looks different. Sparks and rain that a scene places with `Math.random` differ every time (`rng(seed)` does not).
- *at other moments*: words that come and go inside a beat, so no finished slide shows them.
- *Changed, but nothing above shows it*: the file is different and no word or finished picture is. Motion or sound: look with `check --motion` or `play`.
- *Old numbers that something still says*: the value a fact had before, found in words, notes, titles and code (`'$34'` where `usd(F.price)` belongs). *now also ...*: another fact has this value today, so it can be right. Words inside the files in `img/` are not read.

## Hosting limits

The page runs inside an artifact frame, which blocks most of the network without a word. `check` applies the same rules and reports what
would be blocked.

- Pictures: only from `img/` (they are put into the page) or drawn by code. No remote images. Sound is made by the engine; there are no sound files.
- Scripts and data: only from cdn.jsdelivr.net/npm, with `import`; `fetch` is blocked. JSON from a package works as a module: append `/+esm`,
  as in `(await import('https://cdn.jsdelivr.net/npm/world-atlas@2.0.2/countries-110m.json/+esm')).default`. Pin the version.
- Fonts: Google Fonts, or files in `fonts/`.
- No alert, confirm or downloads. Full screen and sound only start from a key or click. 16 MB in total.
