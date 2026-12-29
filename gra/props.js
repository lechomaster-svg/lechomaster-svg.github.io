// Gra - things that can be knocked about: small rigid bodies (solid shapes against the flat, the door leaves and each other) and swinging lamps
// v3.4 (2026-12-29)
// Author: Marcin Lechowicz
import * as THREE from 'three';
import { ROOMS, BLOCKS, HOLES } from './plan.js?v=3.4';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), inR = (r, x, z, e = 0) => x > r[0] - e && x < r[2] + e && z > r[1] - e && z < r[3] + e, H = 1 / 240, G = 9.81, PLAYER = .17;
/* ---------- solid shapes, in metres round the centre of mass ----------
   sd(x, y, z) = depth below the surface (negative inside), N = the way out */
const N = V(), M = V(), clampN = (v, a, b) => v < a ? a : v > b ? b : v;
const cone = (y0, y1, r0, r1, x0 = 0) => (x, y, z) => { x -= x0; const c = Math.hypot(x, z) || 1e-6, t = clampN((y - y0) / (y1 - y0), 0, 1), a = c - (r0 + (r1 - r0) * t), u = y - y1, d = y0 - y, e = Math.max(u, d); if (a > e) N.set(x / c, 0, z / c); else N.set(0, u > d ? 1 : -1, 0); return a > 0 && e > 0 ? Math.hypot(a, e) : Math.max(a, e); };
const slab = (a, b) => (x, y, z) => { let m = -1e9, out = 0; const p = [x, y, z]; for (let i = 0; i < 3; i++) { const u = p[i] - b[i], d = a[i] - p[i], e = Math.max(u, d); if (e > 0) out += e * e; if (e > m) { m = e; N.set(0, 0, 0).setComponent(i, u > d ? 1 : -1); } } return out ? Math.sqrt(out) : m; };
const cushion = (a, b, t) => { const T = q => t * Math.sqrt(Math.max(0, 1 - q * q * q)); const f = (x, y, z) => { const q = Math.pow((x / a) ** 4 + (z / b) ** 4, .25), u = Math.abs(y) - T(q), e = (q - 1) * b; if (e > u) N.set(x / (a * a), 0, z / (b * b)).normalize(); else N.set(x * .5 / a * q, Math.sign(y) || 1, z * .5 / b * q).normalize(); return Math.max(u, e); }; f.T = (x, z) => T(Math.min(1, Math.pow((x / a) ** 4 + (z / b) ** 4, .25))); return f; };
const line = (n, f) => [...Array(n)].map((_, i) => f(n > 1 ? i / (n - 1) : .5)), tube = (y0, y1, r0, r1, n, k, x0 = 0) => line(n, t => line(k + 1, u => { const a = u * 6.2832, q = r0 + (r1 - r0) * t; return [x0 + Math.cos(a) * q, y0 + (y1 - y0) * t, Math.sin(a) * q, 0]; }).slice(0, k)).flat();
// parts = distance functions, dots = [x, y, z, radius] that feel for the other things
function solid(b) {
  const lo = b.box.min, hi = b.box.max, cy = -lo.y, id = b.id;
  if (id.startsWith('pil')) { const a = hi.x * 1.03, c = hi.z * 1.03, f = cushion(a, c, hi.y * 1.12), dots = []; for (let i = -4; i <= 4; i++) for (let j = -3; j <= 3; j++) { const x = i / 4 * a * .96, z = j / 3 * c * .96, t = f.T(x, z); dots.push([x, 0, z, t * .92]); } return { parts: [f], dots }; }
  if (id === 'lamp') return { parts: [cone(-cy, .018 - cy, .063, .063), cone(.018 - cy, .27 - cy, .023, .023), cone(.26 - cy, hi.y, .13, .091)], dots: [...tube(-cy, .018 - cy, .063, .063, 2, 12), ...line(7, t => [0, .03 - cy + .22 * t, 0, .023]), ...tube(.26 - cy, hi.y, .13, .091, 5, 14)] };
  if (id === 'bucket') return { parts: [cone(-cy, hi.y, .088, .114)], dots: tube(-cy, hi.y, .088, .114, 5, 14) };
  if (id === 'plant') { const k = cy / .09, y = v => v * k - cy; return { parts: [cone(y(0), y(.15), .064 * k, .08 * k), cone(y(.15), y(.38), .07 * k, .055 * k)], dots: [...tube(y(0), y(.15), .064 * k, .08 * k, 4, 12), ...tube(y(.2), y(.38), .07 * k, .055 * k, 3, 8)] }; }
  if (id === 'yoga') return { parts: [cone(-cy, hi.y, .07, .07)], dots: tube(-cy, hi.y, .07, .07, 9, 10) };
  if (id === 'broom') { const a = [lo.x, -cy, -.075], c = [hi.x, .13 - cy, .075]; return { parts: [slab(a, c), cone(.13 - cy, hi.y, .012, .012)], dots: [...line(8, i => [i < .5 ? a[0] : c[0], Math.round(i * 7) & 1 ? a[1] : c[1], Math.round(i * 7) & 2 ? a[2] : c[2], 0]), ...line(5, i => [0, .06 - cy, -.06 + .12 * i, .024]), ...line(28, i => [0, .14 - cy + (hi.y + cy - .15) * i, 0, .012])] }; }
  const a = lo.toArray(), c = hi.toArray(), dots = [], h = V().subVectors(hi, lo), n = [h.x, h.y, h.z].map(v => Math.max(2, Math.ceil(v / .06) + 1)); for (let i = 0; i < n[0]; i++) for (let j = 0; j < n[1]; j++) for (let k = 0; k < n[2]; k++) if (!i || !j || !k || i === n[0] - 1 || j === n[1] - 1 || k === n[2] - 1) dots.push([a[0] + h.x * i / (n[0] - 1), a[1] + h.y * j / (n[1] - 1), a[2] + h.z * k / (n[2] - 1), 0]);
  return { parts: [slab(a, c)], dots };
}
const t1 = V(), t2 = V(), t3 = V(), t4 = V(), n0 = V(), VO = V();
export class Props {
  constructor(c) { // c: list (from the model), groups, solids, doors, w (player), light, room(x, z), max, dirty, moved, sound(kind, speed, x, z)
    Object.assign(this, c); this.all = []; this.lamps = []; this.last = [this.w.x, this.w.z]; this.pv = V(); this.k = 0;
    for (const p of this.list) { const g = this.groups.get(p.id), m = new THREE.Matrix4().fromArray(p.m4), x = V(), q = new THREE.Quaternion(); m.decompose(x, q, V()); x.multiplyScalar(.01); g.position.copy(x); g.quaternion.copy(q);
      if (p.swing) { this.lamps.push({ ...p, g, x, a: V(), v: V(), L: p.len / 100, R: p.r / 100 }); continue; }
      const pts = p.pts.map(a => V(...a).multiplyScalar(.01)), box = new THREE.Box3().setFromPoints(pts), s = box.getSize(V()).multiplyScalar(.42), b = { ...p, g, pts, box, im: 1 / p.mass, ii: V(3 / (p.mass * (s.y * s.y + s.z * s.z)), 3 / (p.mass * (s.x * s.x + s.z * s.z)), 3 / (p.mass * (s.x * s.x + s.y * s.y))), x: x.clone(), q: q.clone(), v: V(), o: V(), x0: x, q0: q, on: false, still: 0, mix: 0, snd: 0, R: Math.max(...pts.map(a => a.length())), iq: new THREE.Quaternion() }; b.sh = solid(b); if (b.id === 'broom') for (let y = b.sh.parts.length && .2 + box.min.y; y < box.max.y; y += .05) pts.push(V(0, y, .012), V(0, y, -.012)); if (b.id.startsWith('pil')) for (const d of b.sh.dots) if (d[3] > .03) pts.push(V(d[0], d[3], d[2]), V(d[0], -d[3], d[2])); if (b.id === 'board') for (const d of b.sh.dots) if (Math.abs(d[0]) > .15) pts.push(V(d[0], d[1], d[2])); b.R = Math.max(b.R, ...b.sh.dots.map(d => Math.hypot(d[0], d[1], d[2]) + d[3]));
      b.lit = g.children.filter(o => o.geometry.attributes.irrD).map(o => { const a = o.geometry.attributes, f = t => { const s = [0, 0, 0], d = t.array; for (let i = 0; i < d.length; i++) s[i % 3] += (d[i] / 255) ** 2; return s.map(v => v * 3 / d.length); }; return { a, d0: a.irrD.array.slice(), e0: a.irrE.array.slice(), md: f(a.irrD), me: f(a.irrE) }; }); b.r0 = this.room(x.x * 100, x.z * 100) || 'salon'; this.all.push(b); }
    this.slop = new Map(); for (const a of this.all) for (const b of this.all) if (a.id < b.id) this.slop.set(a.id + b.id, 0);
    // Fixed boxes: furniture, plus finer shapes where things lie on top. [centre x, z, cos, sin, half w, half d, bottom, top]
    this.boxes = []; const add = (x, z, r, w, d, y0, y1) => { const a = r * Math.PI / 180; this.boxes.push([x / 100, z / 100, Math.cos(a), Math.sin(a), w / 200, d / 200, y0 / 100, y1 / 100]); };
    for (const s of this.solids) { if (s.flat || s.d < 3) continue; const a = s.r * Math.PI / 180, k = Math.cos(a), n = Math.sin(a), sub = (lz, d, y1) => add(s.x + lz * n, s.z + lz * k, s.r, s.w, d, 0, y1);
      if (s.n === 'Łóżko') { sub(-s.d / 2 + 5.5, 11, s.h); sub(5, s.d - 10, 62); } else if (s.id === 'bench') { sub(-s.d / 2 + 9, 18, 80); sub(8, s.d - 16, 47); } else add(s.x, s.z, s.r, s.w, s.d, s.y, s.y + s.h); }
    for (const r of BLOCKS) add((r[0] + r[2]) / 2, (r[1] + r[3]) / 2, 0, r[2] - r[0], r[3] - r[1], -10, 300); for (const r of this.rads) this.boxes.push([(r.min.x + r.max.x) / 2, (r.min.z + r.max.z) / 2, 1, 0, (r.max.x - r.min.x) / 2, (r.max.z - r.min.z) / 2, r.min.y, r.max.y]);
    this.rects = Object.values(ROOMS).flatMap(r => r.r.map(q => (r.out ? [q[0] + 7, q[1] + 7, q[2] + 1, q[3] - 7] : [q[0] - .5, q[1] - .5, q[2] + .5, q[3] + .5]).map(v => v / 100)));
    this.gates = HOLES.filter(h => h.y[0] === 0 && h.id !== 'd0').map(h => { const r = h.r.slice(); if (h.id === 'b1') r[1] = 1102; const X = r[2] - r[0] > r[3] - r[1]; return { id: h.id, r: (X ? [r[0] + 6, r[1] - 2, r[2] - 6, r[3] + 2] : [r[0] - 2, r[1] + 6, r[2] + 2, r[3] - 6]).map(v => v / 100) }; });
  }
  // Corners of the furniture and of the doorways feel for the things, too: a flat board has no point of its own there
  corners() {
    const o = this.edge = [], up = (x, z, y0, y1, nx, nz) => { for (let y = y0 + .03; y < Math.min(y1, 2.2); y += .06) o.push([x, y, z, nx, 0, nz]); };
    for (const b of this.boxes) { const [x, z, c, s, w, d, y0, y1] = b, W = (a, e) => [x + a * c + e * s, z - a * s + e * c]; for (const i of [-1, 1]) for (const j of [-1, 1]) { const p = W(i * w, j * d), q = W(i * .7, j * .7); up(p[0], p[1], Math.max(0, y0), y1, q[0] - x, q[1] - z); }
      if (y1 < 2) { const nw = Math.ceil(w * 2 / .06), nd = Math.ceil(d * 2 / .06); for (let i = 0; i <= nw; i++) for (const j of [-1, 1]) { const p = W(-w + 2 * w * i / nw, j * d); o.push([p[0], y1, p[1], 0, 1, 0]); } for (let i = 1; i < nd; i++) for (const j of [-1, 1]) { const p = W(j * w, -d + 2 * d * i / nd); o.push([p[0], y1, p[1], 0, 1, 0]); } } }
    for (const { r } of this.gates) { const X = r[2] - r[0] > r[3] - r[1], e = .012; for (const i of [0, 1]) for (const j of [0, 1]) { const x = r[i * 2], z = r[1 + j * 2]; if (X) up(x, z + (j ? -e : e), 0, 2.05, i ? -.7 : .7, j ? .7 : -.7); else up(x + (i ? -e : e), z, 0, 2.05, i ? .7 : -.7, j ? -.7 : .7); } }
  }
  reset() { for (const a of this.all) for (const b of this.all) if (a.id < b.id) { const m = a.x0.distanceTo(b.x0) < a.R + b.R ? this.rest(a, b) : 0; this.slop.set(a.id + b.id, m); } for (const b of this.all) { b.x.copy(b.x0); b.q.copy(b.q0); b.v.set(0, 0, 0); b.o.set(0, 0, 0); b.on = false; b.mix = 0; for (const l of b.lit) { l.a.irrD.array.set(l.d0); l.a.irrE.array.set(l.e0); l.a.irrD.needsUpdate = l.a.irrE.needsUpdate = true; } this.pose(b); } for (const l of this.lamps) { l.a.set(0, 0, 0); l.v.set(0, 0, 0); l.g.rotation.set(0, 0, 0); } this.moved(); }
  rest(a, b) { const k = [a.x, a.q, b.x, b.q]; a.x = a.x0; a.q = a.q0; b.x = b.x0; b.q = b.q0; const c = this.meet(a, b); [a.x, a.q, b.x, b.q] = k; return c.length ? c[0][2] : 0; }
  // How deep a point (world) sits in b; M = the way out, in the world
  into(b, x, y, z) { t1.set(x - b.x.x, y - b.x.y, z - b.x.z).applyQuaternion(b.iq); const o = b.box, e = .03; if (t1.x < o.min.x - e || t1.x > o.max.x + e || t1.y < o.min.y - e || t1.y > o.max.y + e || t1.z < o.min.z - e || t1.z > o.max.z + e) return 9; let m = 9; const { x: a, y: c, z: d } = t1; for (const f of b.sh.parts) { const v = f(a, c, d); if (v < m) { m = v; M.copy(N); } } M.applyQuaternion(b.q); return m; }
  // Contacts of two things: [point, normal towards a, depth], deepest first
  meet(a, b, e = 0) {
    const out = []; a.iq.copy(a.q).invert(); b.iq.copy(b.q).invert();
    for (const [p, q, k] of [[a, b, 1], [b, a, -1]]) for (const d of p.sh.dots) { t2.set(d[0], d[1], d[2]).applyQuaternion(p.q).add(p.x); if (t2.distanceToSquared(q.x) > (q.R + d[3] + .03) ** 2) continue; const v = d[3] - this.into(q, t2.x, t2.y, t2.z); if (v > -e) out.push([t2.clone().addScaledVector(M, -d[3]), M.clone().multiplyScalar(k), v]); }
    return out.sort((p, q) => q[2] - p[2]);
  }
  // The nearest way out for a thing that is stuck in something: moves and turns it a little
  shift(b, r, n, d) { b.iq.copy(b.q).invert(); const w = this.spin(b, V().crossVectors(r, n), V()), K = b.im + V().crossVectors(w, r).dot(n), l = d / K; b.x.addScaledVector(n, l * b.im); const a = w.multiplyScalar(l * .5).clampLength(0, .03), q = b.q; q.set(q.x + a.x * q.w + a.y * q.z - a.z * q.y, q.y + a.y * q.w + a.z * q.x - a.x * q.z, q.z + a.z * q.w + a.x * q.y - a.y * q.x, q.w - a.x * q.x - a.y * q.y - a.z * q.z).normalize(); }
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
  wake(b) { if (b.on) return; b.on = true; b.still = 0; b.up = 0; b.deep = 0; b.near = b.near || []; for (const c of this.all) if (!c.on && c.x.distanceTo(b.x) < b.R + c.R && this.touch(b, c, .015)) this.wake(c); }
  touch(a, b, e) { return this.meet(a, b, e).length > 0; }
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
    let deep = 0; const fx = V(), r = V(), n = V(), hard = (d) => { if (n.y < .9) deep = Math.max(deep, d - .004); fx.x = Math.abs(n.x * d) > Math.abs(fx.x) ? n.x * d : fx.x; fx.y = Math.abs(n.y * d) > Math.abs(fx.y) ? n.y * d : fx.y; fx.z = Math.abs(n.z * d) > Math.abs(fx.z) ? n.z * d : fx.z; }; let loud = 0, any = false; const px = this.w.x / 100, pz = this.w.z / 100, tall = this.w.at / 100 + .1;
    const boxes = b.nearBoxes;
    b.odd = !b.odd; const N = b.pts.length; for (let i = 0; i < N; i++) { const a = b.pts[b.odd ? i : N - 1 - i]; // both orders in turn, so that nothing creeps to one side
      r.copy(a).applyQuaternion(q); const x = b.x.x + r.x, y = b.x.y + r.y, z = b.x.z + r.z;
      if (y < 0) { n.set(0, 1, 0); hard(-y); loud = Math.max(loud, this.contact(b, r, n)); any = true; }
      for (const o of boxes) { if (y < o[6] || y > o[7]) continue; const p = x - o[0], s = z - o[1], lx = p * o[2] - s * o[3], lz = p * o[3] + s * o[2], dx = o[4] - Math.abs(lx), dz = o[5] - Math.abs(lz); if (dx < 0 || dz < 0) continue; const up = o[7] - y, dn = o[6] > .05 ? y - o[6] : 9, m = Math.min(dx, dz, up, dn); if (m === up) n.set(0, 1, 0); else if (m === dn) n.set(0, -1, 0); else if (m === dx) { const g = Math.sign(lx); n.set(g * o[2], 0, -g * o[3]); } else { const g = Math.sign(lz); n.set(g * o[3], 0, g * o[2]); } hard(Math.min(m, .06)); loud = Math.max(loud, this.contact(b, r, n)); any = true; }
      // Walls: the point must stay inside a room or an open doorway
      let cd = 1e9, cx = 0, cz = 0; for (const o of R) { const ax = Math.max(o[0], Math.min(o[2], x)), az = Math.max(o[1], Math.min(o[3], z)), d = Math.hypot(ax - x, az - z); if (d < cd) { cd = d; cx = ax; cz = az; if (!d) break; } } if (cd > 1e-6) { n.set((cx - x) / cd, 0, (cz - z) / cd); hard(Math.min(cd, .06)); loud = Math.max(loud, this.contact(b, r, n)); }
      for (const d of leaves) { if (y > 2) continue; const p = x - d.X, e = z - d.Z, u = p * d.c + e * d.s; if (u < 0 || u > d.W) continue; const v = -p * d.s + e * d.c, cu = (b.x.x - d.X) * d.c + (b.x.z - d.Z) * d.s, cv = (b.x.z - d.Z) * d.c - (b.x.x - d.X) * d.s, g = cu > -.05 && cu < d.W + .05 && Math.abs(cv) > .01 ? Math.sign(cv) : Math.sign(v) || 1, m = .035 - v * g; if (m < 0 || m > .3) continue; n.set(-d.s * g, 0, d.c * g); hard(Math.min(m, .08)); if (m > deep) deep = m; loud = Math.max(loud, this.contact(b, r, n, d.sp ? VO.set(-d.s, 0, d.c).multiplyScalar(d.sp * u) : null)); any = true; }
      const ex = x - px, ez = z - pz, ed = Math.hypot(ex, ez); if (ed < PLAYER && y < tall) { n.set(ex / (ed || 1), .05, ez / (ed || 1)).normalize(); hard(Math.min(.02, PLAYER - ed)); this.contact(b, r, n, this.pv); any = true; }
    }
    for (const c of b.near) { const m = .002 - this.into(b, c[0], c[1], c[2]); if (m < 0) continue; n.copy(M).negate(); if (n.x * c[3] + n.y * c[4] + n.z * c[5] < -.2) n.negate(); r.set(c[0] - b.x.x, c[1] - b.x.y, c[2] - b.x.z); if (m > deep) deep = m; loud = Math.max(loud, this.contact(b, r, n, c[6])); const k = Math.min(m, .05) * .3; this.shift(b, r, n, k); any = true; }
    b.deep = Math.max(b.deep * .9, deep);
    b.x.addScaledVector(fx, .22); if (b.v.lengthSq() > 64) b.v.setLength(8);
    if (loud > .45 && b.snd <= 0) { b.snd = .09; this.sound(b.snd0, loud, b.x); }
    b.up = (b.up || 0) + H; const slow = (b.deep < .015 || b.up > 5) && b.v.lengthSq() < (b.up > 6 ? .02 : .0025) && b.o.lengthSq() < (b.up > 6 ? 1.2 : .06); b.still = slow && any ? b.still + H : 0; if (any) { b.o.multiplyScalar(1 - (b.roll + (b.o.lengthSq() < .5 ? 8 : 0)) * H); if (b.v.lengthSq() < .01) b.v.multiplyScalar(1 - 6 * H); }
    if (b.still > .35) { b.on = false; b.v.set(0, 0, 0); b.o.set(0, 0, 0); } if (!(b.x.y > -1 && b.x.y < 4)) { b.x.copy(b.x0); b.q.copy(b.q0); b.v.set(0, 0, 0); b.o.set(0, 0, 0); b.on = false; }
  }
  pair(a, b) {
    const key = a.id < b.id ? a.id + b.id : b.id + a.id, soft = a.id.startsWith('pil') && b.id.startsWith('pil') ? .012 : .003; let C = this.meet(a, b); const top = C.length ? C[0][2] : 0; let slop = this.slop.get(key); if (top < slop) this.slop.set(key, slop = Math.max(0, top)); slop = Math.max(slop, soft); if (!C.length) return; C = C.slice(0, 6);
    if (!b.on && top > slop + .008) this.wake(b); a.deep = Math.max(a.deep, top - slop); if (b.on) b.deep = Math.max(b.deep, top - slop);
    for (const [c, n, m] of C) { if (m < slop * .5) continue; const ra = c.clone().sub(a.x), rb = c.clone().sub(b.x), rel = V().crossVectors(a.o, ra).add(a.v).sub(V().crossVectors(b.o, rb)).sub(b.v), vn = rel.dot(n); if (vn < -.25) this.wake(b); if (vn >= 0) continue; a.iq.copy(a.q).invert(); b.iq.copy(b.q).invert();
      const K = (o, r, u) => o.im + V().crossVectors(this.spin(o, V().crossVectors(r, u), V()), r).dot(u), j = -vn / (K(a, ra, n) + (b.on ? K(b, rb, n) : 0)), J = n.clone().multiplyScalar(j), u = rel.addScaledVector(n, -vn), s = u.length(); if (s > 1e-4) { u.multiplyScalar(1 / s); J.addScaledVector(u, -Math.min(.4 * j, s / (K(a, ra, u) + (b.on ? K(b, rb, u) : 0)))); } this.push(a, ra, J); if (b.on) this.push(b, rb, J.negate()); if (-vn > .8 && a.snd <= 0) { a.snd = .12; this.sound(a.snd0, -vn, a.x); } }
    const w = b.on ? a.im / (a.im + b.im) : 1; for (const [c, n, m] of C.slice(0, 3)) { const d = Math.min(m - slop * .8, .03) * .16; if (d <= 0) break; this.shift(a, c.clone().sub(a.x), n, d * w); if (b.on) this.shift(b, c.clone().sub(b.x), n.clone().negate(), d * (1 - w)); }
  }
  // Would the leaf of door d at angle a run into something that cannot get away?
  jam(d, a) { const c = Math.cos(a), s = -Math.sin(a), X = d.x / 100, Z = d.z / 100, W = d.w / 100; for (const b of this.all) { if (Math.hypot(b.x.x - X, b.x.z - Z) > W + b.R) continue; const cu = (b.x.x - X) * c + (b.x.z - Z) * s, cv = (b.x.z - Z) * c - (b.x.x - X) * s; if (cu < 0 || cu > W + .05) continue; const g = Math.sign(cv) || 1; for (const p of b.sh.dots) { t1.set(p[0], p[1], p[2]).applyQuaternion(b.q).add(b.x); if (t1.y > 2) continue; const u = (t1.x - X) * c + (t1.z - Z) * s, m = .035 + p[3] - ((t1.z - Z) * c - (t1.x - X) * s) * g; if (u > 0 && u < W && m > .05 && m < .4) return true; } } return false; }
  // Does something that was knocked over lie here? (cm)
  lies(x, z, e = 16) { x /= 100; z /= 100; e /= 100; for (const b of this.all) { if (b.x.distanceToSquared(b.x0) < .02 && Math.abs(b.q.dot(b.q0)) > .98 || Math.hypot(b.x.x - x, b.x.z - z) > b.R + e) continue; for (const d of b.sh.dots) { t1.set(d[0], d[1], d[2]).applyQuaternion(b.q).add(b.x); if (t1.y < 1.3 && Math.hypot(t1.x - x, t1.z - z) < e + d[3]) return true; } } return false; }
  update(dt) {
    const w = this.w, px = w.x / 100, pz = w.z / 100, jump = Math.hypot(w.x - this.last[0], w.z - this.last[1]) > 60; this.pv.set(jump || !dt ? 0 : (w.x - this.last[0]) / 100 / dt, 0, jump || !dt ? 0 : (w.z - this.last[1]) / 100 / dt).clampLength(0, 1.6); this.last = [w.x, w.z];
    if (this.pv.lengthSq() > .01) for (const b of this.all) if (!b.on && Math.hypot(b.x.x - px, b.x.z - pz) < b.R + PLAYER) for (const a of b.pts) { t1.copy(a).applyQuaternion(b.q).add(b.x); if (t1.y < w.at / 100 && Math.hypot(t1.x - px, t1.z - pz) < PLAYER) { this.wake(b); break; } }
    for (const l of this.lamps) if (l.busy) { for (let i = 0; i < 4; i++) { const h = dt / 4; for (const k of ['x', 'z']) { l.v[k] += (-G / l.L * Math.sin(l.a[k]) - .75 * l.v[k]) * h; l.a[k] = Math.max(-.95, Math.min(.95, l.a[k] + l.v[k] * h)); } } if (l.v.length() + l.a.length() < .006) { l.busy = false; l.a.set(0, 0, 0); l.v.set(0, 0, 0); } l.g.rotation.set(l.a.x, 0, l.a.z); this.moved(); }
    if (!this.edge) this.corners(); const D = [...this.doors.values()].filter(d => !d.win && !d.lock); for (const d of D) { d.X = d.x / 100; d.Z = d.z / 100; d.W = d.w / 100; d.c = Math.cos(d.a); d.s = -Math.sin(d.a); const da = d.pa === undefined ? 0 : d.a - d.pa; d.pa = d.a; d.sp = dt && Math.abs(da) > 1e-4 ? clampN(-da / dt, -4, 4) : 0; if (d.sp) for (const b of this.all) if (!b.on) { const u = (b.x.x - d.X) * d.c + (b.x.z - d.Z) * d.s, v = (b.x.z - d.Z) * d.c - (b.x.x - d.X) * d.s; if (u > -b.R && u < d.W + b.R && Math.abs(v) < b.R + .1 && b.sh.dots.some(p => { t1.set(p[0], p[1], p[2]).applyQuaternion(b.q).add(b.x); const a = (t1.x - d.X) * d.c + (t1.z - d.Z) * d.s, e = (t1.z - d.Z) * d.c - (t1.x - d.X) * d.s; return a > 0 && a < d.W && Math.abs(e) < .09 + p[3]; })) this.wake(b); } }
    let on = this.all.filter(b => b.on); if (!on.length) return; const R = this.area(), leaves = D, n = Math.max(1, Math.min(14, Math.round(dt / H)));
    for (const b of on) { const e = b.R + .3; b.nearBoxes = this.boxes.filter(o => Math.hypot(o[0] - b.x.x, o[1] - b.x.z) < Math.hypot(o[4], o[5]) + e); b.R1 = R.filter(o => inR(o, b.x.x, b.x.z, e)); if (!b.R1.length) b.R1 = R; b.lv = leaves.filter(d => Math.hypot(d.x / 100 - b.x.x, d.z / 100 - b.x.z) < d.w / 100 + e); b.snd -= dt; b.near = this.edge.filter(c => Math.hypot(c[0] - b.x.x, c[1] - b.x.y, c[2] - b.x.z) < b.R + .1); for (const d of b.lv) for (const v of [-.02, .02]) for (let y = .03; y < 2; y += .06) { const x = d.X + d.c * d.W - d.s * v, z = d.Z + d.s * d.W + d.c * v; if (Math.hypot(x - b.x.x, y - b.x.y, z - b.x.z) < b.R + .1) b.near.push([x, y, z, d.c, 0, d.s, d.sp ? V(-d.s, 0, d.c).multiplyScalar(d.sp * d.W) : null]); } }
    for (let i = 0; i < n; i++) { for (const b of on) if (b.on) { if (!b.nearBoxes) { b.nearBoxes = this.boxes; b.R1 = R; b.lv = leaves; b.near = this.edge.filter(c => Math.hypot(c[0] - b.x.x, c[1] - b.x.y, c[2] - b.x.z) < b.R + .1); } this.step(b, b.R1, b.lv); } if (i % 2) continue; on = this.all.filter(b => b.on); for (const a of on) for (const b of this.all) if (a !== b && (!b.on || a.id < b.id) && a.x.distanceTo(b.x) < a.R + b.R) this.pair(a, b); }
    for (const b of this.all) if (b.on || on.includes(b)) { this.pose(b); b.mix = Math.min(1, b.mix + dt * 2.5); } if (this.k++ % 2 === 0) for (const b of on) this.relight(b); this.moved(); this.dirty();
  }
  // Baked light belongs to the first position; once something moves, its light is taken from the room it is in
  relight(b) {
    const r = this.room(b.x.x * 100, b.x.z * 100) || b.r0, k = [0, 1].map(i => Math.max(.3, Math.min(3, this.light[r][i] / this.light[b.r0][i]))), m = b.mix, up = V(0, 1, 0).applyQuaternion(b.q.clone().invert());
    for (const l of b.lit) { const N = l.a.normal.array, D = l.a.irrD.array, E = l.a.irrE.array; for (let i = 0; i < D.length; i += 3) { const y = .66 + .36 * (N[i] * up.x + N[i + 1] * up.y + N[i + 2] * up.z) / 127; for (let j = 0; j < 3; j++) { D[i + j] = l.d0[i + j] * (1 - m) + m * 255 * Math.sqrt(Math.min(1, l.md[j] * y * k[0])); E[i + j] = l.e0[i + j] * (1 - m) + m * 255 * Math.sqrt(Math.min(1, l.me[j] * y * k[1])); } } l.a.irrD.needsUpdate = l.a.irrE.needsUpdate = true; }
  }
}
