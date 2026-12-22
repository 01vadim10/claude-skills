/* transitions.js: full-window shaders from tA (leaving) to tB (arriving) as p runs 0 to 1.
   Add your own from shared.js:  transition('name', { dur: 1.4, frag: 'void main(){ ... }' }) */
const T = {};
const transition = (name, t) => { T[name] = t; };
const TGLSL = `uniform sampler2D tA, tB; uniform float p, uAsp, uT; uniform vec4 uRect; uniform vec3 uInk; varying vec2 vUv;
float h(vec2 q){ return fract(sin(dot(q, vec2(127.1, 311.7)))*43758.5453); }
float n(vec2 q){ vec2 i = floor(q), f = fract(q); f = f*f*(3.-2.*f); return mix(mix(h(i), h(i+vec2(1.,0.)), f.x), mix(h(i+vec2(0.,1.)), h(i+vec2(1.,1.)), f.x), f.y); }
float E(float a, float b, float x){ return smoothstep(a, b, x); }
`;
function transitionPass(name) {
  const t = T[name];
  return t.pass ??= pass(TGLSL + t.frag, { tA: null, tB: null, p: 0, uAsp: 1.78, uRect: new THREE.Vector4(.5, .5, .25, .25), uInk: new THREE.Color(THEME.wipe ?? THEME.ui.accent).convertLinearToSRGB() });
}

/* Plain ones: suit any brand. */
transition('fade', { dur: 1.1, frag: 'void main(){ gl_FragColor = mix(texture2D(tA, vUv), texture2D(tB, vUv), E(0., 1., p)); }' });
transition('cut', { dur: .02, frag: 'void main(){ gl_FragColor = texture2D(tB, vUv); }' });
transition('whip', { dur: .9, frag: `void main(){ float k = E(0., 1., p), v = sin(3.14159*p); v *= v; vec3 c = vec3(0.);
  for(int i=0;i<24;i++){ float x = vUv.x + k*1.0 + (float(i)/24. - .5)*v*.35; c += x < 1. ? texture2D(tA, vec2(clamp(x, 0., 1.), vUv.y)).rgb : texture2D(tB, vec2(clamp(x - 1., 0., 1.), vUv.y)).rgb; }
  gl_FragColor = vec4(c/24., 1.); }` });
/* A band in the brand colour (THEME.wipe) sweeps over the slide and leaves the next one behind it. */
transition('wipe', { dur: 1.3, frag: `void main(){ float x = vUv.x + (vUv.y - .5)*.22, a = mix(-.35, 1.75, E(0., .82, p)), b = mix(-.35, 1.75, E(.18, 1., p));
  vec3 c = x < b ? texture2D(tB, vUv).rgb : x < a ? uInk : texture2D(tA, vUv).rgb; if(x > a) c *= 1. - .35*exp(-(x - a)*18.)*step(.01, p); gl_FragColor = vec4(c, 1.); }` });
transition('push-in', { dur: 1.6, frag: `void main(){ float k = E(0., 1., p); vec2 q = vUv - .5; vec3 a = vec3(0.), b = vec3(0.);
  for(int i=0;i<16;i++){ float j = float(i)/16.*.10*sin(3.14159*p); a += texture2D(tA, .5 + q/(1. + 1.4*k*k + j)).rgb; b += texture2D(tB, .5 + q*(1. - j)/(1. - .22*(1. - k))*(1. - .22*(1. - k))).rgb; }
  gl_FragColor = vec4(mix(a, b, E(.35, .8, p))/16., 1.); }` });

/* Portals: the scene's anchor(s) returns {x, y, w, h} in stage px, for example the screen of a laptop.
   portal-in: the old slide shrinks into a place in the new scene. portal-out: the new slide grows out of a place in the old one. */
const PORTAL = (inner, outer, dir) => `void main(){ float k = E(0., 1., ` + dir + `); vec4 r = mix(vec4(.5, .5, 1., 1.), uRect, k); vec2 q = (vUv - r.xy)/r.zw + .5;
  vec2 z = uRect.xy + (vUv - uRect.xy)*mix(clamp(uRect.zw, .35, 1.), vec2(1.), k); vec3 c = texture2D(` + outer + `, z).rgb;
  vec2 d = max(abs(vUv - r.xy) - r.zw*.5, 0.)*vec2(uAsp, 1.); c *= 1. - .5*exp(-length(d)*22.)*(1. - k*.7);
  if(all(lessThan(abs(q - .5), vec2(.5)))) c = mix(texture2D(` + inner + `, q).rgb, c, E(.9, 1., k)); gl_FragColor = vec4(c, 1.); }`;
