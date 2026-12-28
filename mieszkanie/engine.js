// Mieszkanie 3D - renderer: progressive soft lighting, room shell, picking
// Author: Marcin Lechowicz
// While the camera rests, many frames with randomly moved lights are averaged. This gives soft shadows and smooth edges.
import * as THREE from 'three';
import { OrbitControls } from './lib/OrbitControls.js';
import { Kit, mat, CAT, T } from './furniture.js?v=1.16';

const SEQ = [.6180339887, .7548776662, .5698402910, .8191725134, .6710436067, .5497004779, .8566748839, .7338918566], FRAMES = 72, WARM = '#ffd3a1';
export class Engine {
  constructor(stage) {
    this.stage = stage;
    const R = this.R = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
    R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap; R.toneMapping = THREE.AgXToneMapping; R.autoClear = false;
    stage.prepend(R.domElement); R.domElement.setAttribute('role', 'img'); R.domElement.setAttribute('aria-label', 'Model 3D pokoju');
    this.S = new THREE.Scene(); this.over = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(45, 1, .06, 60);
    this.root = new THREE.Group(); this.root.scale.setScalar(.01); this.S.add(this.root);
    this.oroot = new THREE.Group(); this.oroot.scale.setScalar(.01); this.over.add(this.oroot); this.ghost = new THREE.Group(); this.ghost.scale.setScalar(.01); this.over.add(this.ghost);
    const O = this.O = new OrbitControls(this.cam, R.domElement); O.minDistance = .3; O.maxDistance = 30; O.maxPolarAngle = 1.75; O.enableDamping = false;
    O.addEventListener('start', () => { this.view = null; }); O.addEventListener('change', () => this.dirty());
    this.items = new Map(); this.shell = null; this.n = 0; this.pr = Math.min(devicePixelRatio || 1, 2); this.slow = 0;
    // Accumulation passes
    const q = new THREE.PlaneGeometry(2, 2), vs = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}';
    this.mix = new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: 'varying vec2 u;uniform sampler2D a,b;uniform float k;void main(){gl_FragColor=mix(texture2D(a,u),min(texture2D(b,u),vec4(12.)),k);}', uniforms: { a: { value: null }, b: { value: null }, k: { value: 1 } }, depthTest: false, depthWrite: false, toneMapped: false });
    this.out = new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: 'varying vec2 u;uniform sampler2D a;void main(){vec4 c=texture2D(a,u);vec2 p=u-.5;c.rgb*=1.-.22*dot(p,p);gl_FragColor=vec4(c.rgb,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n vec3 q=gl_FragColor.rgb;q=mix(q,q*q*(3.-2.*q),.5);float g=dot(q,vec3(.3,.59,.11));gl_FragColor.rgb=mix(vec3(g),q,1.12);}', uniforms: { a: { value: null } }, depthTest: false, depthWrite: false });
    this.quad = new THREE.Mesh(q, this.mix); this.quad.frustumCulled = false; this.qs = new THREE.Scene(); this.qs.add(this.quad); this.qc = new THREE.Camera();
    // Lights: three shadow-casting area-light samplers, one sun, a weak fill and a pool of small lamps
    this.spots = [0, 1, 2].map(() => { const l = new THREE.SpotLight('#fff', 1, 0, 1.32, 1, 2); l.castShadow = true; l.shadow.mapSize.set(1024, 1024); l.shadow.camera.near = .04; l.shadow.camera.far = 9; l.shadow.bias = -.0015; l.shadow.normalBias = .012; this.S.add(l, l.target); return l; });
    this.sun = new THREE.DirectionalLight('#ffe2bd', 6); this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048); Object.assign(this.sun.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: .5, far: 16 }); this.sun.shadow.bias = -.0008; this.sun.shadow.normalBias = .012; this.S.add(this.sun, this.sun.target);
    this.hemi = new THREE.HemisphereLight('#ffffff', '#cbb9a6', .3); this.S.add(this.hemi);
    this.lamps = []; this.pm = new THREE.PMREMGenerator(R);
    this.cube = new THREE.CubeCamera(.05, 30, new THREE.WebGLCubeRenderTarget(96, { type: THREE.HalfFloatType })); this.S.add(this.cube);
    new ResizeObserver(() => this.resize()).observe(stage); this.resize();
    R.domElement.addEventListener('webglcontextrestored', () => this.dirty(true));
    const loop = t => { requestAnimationFrame(loop); this.tick(t); }; requestAnimationFrame(loop);
  }
  resize() {
    const w = this.stage.clientWidth, h = this.stage.clientHeight; if (!w || !h) return;
    this.R.setPixelRatio(this.pr); this.R.setSize(w, h, false); const W = Math.floor(w * this.pr), H = Math.floor(h * this.pr), o = { type: THREE.HalfFloatType, depthBuffer: false };
    for (const r of [this.A, this.B, this.C]) r && r.dispose();
    this.A = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: 4 }); this.B = new THREE.WebGLRenderTarget(W, H, o); this.C = new THREE.WebGLRenderTarget(W, H, o);
    this.W = W; this.H = H; this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); if (this.walk) this.lens(); else if (this.view) this.go(this.view); this.dirty();
  }
  dirty(env) { this.n = 0; if (env) this.env = true; }

  /* ---------- room shell ---------- */
  setRoom(P, night) {
    this.P = P; this.night = night; if (this.shell) { this.root.remove(this.shell); this.shell.traverse(o => o.geometry && o.geometry.dispose()); }
    const { W, D, H } = P, g = this.shell = new THREE.Group(), wall = mat('paint', P.wall), acc = mat('paint', P.accent), wh = mat('lacquer', '#f1efec');
    const dx = W - 13, dw = 80, dh = 200, d0 = dx - dw, ww = 150, wz = (D - ww) / 2, wy = 85, wt = 142; Object.assign(this, { dx, dw, d0, ww, wz, wy, wt: Math.min(wt, H - 100) });
    const wtt = this.wt, k = new Kit();
    k.plane(W, D, mat('floor', P.floor), W / 2, 0, D / 2, -Math.PI / 2); k.plane(W, D, mat('paint', '#f6f4f1'), W / 2, H, D / 2, Math.PI / 2);
    k.plane(W, H, acc, W / 2, H / 2, 0); k.plane(D, H, wall, W, H / 2, D / 2, 0, -Math.PI / 2);
    const s = (x, y, w, h) => k.plane(w, h, wall, x + w / 2, y + h / 2, D, 0, Math.PI); s(0, 0, d0, H); s(dx, 0, W - dx, H); s(d0, dh, dw, H - dh);
    const o = (z, y, w, h) => k.plane(w, h, wall, 0, y + h / 2, z + w / 2, 0, Math.PI / 2); o(0, 0, wz, H); o(wz + ww, 0, D - wz - ww, H); o(wz, 0, ww, wy); o(wz, wy + wtt, ww, H - wy - wtt);
    g.add(k.build());
    // Parts fixed to one wall are hidden when the camera looks through that wall
    this.sides = {}; const side = (n, f) => { const q = new Kit(); f(q); const b = q.build(); g.add(b); this.sides[n] = b; };
    side('N', q => q.box(0, 0, 0, W, 8, 1.4, wh, .3)); side('E', q => q.box(W - 1.4, 0, 0, 1.4, 8, D, wh, .3));
    side('S', q => {
      q.box(0, 0, D - 1.4, d0 - 8, 8, 1.4, wh, .3); for (const x of [d0 - 8, dx]) q.box(x, 0, D - 2.5, 8, dh + 8, 4, wh, .4); q.box(d0 - 8, dh, D - 2.5, dw + 16, 8, 4, wh, .4);
      q.plane(dw, dh, mat('matte', '#666a8c'), d0 + dw / 2, dh / 2, D + 2, 0, Math.PI); q.box(d0 - 27, 108, D - 1.2, 8.5, 8.5, 1.2, wh, .5);
      const l = new Kit(); l.box(-4, .8, -dw, 4, dh - 1.5, dw - .5, wh, .3); for (let i = 0; i < 5; i++) l.box(-4.3, 30 + i * 36, -dw + 12, 4.6, 6, dw - 24, mat('metal', '#9aa3a0'), .1); l.box(-9, 101, -dw + 5, 2, 2, 13, mat('plastic', '#1c1c1f'), .8); l.box(-9, 101, -dw + 5, 7, 2, 2, mat('plastic', '#1c1c1f'), .8);
      const a = (P.door ? P.door : 0) * Math.PI / 180, m4 = new THREE.Matrix4().makeRotationY(Math.PI / 2 - a).setPosition(dx, 0, D - 2.5); for (const [m, L] of l.m) for (const x of L) q.add(x.applyMatrix4(m4), m);
    });
    side('O', q => {
      const re = mat('paint', '#ebe6e0'), st = mat('lacquer', '#c3b299'); q.box(-20, wy - 3, wz, 20, 3, ww, st, .1); q.box(0, wy - 3, wz - 5, 5, 3, ww + 10, st, .8); q.box(-20, wy, wz - 1, 20, wtt, 1, re, 0); q.box(-20, wy, wz + ww, 20, wtt, 1, re, 0); q.box(-20, wy + wtt, wz, 20, 1, ww, re, 0);
      const hw = ww / 2, fr = mat('plastic', '#f5f4f2'); for (const j of [0, 1]) { const z = wz + j * hw; q.box(-20, wy, z, 6, wtt, 6, fr, .6).box(-20, wy, z + hw - 6, 6, wtt, 6, fr, .6).box(-19.9, wy, z + 5, 5.8, 7, hw - 10, fr, .5).box(-19.9, wy + wtt - 7, z + 5, 5.8, 7, hw - 10, fr, .5).box(-14, wy + wtt * .42, z + (j ? 2 : hw - 4), 3, 13, 2, fr, .8); const bh = night ? wtt - 12 : wtt * .28; q.plane(hw - 11, bh, mat('blind', night ? '#d8d2d0' : '#ffffff'), -13.6, wy + wtt - 5 - bh / 2, z + hw / 2, 0, Math.PI / 2); }
      const sk = new Kit(); sk.plane(ww + 160, wtt + 160, mat('glow', night ? '#10131f' : '#dfeefb', { k: night ? 1 : 3.2 }), -60, wy + wtt / 2, wz + hw, 0, Math.PI / 2); this.sky = sk.build(); g.add(this.sky);
      const rz = wz + ww / 2 - 40, rm = mat('lacquer', '#f3f2ef'); q.box(4, 14, rz, 8.2, 60, 80, rm, .8); for (let i = 0; i < 19; i++) q.box(11.6, 18, rz + 2.6 + i * 4, 1.4, 52, 2.6, rm, .6); q.box(4.5, 73.5, rz + 1, 7, .8, 78, mat('matte', '#bdbbb7'), .1); q.rod(8, 69, rz - 5, 2.4, 9, rm, 'z');
      if (P.curtain) { const c = mat('fabric', P.curtain); q.rod(9, H - 14, wz + ww / 2, 1.1, ww + 62, mat('plastic', '#1c1c1f'), 'z'); q.drape(28, 3, H - 15, c, 9, wz - 14, Math.PI / 2); q.drape(28, 3, H - 15, c, 9, wz + ww + 13, Math.PI / 2); }
      else q.rod(9, H - 14, wz + ww / 2, 1.1, ww + 62, mat('plastic', '#1c1c1f'), 'z');
    });
    side('C', q => { const slat = P.lamp === 'slat', r = P.lamp === 'paper' ? 24 : slat ? 19 : 17, x = this.lx = (W - 50) / 2, z = this.lz = D * .56, y = H - r - (slat ? 26 : 16); this.ly = y; this.lr = r; q.cyl(x, y, z, .4, .4, H - y, wh); q.cyl(x, H - 3, z, 5, 5, 3, wh); if (slat) this.slats(q, x, y, z, r, night); else q.ball(x, y, z, r, night ? mat('glow', '#ffe3bf', { k: 1.7 }) : mat('matte', '#faf7f2')); if (P.lamp === 'paper') for (let i = -5; i < 6; i++) { const e = i * r / 6, c = Math.sqrt(r * r - e * e) + .1; q.add(new THREE.TorusGeometry(c, .22, 6, 40), mat('matte', '#cfc4b4'), x, y + e, z, Math.PI / 2); } });
    this.root.add(g); this.light(); this.dirty(true);
  }
  // Pendant made of twisted vertical blades around a small opal core
  slats(q, x, y, z, r, night) {
    q.ball(x, y, z, r * .36, night ? mat('glow', '#fff0dc', { k: 3.4 }) : mat('matte', '#faf7f2')); q.cyl(x, y + r * .93, z, 3.4, 3.4, 1.2, mat('lacquer', '#f1efec')); q.cyl(x, y - r * .96, z, 3.4, 3.4, 1, mat('lacquer', '#f1efec'));
    for (let i = 0; i < 18; i++) { const g = new THREE.PlaneGeometry(1, 1, 1, 26), p = g.attributes.position; for (let j = 0; j < p.count; j++) { const t = p.getY(j) * 2.6, a = i / 18 * Math.PI * 2 + t * .55, e = p.getX(j) > 0 ? 1 : .74, c = Math.cos(t) * r * e; p.setXYZ(j, Math.cos(a) * c, Math.sin(t) * r, Math.sin(a) * c); } g.computeVertexNormals(); q.add(g, mat('shade', '#f6f3ee'), x, y, z); }
  }
  light() {
    const n = this.night; this.S.background = new THREE.Color(n ? '#1d1a20' : '#9c929b'); this.R.toneMappingExposure = n ? 1.75 : 1.85;
    this.sun.visible = !n; this.hemi.intensity = n ? .1 : .25; this.sun.castShadow = !n;
  }
  /* ---------- items ---------- */
  setItem(it) {
    this.drop(it.id, true); const k = new Kit(); CAT[it.t].f(k, it, this.night); const g = k.build(); g.userData.it = it; g.userData.led = k.led; g.position.set(it.x, it.y || 0, it.z); g.rotation.y = it.r * Math.PI / 180; this.items.set(it.id, g); this.root.add(g); this.dirty(true); this.relamp = true;
  }
  move(it) { const g = this.items.get(it.id); if (g) { g.position.set(it.x, it.y || 0, it.z); g.rotation.y = it.r * Math.PI / 180; g.userData.it = it; this.dirty(); this.moved = true; } }
  drop(id) { const g = this.items.get(id); if (g) { this.root.remove(g); g.traverse(o => o.geometry && o.geometry.dispose()); this.items.delete(id); this.relamp = true; this.dirty(true); } }
  clear() { for (const id of [...this.items.keys()]) this.drop(id); }
  lampPool() {
    const L = []; this.leds = []; this.root.updateMatrixWorld(true);
    if (this.night) for (const g of this.items.values()) { for (const [x, y, z, p] of g.userData.lights) L.push([new THREE.Vector3(x, y, z).applyMatrix4(g.matrixWorld), p]); if (g.userData.led) this.leds.push(g); }
    const use = L.slice(0, 8); while (this.lamps.length < use.length) { const l = new THREE.PointLight(WARM, 1, 0, 2); this.S.add(l); this.lamps.push(l); }
    this.lamps.forEach((l, i) => { l.visible = i < use.length; if (use[i]) { l.position.copy(use[i][0]); l.intensity = use[i][1] * .16; } });
    // Picture from the projector on the opposite wall
    if (this.scr) { this.root.remove(this.scr); this.scr = null; } const pj = [...this.items.values()].find(g => g.userData.it.t === 'projector' && g.userData.it.r === 0);
    if (pj && this.night) { const w = Math.min(178, this.d0 - 60), h = w * 9 / 16, x = Math.max(w / 2 + 6, Math.min(pj.position.x + 30, this.d0 - 32 - w / 2)); this.scr = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: this.scene2(), color: new THREE.Color(.42, .42, .42) })); this.scr.position.set(x, 106 + h / 2, this.P.D - .5); this.scr.rotation.y = Math.PI; this.root.add(this.scr); }
  }
  scene2() { if (this.st) return this.st; const c = document.createElement('canvas'); c.width = 640; c.height = 360; const g = c.getContext('2d'), q = g.createLinearGradient(0, 0, 0, 360); q.addColorStop(0, '#45629b'); q.addColorStop(.55, '#e3a184'); q.addColorStop(1, '#e8c08f'); g.fillStyle = q; g.fillRect(0, 0, 640, 360); g.fillStyle = '#fbe6bd'; g.beginPath(); g.arc(430, 192, 34, 0, 7); g.fill(); for (const [y, f, a] of [[220, '#75617f', 44], [264, '#4a405f', 32], [304, '#2a2740', 20]]) { g.fillStyle = f; g.beginPath(); g.moveTo(0, 360); for (let x = 0; x <= 640; x += 8) g.lineTo(x, y + Math.sin(x * .01 + y) * a + Math.sin(x * .027 + y) * a * .4); g.lineTo(640, 360); g.fill(); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return this.st = t; }
  // Put light samplers at frame i; i = 0 is a steady setup used while moving
  sample(i) {
    let dim = 0; const { W, D, H } = this.P, r = i ? () => (.5 + i * SEQ[dim % 8] + dim++ * .37) % 1 : () => .5, [a, b, c] = this.spots, set = (l, x, y, z, tx, ty, tz, col, I, ang = 1.32) => { l.position.set(x / 100, y / 100, z / 100); l.target.position.set(tx / 100, ty / 100, tz / 100); l.color.set(col); l.intensity = I; l.angle = ang; };
    if (!this.night) {
      [a, b].forEach((l, j) => { const y = this.wy + 8 + r() * this.wt * .66, z = this.wz + (j + (i ? .08 + r() * .84 : .5)) * this.ww / 2; set(l, 1, y, z, 150, y - 40, z, '#eef4ff', 2.9); });
      set(c, 40 + r() * (W - 160), H - 3, 85 + r() * (D - 125), 0, 0, 0, '#fff1e2', 1.25, 1.4); c.target.position.copy(c.position).y -= 1;
      const s = this.sun; s.position.set(-4.6, 4.35 + (r() - .5) * .08, D / 200 - 1.5 + (r() - .5) * .08); s.target.position.set(1.2, .5, D / 200); s.intensity = 5.2;
    } else {
      const R = this.lr + 2, A = r() * 6.28, q = i ? Math.sqrt(r()) * R : 0; set(a, this.lx + Math.cos(A) * q, this.ly - R, this.lz + Math.sin(A) * q, 0, 0, 0, '#ffd9ae', 2.6, 1.42); a.target.position.copy(a.position).y -= 1;
      set(c, 40 + r() * (W - 160), H - 3, 85 + r() * (D - 125), 0, 0, 0, '#ffd6ab', .75, 1.4); c.target.position.copy(c.position).y -= 1;
      const g = this.leds && this.leds.length ? this.leds[i % this.leds.length] : null; b.intensity = 0; if (!g && this.P.lamp === 'slat') set(b, this.lx + (r() - .5) * 5, this.ly - 1, this.lz + (r() - .5) * 5, this.lx, H, this.lz, '#ffe2bd', 1.5, 1.35);
      if (g) { const p = new THREE.Vector3((r() - .5) * g.userData.led, -2, 7 + r() * 8).applyMatrix4(g.matrixWorld).multiplyScalar(100); set(b, p.x, p.y, p.z, p.x, 0, p.z + 25, '#ffcf9c', 1.7, 1.4); }
    }
  }
  hide() {
    if (!this.P) return; const p = this.cam.position, W = this.P.W / 100, D = this.P.D / 100, H = this.P.H / 100, top = p.y > H * 2 && this.O.getPolarAngle() < .5, out = { N: p.z < 0, S: p.z > D, O: p.x < 0, E: p.x > W };
    for (const k in this.sides) this.sides[k].visible = k === 'C' ? p.y < H : !out[k];
    this.sky.visible = !(out.N || out.S || out.O || out.E) && p.y < H;
    if (this.scr) this.scr.visible = !out.S;
    for (const g of this.items.values()) { const i = g.userData.it, y = (i.y || 0) + i.h, e = this.ext(i); g.visible = !(y > 110 && ((out.S && Math.abs(i.r) === 180 && i.z + e[1] > this.P.D - 9) || (out.E && i.r === -90 && i.x + e[0] > this.P.W - 9) || (out.O && i.r === 90 && i.x - e[0] < 9) || (out.N && i.r === 0 && i.z - e[1] < 9)) || (top && (i.y || 0) > 175)); }
    this.ghosts(this.walk || top ? [] : [...this.items.values()].filter(g => !g.visible).map(g => g.userData.it).filter(i => i.w >= 40 && i.d >= 20 && (i.y || 0) < 10));
  }
  // Large pieces hidden because they stand between the viewer and the room leave a thin outline, so it is clear they are still there
  ghosts(L) {
    const key = this.night + JSON.stringify(L.map(i => [i.x, i.y, i.z, i.r, i.w, i.d, i.h])); if (key === this.gkey) return; this.gkey = key;
    this.ghost.traverse(o => { if (o.geometry) { o.geometry.dispose(); o.material.dispose(); } }); this.ghost.clear(); const color = this.night ? '#d9d2e8' : '#5b5168';
    for (const i of L) { const g = new THREE.Group(), l = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(i.w, i.h, i.d)), new THREE.LineBasicMaterial({ color, transparent: true, opacity: this.night ? .5 : .7 })); l.position.y = i.h / 2; g.add(l);
      { const f = new THREE.Mesh(new THREE.PlaneGeometry(i.w, i.d), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: this.night ? .22 : .34, side: THREE.DoubleSide, depthWrite: false })); f.rotation.x = -Math.PI / 2; f.position.y = 1; g.add(f); }
      g.position.set(i.x, i.y || 0, i.z); g.rotation.y = i.r * Math.PI / 180; this.ghost.add(g); }
  }
  ext(i) { const a = i.r * Math.PI / 180, c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a)); return [(i.w * c + i.d * s) / 2, (i.w * s + i.d * c) / 2]; }
  makeEnv() {
    const all = [...this.items.values(), ...Object.values(this.sides)], v = all.map(o => o.visible); all.forEach(o => o.visible = true);
    this.S.environment = null; const h = this.hemi.intensity; this.hemi.intensity = this.night ? .35 : 1.1; this.sample(0); this.cube.position.set(this.P.W / 230, 1.35, this.P.D / 190); this.cube.update(this.R, this.S); this.hemi.intensity = h;
    const t = this.pm.fromCubemap(this.cube.renderTarget.texture); if (this.et) this.et.dispose(); this.et = t; this.S.environment = t.texture; this.S.environmentIntensity = this.night ? .85 : .8; all.forEach((o, i) => o.visible = v[i]);
  }
  /* ---------- frame ---------- */
  tick(t) {
    if (this.walk && this.P && !this.pause) this.step(t);
    if (!this.P || !this.A || this.pause) return; if (this.n >= FRAMES) return;
    if (this.relamp || this.moved && this.n > 1) { this.lampPool(); this.relamp = this.moved = false; }
    if (this.env && !this.busy) { this.env = false; this.makeEnv(); }
    this.frame();
    if (this.last && this.n > 2) { const dt = t - this.last; this.slow = this.slow * .9 + dt * .1; if (this.slow > 90 && this.pr > 1.25 && this.n === 12) { this.pr = 1.25; this.slow = 0; this.resize(); } } this.last = t;
  }
  frame() {
    const R = this.R, i = this.n; this.hide(); this.sample(i);
    if (i) this.cam.setViewOffset(this.W, this.H, Math.random() - .5, Math.random() - .5, this.W, this.H);
    R.setRenderTarget(this.A); R.clear(); R.render(this.S, this.cam); if (i) this.cam.clearViewOffset();
    // Frame 0 is the preview; averaging starts at frame 1 and is shown once it is smooth enough
    let show = this.A.texture; if (i) { this.quad.material = this.mix; const u = this.mix.uniforms; u.a.value = this.B.texture; u.b.value = this.A.texture; u.k.value = 1 / i; R.setRenderTarget(this.C); R.render(this.qs, this.qc); [this.B, this.C] = [this.C, this.B]; }
    if (!i || i >= 10) { if (i) show = this.B.texture; this.quad.material = this.out; this.out.uniforms.a.value = show; R.setRenderTarget(null); R.render(this.qs, this.qc); R.clearDepth(); R.render(this.over, this.cam); }
    R.setRenderTarget(null); this.n++;
  }
  /* ---------- walking inside ---------- */
  // w: x, z in cm, yaw (positive = left) and pitch in radians, eye height; mx, my = -1..1 side and forward; free(x, z, x0, z0) tells if a person may stand there
  enter(free, eye) {
    const { W, D } = this.P; let x = W - 60, z = D - 30, best = 1e9; for (let a = 18; a < W - 17; a += 6) for (let b = 18; b < D - 17; b += 6) { const d = Math.hypot(a - (W - 60), b - (D - 30)); if (d < best && free(a, b)) { best = d; x = a; z = b; } }
    this.O.enabled = false; this.view = null; this.walk = { x, z, eye, free, mx: 0, my: 0, pitch: -.12, yaw: Math.atan2(x - W * .38, z - D * .3), t: 0, at: eye }; this.lens(); this.pose();
  }
  lens() { this.cam.fov = this.cam.aspect < 1 ? 78 : 64; this.cam.updateProjectionMatrix(); }
  pose() { const w = this.walk; this.cam.position.set(w.x / 100, w.at / 100, w.z / 100); this.cam.rotation.set(w.pitch, w.yaw, 0, 'YXZ'); this.dirty(); }
  look(dx, dy) { const w = this.walk; w.yaw += dx; w.pitch = Math.max(-1.35, Math.min(1.35, w.pitch + dy)); this.pose(); }
  step(t) {
    const w = this.walk, dt = Math.min(.1, (t - (w.t || t)) / 1000); w.t = t; let moved = false; if (Math.abs(w.at - w.eye) > .3) { w.at += (w.eye - w.at) * Math.min(1, dt * 6 + .02); moved = true; }
    const l = Math.hypot(w.mx, w.my); if (l > .05) { const k = 125 * dt / Math.max(1, l), s = Math.sin(w.yaw), c = Math.cos(w.yaw), dx = (w.mx * c - w.my * s) * k, dz = (-w.mx * s - w.my * c) * k, x0 = w.x, z0 = w.z; if (w.free(x0 + dx, z0, x0, z0)) w.x += dx; if (w.free(w.x, z0 + dz, w.x, z0)) w.z += dz; moved ||= w.x !== x0 || w.z !== z0; }
    if (moved) this.pose();
  }
  leave() { this.walk = null; this.O.enabled = true; this.cam.up.set(0, 1, 0); this.go('all'); }
  /* ---------- camera ---------- */
  go(v) {
    this.view = v; if (!this.P) return; const W = this.P.W / 100, D = this.P.D / 100, H = this.P.H / 100, a = this.cam.aspect, t = a < 1, k = t ? 1.2 / Math.max(a, .5) : Math.max(1, 1.35 / a);
    const q = { all: [[-2.05 * k + W * .2, H + 1.5 * k, D + 3 * k], [W * .5, .75, D * .42], 40], top: [[W / 2, 13.8 * Math.max(1, 1.13 / a), D / 2 + .02], [W / 2, 0, D / 2], 17], door: [[W - .74, 1.55, D - .1], [W * .34, .9, D * .15], t ? 82 : 62], bed: [[W * .4, 1.3, .3], [W * .44, 1.15, D], t ? 84 : 66], win: [[.25, 1.6, D * .66], [W, .95, D * .4], t ? 84 : 66] }[v];
    this.cam.fov = q[2]; this.cam.updateProjectionMatrix(); this.cam.position.set(...q[0]); this.O.target.set(...q[1]); this.O.update(); this.dirty();
  }
  ray(e) { const b = this.R.domElement.getBoundingClientRect(), r = this.rc ||= new THREE.Raycaster(); r.setFromCamera(new THREE.Vector2((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2), this.cam); return r.ray; }
  pick(e, sel) { this.ray(e); this.root.updateMatrixWorld(true); const s = sel && this.items.get(sel); if (s && s.visible && this.rc.intersectObject(s, true).length) return sel; const h = this.rc.intersectObjects([...this.items.values()].filter(g => g.visible), true); if (!h.length) return null; let o = h[0].object; while (!o.userData.it) o = o.parent; return o.userData.it.id; }
  onPlane(e, y) { const p = new THREE.Vector3(); return this.ray(e).intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -y / 100), p) ? [p.x * 100, p.z * 100] : null; }
  // Point on a vertical wall plane, used to drag things that hang on walls
  onWall(e, it) { const a = it.r * Math.PI / 180, n = new THREE.Vector3(Math.sin(a), 0, Math.cos(a)), p = new THREE.Vector3(); return this.ray(e).intersectPlane(new THREE.Plane().setFromNormalAndCoplanarPoint(n, new THREE.Vector3(it.x / 100, 0, it.z / 100)), p) ? [p.x * 100, p.y * 100, p.z * 100] : null; }
  /* ---------- overlay: outlines and distances ---------- */
  overlay(sel, bad, dist, room) {
    this.oroot.traverse(o => { o.geometry && o.geometry.dispose(); if (o.isSprite) { o.material.map.dispose(); o.material.dispose(); } }); this.oroot.clear();
    const box = (i, c) => { const l = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(i.w + 1.5, i.h + 1.5, i.d + 1.5)), new THREE.LineBasicMaterial({ color: c })); l.position.set(i.x, (i.y || 0) + i.h / 2, i.z); l.rotation.y = i.r * Math.PI / 180; this.oroot.add(l); };
    for (const i of bad) if (i !== sel) box(i, '#d2401a'); if (sel) box(sel, bad.includes(sel) ? '#d2401a' : '#ffffff');
    const line = (x1, y1, z1, x2, y2, z2, txt, big) => { const L = Math.hypot(x2 - x1, z2 - z1); if (L < 3) return; const m = new THREE.Mesh(new THREE.BoxGeometry(L, 1.2, 1.2), new THREE.MeshBasicMaterial({ color: '#4b3a57' })); m.position.set((x1 + x2) / 2, (y1 + y2) / 2, (z1 + z2) / 2); m.rotation.y = -Math.atan2(z2 - z1, x2 - x1); this.oroot.add(m); const c = document.createElement('canvas'); c.width = 224; c.height = 72; const g = c.getContext('2d'); g.fillStyle = '#4b3a57'; g.beginPath(); g.roundRect(2, 2, 220, 68, 18); g.fill(); g.fillStyle = '#fff'; g.font = '600 42px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, 112, 38); const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx, toneMapped: false, depthTest: false, sizeAttenuation: false })); const z = (big ? 74 : 64) / this.stage.clientHeight * 200 * Math.tan(this.cam.fov * Math.PI / 360); s.scale.set(z, z * 72 / 224, 1); s.position.copy(m.position); s.renderOrder = 5; this.oroot.add(s); };
    for (const d of dist) line(...d); if (room) { const { W, D } = this.P; line(0, 1, -12, W, 1, -12, W + ' cm', 1); line(W + 12, 1, 0, W + 12, 1, D, D + ' cm', 1); }
    if (this.n > 0) this.n = Math.min(this.n, FRAMES - 1); 
  }
}
