// Gra - weather outside: clouds, sun, rain with drops on the panes, rainbow and birds
// v3.3 (2026-12-29)
// Author: Marcin Lechowicz
import * as THREE from 'three';
import { HULL, SUN, WINDOWS } from './plan.js?v=3.3';
const rnd = (a, b) => a + Math.random() * (b - a), col = c => new THREE.Color(c), D = v => new THREE.Vector3(...v).normalize();
// cover of clouds, how grey, daylight, direct sun, rain, rainbow
const KIND = { sun: [.3, 0, 1, 1, 0, 0], clouds: [.72, .35, .74, .5, 0, 0], rain: [1.15, 1, .42, 0, 1, 0], rainbow: [.62, .5, .86, .85, 0, 1] };
export const NAMES = { '': 'losowa', sun: 'słońce', clouds: 'chmury', rain: 'deszcz', rainbow: 'tęcza' };
const NOISE = `
float h2(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h2(i), h2(i+vec2(1,0)), f.x), mix(h2(i+vec2(0,1)), h2(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ float s = 0., a = .5; for (int i = 0; i < 5; i++) { s += a * vn(p); p = mat2(1.6,1.2,-1.2,1.6) * p; a *= .5; } return s; }`;
const SKY = `
uniform float uT, uCover, uGrey, uEve, uBow; uniform vec3 uSun, uMoon, uC; ${NOISE}
vec3 lin(float r, float g, float b){ return pow(vec3(r,g,b) / 255., vec3(2.2)); }
vec3 sky(vec3 d){
  float h = clamp(d.y, 0., 1.), k = pow(1. - h, 3.);
  vec3 day = mix(lin(84.,142.,214.), lin(222.,234.,242.), k), eve = mix(lin(9.,13.,32.), lin(66.,56.,84.), k * k);
  vec3 dull = mix(lin(126.,136.,146.), lin(176.,182.,186.), k), dn = mix(lin(12.,13.,20.), lin(34.,33.,42.), k);
  vec3 c = mix(mix(day, eve, uEve), mix(dull, dn, uEve), uGrey);
  vec2 p = d.xz / (h + .16) * 1.5; float n = fbm(p + uT * vec2(.02, .011)), e = 1. - uCover, m = smoothstep(e * .75 + .12, e * .75 + .36, n) * smoothstep(-.02, .1, d.y);
  float th = fbm(p * 1.7 + 7. + uT * vec2(.026, .015)), s = max(dot(d, uSun), 0.), mo = max(dot(d, uMoon), 0.);
  vec3 cl = mix(mix(lin(252.,250.,246.), lin(150.,160.,174.), smoothstep(.3, .75, th)), mix(lin(150.,156.,164.), lin(112.,119.,128.), smoothstep(.3, .72, th)), uGrey);
  cl = mix(cl, mix(lin(58.,54.,76.), lin(24.,24.,36.), th), uEve);
  float clear = (1. - m) * (1. - uGrey);
  c += (1. - uEve) * (1. - uGrey) * (vec3(1.,.86,.62) * pow(s, 60.) * .35 + vec3(1.,.95,.85) * 9. * smoothstep(.99955, .9998, s)) * (1. - m * .85);
  c += uEve * clear * (vec3(.9,.92,1.) * 1.6 * smoothstep(.9994, .9996, mo) + vec3(.3,.34,.5) * pow(mo, 300.) * .35);
  vec3 q = d * 90.; vec2 st = vec2(atan(d.z, d.x) * 70., d.y * 80.); vec2 ci = floor(st), cf = fract(st) - .5; c += uEve * clear * step(.955, h2(ci)) * smoothstep(.16, .0, length(cf)) * (.4 + h2(ci + 9.)) * smoothstep(.08, .3, d.y);
  c = mix(c, cl, m * .94);
  float a = degrees(acos(clamp(dot(d, uC), -1., 1.))), x = (a - 39.) / 4.;
  vec3 b = clamp(vec3(1.5 - abs(x - .93) * 3.6, 1.35 - abs(x - .55) * 3.4, 1.4 - abs(x - .2) * 3.6), 0., 1.); b.r += .35 * smoothstep(.22, .02, abs(x - .04));
  c = mix(c, c * .3 + b * b * .8, uBow * smoothstep(-.1, .15, x) * smoothstep(1.3, 1.05, x) * .68); c *= 1. + uBow * .07 * smoothstep(40., 30., a);
  return c;
}`;
// Which picture is seen from cam in direction d: decided by the outside wall that the line of sight leaves the flat through
const YARD = `
vec4 yard(vec3 cam, vec3 d){
  int n = 0; vec3 q = vec3(-d.z, d.y, -d.x), o = vec3(10.9 - cam.z, cam.y - 1.65, -1. - cam.x);
  if (cam.x > -.1) { float tw = d.x < -1e-4 ? (-.17 - cam.x) / d.x : 1e6, tn = d.z < -1e-4 ? (-.17 - cam.z) / d.z : 1e6, ts = d.z > 1e-4 ? (13.4 - cam.z) / d.z : 1e6;
    if (tn < tw) { n = 4; q = vec3(d.x, d.y, -d.z); o = vec3(cam.x - 6.2, cam.y - 1.65, -cam.z); }
    else if (ts < tw) { n = 3; q = vec3(-d.x, d.y, d.z); o = vec3(1.9 - cam.x, cam.y - 1.65, cam.z - 13.2); }
    else { float z = cam.z + d.z * tw; if (z < 8.) { n = z < 5.3 ? 2 : 1; o = vec3((n == 1 ? 6.74 : 3.8) - cam.z, cam.y - 1.65, -cam.x); } } }
  q = q * 18. + o * .25; float a = degrees(atan(q.x, q.z)), e = degrees(atan(q.y, length(q.xz))); vec2 p;
  if (n == 0) p = vec2(clamp((a + 118.) * 19.505, 3., 4093.), clamp((28. - e) * 19.505, 3., 1906.));
  else p = vec2(clamp((a + 60.) * 17., 4., 2035.), clamp((32. - e) * 17., 4., 1524.)) + vec2(n == 2 || n == 4 ? 2048. : 0., n > 2 ? 3441. : 1911.);
  vec4 t = texture2D(uMap, vec2(p.x / 4096., 1. - p.y / 4971.)); if (n > 0) t.rgb *= .7; return t; // eyes used to the room see the outside brighter
}`;
export class Weather {
  constructor(g) { // g: scene, sun, uniforms, daylight maximum, skyline textures, doors
    Object.assign(this, g); this.v = [...KIND.sun]; this.kind = Math.random() < .5 ? 'sun' : 'clouds'; this.v = [...KIND[this.kind]]; this.pick = ''; this.left = rnd(30, 50); this.t = rnd(0, 500); this.wet = 0; this.flock = null; this.next = rnd(6, 14); this.sing = rnd(4, 12); this.beam = 1; this.tick = 0;
    this.u = { uT: { value: this.t }, uCover: { value: .3 }, uGrey: { value: 0 }, uEve: { value: 0 }, uBow: { value: 0 }, uSun: { value: D(SUN) }, uMoon: { value: D([-.42, .34, -.84]) }, uC: { value: D([.6, -.38, .8]) }, uGain: { value: 1.9 }, uMap: { value: this.maps[0] }, uWet: { value: 0 }, uRain: { value: 0 } };
    const tail = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';
    const sky = new THREE.Mesh(new THREE.SphereGeometry(170, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: this.u, vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: `varying vec3 vD; uniform float uGain; ${SKY} void main(){ gl_FragColor = vec4(sky(normalize(vD)) * uGain, 1.); ${tail} }` })); sky.position.set(4, 0, 6); sky.renderOrder = 1; sky.frustumCulled = false;
    // Photos of the surroundings: every window shows its own picture
    const far = new THREE.Mesh(new THREE.SphereGeometry(165, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, transparent: true, depthWrite: false, uniforms: this.u, vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }', fragmentShader: `varying vec3 vW; uniform sampler2D uMap; uniform float uGain, uGrey, uRain, uEve; ${YARD} void main(){ vec3 d = normalize(vW - cameraPosition); vec4 t = yard(cameraPosition, d); vec3 c = t.rgb * mix(mix(vec3(.96,.92,.84), vec3(.62), uGrey), vec3(1.15), uEve); float h = smoothstep(-.33, -.05, d.y); c = mix(c, mix(vec3(.4,.43,.45), vec3(.02,.02,.028), uEve), uRain * (.08 + .3 * h)); gl_FragColor = vec4(c * uGain, t.a); ${tail} }` })); far.position.set(4, 0, 6); far.frustumCulled = false; far.renderOrder = -3;
    this.S.add(sky, far, this.rainfall(), this.birds());
    this.panes();
  }
  rainfall() { // thin falling streaks all around the building, never inside it or on the covered balcony
    const n = 5200, a = [], q = [], ix = []; const boxes = [...HULL, [-180, 880, -30, 1206]];
    for (let i = 0; i < n;) { const x = rnd(-900, 1500), z = rnd(-900, 2200); if (boxes.some(b => x > b[0] - 25 && x < b[2] + 25 && z > b[1] - 25 && z < b[3] + 25)) continue; const y = Math.random(), s = rnd(.8, 1.2); for (let j = 0; j < 4; j++) { a.push(x / 100, y, z / 100); q.push(j & 1 ? 1 : -1, j > 1 ? 1 : 0, s); } ix.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 1, i * 4 + 3, i * 4 + 2); i++; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(a, 3)); g.setAttribute('q', new THREE.Float32BufferAttribute(q, 3)); g.setIndex(ix);
    this.fall = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: this.u, vertexShader: 'attribute vec3 q; uniform float uT; varying vec2 vQ; varying float vF; void main(){ vec3 p = position; float y = fract(p.y - uT * .78 * q.z) * 12. - 3.5; p.y = y + q.y * .42; p.x += q.y * .03; vec4 m = viewMatrix * vec4(p, 1.); float d = -m.z; m.x += q.x * max(.0022, d * .0007); vF = smoothstep(.4, 1.2, d) * smoothstep(17., 6., d); vQ = q.xy; gl_Position = projectionMatrix * m; }', fragmentShader: `varying vec2 vQ; varying float vF; uniform float uRain, uEve, uGain; void main(){ gl_FragColor = vec4(mix(vec3(.62,.67,.7), vec3(.05,.05,.065), uEve) * uGain, uRain * vF * .42 * vQ.y * (1. - abs(vQ.x) * .5)); ${'\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n'} }` })); this.fall.frustumCulled = false; this.fall.renderOrder = 1; this.fall.visible = false; return this.fall;
  }
  panes() { // drops: each one is a tiny lens, so it shows the view upside down
    const wetGlass = (m, inner) => { const c = m.clone(); c.onBeforeCompile = s => { m.onBeforeCompile(s); Object.assign(s.uniforms, this.u);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vL, vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvL = position * .0005; vL.x += fract(modelMatrix[3].x * 3.7 + modelMatrix[3].z * 5.3) * 5.; vW = (modelMatrix * vec4(position, 1.)).xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vL, vW; uniform float uT, uWet, uRain, uEve, uGain, uGrey; uniform sampler2D uMap; ${NOISE} ${YARD}
vec3 drops(vec2 p){ // xy: slope of the surface, z: how much of the pixel is water
  vec3 o = vec3(0.);
  for (int k = 0; k < 3; k++) { float f = k == 0 ? 42. : k == 1 ? 75. : 130.; vec2 g = mat2(.8,.6,-.6,.8) * p * f + float(k) * 17.3, i = floor(g), c = fract(g) - .5; float r = h2(i + 3.1), life = fract(uT * .045 * (.5 + r) + r * 9.), on = step(h2(i + floor(uT * .045 * (.5 + r) + r * 9.) * 1.7), uWet * (k == 2 ? .62 : .4)); vec2 q = c - (vec2(h2(i + 1.), h2(i + 2.)) - .5) * .62; q = mat2(.8,-.6,.6,.8) * q; q.x *= 1. + .25 * h2(i + 5.); float R = (.1 + .16 * r) * smoothstep(0., .08, life) * smoothstep(1., .8, life) * on, l = length(q); if (R > .01) { float m = smoothstep(R, R * .72, l); if (m > o.z) o = vec3(q / R, m); } }
  float cx = p.x * 11., id = floor(cx), r = h2(vec2(id, 4.)); if (h2(vec2(id, floor(uT * .11 * (.6 + r) + r * 5.))) < uWet * .62) { // runners with a broken trail
    float ph = fract(uT * .11 * (.6 + r) + r * 5.), y = p.y * .9 + ph * 3.4 - 2.6 + r * .4 + .05 * sin(ph * 40. + r * 6.), x = fract(cx) - .5 - (r - .5) * .5 - .07 * sin(p.y * 21. + r * 20.) - .04 * sin(p.y * 57.); vec2 q = vec2(x / 11., y * .8); float l = length(q * vec2(1., q.y > 0. ? .6 : 1.)), R = .0062 + .0025 * r, m = smoothstep(R, R * .7, l); if (m > o.z) o = vec3(q / R, m);
    if (y > .0 && y < .7) { float u = p.y * 95., b = h2(vec2(id, floor(u))); vec2 t = vec2(x / 11., (fract(u) - .5) / 95.); float T = .0044 * b * (1. - y / .7) + .0004, n = smoothstep(T, T * .6, length(t)); if (n > o.z) o = vec3(t / T, n); } }
  return o; }`).replace('#include <tonemapping_fragment>', `
if (uWet > .01 ${inner ? '&& vW.x < -.05' : ''}) { vec3 e = vW - cameraPosition; float dist = length(e); vec3 w = drops(vec2(vL.x + vL.z + ${inner ? '4.' : '0.'}, vL.y)); w.z *= smoothstep(6., 2.2, dist);
  if (w.z > .003) { vec3 d = e / dist; vec3 rt = normalize(vec3(-d.z, 0., d.x)); vec4 t = yard(cameraPosition, normalize(d - rt * w.x * .5 + vec3(0., .05 - w.y * .5, 0.))); vec3 up = mix(mix(vec3(.62,.74,.86), vec3(.42,.45,.47), uGrey), vec3(.03,.03,.05), uEve), c = mix(up, t.rgb * mix(1., .6, uGrey), t.a) * uGain; float l = length(w.xy); c *= 1. - .5 * smoothstep(.55, 1., l); c += uGain * mix(.8, .05, uEve) * smoothstep(.34, .1, length(w.xy - vec2(-.32, .4))); gl_FragColor = vec4(mix(gl_FragColor.rgb, c, w.z), max(gl_FragColor.a, w.z * .86)); } }
#include <tonemapping_fragment>`); }; c.customProgramCacheKey = () => 'wet' + +inner; return c; };
    const memo = new Map(), swap = (o, inner) => { const k = o.material.uuid + inner; if (!memo.has(k)) memo.set(k, wetGlass(o.material, inner)); o.material = memo.get(k); };
    this.S.children.forEach(o => { if (o.isMesh && o.userData.glass) swap(o, true); }); for (const d of this.doors.values()) if (d.win || d.id === 'b1') d.g.children.forEach(o => { if (o.userData.glass) swap(o, false); });
  }
  birds() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(12 * 27 * 3), 3)); this.flying = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: '#2a2d33', side: THREE.DoubleSide })); this.flying.frustumCulled = false; this.flying.visible = false; return this.flying; }
  // Birds cross the view of the window nearest to the player
  launch() {
    const me = WINDOWS.filter(o => o[1] === this.room()), f = (me.length ? me : WINDOWS)[Math.random() * (me.length || WINDOWS.length) | 0][2], a = this.room() === 'balkon' ? Math.PI / 2 : f, out = [-Math.sin(a), -Math.cos(a)], side = Math.random() < .5 ? 1 : -1, dir = [out[1] * side, -out[0] * side], n = Math.random() < .3 ? 1 + (Math.random() * 2 | 0) : 4 + (Math.random() * 8 | 0), dist = rnd(17, 32), v = Math.random() < .4, y = rnd(5, 11);
    this.flock = { dir, out, dist, y, s: -48, sp: rnd(8, 11), climb: rnd(-.02, .05), b: [...Array(n)].map((_, i) => { const k = (i + 1) >> 1, e = i & 1 ? 1 : -1; return v ? { a: -k * 1.5, o: e * k * 1.3, h: rnd(-.1, .1), p: rnd(0, 6), r: rnd(6.5, 7.5) } : { a: rnd(-6, 0), o: rnd(-3, 3), h: rnd(-1.6, 1.6), p: rnd(0, 6), r: rnd(9, 13) }; }) }; this.flying.visible = true;
  }
  fly(dt) {
    const f = this.flock, P = this.flying.geometry.attributes.position, A = P.array; f.s += f.sp * dt; let k = 0; const c = [3.5 + f.out[0] * f.dist, 6 + f.out[1] * f.dist], [dx, dz] = f.dir, sz = .34 + f.dist * .006;
    for (const b of f.b) { b.p += dt * b.r; const glide = Math.max(0, Math.sin(b.p * .13)) > .75 ? .12 : 1, fl = Math.sin(b.p) * glide, a = f.s + b.a, cx = c[0] + dx * a + f.out[0] * b.o, cz = c[1] + dz * a + f.out[1] * b.o, cy = f.y + b.h + f.climb * (a + 48) + Math.sin(b.p * .3) * .15 - fl * .04, v = (l, s, u) => { A[k++] = cx + (dx * l - dz * s) * sz; A[k++] = cy + u * sz; A[k++] = cz + (dz * l + dx * s) * sz; };
      v(.62, 0, .02); v(-.35, .09, 0); v(-.35, -.09, 0); v(.62, 0, .02); v(-.3, 0, .1); v(-.3, 0, -.1); v(-.25, 0, 0); v(-.72, .15, 0); v(-.72, -.15, 0);
      for (const e of [1, -1]) { const m = [.05, .55 * e, fl * .3 + .05], t = [-.22, 1.15 * e, fl * .85]; v(.24, 0, .03); v(...m); v(-.2, 0, .03); v(.2, .5 * e, m[2]); v(...t); v(-.2, .5 * e, m[2]); v(.24, 0, .03); v(.2, .5 * e, m[2]); v(-.2, .5 * e, m[2]); } }
    while (k < A.length) A[k++] = 0; P.needsUpdate = true; if (f.s > 60) { this.flock = null; this.flying.visible = false; }
  }
  set(k) { this.kind = k; this.left = k === 'rainbow' ? rnd(30, 45) : rnd(35, 65); if (k === 'rainbow' && !this.night()) this.toast('Tęcza za oknem!'); }
  choose(k) { this.pick = k; if (k) this.set(k); else this.left = 0; } // '' = random
  jump() { this.v = [...KIND[this.kind]]; this.wet = this.v[4] ? 1 : this.v[5] ? .7 : 0; }
  roll() { const k = this.kind, r = Math.random(), n = this.night(); this.set(k === 'rain' ? (!n && r < .6 ? 'rainbow' : r < .8 ? 'clouds' : 'sun') : k === 'rainbow' ? (r < .7 ? 'sun' : 'clouds') : k === 'sun' ? (r < .65 ? 'clouds' : 'rain') : r < .55 ? 'rain' : 'sun'); }
  update(dt) { // returns 1 when the picture has to be drawn again
    this.t += dt; if ((this.left -= dt) <= 0) { if (this.pick) this.left = 60; else this.roll(); }
    const n = this.night(), to = KIND[this.kind], v = this.v; let mv = 0; for (let i = 0; i < 6; i++) { const e = i === 5 && n ? 0 : to[i], s = dt / (i === 5 ? 6 : i === 3 ? 4 : 8), d = e - v[i]; if (d) { mv = 1; v[i] += Math.sign(d) * Math.min(Math.abs(d), s); } }
    this.wet += Math.sign(v[4] - this.wet) * Math.min(Math.abs(v[4] - this.wet), v[4] > this.wet ? dt / 6 : dt / 70);
    // Passing clouds cover the sun from time to time
    const sh = this.kind === 'clouds' ? .1 + .9 * THREE.MathUtils.smoothstep(Math.sin(this.t * .22), -.1, .5) : 1; if (Math.abs(sh - this.beam) > .002) { this.beam += (sh - this.beam) * Math.min(1, dt); mv = 1; }
    const u = this.u; u.uT.value = this.t; u.uCover.value = v[0]; u.uGrey.value = v[1]; u.uRain.value = v[4]; u.uBow.value = v[5]; u.uWet.value = this.wet; u.uEve.value = n; u.uGain.value = n ? .5 : 1.9; u.uMap.value = this.maps[n];
    this.level = n ? 1 : v[2]; this.U.mD.value = this.max * v[2]; this.sun.intensity = 15 * v[3] * this.beam; this.fall.visible = v[4] > .01;
    if (this.where !== this.room()) { this.where = this.room(); const w = WINDOWS.find(o => o[1] === this.where), a = this.where === 'balkon' ? Math.PI / 2 : w ? w[2] : null; if (a !== null) { const s = a + (a > 2 ? .45 : -.12); u.uC.value.set(-Math.sin(s) * .92, -.4, -Math.cos(s) * .92).normalize(); } }
    const ok = !n && v[4] < .15; if (this.flock) { this.fly(dt); mv = 1; } else if (ok && (this.next -= dt) <= 0) { this.next = rnd(18, 40); this.launch(); }
    if (ok && (this.sing -= dt) <= 0) { this.sing = rnd(14, 34); this.chirp(); }
    return mv || v[4] > .01 || this.wet > .05 || ++this.tick % 3 === 0;
  }
}