transition('portal-in', { dur: 1.9, rect: 'to', frag: PORTAL('tA', 'tB', 'p') });
transition('portal-out', { dur: 1.9, rect: 'from', frag: PORTAL('tB', 'tA', '1. - p') });

/* Characterful ones: paper, water, machines, print, film. Use them when they mean something in this talk. */
transition('tear', { dur: 2.2, frag: `float ln(float y){ return .5 + .035*sin(y*7. + 1.) + .05*(n(vec2(y*6., 3.)) - .5) + .012*(n(vec2(y*60., 9.)) - .5); }
void main(){ float rip = E(0., .42, p), open = E(.3, 1., p); open *= open; vec3 c = texture2D(tB, vUv).rgb; float hit = 0., sh = 1.;
  for(int i=0;i<2;i++){ float s = i == 0 ? -1. : 1.; float tp = clamp((rip*1.25 - (1. - vUv.y))*3., 0., 1.); float o = tp*.012 + open*.85; float an = s*open*.35;
    vec2 q = vUv - vec2(.5 + s*o, .5); q.x *= uAsp; q = mat2(cos(an), -sin(an), sin(an), cos(an))*q; q.x /= uAsp; q += .5;
    float e = (q.x - ln(q.y))*s; float ins = step(0., q.x)*step(q.x, 1.)*step(0., q.y)*step(q.y, 1.);
    if(ins > .5 && e > 0.){ float core = (.006 + .008*n(q*vec2(80., 140.)))*step(.001, tp); vec3 a = texture2D(tA, q).rgb; a = mix(a, vec3(.95, .94, .91) - .12*n(q*400.), step(e, core)); a *= 1. - .25*open*exp(-e*12.); c = a; hit = 1.; }
    else if(q.y > 0. && q.y < 1.) sh *= 1. - .45*exp(min(e, 0.)*28.)*step(e, 0.)*(1. - open); }
  if(hit < .5) c *= sh; gl_FragColor = vec4(c, 1.); }` });
transition('flaps', { dur: 2.2, frag: `void main(){ vec2 N = vec2(26., floor(26./uAsp + .5)); vec2 id = floor(vUv*N), f = fract(vUv*N); float dl = (id.x/N.x + 1. - id.y/N.y)*.36 + h(id)*.08; float t = clamp((p - dl)/.2, 0., 1.); float k = abs(cos(t*3.14159));
  float y = (f.y - .5)/max(k, .001) + .5; vec2 u = (id + vec2(f.x, y))/N; vec3 c = vec3(.025); if(y >= 0. && y <= 1.){ c = t < .5 ? texture2D(tA, u).rgb : texture2D(tB, u).rgb; c *= mix(.45, 1., k); }
  if(t > 0. && t < 1.){ c *= 1. - .6*step(abs(f.y - .5), .02); c *= 1. - .5*step(.97, max(abs(f.x - .5), abs(f.y - .5))*2.); } gl_FragColor = vec4(c, 1.); }` });
transition('wash', { dur: 2.8, frag: `float fb(vec2 q){ float s = 0., a = .5; for(int i=0;i<5;i++){ s += a*n(q); q = mat2(1.6, 1.2, -1.2, 1.6)*q + 3.7; a *= .5; } return s; }
/* the net that foam leaves on water: thin walls between bubbles */
float net(vec2 q){ vec2 i = floor(q), f = fract(q); float a = 9., b = 9.; for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 o = vec2(x, y), r = o + .5 + .42*sin(uT*.8 + 6.28*vec2(h(i + o), h(i + o + 17.3))) - f; float d = dot(r, r); if(d < a){ b = a; a = d; } else b = min(b, d); } return 1. - E(0., .17, sqrt(b) - sqrt(a)); }
void main(){ vec2 q = vUv*vec2(uAsp, 1.); float lip = E(0., .74, p)*(uAsp + .9) - .35 - (fb(vec2(q.y*2.2, uT*.35)) - .5)*.55 - .035*fb(vec2(q.y*13., uT)), d = lip - q.x, in_ = step(0., d), film = in_*(1. - E(.7, 1., p));
  vec2 flow = vec2(fb(q*3. - vec2(uT*.9, 0.)), fb(q*3. + vec2(4., uT*.5))) - .5; vec3 a = texture2D(tA, clamp(vUv + flow*.05*E(-.12, 0., d), 0., 1.)).rgb*(1. - .4*exp(min(d, 0.)*30.)*step(.01, p)), b = texture2D(tB, clamp(vUv + flow*.07*film, 0., 1.)).rgb;
  b = mix(b, vec3(.07, .27, .33) + .3*flow.x, .7*film*exp(-max(d, 0.)*1.5)); float body = fb(q*6. + flow*2. - vec2(uT*1.2, 0.)), far = exp(-max(d, 0.)*2.2);
  float foam = in_*(exp(-d*20.)*(.7 + .7*body) + (net(q*8. + flow*3.)*.7 + net(q*19. + flow*5.)*.6)*E(.34, .66, body + .3*far)*far)*(1. - E(.75, 1., p));
  gl_FragColor = vec4(mix(mix(a, b, in_), vec3(.95, .985, 1.), clamp(foam, 0., 1.)), 1.); }` });
