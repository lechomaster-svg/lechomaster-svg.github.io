// Gra - furniture catalogue: materials, procedural textures and item builders
// Author: Marcin Lechowicz
// All sizes are in centimetres. Item origin = centre of the footprint on the floor, back side towards -Z.
import * as THREE from 'three';
import { mergeGeometries } from './lib/BufferGeometryUtils.js';
import { CLOTH, ART } from './assets.js?v=3.3';
import { RoundedBoxGeometry } from './lib/RoundedBoxGeometry.js';

/* ---------- procedural textures ---------- */
let seed = 7;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

// Tileable value noise, returns Float32Array(w*h) in 0..1
function noise(w, h, fx, fy, oct = 5, gain = .55) {
  const out = new Float32Array(w * h); let amp = 1, sum = 0;
  for (let o = 0; o < oct; o++) {
    const gx = Math.min(fx << o, w), gy = Math.min(fy << o, h), g = new Float32Array(gx * gy).map(rnd);
    for (let y = 0; y < h; y++) {
      const v = y / h * gy, j = v | 0, a = v - j, sy = a * a * (3 - 2 * a), r0 = (j % gy) * gx, r1 = ((j + 1) % gy) * gx;
      for (let x = 0; x < w; x++) {
        const u = x / w * gx, i = u | 0, b = u - i, sx = b * b * (3 - 2 * b), i0 = i % gx, i1 = (i + 1) % gx;
        out[y * w + x] += amp * ((g[r0 + i0] * (1 - sx) + g[r0 + i1] * sx) * (1 - sy) + (g[r1 + i0] * (1 - sx) + g[r1 + i1] * sx) * sy);
      }
    }
    sum += amp; amp *= gain;
  }
  for (let i = 0; i < out.length; i++) out[i] /= sum;
  return out;
}
function texture(w, h, fn, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'), im = g.createImageData(w, h), d = im.data;
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
    const v = fn(x, y, i); d[i * 4] = v[0]; d[i * 4 + 1] = v[1]; d[i * 4 + 2] = v[2]; d[i * 4 + 3] = 255;
  }
  g.putImageData(im, 0, 0);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const clamp = (v, a = 0, b = 255) => Math.max(a, Math.min(b, v));
export const T = {};
export function makeTextures() {
  // Wood grain, runs along V, one tile = 60 x 120 cm
  { const w = 512, h = 512, a = noise(w, h, 14, 1, 5, .6), b = noise(w, h, 128, 4, 2), k = noise(w, h, 3, 1, 3);
    const f = i => { const r = Math.abs(((a[i] * 5 + k[i] * 3) % 1) - .5) * 2; return .62 + .2 * a[i] + .13 * r + .16 * b[i]; };
    T.wood = texture(w, h, (x, y, i) => { const v = f(i) * 255; return [clamp(v * 1.04), clamp(v), clamp(v * .93)]; });
    T.woodB = texture(w, h, (x, y, i) => { const v = b[i] * 255; return [v, v, v]; }, false); }
  // Floor: 8 planks of 19.3 cm, tile = 154.4 x 258 cm
  { const w = 1024, h = 1024, a = noise(w, h, 48, 2, 5, .6), b = noise(w, h, 256, 8, 2), n = 8, pw = w / n, tone = [...Array(n * 2)].map(rnd), off = [...Array(n)].map((_, i) => (i * .37) % 1);
    const px = (x, y) => { const p = x / pw | 0, u = (y / h + off[p]) % 1 * 2, s = u | 0, e = Math.min(x % pw, pw - 1 - x % pw), q = Math.min(u - s, 1 - u + s) * h / 2; return [p * 2 + s, e < 1.2 || q < 1.2]; };
    const sh = (x, y, p) => ((y + p * 137) % h) * w + (x + p * 61) % w;
    T.floor = texture(w, h, (x, y) => { const [p, gap] = px(x, y); if (gap) return [92, 80, 70]; const i = sh(x, y, p), g = a[i], v = 118 + 66 * g + 22 * b[i] + (tone[p] - .5) * 26; return [clamp(v * 1.08), clamp(v), clamp(v * .92)]; });
    T.floorB = texture(w, h, (x, y) => { const [p, gap] = px(x, y); const v = gap ? 0 : 150 + 80 * b[sh(x, y, p)]; return [v, v, v]; }, false);
    T.floorR = texture(w, h, (x, y) => { const [p] = px(x, y), v = 120 + 60 * a[sh(x, y, p)]; return [v, v, v]; }, false); }
  // Fabric weave, tile = 24 cm
  { const w = 256, a = noise(w, w, 96, 6, 2), b = noise(w, w, 6, 96, 2), c = noise(w, w, 3, 3, 4);
    T.fabric = texture(w, w, (x, y, i) => { const v = 222 + 16 * (a[i] + b[i] - 1) + 14 * (c[i] - .5); return [clamp(v), clamp(v), clamp(v)]; });
    T.fabricB = texture(w, w, (x, y, i) => { const v = 255 * (a[i] + b[i]) / 2; return [v, v, v]; }, false); }
  // Quilted bedspread, tile = 19 cm (2 x 2 diamonds)
  { const w = 256, c = noise(w, w, 48, 48, 2), f = (x, y) => Math.pow(Math.abs(Math.sin((x + y) / w * Math.PI * 2) * Math.sin((x - y) / w * Math.PI * 2)), .32);
    T.quilt = texture(w, w, (x, y, i) => { const v = 205 + 40 * f(x, y) + 12 * (c[i] - .5); return [v, v, v]; });
    T.quiltB = texture(w, w, (x, y, i) => { const v = 235 * f(x, y) + 18 * c[i]; return [v, v, v]; }, false); }
  // Painted wall, tile = 100 cm
  { const w = 256, a = noise(w, w, 64, 64, 3), b = noise(w, w, 2, 2, 5);
    T.paint = texture(w, w, (x, y, i) => { const v = 243 + 14 * (b[i] - .5); return [v, v, v]; });
    T.paintB = texture(w, w, (x, y, i) => { const v = 255 * a[i]; return [v, v, v]; }, false); }
  // Bathroom floor tiles, tile = 60 cm
  { const w = 512, a = noise(w, w, 4, 4, 6, .6), gap = (x, y) => Math.min(x, y, w - 1 - x, w - 1 - y) < 1.6;
    T.tile = texture(w, w, (x, y, i) => { const v = gap(x, y) ? 176 : 214 + 34 * (a[i] - .5) * 2; return [v, v, clamp(v * .99)]; });
    T.tileB = texture(w, w, (x, y) => { const v = gap(x, y) ? 0 : 255; return [v, v, v]; }, false); }
  // Day-and-night blind, tile = 14 cm
  T.blind = texture(8, 128, (x, y) => y % 128 < 72 ? [246, 243, 239] : [214, 206, 199]);
  const L = new THREE.TextureLoader();
  for (const k of [1, 2]) { T['art' + k] = L.load(ART[k - 1], () => T.onload && T.onload()); T['art' + k].colorSpace = THREE.SRGBColorSpace; }
}

