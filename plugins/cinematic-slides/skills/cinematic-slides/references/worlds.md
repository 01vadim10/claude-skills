# Worlds: from clean to cinematic

Read this when you design the scenes. It says what separates a film still from a diagram, and gives eleven scenes that run with
the bundled engine. Take their technique and build the world this talk needs; a deck assembled from them as they stand looks like
every other deck.

Contents: [What makes a good world](#what-makes-a-good-world) · [From clean to cinematic](#from-clean-to-cinematic) ·
[Composition](#composition) · [Recipes](#recipes): [a place at first light](#a-place-at-first-light),
[someone at work, then the real screen](#someone-at-work-then-the-real-screen), [paper under a window](#paper-under-a-window),
[people against the light](#people-against-the-light), [physical bars](#physical-bars), [real borders on a table](#real-borders-on-a-table),
[a swarm that becomes a word](#a-swarm-that-becomes-a-word), [a city and a change of mood](#a-city-and-a-change-of-mood),
[a field and a line to drag](#a-field-and-a-line-to-drag), [a real photo](#a-real-photo), [you are here](#you-are-here) ·
[Pitfalls](#pitfalls)

## What makes a good world

The world is a physical thing that behaves the way the claim says. Ask: if the words were hidden, what would the room see
*happen* on the click?

| claim | decoration | a world that shows it |
|---|---|---|
| Rebuilding the timetable eats the first week | a calendar floating in space | a finished tower of blocks; one block is pulled and the rows above it slide out of place |
| We are cheaper and do more | two price tags | bars with real heights; ours is short, and the lid opens on what is inside |
| Teachers carry it from school to school | a network diagram | one lit window; a figure walks to the next house and its light comes on |
| Nobody has paid yet | a question mark | an empty counter with the bell still on it |

Vary the deck: wide then close, dark then bright, a place, an object, a screen, a number. Neighbours do not share a layout, a
camera height or a distance. Give the room one slide where almost nothing happens.

## From clean to cinematic

Shown side by side, people call evenly lit objects on a plain ground "an infographic", however tidy they are, and forgive a rough
model in good light. Go through this list for every scene:

1. **Put it somewhere.** The thing stands in a place with a surface, not on a blank grid: a desk, a wet floor, a workbench, a shelf, a
   field. Anything larger than a hand gets a `tex`.
2. **One light, with a time of day.** Low `dir` (y well under x and z), so shadows are long and faces have a dark side. Only a table top seen from above wants it higher, about 30 degrees, or the light slides past it. Let something
   off stage throw a shadow into the picture: a window frame, leaves, a fence. At night the light has a visible reason: a `lamp`, a
   `device` screen, a window. Every picture has something near black and something near white in it.
3. **Touching the ground.** `water` and `polish(floor)` show what stands on them; dry floors need the shadow or `contact()`.
4. **Air.** `fog`, `mist`, `dust`, `post.rays` with the sun in or near the frame. It separates near from far.
5. **A lens.** `blur` in the shot, focused on the subject, and one thing near the camera that goes soft: a rope, the edge of the desk, a
   shoulder. It is darker than what it frames: a pale one turns into a white smear over the picture.
6. **A camera that is there.** At the height of a person or lower, close to the subject. The view from above is for maps.
7. **Something alive.** A figure, ripples, a curtain, a light going on. A `person` reads as somebody in the middle distance, up to about half
   the height of the picture, dark against the light or lit from one side, or as a soft shoulder in front. Evenly lit from the front it is a
   toy, and a computed face or hand that fills the picture is a doll. When the point is that somebody uses the product, show the screen
   past their shoulder.

Spend it unevenly: the opening, one scene in the middle and the last one deserve half of the work. There the kit is a floor, not a
ceiling: write your own geometry and GLSL. Hide the logo and page number on them (`hud: false`).

A bright brand needs this as much as a dark one: morning sun through a window onto a pale wall is bright *and* has shadows (see
physical bars). Flat on purpose is fine for a single slide, such as a dull template that gets torn. Say so with `flat: true`; `check` measures
the rest.

## Composition

- Decide where the words go, then push the subject the other way with `shift` in the shot (`[.3, 0]` moves it right by 30% of half
  the width). Leave the area behind the headline plain: sky, floor, wall. `post.shade` calms it further.
- Give each beat its own shot. Between beats the camera moves; inside a beat, things move.
- Print inside the picture (a sign, a page, the title on a map) is scenery: nobody behind the third row can read it. If it matters, it becomes an
  `L.label` or part of the headline.
- Projectors are weak. Mean brightness under about 6% shows as a black slide; `check` reports it.
- `tone: 'neutral'` (the default) keeps brand colours and screenshots true. `tone: 'aces'` gives film contrast for places and nights.
- Phones are tall and some screens are very wide. Floors and walls go on far past the frame (60 m and more), or their ends show.

## Recipes

Their numbers come from `FACTS` like all others (`F.hours`, `F.people`, `F.watered`, `F.toolA` ...). Put in your own.

### A place at first light
An opening. The place belongs to the subject: here the lane ropes say what the talk is about before the words do.
```js
scene({ id: 'lake', title: 'Before anyone wakes up', ground: 'dark', hud: false, beats: [{ dur: 6 }],
  post: { tone: 'aces', bloom: .5, rays: .7, vignette: .3, shade: { x: 360, y: 250, rx: 860, ry: 400, k: .55 } },
  notes: ['It is six in the morning and nobody is here yet. (Let the camera come down to the water before you speak.)'],
  create(L) {
    const w = world({ look: 'dusk', top: '#2b5878', horizon: '#e2b98c', sun: '#ffc878', power: 3.6, dir: [2.6, 1.05, -9], clouds: .8, fog: [30, 250], area: 30,
      shots: [{ start: { from: [-1, 2.6, 17], at: [0, 1.9, -20] }, from: [-.4, 1.15, 12.6], at: [0, 2.6, -20], focus: [0, 0, 2], blur: .35 }] }), r = rng(4);
    // mountains: ridge2 for the crests, tint decides what is snow, rock and grass
    const hill = (x, z) => { const far = clamp((-z - 34) / 50), side = clamp((Math.abs(x) - 8) / 40); return -2 + far * (4 + 26 * ridge2(x * .021 + 4, z * .021) * (.35 + .65 * side)); };
    w.add(ground('#fff', { height: hill, span: 240, detail: 300, tint: (x, y, z, up) => y > 11 + 4 * fbm2(x * .1, z * .1) && up > .62 ? '#eef3f6' : up > .8 ? '#3f5a45' : '#5d6468' }));
    // a fir is one turned profile; 2400 of them are one draw call
    const fir = new THREE.LatheGeometry([[0, 0], [.09, .02], [.09, .35], [.62, .4], [.26, 1.02], [.48, 1.06], [.18, 1.62], [.33, 1.66], [0, 2.5]].map(p => new THREE.Vector2(...p)), 9), T = [];
    while (T.length < 2400) { const x = (r() - .5) * 190, z = -37 - r() * 34, y = hill(x, z); if (y > -.6 && y < 9) T.push([x, y - .1, z, .8 + r() * 1.1]); }
    w.add(instances(fir, mat('#fff', { rough: 1 }), T.length, (o, i) => { const [x, y, z, s] = T[i]; o.position.set(x, y, z); o.rotation.y = i; o.scale.set(s, s * (1 + r() * .5), s); return new THREE.Color('#24402f').multiplyScalar(.6 + r() * .8); })).castShadow = false;
    w.add(water(w, { color: '#0d3b47', ripple: .7, scale: .8 }), mist({ color: '#f3dcc0', n: 26, box: [120, 2, 24], at: [0, 1.4, -34], size: 26, k: .2 }));
    // something near, leading the eye in: this line of floats is what makes the place belong to the talk
    const float = new THREE.CylinderGeometry(.09, .09, .3, 18).rotateX(Math.PI / 2);
    w.add(...[-4.5, -1.5, 1.5, 4.5].map(x => instances(float, mat('#fff', { rough: .45 }), 90, (o, i) => { o.position.set(x, .03, 11.4 - i * .34); return Math.floor(i / 4) % 2 ? '#c8372d' : '#f2efe8'; })));
    L.title('Before anyone\n*wakes up.*', { y: 120, in: [0, 1.5, 3.4] });
    return w;
  } });
```

### Someone at work, then the real screen
Real screens are the best evidence a product talk has. Show one where it is used, then go in until the back row can read it. For one
detail of a screen, add `screenshot(name, { crop: [x, y, w, h] })` (in the picture's own pixels) on a third beat and let it come forward.
```js
scene({ id: 'night', title: 'Still not done', ground: 'dark', enterWith: 'push-in', beats: [{ dur: 5 }, { dur: 3.5 }], post: { exposure: 1.05, bloom: .25, vignette: .3 },
  notes: ['Half past ten in the evening. This is the third evening in a row.', 'And this is what it looks like now. The same plan, made while the kettle boiled.'],
  create(L) {
    const w = world({ look: 'night', top: '#10192a', horizon: '#22324a', sun: '#8fb4ff', power: 2.4, dir: [-6, 4, -5], stars: 0, amb: .7, area: 4, fog: [8, 40], shots: [
      { start: { from: [-2.6, 1.7, -1.9], at: [0, .95, .3] }, from: [-1.35, 1.4, -1.2], at: [.05, .95, .4], shift: [.36, 0], blur: .6 },
      { from: [0, 1.036, .24], at: [0, .886, .872], shift: [.32, 0], blur: 0, t1: 3 } ] });
    const box = (a, b, c, m, ...p) => mesh(slab(a, b, c, .015), m, ...p), dark = mat('#20242a', { rough: .6 }), wood = mat('#7a5233', { tex: 'wood', scale: 1.6, rough: .45 });
    const wall = mesh(new THREE.PlaneGeometry(80, 40), mat('#5b6675', { tex: 'plaster' }), 0, 8, 1.9); wall.rotation.y = Math.PI;
    w.add(ground('#4a372a', { tex: 'wood', scale: .8, rough: .6 }), wall, box(2.2, .05, .85, wood, 0, .72, .62), ...[-1, 1].map(x => box(.05, .7, .7, dark, x, .35, .62)), box(.46, .06, .46, dark, 0, .43, -.02), box(.44, .5, .05, dark, 0, .8, -.24));
    const who = w.add(person({ pose: 'desk', color: '#4a6b86' })), lap = w.add(device('laptop', 'screen.png', { w: .42, light: 5 })); lap.position.set(0, .745, .84); lap.rotation.y = Math.PI;
    // a lamp you can see is a reason for the light; its pool on the wall is what keeps the dark from being empty
    w.add(lamp([.8, 1.24, .95], [.72, .74, .85], { r: .34, r0: .07, power: 7, color: '#ffc27a', air: .3 }), lamp([.8, 1.3, 1.1], [1.1, 2.4, 1.9], { r: 1.5, power: 16, color: '#ffb469', air: 0, shadow: false }),
      mesh(limb([.95, .74, 1.05], [.82, 1.28, .96], .012)[0], dark), mesh(new THREE.ConeGeometry(.1, .13, 24, 1, true), mat('#a8412f', { side: THREE.DoubleSide }), .8, 1.27, .95));
    const t = L.column({ x: 120, y: 160, w: 760 }), a = t.title('Half past ten.\n*Still not done.*', { in: [0, .8, 2.2] });
    t.title('Paste it.\n*Done.*', { replace: a, in: [1, 1.6, 2.8] });
    return { world: w, update(s) { who.visible = s.k(1, .9, 1) < 1; } };       // the camera passes through this chair
  } });
```

### Paper under a window
For hours, forms and manual work. Each sheet has its own start time in `s`, so stepping back shows the full pile at once.
```js
scene({ id: 'paper', title: F.hours + ' hours by hand', ground: 'dark', enterWith: 'whip', beats: [{ dur: 4.5 }], post: { tone: 'aces', exposure: 1.15, bloom: .25, vignette: .35, shade: { x: 400, y: 260, rx: 900, ry: 420, k: .5 } },
  notes: [F.hours + ' hours, every time. Each sheet here is somebody retyping what another sheet already said.'],
  create(L) {
    const w = world({ look: 'dusk', top: '#2a2521', horizon: '#3a3029', sun: '#ffce94', power: 6.5, dir: [-6, 4.6, -3.5], amb: .5, glow: 0, disc: 0, clouds: 0, area: 7, fog: [14, 40], soften: .1,
      shots: [{ start: { from: [1.4, 4.4, 7.4], at: [.4, 0, 0], blur: .5 }, from: [.6, 2.5, 5.2], at: [.6, .1, .3], shift: [.26, -.2], blur: .9 }] }), r = rng(8);
    w.add(mesh(slab(60, .3, 40, .04), mat('#6b4426', { rough: .55, tex: 'wood', scale: .8, bump: 1.5 }), 0, -.15, 0));
    for (let i = -2; i <= 2; i++) w.add(mesh(new THREE.BoxGeometry(.3, 14, .1), mat('#000'), -13 + i * 1.5, 10, -8 + i * 2.6), mesh(new THREE.BoxGeometry(.1, .3, 16), mat('#000'), -13, 10 + i * 2.6, -8));   // a window frame far off stage: only its shadow is in the picture
    const face = decal(1.5, 2.05, (g, W, H) => { g.fillStyle = '#f3ecdd'; g.fillRect(0, 0, W, H); g.strokeStyle = '#8b8f97'; g.lineWidth = 2;
      for (let i = 0; i < 13; i++) for (let j = 0; j < 5; j++) { g.strokeRect(W * (.1 + j * .16), H * (.09 + i * .065), W * .16, H * .065); if (hash2(i, j) > .5) { g.fillStyle = ['#c9553d', '#3d6fa8', '#4f5661'][(i * 3 + j) % 3]; g.fillRect(W * (.12 + j * .16), H * (.115 + i * .065), W * (.05 + .07 * hash2(j, i)), H * .012); } } }, { px: 700, lit: true });
    const S = Array.from({ length: 13 }, () => [(r() - .5) * 4 + .8, (r() - .5) * 2.2, (r() - .5) * 1.2]);
    const sheets = S.map(() => { const f = face.clone(), p = group(mesh(slab(1.5, 2.05, .01, .01, .003), mat('#f1e9d9', { rough: .9 })), f); f.position.z = .007; f.receiveShadow = true; f.renderOrder = 0; p.rotation.x = -Math.PI / 2; return w.add(group(p)); });
    const pencil = w.add(group(mesh(new THREE.CylinderGeometry(.05, .05, 1.7, 6).rotateZ(Math.PI / 2), mat('#e0a82e', { rough: .4 })), mesh(new THREE.ConeGeometry(.05, .22, 6).rotateZ(-Math.PI / 2), mat('#d9b98c'), .96))); pencil.position.set(1.2, .27, 1.5); pencil.rotation.y = .5;
    w.add(dust(120, [8, 3, 6], '#ffdfb0')); L.title(F.hours + ' hours,\n*by hand.*', { y: 130, in: [0, .8, 2.2] });
    return { world: w, update(s) { sheets.forEach((o, i) => { const k = s.k(0, i * .1, .9 + i * .1, ease.out), [x, z, a] = S[i]; o.position.set(x, .012 + i * .016 + (1 - k) * 4, z); o.rotation.y = a + (1 - k) * 1.5; }); } };
  } });
```

### People against the light
```js
scene({ id: 'people', title: 'On the deck', ground: 'dark', enterWith: 'wash', beats: [{ dur: 5 }], post: { tone: 'aces', bloom: .5, rays: .5, vignette: .35, shade: { x: 300, y: 260, rx: 900, ry: 420, k: .55 } },
  notes: ['One look at the phone, and it goes back in the pocket. The lesson starts on time.'],
  create(L) {
    const w = world({ look: 'dusk', top: '#274a68', horizon: '#dfa06c', sun: '#ffbe7a', power: 4, dir: [3.5, 1.5, -8], amb: .5, area: 9, fog: [16, 120],
      shots: [{ start: { from: [-3.6, 1.5, 6.5], at: [0, 1, 0] }, from: [-1.6, 1, 4.6], at: [.1, 1.05, 0], shift: [.36, -.02], blur: .45 }] });
    polish(w, w.add(ground('#5d7480', { tex: 'tile', scale: 1.6, rough: .35, bump: .7 })), { k: .9 });       // wet tiles
    w.add(person({ pose: 'phone', color: '#1f6f86' })).rotation.y = .5;
    [[-.9, -3.6, 'stand', .72], [-.4, -4, 'walk', .68], [-1.5, -4.2, 'stand', .75], [2.6, -5, 'walk', .95]].forEach(([x, z, pose, size], i) => { const p = w.add(person({ pose, size, color: ['#b8452f', '#d09a2f', '#3a6ea5', '#333a44'][i] })); p.position.set(x, 0, z); p.rotation.y = i * 1.3; });
    w.add(...[3.4, 6].flatMap(x => [0, -5, -10, -15].map(z => mesh(slab(.3, 9, .3, .03), mat('#39424b', { tex: 'plaster' }), x, 4.5, z))), mist({ color: '#ffd9b0', n: 16, box: [40, 1.4, 20], at: [0, .7, -14], size: 12, k: .14 }));
    L.title('One look.\n*Then the lesson.*', { y: 130, in: [0, 1, 2.6] });
    return w;
  } });
```

### Physical bars
Heights and labels both come from `FACTS` (here `toolA`, `toolB`, `ours`), so the picture can't disagree with the words.
```js
scene({ id: 'bars', title: 'What it costs', ground: 'light', enterWith: 'wipe', beats: [{ dur: 2.6 }, { dur: 2 }], post: { bloom: .1, vignette: .2 },
  notes: ['Here is what the other two cost each month, side by side.', 'And here is ours. Same job.'],
  create(L) {
    const w = world({ look: 'day', top: '#c9d3d6', horizon: '#efe6d8', sun: '#ffdcae', power: 4.2, dir: [-6, 3.4, 4.5], amb: .55, clouds: 0, glow: 0, area: 10, fog: [16, 60], soften: .1, shots: [{ start: { from: [-3, 1.6, 13], at: [0, 1.7, 0] }, from: [0, 1.9, 12.5], at: [0, 1.9, 0], shift: [.36, -.2] }] });
    polish(w, w.add(ground('#d8cdbb', { tex: 'stone', scale: .5, rough: .5 })), { k: .35 });
    w.add(mesh(new THREE.PlaneGeometry(160, 60), mat('#f3ebdf', { tex: 'plaster', scale: .6 }), 0, 28, -3.4), ...[0, 1, 2, 3, 4].map(i => mesh(new THREE.BoxGeometry(.35, 30, .1), mat('#000'), -25.6 + i * 2.6, 10, 14 + i * 1.8)));      // wall, and a window frame off stage
    const P = [F.toolA, F.toolB, F.ours], H = P.map(p => p / Math.max(...P) * 3.6), X = i => (i - 1) * 2.3;
    const bars = H.map((h, i) => w.add(mesh(slab(1.4, h + 1, 1.4, .06, .04), i === 2 ? mat('#1f7a8c', { rough: .35 }) : mat('#a39a8c', { tex: 'stone', scale: .9, rough: .8 }), X(i))));         // 1 taller than it looks: the rest waits under the floor
    ['Tool A', 'Tool B', 'Ours'].forEach((n, i) => L.label(n + '\n*' + usd(P[i]) + '*', { on: [w, X(i), H[i], .7], dy: -66, align: 'center', in: i === 2 ? [1, .8, 1.4] : [0, 1.4 + i * .3, 2 + i * .3] }));
    L.title('The *short* one\nis ours.', { y: 130, in: [1, .5, 1.6] }); L.source('List price for one month, from their own websites', { y: 930, in: [0, 2, 2.6] });
    return { world: w, update(s) { bars.forEach((b, i) => { const k = i === 2 ? s.k(1, 0, 1.2, ease.back) : s.k(0, .2 + i * .3, 1.5 + i * .3, ease.out); b.position.y = H[i] * k - (H[i] + 1) / 2 - .01; }); } };
  } });
```

### Real borders on a table
`atlas` loads real outlines, so nobody has to draw a country from memory. Light only the places you can name.
```js
scene({ id: 'map', title: 'Two states first', ground: 'dark', enterWith: 'push-in', beats: [{ dur: 4 }], post: { tone: 'aces', exposure: 1.2, bloom: .3, vignette: .35 },
  notes: ['We are not starting everywhere. We start in these two, because that is where we know people by name.'],
  create(L) {
    const w = world({ look: 'dusk', top: '#1c1a1a', horizon: '#2a2320', sun: '#ffd3a0', power: 5, dir: [-7, 4, 1], amb: .65, glow: 0, disc: 0, clouds: 0, area: 12, fog: [18, 60], soften: .12, shots: [{ start: { from: [0, 14, 11], at: [0, 0, 0] }, from: [-.8, 8.6, 12.2], at: [0, 0, 0], shift: [.17, -.14], blur: .6 }] });
    w.add(ground('#5a3a24', { tex: 'wood', scale: .5, rough: .6 })); L.title('Two states\n*first.*', { y: 130, in: [0, .8, 2.2] });
    const ours = new Set(['Oregon', 'Washington']), up = [], S = 16, D = Math.PI / 180, sin = a => Math.sin(a * D);        // Albers: the shape of the US people know
    const n = (sin(29.5) + sin(45.5)) / 2, c = Math.cos(29.5 * D) ** 2 + 2 * n * sin(29.5), rho = a => Math.sqrt(c - 2 * n * sin(a)) / n;
    const at = ([lon, lat]) => { const t = n * (lon + 96) * D; return new THREE.Vector2(rho(lat) * Math.sin(t) * S, (rho(38) - rho(lat) * Math.cos(t)) * S); };
    return { world: w, async init() {
      for (const q of await atlas('us-atlas@3.0.1/states-10m.json', 'states')) { if (q.name === 'Alaska' || q.name === 'Hawaii' || +q.id > 56) continue;
        const mine = ours.has(q.name), rings = q.polys.map(p => p[0].map(at)), body = new THREE.ExtrudeGeometry(rings.map(p => new THREE.Shape(p)), { depth: mine ? .3 : .12, bevelEnabled: false }).rotateX(-Math.PI / 2);
        const lines = rings.map(p => { const l = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(p), new THREE.LineBasicMaterial({ color: mine ? '#fff1d6' : '#7d7364' })); l.rotation.x = -Math.PI / 2; l.position.y = mine ? .304 : .124; return l; });
        const m = w.add(group(mesh(body, mat(mine ? '#e8a13c' : '#d9cfbd', { rough: .85, tex: 'paper', scale: .3 })), ...lines)); if (mine) up.push(m); } },
      update(s) { up.forEach((m, i) => { m.position.y = .35 * s.k(0, 1 + i * .3, 2.4 + i * .3, ease.back); }); } };
  } });
```

### A swarm that becomes a word
`sampleDrawing` spreads points over whatever you paint: `g.fillText`, or `g.drawImage(pic('logo.svg'), ...)` for a logo.
```js
scene({ id: 'swarm', title: 'It comes together', ground: 'dark', enterWith: 'daybreak', post: { tone: 'aces', bloom: .6, vignette: .3 }, beats: [{ dur: 2 }, { dur: 4 }],
  notes: [num(F.people) + ' people, each doing this alone. From up here it looks like noise.', 'And this is what it looks like when they do it together.'],
  create(L) {
    const w = world({ look: 'night', horizon: '#2a4560', clouds: .5, fog: [16, 120], shots: [{ from: [0, 1.6, 14], at: [0, 1.6, 0] }, { from: [0, 1, 12], at: [0, 1.15, 0], shift: [0, -.05] }] }), r = rng(3);
    const to = sampleDrawing((g, W, H) => { g.font = '700 ' + H * .8 + 'px Geist'; g.fillText('open', W / 2, H / 2); }, F.people, 9, 2.4);
    const p = w.add(points(F.people, (q, i) => { q.x = (r() - .5) * 26; q.y = .1 + r() * 9; q.z = (r() - .5) * 14; q.size = .05 + r() * .05; q.color = r() < .15 ? '#ffc94d' : '#8fd8ff'; q.to = [to[i][0], to[i][1] + 1.9, 0]; }, { power: 1.2 })); p.wobble = .12;
    w.add(water(w, { color: '#06121d', ripple: .6 }), mist({ color: '#5f86a8', at: [0, .5, -16], box: [60, 1, 14], size: 14, k: .22 }));       // it stands somewhere, and the water doubles it
    L.label('one dot, one person', { x: 960, y: 900, align: 'center', in: [0, .6, 1.4], out: [1, 0, .4] });
    L.title('Together it *reads.*', { x: 960, y: 120, align: 'center', in: [1, 2.6, 3.8] });
    return { world: w, update(s) { p.k = s.k(1, 0, 3.4, ease.lin); } };
  } });
```

### A city and a change of mood
`w.mood()` moves sky, fog, sun and fill together. A change of light is the cheapest strong beat there is.
```js
scene({ id: 'city', title: 'Night, then Monday', ground: 'dark', enterWith: 'line', post: { tone: 'aces', bloom: .4, shade: { x: 300, y: 260, rx: 950, ry: 460, k: .55 } }, beats: [{ dur: 4 }, { dur: 4 }],
  notes: ['Every lit window is somebody doing this work after dinner.', 'On Monday it is done before they arrive. (Let the light come all the way up.)'],
  create(L) {
    const w = world({ look: 'night', area: 34, fog: [30, 95], shots: [{ start: { from: [-8, 22, 46], at: [0, 1, 0] }, from: [0, 19, 40], at: [0, 0, 0], shift: [.42, -.42] }, { from: [5, 17, 36], at: [0, 0, 0], shift: [.42, -.42] }] }), r = rng(8), r2 = rng(21);
    const [c, g] = sheet(256, 512); g.fillRect(0, 0, 256, 512); for (let y = 0; y < 20; y++) for (let x = 0; x < 7; x++) if (r() < .36) { g.fillStyle = r() < .8 ? '#ffc37a' : '#cfe4ff'; g.globalAlpha = .4 + r() * .6; g.fillRect(x * 36 + 9, y * 25 + 8, 20, 12); }
    const [c2, q] = sheet(256, 512); q.fillStyle = '#b9b3aa'; q.fillRect(0, 0, 256, 512); q.fillStyle = '#3d4a58'; for (let y = 0; y < 20; y++) for (let x = 0; x < 7; x++) q.fillRect(x * 36 + 8, y * 25 + 7, 22, 14);       // the same windows by day
    const wall = mat('#ffffff', { rough: .55, map: textureOf(c2), emissive: '#ffffff', emissiveMap: textureOf(c), emissiveIntensity: 1.5 });
    w.add(ground('#2b3340', { rough: .8 }), instances(new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0), wall, 900, (o, i) => { const x = (i % 30 - 15) * 2.6 + r2() * .6, z = (Math.floor(i / 30) - 20) * 2.6 + r2() * .6, d = Math.hypot(x, z + 6); o.position.set(x, 0, z); o.scale.set(1.5 + r2() * .6, (1 + r2() * 2) * (1 + 5 * Math.exp(-d * d / 160)), 1.5 + r2() * .6); }));
    const t = L.column({ x: 120, y: 140, w: 900 }), a = t.title('Tonight:\n*one more hour.*', { in: [0, 1, 2.2] }); t.title('Monday:\n*already done.*', { replace: a, in: [1, 1.4, 2.6] });
    return { world: w, update(s) { const k = s.k(1, 0, 3.6); w.mood({ top: '#4d7fb5', horizon: '#e6b48c', sun: '#ffd2a0', power: 4.4, amb: .55, glow: .6 }, k); wall.emissiveIntensity = mix(1.5, .04, k); } };
  } });
```

### A field and a line to drag
Twenty thousand blades in one draw call; the wind is in the vertex shader. `pointer` returns true to stop the click from
advancing. The dragged value goes back to its script on `enter`.
```js
scene({ id: 'field', title: 'Drag the line', ground: 'light', enterWith: 'wash', post: { bloom: .1 }, beats: [{ dur: 3 }, { dur: 3 }],
  notes: ['This is the field as it was last year.', 'And this is the part that was watered. (If someone asks about the edge, drag the line left or right.)'],
  create(L) {
    const w = world({ look: 'day', top: '#8db4cf', horizon: '#f6e8cf', sun: '#ffdca0', dir: [-5, 2.2, -6], power: 4.4, glow: .9, area: 20, fog: [14, 90], shots: [{ from: [0, 1.7, 11], at: [0, 1.7, 0], shift: [0, -.2] }, { from: [0, 2.6, 12], at: [0, 1.5, 0], shift: [0, -.2] }] });
    const hill = (x, z) => fbm2(x * .06 + 9, z * .06 + 4) * 3 - 1.6, r = rng(4), uW = { value: 0 }, m = mat('#ffffff', { rough: .9, side: THREE.DoubleSide }), c = new THREE.Color(), dry = new THREE.Color('#c8a94a'), wet = new THREE.Color('#5f8a3a');
    m.onBeforeCompile = sh => { sh.uniforms.uW = uW;
      sh.vertexShader = 'uniform float uW; varying float vH;\n' + sh.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position; vH = position.y; vec4 root = instanceMatrix*vec4(0., 0., 0., 1.); float gust = sin(root.x*.5 + uW*1.7) + .6*sin(root.z*.8 - uW*1.1 + root.x*.2); transformed.x += (.1*gust + .12)*position.y*position.y;');
      sh.fragmentShader = 'varying float vH;\n' + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb *= mix(.35, 1.25, clamp(vH, 0., 1.));'); };
    const blade = new THREE.PlaneGeometry(.06, 1, 1, 3).translate(0, .5, 0), p = blade.attributes.position; for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) * (1 - p.getY(i) * .85));
    const Q = Array.from({ length: 20000 }, () => { const z = 9 - r() ** 1.6 * 34; return [(r() - .5) * (18 + (9 - z) * 1.3), z, .55 + r() * .75, r() * 6.3, .8 + r() * .4]; });
    const grass = instances(blade, m, Q.length, (o, i) => { const q = Q[i]; o.position.set(q[0], hill(q[0], q[1]), q[1]); o.rotation.y = q[3]; o.scale.set(1, q[2], 1); return dry; }); grass.castShadow = false;
    w.add(ground('#5d6b2f', { height: hill, span: 120 }), grass);
    let edge = 12, held = false, own = null, painted = null; const px = () => w.proj(edge, 1, 0).x;
    L.title(Math.round(F.watered * 100) + '% of it\ngot *water.*', { x: 960, y: 120, align: 'center', in: [1, .8, 2] });
    return { world: w, enter() { own = null; },
      pointer(type, x) { if (type === 'down' && Math.abs(x - px()) < 90) { held = true; own = edge; return true; } if (type === 'up') held = false; if (held) own = clamp((x - 960) / 95, -8, 8); },
      update(s) { uW.value = s.t; if (s.beat < 1) own = null; edge = own ?? mix(12, 9.5 - 19 * F.watered, s.k(1, 0, 2.6)); if (edge !== painted) { painted = edge; Q.forEach((q, i) => grass.setColorAt(i, c.copy(q[0] < edge ? dry : wet).multiplyScalar(q[4]))); grass.instanceColor.needsUpdate = true; } } };
  } });
```

### A real photo
A photo the brand already owns beats an invented place. Push in by a few percent and calm the side with the words.
```js
scene({ id: 'photo', title: 'The real place', ground: 'dark', enterWith: 'fade', post: { bloom: 0, shade: { x: 200, y: 700, rx: 1100, ry: 620, k: .8 } }, beats: [{ dur: 6 }],
  notes: ['This is the actual room, on the actual day. Nobody was posing.'],
  create(L) {
    const w = world({ look: 'studio', fog: false, fov: 30, drift: .4, shots: [{ start: { from: [0, 0, 20.4], at: [0, 0, 0] }, from: [.3, 0, 19], at: [.3, 0, 0] }] });
    w.add(photo('screen.png', 21.4, 12.1));
    L.column({ x: 120, y: 940, from: 'bottom', w: 800 }).title('This is\n*Tuesday.*', { in: [0, .8, 2] });
    return w;
  } });
```

### You are here
`card(id)` is a small picture of another slide, finished. Needs `recap: true`.
```js
scene({ id: 'recap', title: 'You are here', recap: true, ground: 'dark', enterWith: 'portal-in', beats: [{ dur: 5 }], post: { tone: 'aces', bloom: .2, vignette: .3 },
  notes: ['We started far back there. You are here now, and the next step is yours.'],
  create(L) {
    const w = world({ look: 'dusk', top: '#141c30', horizon: '#5d4a4a', clouds: 0, disc: 0, fog: [8, 46], shots: [{ start: { from: [0, 2.2, -16], at: [0, 1.4, -34] }, from: [0, 5, 14.5], at: [0, .2, -9], shift: [0, -.02], blur: .3, focus: [0, 1, 4] }] }), ids = SCENES.slice(0, -1).map(d => d.id);
    polish(w, w.add(ground('#1d2230', { tex: 'stone', scale: .4, rough: .5 })), { k: .8 });
    ids.forEach((id, i) => { const k = ids.length - 1 - i, side = i % 2 ? 1 : -1, c = card(id, 3.2); c.position.set(side * (2.1 + k * 1.1), 1.15, 3.6 - k * 4.2); c.rotation.y = -side * .3; w.add(c); });
    L.title('You are *here.*', { x: 960, y: 120, align: 'center', in: [0, 2.8, 4.2] });
    return { world: w, anchor: () => ({ x: 1330, y: 640, w: 440, h: 248 }) };
  } });
```

## Pitfalls

| what you see | why | what to do |
|---|---|---|
| it looks like a diagram | even light, plain ground, camera from above | go through "From clean to cinematic" again |
| a hard dark band where the floor meets the sky | floor colour never reaches the sky colour | use `world` + `ground`/`water` (fog is the horizon colour); bring `fog: [near, far]` closer |
| glowing squares or speckles | NaN from `pow()` of a slightly negative number, or 0/0 | `pow(max(x, 0.), n)`; never `normalize` a vector that can be zero |
| text on an object is rotated, mirrored or stretched | it was mapped on a cylinder or box face | `decal()` on a plane just in front, or `L.label` with `on` |
| a texture is stretched into streaks | the mesh was scaled | build the geometry at its real size and move it instead |
| far water or stripes shimmer | detail smaller than a pixel | fade detail with distance; `water()` and `tex` already do |
| square stars, glow cut off at an edge | default point sprites, or a gradient that does not reach zero | `points()`, `glow()` |
| a thing sits on the headline after the camera moves | only the first beat was composed | set `shift` per shot; look at every beat on the sheet |
| things look like floating toys | no contact shadow, razor-sharp edges, no surface | `contact()`, `slab()` instead of a bare box, `tex` |
| everything is brown and moody although the brand is bright | the default look, not a decision | take `top`, `horizon` and `sun` from the brand |
| people look like dolls | too close, or lit from the front | middle distance, light from behind or from one side, `blur` on what is near |
| a map, photo or screen in the scene looks pale | the sunbeam falls on it | let the light land beside it or on its frame, and keep the picture the most colourful thing in the room |
| the subject is soft | the lens is focused on `at`, and the subject is somewhere else | `focus: [x, y, z]` in the shot |
| stepping back shows a half-finished slide | the animation keeps its own clock | drive everything from `s.k`, `s.at`, `s.t` |
| stutter when a slide arrives | textures or geometry built in `update` | build in `create`; change only positions, colours and uniforms later |
