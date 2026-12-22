/* An example scene to replace. A place with its own light, a camera that moves on each click, words in a column,
   and a label pinned to a thing in the world. */
scene({
  id: 'pier', title: 'Example scene: a world', ground: 'dark', kick: 'Example',
  post: { tone: 'aces', bloom: .45, rays: .35, vignette: .25, shade: { x: 300, y: 300, rx: 1000, ry: 560, k: .55 } },
  beats: [{ dur: 4 }, { dur: 3.5 }],
  notes: [
    'Say what the room is looking at, in one or two plain sentences. (Let the camera arrive first.)',
    'Then say what changed. ' + F.lit + ' of the ' + F.lamps + ' lamps are now lit, and that is the whole point of the slide.',
  ],
  create(L) {
    // One shot per beat. shift pushes the subject right of centre and leaves the left side for words; blur softens what the lens is not focused on.
    const w = world({ look: 'dusk', dir: [-5, 1.6, -9], area: 26, fog: [20, 160], shots: [
      { start: { from: [-9, 6, 19], at: [2, 1, -8] }, from: [-6, 2.3, 13.5], at: [1.5, 1.6, -8], shift: [.3, -.1], blur: .3, focus: [0, 1, 3] },
      { from: [-3.6, 1.75, 9.6], at: [.9, 1.9, -8], shift: [.34, -.1], blur: .5, focus: [1.2, 3, 0] },
    ] });
    w.add(water(w, { color: '#0d2733', ripple: .8 }), mist({ color: '#f0c9a0', n: 18, box: [90, 1.5, 30], at: [0, .9, -30], size: 22, k: .16 }));

    const wood = mat('#5a4434', { tex: 'wood', scale: 1.4, rough: .8 }), iron = mat('#1a1e24', { rough: .4, metal: .8 }), z = i => 6 - i * 3, x = i => i % 2 ? 1.2 : -1.2;
    w.add(instances(slab(2.8, .5, .12, .02), wood, 90, (o, i) => { o.position.set(0, .5, 8 - i * .56); o.rotation.x = Math.PI / 2; }));
    w.add(instances(new THREE.CylinderGeometry(.1, .1, 2.2, 14), wood, 48, (o, i) => { o.position.set(i % 2 ? 1.25 : -1.25, -.5, 7 - (i >> 1) * 2); }));
    w.add(instances(new THREE.CylinderGeometry(.035, .06, 2.5, 12), iron, F.lamps, (o, i) => { o.position.set(x(i), 1.75, z(i >> 1)); }));
    w.add(instances(new THREE.SphereGeometry(.09, 20, 14), mat('#2b2f36', { rough: .15, metal: .3 }), F.lamps, (o, i) => { o.position.set(x(i), 3.06, z(i >> 1)); }));
    const bulbs = instances(new THREE.SphereGeometry(.1, 20, 14), new THREE.MeshBasicMaterial(), F.lamps, () => {});
    const halos = Array.from({ length: F.lamps }, () => glow('#ffb765', 1, 1.3));
    w.add(bulbs, ...halos);

    const t = L.column({ x: 120, y: 150, w: 860 });
    t.title('Every lamp\nis a *question.*', { in: [0, .8, 2.4] });
    t.body('Half of them have an answer.', { in: [1, .4, 1.4] });
    L.label('the first one we answered', { on: [w, 1.2, 3.1, 0], dx: 40, dy: -150, leader: true, in: [1, 1.8, 2.6] });

    // Everything on stage is a function of s, so stepping back shows the finished slide.
    return { world: w, update(s) {
      const lit = s.k(1, 0, 2.6, ease.lin) * F.lit;
      bulbs.each((o, i) => {
        const on = clamp(lit - (i >> 1)) * (i % 2);
        o.position.set(x(i), 3.06, z(i >> 1)); o.scale.setScalar(Math.max(.001, on));
        halos[i].position.copy(o.position); halos[i].visible = on > .01; halos[i].scale.setScalar(2.6 * on * (1 + .05 * Math.sin(s.t * 3 + i * 2)));
        return new THREE.Color('#ffcf94').multiplyScalar(3);
      });
    } };
  },
});