/* ---------- materials ---------- */
const cache = new Map();
export function mat(kind, color = '#ffffff', extra) {
  const key = kind + color + (extra ? JSON.stringify(extra) : '');
  if (cache.has(key)) return cache.get(key);
  const c = new THREE.Color(kind === 'art' ? '#fff' : color), o = { color: c, roughness: .8 };
  let m;
  if (kind === 'wood') Object.assign(o, { map: T.wood, bumpMap: T.woodB, bumpScale: .4, roughness: .5 });
  if (kind === 'lacquer') Object.assign(o, { roughness: .38 });
  if (kind === 'plastic') Object.assign(o, { roughness: .45 });
  if (kind === 'matte') Object.assign(o, { roughness: .9 });
  if (kind === 'metal') Object.assign(o, { metalness: 1, roughness: .28 });
  if (kind === 'mirror') Object.assign(o, { metalness: 1, roughness: .03 });
  if (kind === 'floor') Object.assign(o, { map: T.floor, bumpMap: T.floorB, bumpScale: 1.2, roughnessMap: T.floorR, roughness: .95 });
  if (kind === 'tile') Object.assign(o, { map: T.tile, bumpMap: T.tileB, bumpScale: 1, roughness: .32 });
  if (kind === 'paint') Object.assign(o, { map: T.paint, bumpMap: T.paintB, bumpScale: .2, roughness: .92, shadowSide: THREE.DoubleSide });
  if (kind === 'fabric') Object.assign(o, { map: T.fabric, bumpMap: T.fabricB, bumpScale: 1.2, roughness: .95, side: THREE.DoubleSide });
  if (kind === 'quilt') Object.assign(o, { map: T.quilt, bumpMap: T.quiltB, bumpScale: 2.4, roughness: .92, side: THREE.DoubleSide });
  if (kind === 'blind') Object.assign(o, { map: T.blind, roughness: .95, side: THREE.DoubleSide });
  if (kind === 'art') Object.assign(o, { map: T['art' + color.slice(-1)], color: new THREE.Color('#fff'), roughness: .25 });
  if (kind === 'shade') Object.assign(o, { roughness: .7, side: THREE.DoubleSide });
  if (kind === 'glass') Object.assign(o, { roughness: .06, metalness: .1, transparent: true, opacity: .32, side: THREE.DoubleSide });
  if (kind === 'leaf') Object.assign(o, { roughness: .35, side: THREE.DoubleSide });
  if (kind === 'glow') m = new THREE.MeshBasicMaterial({ color: c.multiplyScalar(extra.k) });
  else if (kind === 'velvet') m = new THREE.MeshPhysicalMaterial({ ...o, map: T.fabric, bumpMap: T.fabricB, bumpScale: .8, roughness: .9, sheen: 1, sheenRoughness: .45, sheenColor: c.clone().lerp(new THREE.Color('#fff'), .35), side: THREE.DoubleSide });
  else m = new THREE.MeshStandardMaterial(o);
  Object.assign(m.userData, { kind, color, extra }); cache.set(key, m); return m;
}
// Physical tile size of each texture in cm
const TILE = { tile: [60, 60], wood: [60, 120], floor: [154.4, 258], fabric: [24, 24], velvet: [24, 24], quilt: [19, 19], paint: [100, 100], blind: [100, 14] };

