/* An example scene to replace. A bright one: morning light across a wall, one big number from FACTS, and the same number as
   things people can count. */
scene({
  id: 'half', title: 'Example scene: a number', enterWith: 'wipe', ground: 'light',
  post: { bloom: .1, vignette: .15 },
  beats: [{ dur: 2 }, { dur: 2.4 }],
  notes: [
    'Give the number, then stop talking for a second. (Look at the room, not at the screen.)',
    'Say where the number comes from, and what it does not tell us.',
  ],
  create(L) {
    const w = world({ look: 'day', top: '#cfd8da', horizon: '#f1e8da', sun: '#ffe0b4', power: 4.4, dir: [-6, 1.7, 3.2], amb: .6, clouds: 0, glow: 0, area: 9, fog: [20, 80], soften: .12,
      shots: [{ start: { from: [-1.5, 1.2, 10], at: [0, 1.9, 0] }, from: [0, 1.5, 9.4], at: [0, 1.9, 0], shift: [.49, 0] }, { from: [-1, 1.7, 8.6], at: [0, 1.9, 0], shift: [.49, 0], blur: .35, focus: [0, 1.9, .2] }] });
    w.add(ground('#cbbfae', { tex: 'wood', scale: .7, rough: .6, y: -.6 }), mesh(new THREE.PlaneGeometry(160, 60), mat('#f3ece0', { tex: 'plaster', scale: .7 }), 0, 20, 0));
    for (let i = 0; i < 4; i++) w.add(mesh(new THREE.BoxGeometry(.5, 26, .1), mat('#000'), -20 + i * 3.4, 8, 9 + i * 1.6));        // a window frame off stage: only its shadow is in the picture

    // The pegs are the number: F.lamps of them on the wall, and F.lit change colour on the click.
    const at = i => [(i % 6 - 2.5) * .66, 3.05 - Math.floor(i / 6) * .76], peg = new THREE.CylinderGeometry(.17, .2, .5, 40).rotateX(Math.PI / 2), wood = new THREE.Color('#c79d6b'), ink = new THREE.Color(C.brand);
    const pegs = w.add(instances(peg, mat('#ffffff', { rough: .45 }), F.lamps, () => {}));

    const t = L.column({ x: 120, y: 500, from: 'middle', w: 900 });
    t.number('*' + F.lit + '* of ' + F.lamps, { in: [0, .2, 1.4] });
    const a = t.body('lamps are lit.', { in: [0, .9, 1.7] });
    t.body('lamps are lit. The rest are still questions.', { replace: a, in: [1, .1, .9] });
    t.source('Made up for this example', { in: [1, .6, 1.4] });
    return { world: w, update(s) {
      pegs.each((o, i) => { const k = i < F.lit ? s.k(1, i * .09, .7 + i * .09, ease.back) : 0; o.position.set(...at(i), .2 + .22 * k); return wood.clone().lerp(ink, clamp(k)); });
    } };
  },
});
