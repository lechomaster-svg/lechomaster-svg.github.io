// Gra - things that can be knocked about: small rigid bodies (points against the flat, spheres against each other) and swinging lamps
// v3.3 (2026-12-29)
// Author: Marcin Lechowicz
import * as THREE from 'three';
import { ROOMS, BLOCKS, HOLES } from './plan.js?v=3.3';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), inR = (r, x, z, e = 0) => x > r[0] - e && x < r[2] + e && z > r[1] - e && z < r[3] + e, H = 1 / 240, G = 9.81, PLAYER = .17;
const t1 = V(), t2 = V(), t3 = V(), t4 = V(), n0 = V();
export class Props {
  constructor(c) { // c: list (from the model), groups, solids, doors, w (player), light, room(x, z), max, dirty, moved, sound(kind, speed, x, z)
    Object.assign(this, c); this.all = []; this.lamps = []; this.last = [this.w.x, this.w.z]; this.pv = V(); this.k = 0;
    for (const p of this.list) { const g = this.groups.get(p.id), m = new THREE.Matrix4().fromArray(p.m4), x = V(), q = new THREE.Quaternion(); m.decompose(x, q, V()); x.multiplyScalar(.01); g.position.copy(x); g.quaternion.copy(q);
      if (p.swing) { this.lamps.push({ ...p, g, x, a: V(), v: V(), L: p.len / 100, R: p.r / 100 }); continue; }
      const pts = p.pts.map(a => V(...a).multiplyScalar(.01)), sph = p.sph.map(a => ({ c: V(a[0], a[1], a[2]).multiplyScalar(.01), r: a[3] / 100 })), box = new THREE.Box3().setFromPoints(pts), s = box.getSize(V()).multiplyScalar(.42), b = { ...p, g, pts, sph, box, im: 1 / p.mass, ii: V(3 / (p.mass * (s.y * s.y + s.z * s.z)), 3 / (p.mass * (s.x * s.x + s.z * s.z)), 3 / (p.mass * (s.x * s.x + s.y * s.y))), x: x.clone(), q: q.clone(), v: V(), o: V(), x0: x, q0: q, on: false, still: 0, mix: 0, snd: 0, R: Math.max(...pts.map(a => a.length())), iq: new THREE.Quaternion() };
      b.lit = g.children.filter(o => o.geometry.attributes.irrD).map(o => { const a = o.geometry.attributes, f = t => { const s = [0, 0, 0], d = t.array; for (let i = 0; i < d.length; i++) s[i % 3] += (d[i] / 255) ** 2; return s.map(v => v * 3 / d.length); }; return { a, d0: a.irrD.array.slice(), e0: a.irrE.array.slice(), md: f(a.irrD), me: f(a.irrE) }; }); b.r0 = this.room(x.x * 100, x.z * 100) || 'salon'; this.all.push(b); }
    // Fixed boxes: furniture, plus finer shapes where things lie on top. [centre x, z, cos, sin, half w, half d, bottom, top]
    this.boxes = []; const add = (x, z, r, w, d, y0, y1) => { const a = r * Math.PI / 180; this.boxes.push([x / 100, z / 100, Math.cos(a), Math.sin(a), w / 200, d / 200, y0 / 100, y1 / 100]); };
    for (const s of this.solids) { if (s.flat || s.d < 3) continue; const a = s.r * Math.PI / 180, k = Math.cos(a), n = Math.sin(a), sub = (lz, d, y1) => add(s.x + lz * n, s.z + lz * k, s.r, s.w, d, 0, y1);
      if (s.n === 'Łóżko') { sub(-s.d / 2 + 5.5, 11, s.h); sub(5, s.d - 10, 62); } else if (s.id === 'bench') { sub(-s.d / 2 + 9, 18, 80); sub(8, s.d - 16, 47); } else add(s.x, s.z, s.r, s.w, s.d, s.y, s.y + s.h); }
    for (const r of BLOCKS) add((r[0] + r[2]) / 2, (r[1] + r[3]) / 2, 0, r[2] - r[0], r[3] - r[1], -10, 300); for (const r of this.rads) this.boxes.push([(r.min.x + r.max.x) / 2, (r.min.z + r.max.z) / 2, 1, 0, (r.max.x - r.min.x) / 2, (r.max.z - r.min.z) / 2, r.min.y, r.max.y]);
    this.rects = Object.values(ROOMS).flatMap(r => r.r.map(q => (r.out ? [q[0] + 7, q[1] + 7, q[2] + 1, q[3] - 7] : [q[0] - .5, q[1] - .5, q[2] + .5, q[3] + .5]).map(v => v / 100)));
    this.gates = HOLES.filter(h => h.y[0] === 0 && h.id !== 'd0').map(h => { const r = h.r.slice(); if (h.id === 'b1') r[1] = 1102; const X = r[2] - r[0] > r[3] - r[1]; return { id: h.id, r: (X ? [r[0] + 6, r[1] - 2, r[2] - 6, r[3] + 2] : [r[0] - 2, r[1] + 6, r[2] + 2, r[3] - 6]).map(v => v / 100) }; });
  }
  reset() { for (const b of this.all) { b.x.copy(b.x0); b.q.copy(b.q0); b.v.set(0, 0, 0); b.o.set(0, 0, 0); b.on = false; b.mix = 0; for (const l of b.lit) { l.a.irrD.array.set(l.d0); l.a.irrE.array.set(l.e0); l.a.irrD.needsUpdate = l.a.irrE.needsUpdate = true; } this.pose(b); } for (const l of this.lamps) { l.a.set(0, 0, 0); l.v.set(0, 0, 0); l.g.rotation.set(0, 0, 0); } this.moved(); }
  pose(b) { b.g.position.copy(b.x); b.g.quaternion.copy(b.q); }
  area() { return this.rects.concat(this.gates.filter(g => this.doors.get(g.id).isOpen).map(g => g.r)); }
  /* ---------- aiming and hitting ---------- */
  // Nearest thing on a ray within reach (metres), or null; loose = also things close to the ray
  aim(ray, reach, loose = 0) {
    const w = this.w, R = this.area(), clear = p => { const x = w.x / 100, z = w.z / 100, n = Math.ceil(Math.hypot(p.x - x, p.z - z) / .06); for (let i = 1; i < n; i++) { const a = x + (p.x - x) * i / n, c = z + (p.z - z) * i / n; if (!R.some(r => inR(r, a, c, .02))) return false; } return true; }; let best = null, bd = 1e9;
    const take = (p, o, extra) => { const d = Math.hypot(p.x - w.x / 100, p.z - w.z / 100); if (d > reach || p.distanceTo(ray.origin) + extra >= bd || !clear(p)) return; bd = p.distanceTo(ray.origin) + extra; best = p; best.prop = o; };
    for (const b of this.all) { const iq = b.q.clone().invert(), l = new THREE.Ray(ray.origin.clone().sub(b.x).applyQuaternion(iq), ray.direction.clone().applyQuaternion(iq)), p = l.intersectBox(b.box.clone().expandByScalar(.02), V()); if (p) take(p.applyQuaternion(b.q).add(b.x), b, 0); else if (loose) { const c = ray.closestPointToPoint(b.x, V()), d = c.distanceTo(b.x), t = c.distanceTo(ray.origin); if (d < b.R * .6 + t * loose && t > .1) take(b.x.clone(), b, d * 2); } }
    for (const l of this.lamps) { const c = this.bulb(l), p = ray.intersectSphere(new THREE.Sphere(c, l.R * (loose ? 1.25 : 1.05)), V()); if (p) take(p, l, 0); } return best;
  }
  bulb(l) { return V(0, -l.L, 0).applyEuler(l.g.rotation).add(l.x); }
  wake(b) { if (b.on) return; b.on = true; b.still = 0; for (const c of this.all) if (!c.on && c.x.distanceTo(b.x) < b.R + c.R && this.touch(b, c, .015)) this.wake(c); }
  touch(a, b, e) { for (const s of a.sph) for (const u of b.sph) if (t1.copy(s.c).applyQuaternion(a.q).add(a.x).distanceTo(t2.copy(u.c).applyQuaternion(b.q).add(b.x)) < s.r + u.r + e) return true; return false; }
  hit(b, p, k = 1) { // p = point hit, in metres
    const w = this.w, d = V(p.x - w.x / 100, 0, p.z - w.z / 100); if (d.length() < .05) d.set(-Math.sin(w.yaw), 0, -Math.cos(w.yaw)); d.normalize().add(V(-Math.sin(w.yaw), 0, -Math.cos(w.yaw)).multiplyScalar(.5)).normalize();
    if (b.swing) { const f = 4.2 * k; b.v.x -= d.z * f; b.v.z += d.x * f; b.busy = true; this.sound(b.snd0, 1.4, b.x); return this.dirty(); }
    // A wall or a back rest right behind: it glances off to the side and a little back
    { const at = u => { const x = b.x.x + d.x * u, z = b.x.z + d.z * u, y = b.x.y; return !this.area().some(r => inR(r, x, z)) || this.boxes.some(o => { if (y < o[6] || y > o[7]) return false; const p = x - o[0], q = z - o[1]; return Math.abs(p * o[2] - q * o[3]) < o[4] && Math.abs(p * o[3] + q * o[2]) < o[5]; }); }; if ([.12, .22, .32].some(at)) { const s = Math.random() < .5 ? 1 : -1; d.set(d.z * s * .9 - d.x * .5, 0, -d.x * s * .9 - d.z * .5).normalize(); } else { const t = Math.random() * .7 - .35, c = Math.cos(t), n = Math.sin(t); d.set(d.x * c + d.z * n, 0, d.z * c - d.x * n); } }
    this.wake(b); const J = d.clone(); J.y = .34; J.multiplyScalar(b.mass * b.kick * k); const r = p.clone().sub(b.x).multiplyScalar(.75); this.push(b, r, J); b.o.clampLength(0, 14); this.sound(b.snd0, 2.2 * k, b.x); this.dirty();
  }
  // Slipper that lands on the floor next to something
  near(x, z) { let best = null, bd = .13; for (const b of this.all) { if (Math.hypot(b.x.x - x, b.x.z - z) > b.R + .15) continue; for (const a of b.pts) { t1.copy(a).applyQuaternion(b.q).add(b.x); if (t1.y > .3) continue; const d = Math.hypot(t1.x - x, t1.z - z); if (d < bd) { bd = d; best = t1.clone(); best.prop = b; } } } return best; }
  /* ---------- physics ---------- */
  spin(b, a, out) { return out.copy(a).applyQuaternion(b.iq).multiply(b.ii).applyQuaternion(b.q); }
  push(b, r, J) { b.iq.copy(b.q).invert(); b.v.addScaledVector(J, b.im); b.o.add(this.spin(b, t3.crossVectors(r, J), t4)); }
  // One contact: r from the centre of mass, n pointing out of the obstacle; vo = speed of the obstacle
  contact(b, r, n, vo) {
    const vp = t1.crossVectors(b.o, r).add(b.v); if (vo) vp.sub(vo); const vn = vp.dot(n); if (vn >= 0) return 0;
    const den = b.im + t2.crossVectors(this.spin(b, t3.crossVectors(r, n), t4), r).dot(n), jn = -(1 + (vn < -.5 ? b.bounce : 0)) * vn / den, tx = vp.x - vn * n.x, ty = vp.y - vn * n.y, tz = vp.z - vn * n.z, s = Math.hypot(tx, ty, tz), J = V(n.x * jn, n.y * jn, n.z * jn);
    if (s > 1e-5) { const u = V(tx / s, ty / s, tz / s), d2 = b.im + t2.crossVectors(this.spin(b, t3.crossVectors(r, u), t4), r).dot(u); J.addScaledVector(u, -Math.min(b.grip * jn, s / d2)); }
    this.push(b, r, J); return -vn;
  }
  step(b, R, leaves) {
    b.v.y -= G * H; const dl = 1 - .25 * H, da = 1 - b.damp * H; b.v.multiplyScalar(dl); b.o.multiplyScalar(da); b.x.addScaledVector(b.v, H); const w = b.o, q = b.q; q.set(q.x + .5 * H * (w.x * q.w + w.y * q.z - w.z * q.y), q.y + .5 * H * (w.y * q.w + w.z * q.x - w.x * q.z), q.z + .5 * H * (w.z * q.w + w.x * q.y - w.y * q.x), q.w - .5 * H * (w.x * q.x + w.y * q.y + w.z * q.z)).normalize(); b.iq.copy(q).invert();
    const fx = V(), r = V(), n = V(), hard = (d) => { fx.x = Math.abs(n.x * d) > Math.abs(fx.x) ? n.x * d : fx.x; fx.y = Math.abs(n.y * d) > Math.abs(fx.y) ? n.y * d : fx.y; fx.z = Math.abs(n.z * d) > Math.abs(fx.z) ? n.z * d : fx.z; }; let loud = 0, any = false; const px = this.w.x / 100, pz = this.w.z / 100, tall = this.w.at / 100 + .1;
    const boxes = b.nearBoxes;
    b.odd = !b.odd; const N = b.pts.length; for (let i = 0; i < N; i++) { const a = b.pts[b.odd ? i : N - 1 - i]; // both orders in turn, so that nothing creeps to one side
      r.copy(a).applyQuaternion(q); const x = b.x.x + r.x, y = b.x.y + r.y, z = b.x.z + r.z;
      if (y < 0) { n.set(0, 1, 0); hard(-y); loud = Math.max(loud, this.contact(b, r, n)); any = true; }
      for (const o of boxes) { if (y < o[6] || y > o[7]) continue; const p = x - o[0], s = z - o[1], lx = p * o[2] - s * o[3], lz = p * o[3] + s * o[2], dx = o[4] - Math.abs(lx), dz = o[5] - Math.abs(lz); if (dx < 0 || dz < 0) continue; const up = o[7] - y, dn = o[6] > .05 ? y - o[6] : 9, m = Math.min(dx, dz, up, dn); if (m === up) n.set(0, 1, 0); else if (m === dn) n.set(0, -1, 0); else if (m === dx) { const g = Math.sign(lx); n.set(g * o[2], 0, -g * o[3]); } else { const g = Math.sign(lz); n.set(g * o[3], 0, g * o[2]); } hard(Math.min(m, .06)); loud = Math.max(loud, this.contact(b, r, n)); any = true; }
      // Walls: the point must stay inside a room or an open doorway
      let cd = 1e9, cx = 0, cz = 0; for (const o of R) { const ax = Math.max(o[0], Math.min(o[2], x)), az = Math.max(o[1], Math.min(o[3], z)), d = Math.hypot(ax - x, az - z); if (d < cd) { cd = d; cx = ax; cz = az; if (!d) break; } } if (cd > 1e-6) { n.set((cx - x) / cd, 0, (cz - z) / cd); hard(Math.min(cd, .06)); loud = Math.max(loud, this.contact(b, r, n)); }
      for (const d of leaves) { if (y > 2) continue; const c = Math.cos(d.a), s = -Math.sin(d.a), p = x - d.x / 100, e = z - d.z / 100, u = p * c + e * s; if (u < 0 || u > d.w / 100) continue; const v = -p * s + e * c, m = .035 - Math.abs(v); if (m < 0) continue; const g = Math.sign(v) || 1; n.set(-s * g, 0, c * g); hard(m); loud = Math.max(loud, this.contact(b, r, n)); }
      const ex = x - px, ez = z - pz, ed = Math.hypot(ex, ez); if (ed < PLAYER && y < tall) { n.set(ex / (ed || 1), .05, ez / (ed || 1)).normalize(); hard(Math.min(.02, PLAYER - ed)); this.contact(b, r, n, this.pv); any = true; }
    }
    b.x.addScaledVector(fx, .22); if (b.v.lengthSq() > 64) b.v.setLength(8);
    if (loud > .45 && b.snd <= 0) { b.snd = .09; this.sound(b.snd0, loud, b.x); }
    const slow = b.v.lengthSq() < .0025 && b.o.lengthSq() < .06; b.still = slow && any ? b.still + H : 0; if (any) { b.o.multiplyScalar(1 - (b.roll + (b.o.lengthSq() < .5 ? 8 : 0)) * H); if (b.v.lengthSq() < .01) b.v.multiplyScalar(1 - 6 * H); }
    if (b.still > .35) { b.on = false; b.v.set(0, 0, 0); b.o.set(0, 0, 0); } if (!(b.x.y > -1 && b.x.y < 4)) { b.x.copy(b.x0); b.q.copy(b.q0); b.v.set(0, 0, 0); b.o.set(0, 0, 0); b.on = false; }
  }
  pair(a, b) {
    for (const s of a.sph) for (const u of b.sph) { const p = V().copy(s.c).applyQuaternion(a.q).add(a.x), q = V().copy(u.c).applyQuaternion(b.q).add(b.x), n = p.clone().sub(q), d = n.length(), m = s.r + u.r - d; if (m <= 0 || d < 1e-4) continue; n.multiplyScalar(1 / d); const c = q.clone().addScaledVector(n, u.r), ra = c.clone().sub(a.x), rb = c.clone().sub(b.x), va = V().crossVectors(a.o, ra).add(a.v), vb = V().crossVectors(b.o, rb).add(b.v), vn = va.clone().sub(vb).dot(n); if (vn < -.25) this.wake(b);
      if (vn < 0) { a.iq.copy(a.q).invert(); b.iq.copy(b.q).invert(); const K = (o, r) => o.im + V().crossVectors(this.spin(o, V().crossVectors(r, n), V()), r).dot(n), j = -vn / (K(a, ra) + (b.on ? K(b, rb) : 0)), J = n.clone().multiplyScalar(j); this.push(a, ra, J); if (b.on) this.push(b, rb, J.negate()); a.v.multiplyScalar(.999); }
      a.x.addScaledVector(n, Math.min(m, .02) * (b.on ? .04 : .08)); if (b.on) b.x.addScaledVector(n, -Math.min(m, .02) * .04); }
  }
  update(dt) {
    const w = this.w, px = w.x / 100, pz = w.z / 100, jump = Math.hypot(w.x - this.last[0], w.z - this.last[1]) > 60; this.pv.set(jump || !dt ? 0 : (w.x - this.last[0]) / 100 / dt, 0, jump || !dt ? 0 : (w.z - this.last[1]) / 100 / dt).clampLength(0, 1.6); this.last = [w.x, w.z];
    if (this.pv.lengthSq() > .01) for (const b of this.all) if (!b.on && Math.hypot(b.x.x - px, b.x.z - pz) < b.R + PLAYER) for (const a of b.pts) { t1.copy(a).applyQuaternion(b.q).add(b.x); if (t1.y < w.at / 100 && Math.hypot(t1.x - px, t1.z - pz) < PLAYER) { this.wake(b); break; } }
    for (const l of this.lamps) if (l.busy) { for (let i = 0; i < 4; i++) { const h = dt / 4; for (const k of ['x', 'z']) { l.v[k] += (-G / l.L * Math.sin(l.a[k]) - .75 * l.v[k]) * h; l.a[k] = Math.max(-.95, Math.min(.95, l.a[k] + l.v[k] * h)); } } if (l.v.length() + l.a.length() < .006) { l.busy = false; l.a.set(0, 0, 0); l.v.set(0, 0, 0); } l.g.rotation.set(l.a.x, 0, l.a.z); this.moved(); }
    let on = this.all.filter(b => b.on); if (!on.length) return; const R = this.area(), leaves = [...this.doors.values()].filter(d => !d.win && !d.lock), n = Math.max(1, Math.min(14, Math.round(dt / H)));
    for (const b of on) { const e = b.R + .3; b.nearBoxes = this.boxes.filter(o => Math.hypot(o[0] - b.x.x, o[1] - b.x.z) < Math.hypot(o[4], o[5]) + e); b.R1 = R.filter(o => inR(o, b.x.x, b.x.z, e)); if (!b.R1.length) b.R1 = R; b.lv = leaves.filter(d => Math.hypot(d.x / 100 - b.x.x, d.z / 100 - b.x.z) < d.w / 100 + e); b.snd -= dt; }
    for (let i = 0; i < n; i++) { for (const b of on) if (b.on) { if (!b.nearBoxes) { b.nearBoxes = this.boxes; b.R1 = R; b.lv = leaves; } this.step(b, b.R1, b.lv); } if (i % 2) continue; on = this.all.filter(b => b.on); for (const a of on) for (const b of this.all) if (a !== b && (!b.on || a.id < b.id) && a.x.distanceTo(b.x) < a.R + b.R) this.pair(a, b); }
    for (const b of this.all) if (b.on || on.includes(b)) { this.pose(b); b.mix = Math.min(1, b.mix + dt * 2.5); } if (this.k++ % 2 === 0) for (const b of on) this.relight(b); this.moved(); this.dirty();
  }
  // Baked light belongs to the first position; once something moves, its light is taken from the room it is in
  relight(b) {
    const r = this.room(b.x.x * 100, b.x.z * 100) || b.r0, k = [0, 1].map(i => Math.max(.3, Math.min(3, this.light[r][i] / this.light[b.r0][i]))), m = b.mix, up = V(0, 1, 0).applyQuaternion(b.q.clone().invert());
    for (const l of b.lit) { const N = l.a.normal.array, D = l.a.irrD.array, E = l.a.irrE.array; for (let i = 0; i < D.length; i += 3) { const y = .66 + .36 * (N[i] * up.x + N[i + 1] * up.y + N[i + 2] * up.z) / 127; for (let j = 0; j < 3; j++) { D[i + j] = l.d0[i + j] * (1 - m) + m * 255 * Math.sqrt(Math.min(1, l.md[j] * y * k[0])); E[i + j] = l.e0[i + j] * (1 - m) + m * 255 * Math.sqrt(Math.min(1, l.me[j] * y * k[1])); } } l.a.irrD.needsUpdate = l.a.irrE.needsUpdate = true; }
  }
}