/* ---------- geometry helpers ---------- */
let cloth;
export async function loadCloth() {
  const b = Uint8Array.from(atob(CLOTH), c => c.charCodeAt(0)).buffer;
  const S = 106 * 96, H = 111 * 29, P = (b.byteLength - (S + H) * 6 - 34 * 24 * 2 * 8) / 6;
  cloth = { spread: new Int16Array(b, 0, S * 3), thr: new Int16Array(b, S * 6, H * 3), pil: new Int16Array(b, (S + H) * 6, P * 3), pix: new Uint16Array(b.slice((S + H + P) * 6)) };
}
// Collects geometry per material and merges it, so one item is only a few draw calls
export class Kit {
  constructor() { this.m = new Map(); this.lights = []; }
  add(geo, material, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    let g = geo.index ? geo.toNonIndexed() : geo;
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(1, 1, 1)));
    if (!this.m.has(material)) this.m.set(material, []);
    this.m.get(material).push(g); return this;
  }
  // Box given by its min corner; r = edge radius, grain = axis of wood grain (0,1,2)
  box(x, y, z, w, h, d, material, r = .25, grain) {
    const s = [w, h, d]; r = Math.min(r, w / 2.02, h / 2.02, d / 2.02);
    const g = r > .04 ? new RoundedBoxGeometry(w, h, d, r > 1.5 ? 4 : 1, r) : new THREE.BoxGeometry(w, h, d).toNonIndexed();
    const t = TILE[material.userData.kind];
    if (t) {
      const ax = grain ?? s.indexOf(Math.max(...s)), p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv, o = rnd() * 7, q = rnd() * 7;
      for (let i = 0; i < p.count; i += 3) {
        const a = [0, 1, 2].map(k => Math.abs(n.getComponent(i, k) + n.getComponent(i + 1, k) + n.getComponent(i + 2, k))), f = a.indexOf(Math.max(...a)), rest = [0, 1, 2].filter(k => k !== f);
        const v = rest.includes(ax) ? ax : rest[1], u = rest.find(k => k !== v);
        for (let j = i; j < i + 3; j++) uv.setXY(j, p.getComponent(j, u) / t[0] + o, p.getComponent(j, v) / t[1] + q);
      }
    }
    return this.add(g, material, x + w / 2, y + h / 2, z + d / 2);
  }
  cyl(x, y, z, r1, r2, h, material, seg = 28, open = false) { return this.add(new THREE.CylinderGeometry(r1, r2, h, seg, 1, open), material, x, y + h / 2, z); }
  ball(x, y, z, r, material, sx = 1, sy = 1, sz = 1) { return this.add(new THREE.SphereGeometry(r, 24, 16).scale(sx, sy, sz), material, x, y, z); }
  rod(x, y, z, r, len, material, axis = 'x') { return this.add(new THREE.CylinderGeometry(r, r, len, 16), material, x, y, z, axis === 'z' ? Math.PI / 2 : 0, 0, axis === 'x' ? Math.PI / 2 : 0); }
  plane(w, h, material, x, y, z, rx = 0, ry = 0) {
    const g = new THREE.PlaneGeometry(w, h), t = TILE[material.userData.kind];
    if (t) { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / t[0], uv.getY(i) * h / t[1]); }
    return this.add(g, material, x, y, z, rx, ry);
  }
  // Pleated curtain hanging from y0 to y1
  drape(w, y0, y1, material, x, z, ry = 0, amp = 2.6) {
    const h = y1 - y0, n = Math.round(w * 2.2), g = new THREE.PlaneGeometry(w, h, n, 6), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const u = p.getX(i), k = .75 + .35 * (.5 - p.getY(i) / h); p.setZ(i, Math.sin(u * .82 + Math.sin(u * .21) * 1.3) * amp * k); p.setX(i, u + Math.cos(u * .82) * .5); }
    g.computeVertexNormals(); return this.add(g, material, x, (y0 + y1) / 2, z, 0, ry);
  }
  grid(arr, nx, ny, sx, sz, material, size) {
    const g = new THREE.BufferGeometry(), N = (nx + 1) * (ny + 1), p = new Float32Array(N * 3), uv = new Float32Array(N * 2), ix = [], t = TILE[material.userData.kind];
    for (let i = 0; i < N; i++) { p[i * 3] = arr[i * 3] / 100 * sx; p[i * 3 + 1] = arr[i * 3 + 1] / 100; p[i * 3 + 2] = arr[i * 3 + 2] / 100 * sz; uv[i * 2] = (i % (nx + 1)) / nx * size[0] / t[0]; uv[i * 2 + 1] = (i / (nx + 1) | 0) / ny * size[1] / t[1]; }
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + nx + 1; ix.push(a, a + 1, b + 1, a, b + 1, b); }
    g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); return g;
  }
  pillow(x, y, z, w, d, h, rx, ry, material) {
    const N = cloth.pil.length / 3, p = new Float32Array(N * 3), uv = new Float32Array(N * 2), ix = [], q = cloth.pix;
    for (let i = 0; i < N; i++) { const a = cloth.pil[i * 3] / 30000 * w / 2, b = cloth.pil[i * 3 + 2] / 30000 * d / 2; p[i * 3] = a; p[i * 3 + 1] = cloth.pil[i * 3 + 1] / 30000 * h / 2; p[i * 3 + 2] = -b; uv[i * 2] = a / 24; uv[i * 2 + 1] = b / 24; }
    for (let i = 0; i < q.length; i += 4) ix.push(q[i], q[i + 1], q[i + 2], q[i], q[i + 2], q[i + 3]);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals();
    return this.add(g, material, x, y, z, rx, ry);
  }
  // Parts described as data: { s, x, y, z (centre), w, h, d, rx, ry, rz, c, m }, scaled to the item size
  parts(list, scale, night) {
    const D = Math.PI / 180, S = new THREE.Matrix4().makeScale(...scale);
    for (const p of list) {
      let g; const r = Math.min(p.r ?? .3, p.w / 2.05, p.h / 2.05, p.d / 2.05);
      if (p.s === 'cyl') g = new THREE.CylinderGeometry(.5, .5, 1, 32).scale(p.w, p.h, p.d); else if (p.s === 'cone') g = new THREE.CylinderGeometry(.5 * (p.t ?? 0), .5, 1, 32).scale(p.w, p.h, p.d); else if (p.s === 'ball') g = new THREE.SphereGeometry(.5, 28, 18).scale(p.w, p.h, p.d); else if (p.s === 'ring') g = new THREE.TorusGeometry(.5 - .5 * (p.t ?? .15), .5 * (p.t ?? .15), 12, 36).rotateX(Math.PI / 2).scale(p.w, p.h / Math.max(.02, p.t ?? .15), p.d); else g = r > .04 ? new RoundedBoxGeometry(p.w, p.h, p.d, r > 1.5 ? 4 : 2, r) : new THREE.BoxGeometry(p.w, p.h, p.d);
      g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(p.x, p.y, p.z), new THREE.Quaternion().setFromEuler(new THREE.Euler(p.rx * D, p.ry * D, p.rz * D, 'YXZ')), new THREE.Vector3(1, 1, 1))).applyMatrix4(S);
      this.add(g, p.m === 'glow' ? mat('glow', p.c, { k: night ? 1.6 : 1.1 }) : mat(p.m, p.c));
    } return this;
  }
  handle(x, y, z, style, vertical) { // on a front that faces +Z
    if (style === 'bar') return this.box(x - (vertical ? .6 : 7), y - (vertical ? 12 : .6), z, vertical ? 1.2 : 14, vertical ? 24 : 1.2, 2.2, mat('metal', '#b08a48'), .4);
    return this.rod(x, y, z + .8, .6, 1.8, mat('plastic', '#141416'), 'z').ball(x, y, z + 2, 1.6, mat('plastic', '#141416'), 1, 1, .55);
  }
  build() {
    const g = new THREE.Group();
    for (const [m, list] of this.m) { const o = new THREE.Mesh(mergeGeometries(list), m), glow = m.userData.kind === 'glow'; o.castShadow = !glow; o.receiveShadow = !glow; g.add(o); }
    g.userData.lights = this.lights; return g;
  }
}
const isWood = c => ['#c9a67c', '#8a6242', '#b89b7a', '#5c4230'].includes(c);
const body = c => isWood(c) ? mat('wood', c) : mat('lacquer', c);
const WARM = '#ffd3a1';