transition('slam', { dur: 1.3, frag: `void main(){ float c = E(0., .22, p); c *= c; float af = max(p - .22, 0.); float sk = exp(-af*9.)*step(.22, p); vec2 sh = vec2(sin(af*90.), cos(af*77.))*.012*sk; vec2 q = vUv - .5 + sh; float r = length(q*vec2(uAsp, 1.)); float g = (r - af*2.4)*9.; float rg = exp(-g*g)*exp(-af*4.)*step(.22, p);
  vec2 qb = q/mix(1.7, 1., c)*(1. - rg*.05); vec3 a = texture2D(tA, vUv).rgb*(1. - .5*c), b = texture2D(tB, clamp(qb + .5, 0., 1.)).rgb; float ink = E(.2, .75, p + n(vUv*vec2(40., 24.))*.35 - .12); b = mix(b*.55 + .1, b, step(.22, p)*ink); gl_FragColor = vec4(mix(a, b, p < .22 ? c*.85 : 1.) + rg*.14, 1.); }` });
transition('line', { dur: 1.2, frag: `void main(){ float a = 1. - E(0., .42, p), b = E(.52, 1., p); float k = p < .48 ? a : b; k = max(k*k, .0025); float y = (vUv.y - .5)/k + .5; vec3 c = vec3(0.); if(y >= 0. && y <= 1.) c = p < .48 ? texture2D(tA, vec2(vUv.x, y)).rgb : texture2D(tB, vec2(vUv.x, y)).rgb;
  float g = (1. - k)*exp(-abs(vUv.y - .5)*mix(420., 60., k)); float m = E(.25, .45, p)*(1. - E(.6, .95, p)); c += vec3(1., .93, .8)*g*m*1.5*E(0., .12, vUv.x)*E(0., .12, 1. - vUv.x); gl_FragColor = vec4(c, 1.); }` });
transition('daybreak', { dur: 2.6, frag: `vec3 src(vec2 u){ return mix(texture2D(tA, u).rgb, texture2D(tB, u).rgb, E(.38, .62, p)); }
void main(){ float m = 1. - abs(p*2. - 1.); float bl = E(0., .5, m)*.03; vec3 c = vec3(0.); for(int i=0;i<14;i++){ float a = float(i)*2.4, r = sqrt(float(i)/14.)*bl; c += src(clamp(vUv + vec2(cos(a), sin(a)*uAsp)*r, 0., 1.)); } c /= 14.;
  vec3 d = vec3(0.); for(int L=0;L<2;L++){ float s = (L == 0 ? 9. : 15.); vec2 g = vUv*vec2(uAsp, 1.)*s + float(L)*3.7; vec2 id = floor(g); for(int j=0;j<9;j++){ vec2 o = vec2(mod(float(j), 3.), floor(float(j)/3.)) - 1.; vec2 ce = id + o + .5 + (vec2(h(id + o), h(id + o + 9.)) - .5)*.8; float rd = (.25 + .45*h(id + o + 4.))*E(0., .6, m)*(p > .5 ? m : 1.);
    float q = length(g - ce); vec3 k = src(clamp((ce - float(L)*3.7)/s/vec2(uAsp, 1.), 0., 1.)); d += k*k*1.1*(1. - E(rd*.9, rd + .01, q))*(.45 + .55*E(rd*.6, rd, q))*step(.01, rd); } }
  gl_FragColor = vec4(c*(1. - .45*E(0., .4, m)) + d*E(0., .4, m)*.4, 1.); }` });