/* ---------- item builders: (kit, item, night) ---------- */
function doors(k, x0, y0, z, w, h, n, m, style, low) { // hinged fronts
  const q = w / n;
  for (let i = 0; i < n; i++) { k.box(x0 + i * q + .15, y0 + .15, z, q - .3, h - .3, 1.8, m, .15, 1); const s = n === 1 ? 1 : i % 2 || i === n - 1 ? -1 : 1; k.handle(x0 + (i + .5) * q + s * (q / 2 - 5), low ? y0 + 9 : Math.min(y0 + h - 12, 104), z + 1.8, style, !low); }
}
function drawers(k, x0, y0, z, w, h, cols, rows, m, style) {
  const q = w / cols, e = h / rows;
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) { k.box(x0 + i * q + .5, y0 + j * e + .5, z, q - 1, e - 1, 1.8, m, .2, 0); for (const f of q > 55 && style !== 'bar' ? [.25, .75] : [.5]) k.handle(x0 + (i + f) * q, y0 + (j + .5) * e, z + 1.8, style); }
}
const DARK = () => mat('matte', '#2a2624');
const style = it => it.bar ? 'bar' : 'knob';

export const CAT = {
  bed: { n: 'Łóżko', g: 'Spanie', w: 166, d: 216, h: 101, c: '#1c2a5c', set: 1, f(k, it) {
    const { w, d, h } = it, S = [['#cfcacb', '#a59ca1', '#a59ca1', null], ['#d9d1d2', '#806b79', '#ba8f3b', '#7d6875'], ['#ddd5c8', '#2b3a68', '#c5b49c', '#2d3c6c'], ['#e4dccf', '#b9836a', '#8f9a86', '#b5866d']][it.set] , f = mat('velvet', it.c), sx = w / 170, sz = d / 212, z0 = -d / 2;
    k.box(-w / 2, 3, z0 + 5, w, 38, d - 7, f, 2.5); k.box(-w / 2 - 1, 0, z0, w + 2, h, 11, f, 3); for (const a of [-1, 1]) k.box(a * (w / 2 - 12) - 3, 0, d / 2 - 20, 6, 4, 6, DARK());
    k.box(-w / 2 + 3, 36, z0 + 10, w - 6, 24, d - 13, mat('fabric', '#eeeae5'), 6);
    k.add(k.grid(cloth.spread, 105, 95, sx, sz, mat('quilt', S[0]), [214, 174]).translate(0, 0, z0), mat('quilt', S[0]));
    if (S[3]) k.add(k.grid(cloth.thr, 110, 28, sx, sz, mat('fabric', S[3]), [202, 48]).translate(0, .5, z0), mat('fabric', S[3]));
    const p1 = mat('fabric', '#f1ede8'), p2 = mat('fabric', S[1]), p3 = mat('fabric', S[2]);
    if (it.set === 0) { k.pillow(-45, 71, z0 + 38, 58, 40, 17, .15, .25, p2).pillow(-4, 71, z0 + 62, 52, 40, 16, .1, -.35, p2).pillow(24, 79, z0 + 36, 48, 42, 17, .6, .45, p2).pillow(38, 71, z0 + 64, 58, 38, 16, .1, .3, p2); }
    else { for (const a of [-1, 1]) { k.pillow(a * w * .235, 81, z0 + 23, 70, 48, 18, 1.15, 0, p1); k.pillow(a * w * .235, 78, z0 + 38, 54, 46, 17, 1.02, a * .06, p2); } k.pillow(4, 74, z0 + 54, 52, 32, 15, .95, .05, p3); }
  } },
  nightstand: { n: 'Szafka nocna', g: 'Spanie', w: 47, d: 41, h: 67.5, c: '#efedea', f(k, it) {
    const { w, d, h } = it, m = body(it.c), x = -w / 2, z = -d / 2; for (const a of [x + 1, -x - 4]) for (const b of [z, -z - 4]) k.box(a, 0, b, 3, 18, 3, m);
    k.box(x + 1, 14, z, w - 2, 5, d - 1, m); k.box(x + 1, 18, z, 2, h - 20, d - 1, m); k.box(-x - 3, 18, z, 2, h - 20, d - 1, m); k.box(x + 1, 18, z, w - 2, h - 20, 1, m); k.box(x + 2, 18, z + 1, w - 4, h * .36, d - 4, DARK(), 0); k.box(x + 2, 18 + h * .36, z, w - 4, 1.8, d - 2, m); k.box(x, h - 2.4, z, w, 2.4, d, m, .5); drawers(k, x + 3, 18, -z - 3, w - 6, h * .36, 1, 1, m, style(it));
  } },
  nightfloat: { n: 'Szafka nocna wisząca', g: 'Spanie', w: 47, d: 36, h: 24, y: 38, c: '#c9a67c', wall: 1, bar: 0, f(k, it) {
    const { w, d, h } = it, m = body(it.c), x = -w / 2; k.box(x, 0, -d / 2, w, h, d - 2, m, .4, 0); for (const j of [0, 1]) k.box(x + .2, j * h / 2 + .4, d / 2 - 2.2, w - .4, h / 2 - .8, 2, m, .3, 0);
  } },
  wardrobe: { n: 'Szafa', g: 'Przechowywanie', w: 100, d: 60, h: 220, c: '#dbd9d6', f(k, it) {
    const { w, d, h } = it, m = body(it.c), n = Math.max(1, Math.round(w / 46)); k.box(-w / 2, 8, -d / 2, w, h - 8, d - 2, m, .2); k.box(-w / 2 + 1, 0, -d / 2, w - 2, 8, d - 6, m); k.box(-w / 2 + .3, 8.3, d / 2 - 2.4, w - .6, h - 9, .5, DARK(), 0); for (const a of [-w / 2, w / 2 - 2]) k.box(a, 0, -d / 2, 2, h, d, m, .15, 1); doors(k, -w / 2 + 2, 8, d / 2 - 1.8, w - 4, h - 8, n, m, style(it));
  } },
  upper: { n: 'Szafki górne', g: 'Przechowywanie', w: 120, d: 35, h: 71, y: 189, c: '#dbd9d6', wall: 1, f(k, it) {
    const { w, d, h } = it, m = body(it.c); k.box(-w / 2, 0, -d / 2, w, h, d - 2, m, .15); k.box(-w / 2 + .3, .3, d / 2 - 2.4, w - .6, h - .6, .5, DARK(), 0); doors(k, -w / 2, 0, d / 2 - 1.8, w, h, Math.max(1, Math.round(w / 61)), m, style(it), 1);
  } },
  dresser: { n: 'Komoda', g: 'Przechowywanie', w: 162, d: 51, h: 95, c: '#efedea', f(k, it) {
    const { w, d, h } = it, m = body(it.c), x = -w / 2, z = -d / 2; for (const a of [x + 2, -x - 7]) for (const b of [z, -z - 6]) k.box(a, 0, b, 5, 14, 5, m);
    k.box(x + 2, 12, z, w - 4, h - 15, d - 3, m, .3); k.box(x + 4, 15, -z - 3.2, w - 8, h - 20, .5, DARK(), 0); k.box(x, h - 3, z, w, 3, d, it.top ? mat('wood', '#c9a67c') : m, .6); drawers(k, x + 4, 14, -z - 2.8, w - 8, h - 19, w > 100 ? 2 : 1, h > 60 ? 3 : 2, m, style(it));
  } },
  console: { n: 'Konsola wisząca', g: 'Przechowywanie', w: 140, d: 25, h: 23, y: 48, c: '#e4dbcd', wall: 1, f(k, it) {
    const { w, d, h } = it, m = body(it.c); k.box(-w / 2, 0, -d / 2, w, h - 2.5, d - 2, m); k.box(-w / 2, h - 2.5, -d / 2, w, 2.5, d, mat('wood', '#c9a67c'), .4); drawers(k, -w / 2, 0, d / 2 - 2, w, h - 2.5, Math.max(1, Math.round(w / 50)), 1, m, 'none');
  } },
  bookcase: { n: 'Regał otwarty', g: 'Przechowywanie', w: 80, d: 30, h: 195, c: '#efedea', f(k, it) {
    const { w, d, h } = it, m = body(it.c), n = Math.max(2, Math.round(h / 38)), x = -w / 2, z = -d / 2; k.box(x, 0, z, 2, h, d, m); k.box(-x - 2, 0, z, 2, h, d, m); k.box(x, 0, z, w, h, 1, m, .05);
    seed = 99; const col = ['#7d6877', '#c8a24e', '#e6dfe0', '#46506e', '#a8684c', '#d8d0c4', '#6f7a6a'];
    for (let i = 0; i <= n; i++) { const y = i * (h - 2) / n; k.box(x + 1, y, z, w - 2, 2, d - .4, m); if (i === n) break; if (i % 2) { let a = x + 4; while (a < x + w * .7) { const t = 2 + rnd() * 3, e = 18 + rnd() * 8; k.box(a, y + 2, z + 2, t, Math.min(e, h / n - 5), Math.min(17, d - 6), mat('matte', col[rnd() * 7 | 0]), .2); a += t + .15; } } else k.box(x + 5, y + 2, z + 3, Math.min(w - 10, 34), 16, Math.min(24, d - 6), mat('fabric', col[(i * 3 + 2) % 7]), 1.2); }
  } },
  desk: { n: 'Biurko', g: 'Praca i siedzenie', w: 120, d: 60, h: 75, c: '#c9a67c', f(k, it) {
    const { w, d, h } = it; k.box(-w / 2, h - 3, -d / 2, w, 3, d, body(it.c), .5); for (const a of [-1, 1]) { for (const b of [-1, 1]) k.box(a * (w / 2 - 4) - 1.5, 0, b * (d / 2 - 4) - 1.5, 3, h - 3, 3, mat('plastic', '#1c1c1f')); k.box(a * (w / 2 - 4) - 1.5, h - 7, -d / 2 + 4, 3, 3, d - 8, mat('plastic', '#1c1c1f')); }
  } },
  chair: { n: 'Krzesło', g: 'Praca i siedzenie', w: 46, d: 52, h: 82, c: '#8d8f93', f(k, it) {
    const { w, d, h } = it, m = mat('fabric', it.c), l = mat('wood', '#c9a67c'); k.box(-w / 2, 42, -d / 2 + 5, w, 7, d - 5, m, 3); k.box(-w / 2 + 2, 52, -d / 2, w - 4, h - 52, 6, m, 2.8); for (const a of [-1, 1]) { k.cyl(a * (w / 2 - 5), 0, d / 2 - 6, 1.8, 1.2, 43, l); k.cyl(a * (w / 2 - 5), 0, -d / 2 + 9, 1.8, 1.2, 43, l); k.box(a * (w / 2 - 8) - 1.5, 40, -d / 2 + 1, 3, 20, 3, l); }
  } },
  armchair: { n: 'Fotel', g: 'Praca i siedzenie', w: 76, d: 78, h: 84, c: '#b9836a', f(k, it) {
    const { w, d, h } = it, m = mat('velvet', it.c); k.box(-w / 2 + 3, 12, -d / 2 + 4, w - 6, 20, d - 8, m, 5); k.box(-w / 2 + 12, 30, -d / 2 + 14, w - 24, 15, d - 15, m, 6); k.box(-w / 2 + 4, 20, -d / 2, w - 8, h - 20, 17, m, 7); for (const a of [-1, 1]) { k.box(a * (w / 2 - 6.5) - 6.5, 14, -d / 2 + 4, 13, 46, d - 8, m, 6); for (const b of [-1, 1]) k.cyl(a * (w / 2 - 10), 0, b * (d / 2 - 12), 2, 1.3, 13, mat('wood', '#c9a67c')); }
  } },
  bench: { n: 'Ławka do łóżka', g: 'Praca i siedzenie', w: 120, d: 38, h: 46, c: '#cbbdab', f(k, it) {
    const { w, d, h } = it; k.box(-w / 2, h - 13, -d / 2, w, 13, d, mat('fabric', it.c), 4); for (const a of [-1, 1]) for (const b of [-1, 1]) k.cyl(a * (w / 2 - 9), 0, b * (d / 2 - 7), 1.9, 1.3, h - 12, mat('wood', '#c9a67c'));
  } },
  pouf: { n: 'Pufa', g: 'Praca i siedzenie', w: 45, d: 45, h: 40, c: '#806b79', f(k, it) { k.box(-it.w / 2, 0, -it.d / 2, it.w, it.h, it.d, mat('velvet', it.c), 8); } },
  tv: { n: 'Telewizor', g: 'Oświetlenie i sprzęt', w: 110, d: 6, h: 64, y: 100, c: '#141416', wall: 1, f(k, it) { const { w, d, h } = it; k.box(-w / 2, 0, -d / 2, w, h, d - .5, mat('plastic', '#141416'), .6); k.box(-w / 2 + 1, 1, d / 2 - .6, w - 2, h - 2, .4, mat('mirror', '#08080a', 0), .1); } },
  floorlamp: { n: 'Lampa stojąca', g: 'Oświetlenie i sprzęt', w: 38, d: 38, h: 155, c: '#e9dfce', f(k, it, night) { const { w, h } = it; k.cyl(0, 0, 0, 12, 13, 2.4, mat('plastic', '#1c1c1f')); k.cyl(0, 2, 0, 1, 1, h - 22, mat('plastic', '#1c1c1f')); k.cyl(0, h - 30, 0, w * .36, w / 2, 30, night ? mat('glow', WARM, { k: 1.8 }) : mat('fabric', it.c), 36, true); k.lights.push([0, h - 14, 0, 7]); } },
  tablelamp: { n: 'Lampka stołowa', g: 'Oświetlenie i sprzęt', w: 26, d: 26, h: 47, y: 70, c: '#d8cfb8', top: 1, f(k, it, night) { const { w, h } = it, m = mat('metal', '#d0d0d4'); k.cyl(0, 0, 0, 6, 6.3, 1.8, m); for (let i = 0; i < 5; i++) k.ball(0, 4 + i * 4.2, 0, 2.3, m); k.cyl(0, h - 21, 0, w * .35, w / 2, 21, night ? mat('glow', WARM, { k: 1.8 }) : mat('fabric', it.c), 36, true); k.lights.push([0, h - 8, 0, 3.4]); } },
  sconce: { n: 'Kinkiet', g: 'Oświetlenie i sprzęt', w: 16, d: 20, h: 16, y: 120, c: '#f1e7d6', wall: 1, f(k, it, night) { const m = it.bar ? mat('metal', '#b08a48') : mat('plastic', '#1c1c1f'); k.box(-3, 1, -10, 6, 12, 1.6, m); k.rod(0, 7, -4, .7, 11, m, 'z'); k.cyl(0, 1, 2, 5, 8, 13, night ? mat('glow', WARM, { k: 2.4 }) : mat('fabric', it.c), 36, true); k.lights.push([0, 2, 5, 2.6]); } },
  led: { n: 'Pasek LED', g: 'Oświetlenie i sprzęt', w: 290, d: 2, h: 1.4, y: 193.4, c: WARM, wall: 1, f(k, it, night) { k.box(-it.w / 2, 0, -1, it.w, it.h, 2, mat('glow', WARM, { k: night ? 5 : 1.6 }), 0); k.led = it.w; } },
  projector: { n: 'Projektor na półce', g: 'Oświetlenie i sprzęt', w: 30, d: 22, h: 21, y: 148, c: '#efedea', wall: 1, f(k, it) { k.box(-it.w / 2, 0, -it.d / 2, it.w, 4, it.d, body(it.c), .3); k.rod(-5, 11, 1, 5, 13, mat('plastic', '#f0efed'), 'z').rod(-5, 11, 7.8, 4.4, .5, mat('mirror', '#0b0b0d'), 'z').cyl(8, 4, 0, 4.5, 4.5, 9, mat('fabric', '#eceae7')); } },
  rug: { n: 'Dywan', g: 'Dodatki', w: 200, d: 140, h: 1.6, c: '#cbbdab', flat: 1, f(k, it) { const { w, d } = it; k.box(-w / 2, 0, -d / 2, w, 1.6, d, mat('fabric', it.c), .6); const e = mat('fabric', '#efe9df'); for (const a of [-1, 1]) { k.box(a * (w / 2 - 9) - .8, 1.4, -d / 2 + 8, 1.6, .5, d - 16, e, .1); k.box(-w / 2 + 8, 1.4, a * (d / 2 - 9) - .8, w - 16, .5, 1.6, e, .1); } } },
  plant: { n: 'Roślina', g: 'Dodatki', w: 34, d: 34, h: 48, c: '#f1efec', f(k, it) {
    const s = it.h / 48, lf = mat('leaf', '#35602f'), V = (x, y, z) => new THREE.Vector3(x, y, z); k.cyl(0, 0, 0, 8 * s, 6.4 * s, 15 * s, mat('lacquer', it.c)); k.cyl(0, 14.2 * s, 0, 7.2 * s, 7.2 * s, .4, mat('matte', '#3a2c22'));
    for (let i = 0; i < 11; i++) { const a = i * 2.4, t = .14 + (i % 4) * .13, L = (22 + 5 * (i % 3)) * s, dir = V(Math.cos(a) * Math.sin(t), Math.cos(t), Math.sin(a) * Math.sin(t)), side = V(-Math.sin(a), 0, Math.cos(a)), out = V(Math.cos(a), 0, Math.sin(a)), pt = u => dir.clone().multiplyScalar(L * u).add(out.clone().multiplyScalar(4 * s * u * u)).add(V(0, 13 * s, 0));
      k.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([0, .33, .66, 1].map(pt)), 6, .28 * s, 5), lf);
      for (let j = 2; j < 9; j++) for (const g of j < 8 ? [-1, 1] : [0]) { const ld = dir.clone().multiplyScalar(.75).addScaledVector(side, g * .9).normalize(), up = g ? dir.clone().cross(side).normalize() : out, wd = ld.clone().cross(up).normalize(), len = (6.4 - .3 * j) * s, p = [], ix = [], uv = [], c = pt(j / 8);
        for (let e = 0; e <= 6; e++) { const u = e / 6, ww = 1.45 * s * Math.pow(Math.sin(Math.PI * Math.min(1, u * .93 + .07)), .7), q = c.clone().addScaledVector(ld, len * u).addScaledVector(up, -1.2 * u * u * s); for (const o of [-1, 0, 1]) { const r = q.clone().addScaledVector(wd, o * ww).addScaledVector(up, Math.abs(o) * .3 * s); p.push(r.x, r.y, r.z); uv.push(0, 0); } if (e < 6) { const b = e * 3; ix.push(b, b + 1, b + 4, b, b + 4, b + 3, b + 1, b + 2, b + 5, b + 1, b + 5, b + 4); } }
        const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); G.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); G.setIndex(ix); G.computeVertexNormals(); k.add(G, lf); } }
  } },
  picture: { n: 'Obraz', g: 'Dodatki', w: 50, d: 2.4, h: 72, y: 116, c: '#efedea', wall: 1, art: 1, f(k, it) { const { w, h } = it, m = body(it.c), z = -1.2; k.box(-w / 2, 0, z, w, 2, 2.4, m, .2).box(-w / 2, h - 2, z, w, 2, 2.4, m, .2).box(-w / 2, 0, z, 2, h, 2.4, m, .2).box(w / 2 - 2, 0, z, 2, h, 2.4, m, .2); k.add(new THREE.PlaneGeometry(w - 4, h - 4), it.art ? mat('art', '#' + it.art) : mat('matte', '#8f877c'), 0, h / 2, .1); } },
  mirror: { n: 'Lustro', g: 'Dodatki', w: 50, d: 3, h: 160, y: 15, c: '#c9a67c', wall: 1, f(k, it) { const { w, h } = it, m = body(it.c); k.box(-w / 2, 0, -1.5, w, h, 2.2, m, .4); k.add(new THREE.PlaneGeometry(w - 3, h - 3), mat('mirror', '#e8ecee'), 0, h / 2, .9); } },
  panel: { n: 'Panel ścienny z drewna', g: 'Dodatki', w: 200, d: 3, h: 195, y: 0, c: '#c9a67c', wall: 1, f(k, it) { const { w, h } = it, n = Math.max(1, Math.round(w / 30)), q = w / n; k.box(-w / 2, 0, -1.5, w, h, 1, DARK(), 0); for (let i = 0; i < n; i++) k.box(-w / 2 + i * q + .25, 0, -1, q - .5, h, 2.4, body(it.c), .25, 1); } },
  drape: { n: 'Schowek za zasłoną', g: 'Przechowywanie', w: 66, d: 48, h: 250, c: '#ad99a7', f(k, it) { k.drape(it.w - 2, 2, it.h - 2, mat('fabric', it.c), 0, it.d / 2 - 4); k.rod(0, it.h - 1, it.d / 2 - 4, 1, it.w, mat('plastic', '#1c1c1f')); } },
  board: { n: 'Deska do prasowania', g: 'Dodatki', w: 40, d: 14, h: 150, c: '#b9a5b4', f(k, it) { const h = new THREE.Shape(); h.moveTo(-17, 34); h.lineTo(-17, 118); h.quadraticCurveTo(-17, 124, -11, 124); h.lineTo(11, 124); h.quadraticCurveTo(17, 124, 17, 118); h.lineTo(17, 34); h.quadraticCurveTo(13, 8, 0, 8); h.quadraticCurveTo(-13, 8, -17, 34); const s = mat('plastic', '#17171a'), g = new THREE.ExtrudeGeometry(h, { depth: 2.5, bevelSize: .5, bevelThickness: .5 }); g.scale(1, it.h / 150, 1); k.add(g, mat('fabric', it.c), 0, 0, 1); for (const a of [-13, 13]) k.box(a - 1.1, 0, -4, 2.2, it.h, 2.2, s, .8); k.box(-14, it.h - 24, -3, 28, 22, 2.4, s, 2); } },
  vacuum: { n: 'Miotła i mata do jogi', g: 'Dodatki', w: 24, d: 16, h: 135, c: '#a8a23a', f(k, it) { const m = mat('matte', it.c), e = mat('matte', '#5d5a26'), r = mat('plastic', '#7a2a22'); k.cyl(-4, 0, 0, 7, 7, 61, m); for (const a of [2.4, 4.2, 6]) k.add(new THREE.TorusGeometry(a, .16, 5, 32), e, -4, 61.05, 0, Math.PI / 2); k.cyl(8, 14, 0, 1.2, 1.2, it.h - 14, r); k.box(5, 9, -7, 6, 5, 14, r, 1); k.box(5.4, 0, -7.5, 5.2, 9.5, 15, mat('fabric', '#2b2b2e'), .8); } }, // key kept for saved projects
};
CAT.officechair = { n: 'Krzesło biurowe', g: 'Praca i siedzenie', w: 62, d: 62, h: 98, c: '#3a3d44', f(k, it, night) {
  const P = [], a = (s, x, y, z, w, h, d, c, m, o = {}) => P.push({ s, x, y, z, w, h, d, c, m, rx: 0, ry: 0, rz: 0, ...o }), B = '#1f2023';
  for (let i = 0; i < 5; i++) { const t = i * 72, r = t * Math.PI / 180; a('box', Math.sin(r) * 14, 8, Math.cos(r) * 14, 4, 2.6, 28, B, 'plastic', { ry: t, r: .9 }); a('cyl', Math.sin(r) * 27, 3, Math.cos(r) * 27, 6, 2.6, 6, B, 'plastic', { rz: 90, ry: t }); a('cyl', Math.sin(r) * 27, 6.2, Math.cos(r) * 27, 2, 3, 2, B, 'plastic'); }
  a('cyl', 0, 14, 0, 7, 12, 7, B, 'plastic'); a('cyl', 0, 28, 0, 4, 24, 4, '#c4c6ca', 'metal'); a('box', 0, 40, 0, 26, 3, 24, B, 'plastic', { r: 1 }); a('box', 0, 45.5, 2, 49, 9, 47, it.c, 'fabric', { r: 4 });
  a('box', 0, 50, -24, 7, 26, 2.4, B, 'plastic', { rx: -8, r: 1 }); a('box', 0, 74, -23, 45, 47, 7, it.c, 'fabric', { rx: -9, r: 3.4 });
  for (const s of [-1, 1]) { a('box', s * 27.5, 52, 0, 3, 22, 5, B, 'plastic', { r: 1 }); a('box', s * 27.5, 64, 2, 6, 3, 27, B, 'plastic', { r: 1.4 }); a('box', s * 20, 41, 0, 16, 2, 5, B, 'plastic', { r: .8 }); }
  k.parts(P, [it.w / 62, it.h / 98, it.d / 62], night);
} };
CAT.laptop = { n: 'Laptop', g: 'Oświetlenie i sprzęt', w: 33, d: 30, h: 22, y: 75, c: '#b9bcc1', top: 1, f(k, it, night) {
  const P = [], b = (x, y, z, w, h, d, c, m, o = {}) => P.push({ s: 'box', x, y, z, w, h, d, c, m, rx: 0, ry: 0, rz: 0, r: .05, ...o });
  b(0, .8, 3.8, 33, 1.5, 22.4, it.c, 'metal', { r: .6 }); b(0, 1.52, .6, 28.6, .12, 11, '#1b1c1f', 'plastic'); b(0, 1.57, 11, 11.5, .06, 7, '#a4a7ac', 'metal');
  for (let i = 0; i < 5; i++) for (let j = 0; j < 13; j++) if (i < 4 || j < 3 || j > 8) b(-13 + j * 2.166, 1.66, -3.7 + i * 2.1, 1.9, .16, 1.8, '#33353a', 'plastic'); b(-1, 1.66, 4.7, 12.6, .16, 1.8, '#33353a', 'plastic');
  // Lid leans back around the hinge
  const a = -15, D = Math.PI / 180, lid = (x, u, v, w, h, d, c, m, o) => b(x, 1.5 + u * Math.cos(a * D) - v * Math.sin(a * D), -7.2 + u * Math.sin(a * D) + v * Math.cos(a * D), w, h, d, c, m, { rx: a, ...o });
  lid(0, 10.4, 0, 33, 20.8, .7, it.c, 'metal', { r: .33 }); lid(0, 10.5, .36, 32, 19.8, .1, '#0c0d10', 'plastic'); lid(0, 10.7, .43, 30.6, 18, .06, '#4f7fb0', 'glow'); lid(0, 3.9, .47, 30.6, 4.4, .04, '#355b86', 'glow'); lid(-5, 12, .48, 15, 10.4, .04, '#eef2f6', 'glow'); lid(-5, 16.6, .51, 15, 1.2, .04, '#c4ced8', 'glow'); for (let i = 0; i < 4; i++) lid(-6.4 + (i % 2) * .6, 14.8 - i * 1.7, .52, 10 - i * 1.3, .6, .04, i ? '#8b98a6' : '#3f6ea0', 'glow'); lid(0, 2.6, .5, 11, 1.3, .04, '#dfe6ec', 'glow');
  k.parts(P, [it.w / 33, it.h / 22, it.d / 30], night);
} };
CAT.monitor = { n: 'Monitor', g: 'Oświetlenie i sprzęt', w: 61, d: 20, h: 46, y: 75, c: '#1d1e21', top: 1, f(k, it, night) {
  const b = (x, y, z, w, h, d, c, m, r = .3) => ({ s: 'box', x, y, z, w, h, d, c, m, rx: 0, ry: 0, rz: 0, r }); k.parts([b(0, .7, 0, 24, 1.4, 19, it.c, 'plastic', .6), b(0, 10, -4, 4.5, 19, 2, it.c, 'plastic'), b(0, 28.5, -1, 61, 35, 3, it.c, 'plastic', .8), b(0, 29, .56, 59.4, 32.6, .1, '#4f7fb0', 'glow', 0), b(0, 17, .63, 59.4, 8.6, .04, '#355b86', 'glow', 0), b(-10, 31, .64, 29, 19, .04, '#eef2f6', 'glow', 0), b(-10, 39.6, .68, 29, 1.8, .04, '#c4ced8', 'glow', 0), b(18, 31, .64, 15, 19, .04, '#dbe4ec', 'glow', 0)], [it.w / 61, it.h / 46, it.d / 20], night);
} };
// Object designed by the AI: a list of simple parts
CAT.custom = { n: 'Własny przedmiot', hidden: 1, w: 30, d: 30, h: 30, c: '#cccccc', f(k, it, night) { const b = it.base || [it.w, it.h, it.d]; if (it.parts && it.parts.length) k.parts(it.parts, [it.w / b[0], it.h / b[1], it.d / b[2]], night); else k.box(-it.w / 2, 0, -it.d / 2, it.w, it.h, it.d, mat('matte', it.c)); } };
const KINDS = ['matte', 'plastic', 'lacquer', 'metal', 'wood', 'fabric', 'velvet', 'glass', 'mirror', 'glow'], SHAPES = ['box', 'cyl', 'cone', 'ball', 'ring'];
// Check part data from the AI, a link or storage; returns { parts, base:[w,h,d] } resting on the floor and centred
export function cleanParts(list, keep) {
  if (!Array.isArray(list)) return null; const n = (v, a, b, d) => Number.isFinite(+v) ? Math.min(b, Math.max(a, +v)) : d, r2 = v => Math.round(v * 100) / 100;
  const parts = list.filter(p => p && typeof p === 'object').slice(0, 80).map(p => ({ s: SHAPES.includes(p.s) ? p.s : 'box', x: n(p.x, -200, 200, 0), y: n(p.y, -50, 300, 0), z: n(p.z, -200, 200, 0), w: n(p.w, .05, 300, 5), h: n(p.h, .05, 300, 5), d: n(p.d, .05, 300, 5), rx: n(p.rx, -360, 360, 0), ry: n(p.ry, -360, 360, 0), rz: n(p.rz, -360, 360, 0), c: /^#[0-9a-f]{6}$/i.test(p.c) ? p.c : '#cccccc', m: KINDS.includes(p.m) ? p.m : 'matte', ...(p.r !== undefined ? { r: n(p.r, 0, 20, .3) } : {}), ...(p.t !== undefined ? { t: n(p.t, 0, 1, .15) } : {}) }));
  if (!parts.length) return null; if (Array.isArray(keep) && keep.length === 3 && keep.every(v => +v > 0 && +v < 400)) return { parts, base: keep.map(Number) };
  const B = new THREE.Box3(), k = new Kit(); k.parts(parts, [1, 1, 1]); for (const l of k.m.values()) for (const g of l) { g.computeBoundingBox(); B.union(g.boundingBox); g.dispose(); }
  const c = B.getCenter(new THREE.Vector3()), s = B.getSize(new THREE.Vector3()); for (const p of parts) { p.x = r2(p.x - c.x); p.y = r2(p.y - B.min.y); p.z = r2(p.z - c.z); } return { parts, base: [s.x, s.y, s.z].map(v => Math.max(.5, r2(v))) };
}
CAT.nightfloat.g = 'Spanie';
export const COLORS = ['#efedea', '#dbd9d6', '#b8a68f', '#c9a67c', '#8a6242', '#1c2a5c', '#806b79', '#b9836a', '#8f9a86', '#cbbdab', '#8d8f93', '#26262a'];
