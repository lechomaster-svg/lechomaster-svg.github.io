// Mieszkanie 3D v1.16 (2026-12-28) - room planner: designs, editing, collisions, storage and UI
// Author: Marcin Lechowicz
import { Engine } from './engine.js?v=1.16';
import { CAT, COLORS, T, makeTextures, loadCloth, cleanParts } from './furniture.js?v=1.16';
import { run } from './commands.js?v=1.16';
import * as AI from './ai.js?v=1.16';
const VERSION = 'v1.16 (2026-12-28)', AUTHOR = 'Marcin Lechowicz', KEY = 'mieszkanie3d';
console.log(`Mieszkanie 3D ${VERSION} | Author: ${AUTHOR}`);
const $ = i => document.getElementById(i); $('ver').textContent = `${VERSION} · ${AUTHOR}`;
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`), clone = o => JSON.parse(JSON.stringify(o));

/* ---------- starting designs (room sizes taken from the floor plan) ---------- */
let uid = 1;
const mk = (t, x, z, r = 0, o = {}) => { const c = CAT[t]; return { id: uid++, t, x, z, r, w: c.w, d: c.d, h: c.h, y: c.y || 0, c: c.c, ...(c.set !== undefined ? { set: c.set } : {}), ...(c.art ? { art: 1 } : {}), ...o }; };
const NAMES = ['Teraz', 'Odświeżenie', 'Zabudowa', 'Lekko'];
// Measured sizes. 64 + bed + 76 + 60 (wardrobe) = 366 -> bed frame 166; 315 - 51 - 48 = 216 long
const M = { bw: 166, bl: 216, bh: 101, left: 64, shelf: 43, ward: 182, vac: 239, uh: 71, ud: 35, dr: 152, nd: 41, nh: 67.5 };
const M1 = { ...M, uh: 65, ud: 38, dr: 165, nd: 40, nh: 70 }, M0 = { ...M1, bw: 170, bl: 212, bh: 106, left: 58, shelf: 40, ward: 180, vac: 233 }, VER = 3; // earlier estimates, used to update saved projects
function preset(v, m = M) {
  uid = 1; const W = 366, D = 315, H = 260, X = W - 60, b = v === 2 ? 3 : 0, wide = v > 1, bw = v === 3 ? 170 : m.bw, bx = wide ? 153 : m.left + m.bw / 2, n1 = bx - bw / 2 - 26.5, n2 = bx + bw / 2 + 26.5, bar = wide ? 1 : 0, F = ['#dbd9d6', '#dbd9d6', '#b8a68f', '#e4dbcd'][v], L = [];
  const room = { W, D, H, wall: ['#dcd9d4', '#e2ddd8', '#e2dace', '#ece6dc'][v], accent: ['#dcd9d4', '#8a7480', '#b7a58e', '#c29c86'][v], floor: '#ffffff', curtain: [null, '#ad99a7', '#cbbdab', '#ece4d9'][v], lamp: v === 3 ? 'paper' : 'slat', door: v ? 90 : 68 };
  L.push(mk('bed', bx, b + (v === 3 ? 102.5 : m.bl / 2), 0, { w: bw, set: v, c: v === 3 ? '#cdbca7' : '#1c2a5c', d: v === 3 ? 205 : m.bl, h: v === 3 ? 98 : m.bh }));
  for (const x of [n1, n2]) L.push(wide ? mk('nightfloat', x, b + 18, 0, { c: v === 2 ? '#c9a67c' : F }) : mk('nightstand', x, m.nd / 2, 0, { d: m.nd, h: m.nh }));
  if (v < 3) L.push(mk('upper', X / 2, m.ud / 2, 0, { w: X, d: m.ud, h: m.uh, y: H - m.uh, c: F, bar }));
  L.push(v === 3 ? mk('wardrobe', W - 30, m.shelf / 2, -90, { w: m.shelf, h: 258, c: F, bar }) : mk('bookcase', W - 30, m.shelf / 2, -90, { w: m.shelf, d: 60, h: +(H - m.uh - .2).toFixed(1), c: F }));
  L.push(mk('wardrobe', W - 30, m.shelf + m.ward / 2, -90, { w: m.ward, h: 258, c: F, bar }));
  if (v < 3) L.push(mk('dresser', m.dr, D - (v === 2 ? 17.5 : 25.5), 180, { w: v === 2 ? 160 : 162, d: v === 2 ? 35 : 51, bar, top: v === 2 ? 1 : 0 })); else L.push(mk('console', m.dr, D - 12.5, 180, { w: 160, c: F }));
  if (v === 0) L.push(mk('board', 42, D - 24, 165), mk('vacuum', W - 13, m.vac, -90), mk('tablelamp', n2, 20, 0, { y: m.nh }), mk('picture', 1.3, 30, 90, { w: 30, h: 32, y: 158, c: '#5c4230', art: 0 }), mk('picture', 1.3, 41, 90, { w: 21, h: 36, y: 114, c: '#26262a', art: 0 }), mk('picture', 1.3, 22, 90, { w: 13, h: 20, y: 124, c: '#5c4230', art: 0 }));
  if (v === 1) L.push(mk('drape', 35, D - 24, 180, { c: '#ad99a7' }));
  if (wide) L.push(mk('wardrobe', 32, D - 25, 180, { w: 60, d: 50, h: 258, c: F, bar }));
  if (v === 2) L.push(mk('panel', X / 2, 1.5, 0, { w: X, h: H - m.uh }));
  if (v) { for (const x of [n1, n2]) L.push(mk('sconce', x, b + 10, 0, { y: v === 3 ? 130 : 122, bar: v === 3 ? 1 : 0 })); if (v < 3) L.push(mk('led', X / 2, b + 2, 0, { w: X - 10, y: +(H - m.uh - 1.6).toFixed(1) })); }
  if (v !== 2) { const o = v === 3 ? { h: 80, w: 58, c: '#c9a67c' } : {}; L.push(mk('picture', bx - (v === 3 ? 34 : 40), 1.3, 0, { ...o, art: 1 }), mk('picture', bx + (v === 3 ? 34 : 40), 1.3, 0, { ...o, art: 2 })); }
  L.push(mk('projector', bx, b + 11, 0, { w: 29, y: [146, 146, 134, 206][v], c: wide ? '#c9a67c' : '#efedea' }));
  L.push(mk('plant', n1 - 6, b + 19, 0, { y: wide ? 62 : m.nh, h: 44, w: 26, d: 26 }));
  return { ver: VER, name: NAMES[v], room, items: L };
}
/* ---------- state, history, storage ---------- */
let S = { cur: 0, list: [0, 1, 2, 3].map(v => preset(v)) }, sel = null, night = false, tab = null, hist = [], fut = [], dims = false, view = 'all';
const num = (v, a, b, d) => Number.isFinite(+v) ? Math.min(b, Math.max(a, +v)) : d, hex = (v, d) => /^#[0-9a-f]{6}$/i.test(v) ? v : d;
function clean(p) { // validate anything that comes from storage, a file or a link
  if (!p || !p.room || !Array.isArray(p.items)) return null; const r = p.room, q = preset(1).room;
  return { ver: num(p.ver, 0, 99, 0), name: String(p.name || 'Projekt').slice(0, 40), room: { W: num(r.W, 300, 600, 366), D: num(r.D, 250, 600, 315), H: num(r.H, 220, 350, 260), wall: hex(r.wall, q.wall), accent: hex(r.accent, q.accent), floor: hex(r.floor, q.floor), curtain: r.curtain ? hex(r.curtain, null) : null, lamp: ['paper', 'slat'].includes(r.lamp) ? r.lamp : 'globe', door: num(r.door, 0, 90, 90) },
    items: p.items.filter(i => i && CAT[i.t]).slice(0, 80).map((i, n) => { const c = CAT[i.t]; return { id: n + 1, t: i.t, x: num(i.x, 0, 600, 100), z: num(i.z, 0, 600, 100), r: num(i.r, -360, 360, 0), w: num(i.w, 5, 500, c.w), d: num(i.d, 1, 300, c.d), h: num(i.h, 1, 300, c.h), y: num(i.y, 0, 300, 0), c: hex(i.c, c.c), ...(c.set !== undefined ? { set: num(i.set, 0, 3, 1) | 0 } : {}), ...(c.art ? { art: num(i.art, 0, 2, 0) | 0 } : {}), bar: i.bar ? 1 : 0, top: i.top ? 1 : 0, ...own(i) }; }) };
}
// Extra fields of an object designed by the AI
function own(i) { if (i.t !== 'custom') return {}; return { name: String(i.name || 'Własny przedmiot').slice(0, 30), sit: i.sit ? 1 : 0, ...(cleanParts(i.parts, i.base) || {}) }; }
const nameOf = i => i.name || CAT[i.t].n;
try { const o = JSON.parse(localStorage.getItem(KEY)); const l = o && o.list.map(clean).filter(Boolean); if (l && l.length) S = { cur: num(o.cur, 0, l.length - 1, 0), list: l }; } catch (e) { /* first visit or storage blocked */ }
// Bring projects saved by earlier versions up to date; furniture moved or resized by hand stays as it is
{ const G = ['x', 'z', 'w', 'd', 'h', 'y', 'r'], all = m => [0, 1, 2, 3].map(v => preset(v, m).items), old = [all(M0), all(M1)], now = all(M);
  S.list.forEach((p, n) => { if (p.ver >= VER) return; p.ver = VER; if (p.room.lamp === 'globe') p.room.lamp = 'slat';
    for (const i of p.items) { if (i.t === 'dresser' && i.w === 160 && i.d === 50) { const a = i.r * Math.PI / 180; i.w = 162; i.d = 51; i.x += Math.sin(a) / 2; i.z += Math.cos(a) / 2; }
      for (const o of old) for (const v of n < 4 ? [n] : [0, 1, 2, 3]) { const k = o[v].findIndex(j => j.id === i.id && j.t === i.t && G.every(g => Math.abs(j[g] - i[g]) < .11)); if (k >= 0) { for (const g of G) i[g] = now[v][k][g]; break; } } } }); }
const P = () => S.list[S.cur], find = id => P().items.find(i => i.id === id);
let storageOk = true;
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); storageOk = true; } catch (e) { if (storageOk) toast('Przeglądarka nie pozwala zapisać projektu. Użyj „Kopiuj projekt”.'); storageOk = false; } }
const snap = () => JSON.stringify(P()); let before = null;
function commit(prev) { if (prev && prev !== snap()) { hist.push([S.cur, prev]); if (hist.length > 60) hist.shift(); fut = []; } save(); refresh(); }
function step(from, to) { const e = from.pop(); if (!e) return; S.cur = e[0]; to.push([S.cur, snap()]); S.list[S.cur] = JSON.parse(e[1]); sel = null; save(); rebuild(); }

/* ---------- geometry rules ---------- */
let E;
const solid = i => !CAT[i.t].flat, corners = i => { const a = i.r * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), w = i.w / 2, d = i.d / 2; return [[-w, -d], [w, -d], [w, d], [-w, d]].map(([x, z]) => [i.x + x * c + z * s, i.z - x * s + z * c]); };
function hit(A, B, tol = 1.5) { // separating axis test on footprints
  for (const [p, q] of [[A, B], [B, A]]) for (let i = 0; i < 2; i++) { let nx = p[i + 1][1] - p[i][1], nz = p[i][0] - p[i + 1][0]; const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l; const f = s => { const v = s.map(c => c[0] * nx + c[1] * nz); return [Math.min(...v), Math.max(...v)]; }, a = f(p), b = f(q); if (a[1] - tol <= b[0] || b[1] - tol <= a[0]) return false; }
  return true;
}
// Things standing behind a curtain are inside it, which is not a collision
const inside = (i, c) => { const a = -c.r * Math.PI / 180, s = Math.sin(a), k = Math.cos(a); return corners(i).every(([x, z]) => { const p = x - c.x, q = z - c.z; return Math.abs(p * k + q * s) < c.w / 2 + 2 && Math.abs(-p * s + q * k) < c.d / 2 + 2; }); };
const isSeat = i => i.t === 'chair' || i.t === 'officechair', atDesk = (i, d, deep) => { const a = d.r * Math.PI / 180, keep = [i.x, i.z, i.r]; for (const side of [0, 10, -10, 20, -20, 30, -30]) for (const tuck of deep ? [44, 40, 34, 26] : [14, 26, 36, 44]) { if (Math.abs(side) > d.w / 2 - 20) continue; const o = d.d / 2 + i.d / 2 - tuck; i.r = d.r > 0 ? d.r - 180 : d.r + 180; if (i.r === -180) i.r = 180; i.x = d.x + Math.sin(a) * o + Math.cos(a) * side; i.z = d.z + Math.cos(a) * o - Math.sin(a) * side; const [ex, ez] = E.ext(i), R = P().room; if (i.x - ex < -.5 || i.x + ex > R.W + .5 || i.z - ez < -.5 || i.z + ez > R.D + .5) continue; if (!P().items.some(j => j !== i && solid(j) && vert(i, j) && clash(i, j, corners(i), corners(j)))) return true; } [i.x, i.z, i.r] = keep; return false; };
// Real shape of chairs, desks and custom things as boxes [x, z, w, d, y0, y1] in their own axes, so a seat fits under a table top
const shape = i => {
  const { w, d, h } = i; if (i.t === 'chair') return [[0, 2.5, w, d - 5, 0, 49], [0, 3 - d / 2, w - 4, 6, 49, h]];
  if (i.t === 'officechair') { const a = w / 62, b = d / 62, c = h / 98; return [[0, 2.5 * b, 60 * a, 47 * b, 0, 50 * c], [0, 2 * b, 60 * a, 27 * b, 50 * c, 65.5 * c], [0, -23 * b, 45 * a, 14 * b, 50 * c, h]]; }
  if (i.t === 'desk') return [[0, 0, w, d, h - 3, h], ...[-1, 1].flatMap(a => [[a * (w / 2 - 4), 0, 3, d - 8, h - 7, h - 3], ...[-1, 1].map(b => [a * (w / 2 - 4), b * (d / 2 - 4), 3, 3, 0, h - 3])])];
  if (i.t === 'custom' && i.parts && i.parts.length) { const b = i.base || [w, h, d], D = Math.PI / 180; return i.parts.map(p => { const [cx, sx, cy, sy, cz, sz] = [p.rx, p.ry, p.rz].flatMap(v => [Math.cos((v || 0) * D), Math.sin((v || 0) * D)]), m = [[cy * cz + sy * sx * sz, sy * sx * cz - cy * sz, sy * cx], [cx * sz, cx * cz, -sx], [cy * sx * sz - sy * cz, sy * sz + cy * sx * cz, cy * cx]], [X, Y, Z] = m.map(r => Math.abs(r[0]) * p.w + Math.abs(r[1]) * p.h + Math.abs(r[2]) * p.d), k = [w / b[0], h / b[1], d / b[2]]; return [p.x * k[0], p.z * k[2], X * k[0], Z * k[2], (p.y - Y / 2) * k[1], (p.y + Y / 2) * k[1]]; }); }
  return [[0, 0, w, d, 0, h]];
};
const solids = i => { const a = i.r * Math.PI / 180, c = Math.cos(a), s = Math.sin(a); return shape(i).map(([x, z, w, d, y, t]) => ({ y: (i.y || 0) + y, h: t - y, k: corners({ x: i.x + x * c + z * s, z: i.z - x * s + z * c, w, d, r: i.r }) })); };
const touch = (i, j) => { const B = solids(j); return solids(i).some(a => B.some(b => vert(a, b) && hit(a.k, b.k))); };
// The radiator (with its valve) is part of the room, but furniture must not stand in it
const RAD = () => ({ x: 6.5, z: P().room.D / 2 - 4, w: 13, d: 90, r: 0, y: 14, h: 61 });
const heat = i => { if (!solid(i) || i.t === 'drape') return false; const q = RAD(), k = corners(q); return vert(i, q) && hit(corners(i), k, .5) && solids(i).some(a => vert(a, q) && hit(a.k, k, .5)); };
const besideRad = (i, z, ez) => { const q = RAD(); return solid(i) && i.t !== 'drape' && vert(i, q) && Math.abs(z - q.z) < q.d / 2 + ez - .5; };
function offRad(i) { if (CAT[i.t].wall || !heat(i)) return; const x = 13.2 + E.ext(i)[0], R = riders(i), d = x - i.x; if (d <= 0) return; i.x += d; for (const j of R) j.x += d; }
// A chair let go slightly too deep, or on a desk leg, slides to the nearest place where it fits
function settle(i) {
  const R = P().room, L = P().items.filter(j => j !== i && solid(j)), x0 = i.x, z0 = i.z, bad = () => { const k = corners(i); return heat(i) || L.some(j => vert(i, j) && clash(i, j, k, corners(j))); }; if (!isSeat(i) || !bad() || !L.some(j => /desk|custom/.test(j.t) && hit(corners(i), corners(j)))) return;
  const [ex, ez] = E.ext(i), C = []; for (let a = -40; a <= 40; a += 2) for (let b = -40; b <= 40; b += 2) { const l = Math.hypot(a, b); if (l <= 40) C.push([l, a, b]); } C.sort((p, q) => p[0] - q[0]);
  for (const [, a, b] of C) { i.x = x0 + a; i.z = z0 + b; if (i.x - ex < -.5 || i.z - ez < -.5 || i.x + ex > R.W + .5 || i.z + ez > R.D + .5 || bad()) continue; E.move(i); return; } i.x = x0; i.z = z0;
}
// Is there room for a chair in front of this desk?
const legroom = (d, L) => { const a = d.r * Math.PI / 180, o = d.d / 2 + 24, c = { t: 'chair', r: d.r, w: 48, d: 44, h: 80, y: 0, x: d.x + Math.sin(a) * o, z: d.z + Math.cos(a) * o }, k = corners(c), R = P().room; return k.every(([x, z]) => x > -1 && z > -1 && x < R.W + 1 && z < R.D + 1) && !L.some(([j, q]) => !isSeat(j) && vert(c, j) && hit(k, q)); };
const clash = (i, j, p, q) => hit(p, q) && touch(i, j) && !(j.t === 'drape' && inside(i, j) || i.t === 'drape' && inside(j, i));
const vert = (a, b) => Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) > 1;
function problems() {
  const L = P().items, R = P().room, bad = new Set(), msg = [], nm = nameOf, dx = R.W - 13, door = { y: 0, h: 200 }, dc = [[dx - 80, R.D - 82], [dx, R.D - 82], [dx, R.D], [dx - 80, R.D]], zc = L.map(corners);
  for (let a = 0; a < L.length; a++) { const i = L[a]; if (!solid(i)) continue;
    for (let b = a + 1; b < L.length; b++) { const j = L[b]; if (solid(j) && vert(i, j) && clash(i, j, zc[a], zc[b])) { bad.add(i); bad.add(j); msg.push(`${nm(i)} i ${nm(j).toLowerCase()} nachodzą na siebie`); } }
    if (i.t !== 'vacuum' && vert(i, door) && hit(zc[a], dc, 3)) { bad.add(i); msg.push(`${nm(i)}: drzwi nie otworzą się do końca`); }
    if (!isSeat(i) && i.y + i.h > 95 && i.y < 220 && hit(zc[a], [[0, (R.D - 150) / 2], [12, (R.D - 150) / 2], [12, (R.D + 150) / 2], [0, (R.D + 150) / 2]], 3)) { bad.add(i); msg.push(`${nm(i)} zasłania okno`); }
    if (heat(i)) { bad.add(i); msg.push(`${nm(i)} wchodzi w kaloryfer`); }
    if (i.y + i.h > R.H + .5) { bad.add(i); msg.push(`${nm(i)} nie mieści się pod sufitem`); }
  }
  return { bad: [...bad], msg };
}
function place(i, x, z, drag) { // clamp to the room, snap to walls and neighbours
  const R = P().room, c = CAT[i.t];
  if (c.wall) { if (drag !== 'wall') { const d = [[z, 0], [R.W - x, -90], [R.D - z, 180], [x, 90]].sort((a, b) => a[0] - b[0])[0]; i.r = d[1]; } const h = i.d / 2, off = c.wall && i.t !== 'panel' ? behind(i) : 0; const [ex, ez] = E.ext(i); x = Math.max(ex, Math.min(R.W - ex, x)); z = Math.max(ez, Math.min(R.D - ez, z)); if (i.r === 0) z = h + off; if (i.r === 180) z = R.D - h - off; if (i.r === 90) x = h + off; if (i.r === -90) x = R.W - h - off; i.x = x; i.z = z; return; }
  const [ex, ez] = E.ext(i), sn = (v, e, max, ax) => { const g = drag ? 7 : 0; let best = g, out = v; const t = (p) => { const q = Math.abs(p - v); if (q < best) { best = q; out = p; } }; t(e); t(max - e); if (g && !c.flat && !isTop(i)) for (const j of P().items) if (j !== i && solid(j) && vert(i, j)) { const f = E.ext(j), o = ax ? [i.x, ex, j.x, f[0], j.z, f[1]] : [i.z, ez, j.z, f[1], j.x, f[0]]; if (Math.abs(o[0] - o[2]) < o[1] + o[3] + 8) { t(o[4] - o[5] - e - .2); t(o[4] + o[5] + e + .2); } } return Math.max(e, Math.min(max - e, out)); };
  i.x = sn(x, Math.min(ex, R.W / 2), R.W, 0); i.z = sn(z, Math.min(ez, R.D / 2), R.D, 1);
  if (besideRad(i, i.z, ez) && i.x < 13.2 + ex) i.x = Math.min(R.W - ex, 13.2 + ex);
}
const behind = i => { const p = P().items.find(j => j.t === 'panel' && j !== i && j.r === i.r); return p && i.y < p.y + p.h ? 3 : 0; };
const riders = i => i.y > 0 && !isTop(i) ? [] : P().items.filter(j => j !== i && !CAT[j.t].wall && j.y > 0 && Math.abs(j.y - i.y - i.h) < 6 && hit(corners(i), corners(j), 0));
const surface = i => { let y = 0; for (const j of P().items) if (j !== i && !isTop(j) && j.t !== 'plant' && !CAT[j.t].flat && j.y + j.h < 130 && j.t !== 'bed' && hit(corners(i), corners(j), Math.min(i.w, i.d) / 2)) y = Math.max(y, j.y + j.h); return y; };
const isTop = i => CAT[i.t].top || i.sit;
// Put a small thing on top of a piece of furniture, beside whatever already stands there
function onto(i, h, x = h.x, z = h.z) { const a = h.r * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), R = Math.max(0, h.w / 2 - i.w / 2), D = Math.max(0, h.d / 2 - i.d / 2); i.r = h.r; i.y = h.y + h.h; const u0 = Math.max(-R, Math.min(R, (x - h.x) * c - (z - h.z) * s)), v0 = Math.max(-D, Math.min(D, (x - h.x) * s + (z - h.z) * c)); const put = (u, v) => { i.x = h.x + u * c + v * s; i.z = h.z - u * s + v * c; }, L = P().items.filter(j => j !== i && j !== h && solid(j) && vert(i, j)); for (let k = 0; k <= h.w; k += 3) for (const u of [u0 + k, u0 - k]) if (Math.abs(u) <= R) { put(u, v0); if (!L.some(j => hit(corners(i), corners(j), .5))) return true; } put(u0, v0); return false; }
const host = i => { let b = null; for (const j of P().items) if (j !== i && !canSit(j) && !CAT[j.t].flat && j.t !== 'bed' && j.y + j.h < 130 && hit(corners(i), corners(j), 0) && (!b || j.y + j.h > b.y + b.h)) b = j; return b; };
const canSit = i => isTop(i) || (i.t === 'plant' && i.h < 70);

/* ---------- UI ---------- */
let tt; function toast(s) { const t = $('toast'); t.textContent = s; t.hidden = false; clearTimeout(tt); tt = setTimeout(() => t.hidden = true, 3200); }
const VIEWS = [['all', 'Całość'], ['top', 'Z góry'], ['door', 'Od drzwi'], ['bed', 'Z łóżka'], ['win', 'Od okna']];
// Outline and distances show while a piece is being handled and disappear shortly after
let lineTimer; const LINES_MS = 2500;
function refresh(quiet) {
  clearTimeout(lineTimer); if (sel && !quiet) lineTimer = setTimeout(function hide() { if (E.busy) lineTimer = setTimeout(hide, LINES_MS); else refresh(true); }, LINES_MS);
  const p = problems(), i = sel && find(sel), w = $('warn'), R = P().room;
  const shown = i ? p.msg.filter(m => m.toLowerCase().includes(nameOf(i).toLowerCase())) : p.msg; w.hidden = !shown.length; w.textContent = shown.length ? shown[0] + (shown.length > 1 ? ` (+${shown.length - 1})` : '') : '';
  const D = []; if (i) { const [ex, ez] = E.ext(i), y = Math.max(2, i.y + 1), r = v => Math.round(v) + ' cm'; if (!(CAT[i.t].wall && Math.abs(i.r) === 90)) { D.push([0, y, i.z, i.x - ex, y, i.z, r(i.x - ex)], [i.x + ex, y, i.z, R.W, y, i.z, r(R.W - i.x - ex)]); } if (!(CAT[i.t].wall && i.r % 180 === 0)) { D.push([i.x, y, 0, i.x, y, i.z - ez, r(i.z - ez)], [i.x, y, i.z + ez, i.x, y, R.D, r(R.D - i.z - ez)]); } }
  if (dims && !i) { const b = P().items.find(j => j.t === 'bed'); if (b) { const [ex, ez] = E.ext(b), near = (ax) => { let m = ax ? R.D : R.W; for (const j of P().items) if (j !== b && solid(j) && j.y < 60 && !CAT[j.t].top) { const f = E.ext(j); if (ax ? Math.abs(j.x - b.x) < ex + f[0] - 5 && j.z > b.z : Math.abs(j.z - b.z) < ez * .6 + f[1] && j.x > b.x && j.z + f[1] > b.z) m = Math.min(m, ax ? j.z - f[1] : j.x - f[0]); } return m; }, zz = near(1), xx = near(0), r = v => Math.round(v) + ' cm'; if (zz - b.z - ez > 3) D.push([b.x, 66, b.z + ez, b.x, 66, zz, r(zz - b.z - ez)]); if (xx - b.x - ex > 3) D.push([b.x + ex, 66, b.z + 20, xx, 66, b.z + 20, r(xx - b.x - ex)]); D.push([0, 66, b.z + 20, b.x - ex, 66, b.z + 20, r(b.x - ex)]); } }
  E.overlay(quiet ? null : i, p.bad.filter(j => i || !(S.cur === 0 && j.t === 'vacuum')), quiet && i ? [] : D, dims);
  $('undo').disabled = !hist.length; $('redo').disabled = !fut.length; $('night').setAttribute('aria-pressed', night);
  $('design').innerHTML = S.list.map((d, n) => `<option value="${n}"${n === S.cur ? ' selected' : ''}>${esc(d.name)}</option>`).join('');
  $('views').innerHTML = '<button id="walk" class="pri">Wejdź do środka</button>' + VIEWS.map(v => `<button data-v="${v[0]}" aria-pressed="${view === v[0]}">${v[1]}</button>`).join('') + `<button id="dm" aria-pressed="${dims}">Wymiary</button>`;
  document.querySelectorAll('nav button').forEach(b => b.setAttribute('aria-pressed', !sel && tab === b.dataset.p));
}
const sw = (list, cur, key) => `<div class="row">${list.map(c => `<button class="sw" data-k="${key}" data-c="${c}" style="background:${c}" aria-label="Kolor ${c}" aria-pressed="${c === cur}"></button>`).join('')}<input type="color" data-k="${key}" value="${cur || '#ffffff'}" aria-label="Własny kolor"></div>`;
const nf = (id, l, v, a, b) => `<label>${l}<input type="number" inputmode="decimal" id="${id}" min="${a}" max="${b}" value="${Math.round(v * 10) / 10}"></label>`;
function panel() {
  const p = $('panel'), i = sel && find(sel); p.hidden = !(i || tab); p.classList.toggle('low', !!i); if (p.hidden) return;
  const head = t => `<div class="top"><h2>${t}</h2><button data-a="close">Gotowe</button></div>`;
  if (i) { const c = CAT[i.t], [ex, ez] = E.ext(i);
    p.innerHTML = head(esc(nameOf(i))) + `<div class="row">${c.wall ? '' : '<button data-a="rot">Obróć 90°</button><button data-a="rot15" aria-label="Obróć o 15 stopni">15°</button>'}<button data-a="dup">Powiel</button><button data-a="del">Usuń</button></div>
    <div class="f">${nf('w', 'Szerokość, cm', i.w, 10, 500)}${nf('d', 'Głębokość, cm', i.d, 1, 300)}${nf('h', 'Wysokość, cm', i.h, 1, 300)}${nf('px', 'Od okna, cm', i.x - ex, 0, 600)}${nf('pz', 'Od ściany z łóżkiem', i.z - ez, 0, 600)}${c.wall || canSit(i) ? nf('y', 'Nad podłogą, cm', i.y, 0, 300) : ''}</div>
    ${['led', 'tv', 'custom'].includes(i.t) ? '' : '<h3>Kolor</h3>' + sw(COLORS, i.c, 'c')}
    ${i.t === 'bed' ? '<h3>Pościel</h3><div class="row">' + ['Szara', 'Śliwkowa', 'Granatowa', 'Gliniana'].map((n, k) => `<button data-set="${k}" aria-pressed="${i.set === k}">${n}</button>`).join('') + '</div>' : ''}
    ${i.t === 'picture' ? '<h3>Motyw</h3><div class="row">' + ['Gładki', 'Fioletowy', 'Różowy'].map((n, k) => `<button data-art="${k}" aria-pressed="${i.art === k}">${n}</button>`).join('') + '</div>' : ''}
    ${['wardrobe', 'upper', 'dresser', 'nightstand'].includes(i.t) ? `<h3>Uchwyty</h3><div class="row"><button data-bar="0" aria-pressed="${!i.bar}">Czarne gałki</button><button data-bar="1" aria-pressed="${!!i.bar}">Mosiężne listwy</button></div>` : ''}`; }
  else if (tab === 'add') { const g = {}; for (const t in CAT) if (!CAT[t].hidden) (g[CAT[t].g] ||= []).push(t); p.innerHTML = head('Dodaj mebel') + Object.entries(g).map(([n, l]) => `<h3>${n}</h3><div class="cat">${l.map(t => `<button data-t="${t}">${CAT[t].n}<small>${CAT[t].w} × ${CAT[t].d} × ${CAT[t].h} cm</small></button>`).join('')}</div>`).join(''); }
  else if (tab === 'room') { const r = P().room; p.innerHTML = head('Pokój') + `<div class="f">${nf('rW', 'Okno – szafa, cm', r.W, 300, 600)}${nf('rD', 'Łóżko – komoda, cm', r.D, 250, 600)}${nf('rH', 'Wysokość, cm', r.H, 220, 350)}</div>
    <h3>Ściana za łóżkiem</h3>${sw(['#dcd9d4', '#8a7480', '#c29c86', '#b7a58e', '#94a08c', '#5f6f86', '#e9e3da'], r.accent, 'accent')}<h3>Pozostałe ściany</h3>${sw(['#dcd9d4', '#f1eeea', '#e2dace', '#ece6dc', '#d5dade', '#d9dfd3'], r.wall, 'wall')}<h3>Podłoga</h3>${sw(['#ffffff', '#ffe2bd', '#c9a58a', '#8c7466', '#dfe0e2'], r.floor, 'floor')}
    <h3>Zasłony</h3>${sw(['#ad99a7', '#cbbdab', '#ece4d9', '#46506e', '#8f9a86'], r.curtain, 'curtain')}<div class="row" style="margin-top:8px"><button data-a="nocur" aria-pressed="${!r.curtain}">Bez zasłon</button></div>
    <h3>Lampa sufitowa i drzwi</h3><div class="row"><button data-lamp="globe" aria-pressed="${r.lamp === 'globe'}">Kula</button><button data-lamp="slat" aria-pressed="${r.lamp === 'slat'}">Lamelowa</button><button data-lamp="paper" aria-pressed="${r.lamp === 'paper'}">Papierowa</button><button data-a="door" aria-pressed="${r.door > 0}">Drzwi otwarte</button></div>`; }
  else p.innerHTML = head('Projekt') + `<label>Nazwa<input type="text" id="nm" maxlength="40" value="${esc(P().name)}"></label><div class="row" style="margin-top:10px"><button data-a="copy">Utwórz kopię</button><button data-a="link">Kopiuj link</button><button data-a="img">Zapisz obraz</button><button data-a="reset">${S.cur < 4 ? 'Przywróć początkowy' : 'Usuń projekt'}</button></div>
    <label style="margin-top:10px">Wczytaj projekt z linku<input type="text" id="imp" placeholder="Wklej link z „Kopiuj link”"></label>
    <p class="n">Zmiany zapisują się same, tylko w tej przeglądarce. Żeby otworzyć projekt na innym telefonie lub komputerze, użyj „Kopiuj link”.</p><p class="n">Mieszkanie 3D ${VERSION}<br>Autor: ${AUTHOR}</p>`;
}
function select(id, keep) { sel = id; if (id) tab = null; if (!keep) panel(); refresh(); }
function rebuild() { E.clear(); E.setRoom(P().room, night); for (const i of P().items) E.setItem(i); if (sel && !find(sel)) sel = null; panel(); refresh(); }
function change(f, geo = true) { const b = snap(), i = find(sel); f(i); if (geo) E.setItem(i); else E.move(i); commit(b); panel(); }

$('design').onchange = e => { S.cur = +e.target.value; sel = null; save(); rebuild(); };
$('undo').onclick = () => step(hist, fut); $('redo').onclick = () => step(fut, hist);
$('night').onclick = () => { night = !night; rebuild(); };
$('views').onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.id === 'walk') return walkOn(); if (b.id === 'dm') { dims = !dims; if (dims) { sel = null; view = 'top'; E.go('top'); panel(); } } else { view = b.dataset.v; E.go(view); } refresh(); };
document.querySelector('nav').onclick = e => { const b = e.target.closest('button'); if (!b) return; sel = null; tab = tab === b.dataset.p ? null : b.dataset.p; panel(); $('panel').scrollTop = 0; refresh(); };
const roomApply = f => { const o = { ...P().room }; f(P().room); const n = P().room; E.setRoom(n, night); for (const i of P().items) { const [ex, ez] = E.ext(i); if (n.D !== o.D && (Math.abs(i.r) === 180 || i.z + ez > o.D - 30 && i.z > o.D * .6)) i.z += n.D - o.D; if (n.W !== o.W && (i.r === -90 || i.x + ex > o.W - 30 && i.x > o.W * .6)) i.x += n.W - o.W; if (CAT[i.t].wall) place(i, i.x, i.z, 'wall'); else place(i, i.x, i.z); E.move(i); } E.relamp = true; };
const roomSet = f => { const b = snap(); roomApply(f); commit(b); panel(); };
let resetArm = 0;
$('panel').onclick = async e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset, i = sel && find(sel);
  if (d.t) { const c = CAT[d.t], L = P().items, R = P().room; uid = Math.max(0, ...L.map(j => j.id)) + 1; const prev = snap(), n = mk(d.t, R.W / 2, R.D / 2); L.push(n); const ok = spot(n) !== false; E.setItem(n); commit(prev); select(n.id); $('panel').scrollTop = 0; toast(!ok ? 'Brak wolnego miejsca. Przesuń lub usuń inny mebel.' : c.wall ? 'Przeciągnij wzdłuż ściany' : 'Przeciągnij mebel palcem'); return; }
  if (d.set) return change(j => j.set = +d.set); if (d.art) return change(j => j.art = +d.art); if (d.bar) return change(j => j.bar = +d.bar);
  if (d.lamp) return roomSet(r => r.lamp = d.lamp);
  if (d.c) return i ? change(j => j.c = d.c) : roomSet(r => r[d.k] = d.c);
  switch (d.a) {
    case 'close': sel = tab = null; panel(); refresh(); break;
    case 'rot': case 'rot15': change(j => { const a = d.a === 'rot' ? 90 : 15; j.r = ((j.r + a + 180) % 360 + 360) % 360 - 180; if (j.r === -180) j.r = 180; place(j, j.x, j.z); }, false); break;
    case 'dup': { const prev = snap(), n = { ...clone(i), id: Math.max(...P().items.map(j => j.id)) + 1 }; P().items.push(n); spot(n); E.setItem(n); commit(prev); select(n.id); break; }
    case 'del': { const prev = snap(); P().items = P().items.filter(j => j !== i); E.drop(i.id); sel = null; commit(prev); panel(); toast('Usunięto. Możesz cofnąć strzałką.'); break; }
    case 'nocur': roomSet(r => r.curtain = r.curtain ? null : '#cbbdab'); break;
    case 'door': roomSet(r => r.door = r.door ? 0 : 90); break;
    case 'copy': { const n = clone(P()); n.name = (n.name + ' – kopia').slice(0, 40); S.list.push(n); S.cur = S.list.length - 1; save(); panel(); refresh(); toast('Kopia gotowa. Zmieniasz teraz kopię.'); break; }
    case 'link': { const u = 'https://lechowicz.org/mieszkanie/#p=' + btoa(unescape(encodeURIComponent(JSON.stringify(P())))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); try { await navigator.clipboard.writeText(u); toast('Link skopiowany'); } catch (x) { const l = $('imp'); l.value = u; l.select(); toast('Skopiuj zaznaczony link'); } break; }
    case 'img': image(); break;
    case 'reset': if (Date.now() - resetArm > 4000) { resetArm = Date.now(); b.textContent = 'Na pewno? Naciśnij ponownie'; break; } resetArm = 0; if (S.cur < 4) { const prev = snap(); S.list[S.cur] = preset(S.cur); commit(prev); } else { S.list.splice(S.cur, 1); S.cur = 0; hist = []; fut = []; save(); } rebuild(); break;
  }
};
function spot(n) { // first free place on the floor or on a wall
  const R = P().room, c = CAT[n.t], free = () => !heat(n) && !P().items.some(j => j !== n && solid(j) && vert(n, j) && clash(n, j, corners(n), corners(j))) && !(n.y < 200 && hit(corners(n), [[R.W - 93, R.D - 82], [R.W - 13, R.D - 82], [R.W - 13, R.D], [R.W - 93, R.D]], 3)), x0 = n.x, z0 = n.z;
  if (isTop(n)) { const b = [...P().items].sort((a, b) => /laptop|monitor|custom/.test(n.t) ? (b.t === 'desk') - (a.t === 'desk') : 0).find(j => /night|dresser|console|desk/.test(j.t) && !P().items.some(k => k !== n && k !== j && Math.abs(k.y - j.y - j.h) < 3 && hit(corners(j), corners(k)))); if (b) { return onto(n, b); } n.y = 0; }
  if (c.flat) return place(n, x0, z0);
  if (c.wall) { for (const r of [180, 0, 90, -90]) for (let u = n.w / 2; u <= (r % 180 ? R.D : R.W) - n.w / 2; u += 10) { n.r = r; place(n, r % 180 ? (r === 90 ? 0 : R.W) : u, r % 180 ? u : (r ? R.D : 0), 'wall'); if (free() && !(r === 90 && n.y + n.h > 85)) return; } n.r = 180; return place(n, 100, R.D, 'wall'); }
  for (let z = R.D; z >= 0; z -= 10) for (let x = 0; x <= R.W; x += 10) for (const r of [180, 90, 0, -90]) { n.r = r; place(n, x, z); if (free()) return; }
  n.r = 0; place(n, x0, z0); return false;
}
$('panel').onchange = e => {
  const t = e.target, v = parseFloat(String(t.value).replace(',', '.')), i = sel && find(sel);
  if (t.type === 'color') return i ? change(j => j.c = t.value) : roomSet(r => r[t.dataset.k] = t.value);
  if (t.id === 'imp') { if (!t.value.trim() || !fromLink(t.value)) { if (t.value.trim()) toast('To nie jest link do projektu'); return; } sel = null; rebuild(); return toast('Wczytano projekt'); }
  if (t.id === 'nm') { P().name = t.value.trim().slice(0, 40) || 'Projekt'; save(); return refresh(); }
  if (!(v >= +t.min && v <= +t.max)) { toast(`Wpisz wartość od ${t.min} do ${t.max} cm`); return panel(); }
  if (t.id[0] === 'r' && t.id.length === 2) return roomSet(r => r[t.id[1]] = v);
  if (!i) return; const [ex, ez] = E.ext(i);
  if (t.id === 'px') change(j => { const w = CAT[j.t].wall; place(j, v + ex, j.z, w ? 'wall' : 0); }, false); else if (t.id === 'pz') change(j => place(j, j.x, v + ez, CAT[j.t].wall ? 'wall' : 0), false); else if (t.id === 'y') change(j => j.y = v, false);
  else change(j => { const back = j.d; j[t.id] = v; if (t.id === 'd') { const a = j.r * Math.PI / 180, q = (v - back) / 2; j.x += Math.sin(a) * q; j.z += Math.cos(a) * q; } place(j, j.x, j.z, CAT[j.t].wall ? 'wall' : 0); });
};
/* ---------- typed commands ---------- */
function seek(n, cost) { // best free place for an item; cost(item) is lower where it should stand
  const R = P().room, c = CAT[n.t], keep = [n.x, n.z, n.r, n.y], door = [[R.W - 93, R.D - 82], [R.W - 13, R.D - 82], [R.W - 13, R.D], [R.W - 93, R.D]], L = P().items.filter(j => j !== n && solid(j) && !riders(n).includes(j)).map(j => [j, corners(j)]); let best = null, bc = 1e9;
  if (isTop(n) && !cost) return spot(n) !== false; const lift = canSit(n) && n.y > 0; if (lift) n.y = 0;
  const test = () => { const k = corners(n), [ex, ez] = E.ext(n); let s = cost ? cost(n) : 0; if (!c.wall && !c.flat) { const b = n.r === 0 ? n.z - ez : n.r === 180 ? R.D - n.z - ez : n.r === 90 ? n.x - ex : R.W - n.x - ex; s += b > 2 ? 14 + b * .05 : 0; } if (n.y + n.h > 95 && n.y < 220 && n.x - ex < 60 && Math.abs(n.z - R.D / 2) < 75 + ez) s += 250; if (s >= bc) return; if (n.t === 'desk' && !legroom(n, L)) { s += 80; if (s >= bc) return; } if (!c.flat && (heat(n) || L.some(([j, q]) => vert(n, j) && clash(n, j, k, q)) || n.y < 200 && hit(k, door, 3))) return; bc = s; best = [n.x, n.z, n.r]; };
  if (c.flat) { n.r = 0; for (let z = 0; z <= R.D; z += 10) for (let x = 0; x <= R.W; x += 10) { place(n, x, z); if (!cost) { place(n, R.W / 2, R.D / 2); best = [n.x, n.z, 0]; break; } test(); } }
  else if (c.wall) for (const r of [180, 0, 90, -90]) for (let u = n.w / 2; u <= (r % 180 ? R.D : R.W) - n.w / 2 + .1; u += 5) { n.r = r; place(n, r % 180 ? (r === 90 ? 0 : R.W) : u, r % 180 ? u : (r ? R.D : 0), 'wall'); test(); }
  else for (let z = 0; z <= R.D + 9; z += 10) for (let x = 0; x <= R.W + 9; x += 10) for (const r of [180, 90, 0, -90]) { n.r = r; place(n, x, z); test(); }
  if (best) { [n.x, n.z, n.r] = best; return true; } [n.x, n.z, n.r, n.y] = keep; return false;
}
function command(text) {
  const prev = snap(), at = S.cur; let hop = false; const id = sel;
  const r = run(text, { CAT, items: () => P().items, room: () => P().room, sel: () => sel && find(sel), ext: i => E.ext(i), place, seek, onto, isSeat, atDesk, riders, inside, roomApply,
    make: (t, src) => ({ ...(src ? clone(src) : mk(t, P().room.W / 2, P().room.D / 2)), id: Math.max(0, ...P().items.map(j => j.id)) + 1 }), commitItem: i => { P().items.push(i); E.setItem(i); }, remove: i => { P().items = P().items.filter(j => j !== i); E.drop(i.id); if (sel === i.id) sel = null; },
    update: i => E.setItem(i), moved: i => { i.x = Math.round(i.x * 10) / 10; i.z = Math.round(i.z * 10) / 10; E.move(i); E.env = E.relamp = true; }, select: i => { sel = i; tab = null; }, undo: () => { hop = true; const n = hist.length; step(hist, fut); return n > 0; }, redo: () => { hop = true; const n = fut.length; step(fut, hist); return n > 0; },
    walk: () => walkOn(), night: v => { night = v; rebuild(); }, view: v => { view = v; E.go(v); }, design: n => { hop = true; S.cur = n; sel = null; save(); rebuild(); }, copy: () => { hop = true; const n = clone(P()); n.name = (n.name + ' – kopia').slice(0, 40); S.list.push(n); S.cur = S.list.length - 1; save(); } });
  if (hop || at !== S.cur) refresh(); else commit(prev);
  // Keep the model visible after a command; the item panel opens on tap
  if (sel !== id || !sel) tab = null; $('panel').hidden = true; tell(r.say); hints(r.chips); return r;
}
const START_AI = ['zrób przytulniej', 'co byś tu zmienił?', 'zmieść biurko, ale nie zasłaniaj okna', 'urządź w stylu skandynawskim', 'postaw na komodzie wieżę Hi-Fi'], START = ['dodaj fotel przy oknie', 'dodaj laptop', 'łóżko 180x200', 'ściana za łóżkiem szałwiowa', 'zamień komodę na konsolę', 'cofnij'];
function hints(l) { const h = $('hint'); h.replaceChildren(...l.map(x => { const b = document.createElement('button'); b.type = 'button'; b.textContent = x; return b; })); h.hidden = !l.length; }
const tell = (s, busy) => { const e = $('say'); e.textContent = s; e.hidden = !s; e.classList.toggle('busy', !!busy); };
// Wishes, questions and longer sentences go to Claude when it is available; short clear commands stay local
const WISH = /\?|\b(ale|zeby|żeby|aby|bardziej|przytul\w*|ładn\w*|ladn\w*|nowocz\w*|pomys\w*|zapropon\w*|dorad\w*|co byś|co bys|jak\w*|styl\w*|zmieść|zmiesc|zmieśc\w*|urządź|urzadz|zaprojekt\w*|pasuj\w*|zrób|zrob|więcej miejsca|wiecej miejsca)\b/i;
let busy = null;
let waiting = null; // request that waits for the password
function askPassword(text, note) { waiting = text; const q = $('q'); q.value = ''; q.type = 'password'; q.placeholder = 'Hasło do AI'; hints(['anuluj']); tell(note || 'Do tej prośby potrzebne jest AI. Podaj hasło.'); q.focus(); }
function endPassword() { const q = $('q'), t = waiting; waiting = null; q.type = 'text'; q.value = ''; q.placeholder = 'Napisz, czego chcesz, np. zrób przytulniej'; hints([]); tell(''); return t; }
async function send() {
  const q = $('q'), v = q.value.trim(); if (busy) return busy.abort();
  if (waiting) { if (!v) return; const t = endPassword(); if (v === 'anuluj') return; AI.setPassword(v); return wish(t); } if (!v && !photo) return hints(AI.ready() ? START_AI : START);
  try {
    if (photo) { if (await wish(v || 'Wstaw to do sypialni tam, gdzie będzie pasować.')) { q.value = ''; setPhoto(null); } q.blur(); return; }
    if (!AI.ready() || !WISH.test(v) && v.split(/\s+/).length <= 12) { const prev = snap(), at = S.cur, h = hist.length, r = command(v); if (r.ok || !AI.ready()) { q.value = ''; q.blur(); return; } if (at === S.cur && prev !== snap()) { S.list[S.cur] = JSON.parse(prev); hist.length = h; save(); rebuild(); } }
    await wish(v); if (!waiting) { q.value = ''; q.blur(); }
  } catch (x) { console.error(x); tell('Nie udało się wykonać tego polecenia. Napisz je inaczej.'); rebuild(); }
}
let photo = null, purl = '';
function setPhoto(f) { photo = f || null; if (purl) URL.revokeObjectURL(purl); purl = f ? URL.createObjectURL(f) : ''; if (purl) $('picimg').src = purl; else $('picimg').removeAttribute('src'); $('pic').hidden = !f; $('file').value = ''; if (!waiting) $('q').placeholder = f ? 'np. przy oknie, szerokość 80 cm' : 'Napisz, czego chcesz, np. zrób przytulniej'; if (f) { hints([]); tell(''); } }
$('cam').onclick = () => $('file').click(); $('picx').onclick = () => setPhoto(null); $('file').onchange = e => { const f = e.target.files[0]; if (f) setPhoto(f); };
async function wish(text) {
  if (AI.needsPassword()) return askPassword(text);
  const ctl = busy = new AbortController(), n = S.cur; $('go').textContent = 'Stop'; hints([]); tell(photo ? 'Claude ogląda zdjęcie i odtwarza mebel. To może potrwać minutę lub dwie…' : 'Claude projektuje…', 1);
  try { const a = await AI.ask(text, P(), CAT, problems().msg, sel, ctl.signal, photo); if (n !== S.cur) { tell('Zmieniono projekt, zanim Claude skończył. Nic nie zostało zmienione.'); return false; } const left = apply(a.ops); tell(a.reply + (left ? ' ' + left : '')); hints(a.ops.length ? ['cofnij'] : []); return a.ops.length > 0; }
  catch (e) { if (!e || !e.code) throw e; if (e.code === 'bad_password') { setTimeout(() => askPassword(text, AI.explain(e))); return; } tell(AI.explain(e)); }
  finally { busy = null; $('go').textContent = 'Zrób'; }
}
function apply(ops) { // carry out checked operations as one undoable step
  const prev = snap(), p = P(), was = new Set(problems().msg), touched = [], F = ['x', 'y', 'z', 'r', 'w', 'd', 'h', 'c', 'set', 'bar', 'art'];
  for (const o of ops) {
    if (o.op === 'night') { night = !!o.on; continue; } if (o.op === 'room') { for (const k of ['W', 'D', 'H', 'wall', 'accent', 'floor', 'curtain', 'lamp', 'door']) if (k in o) p.room[k] = o[k]; continue; }
    if (o.op === 'remove') { p.items = p.items.filter(i => i.id !== o.id); continue; }
    let i = o.op === 'set' ? p.items.find(j => j.id === o.id) : null; if (o.op === 'add' && Object.hasOwn(CAT, o.t) && p.items.length < 80 && (o.t !== 'custom' || cleanParts(o.parts))) { i = mk(o.t, p.room.W / 2, p.room.D / 2); i.id = Math.max(0, ...p.items.map(j => j.id)) + 1; p.items.push(i); } if (!i) continue;
    if (i.t === 'custom') { const q = cleanParts(o.parts); if (q) { Object.assign(i, q); [i.w, i.h, i.d] = q.base; } if (o.name) i.name = String(o.name).slice(0, 30); if (o.op === 'add') { i.name ||= 'Własny przedmiot'; i.sit = o.sit ? 1 : 0; } }
    const ride = o.op === 'set' ? riders(i).map(j => [j, j.x - i.x, j.z - i.z]) : [], old = i.y + i.h; for (const k of F) if (k in o && (k !== 'set' || CAT[i.t].set !== undefined) && (k !== 'art' || CAT[i.t].art)) i[k] = o[k]; if (['x', 'z', 'r', 'w', 'd', 'h', 'y'].some(k => k in o)) touched.push(i.id);
    for (const [j, a, b] of ride) if (!ops.some(k => k.op === 'set' && k.id === j.id)) { j.x = i.x + a; j.z = i.z + b; j.y += i.y + i.h - old; }
  }
  const ids = p.items.filter(i => Object.hasOwn(CAT, i.t)).map(i => i.id), c = clean(p); c.items.forEach((i, k) => i.id = ids[k]); S.list[S.cur] = c;
  // Nudge anything that still collides to the nearest free place
  let stuck = 0; for (const id of touched) { const i = find(id); if (!i) continue; const wall = CAT[i.t].wall; if (wall) { const r = ((Math.round(i.r / 90) * 90 + 180) % 360 + 360) % 360 - 180; i.r = r === -180 ? 180 : r; } place(i, i.x, i.z, wall ? 'wall' : 0); if (canSit(i) && !wall) { const h = host(i); if (h) { const r = i.r, own = ops.some(o => o.id === i.id && 'r' in o); onto(i, h, i.x, i.z); if (own) i.r = r; } else if (isTop(i) && ops.some(o => o.op === 'add' && o.t === i.t)) spot(i); } }
  for (const id of touched) { const i = find(id); if (i) offRad(i); }
  for (const id of touched) { const i = find(id); if (!i || CAT[i.t].flat || i.t === 'bed') continue; if (problems().bad.includes(i) && !(canSit(i) && i.y > 0)) { const x = i.x, z = i.z, r = i.r; if (!seek(i, j => Math.hypot(j.x - x, j.z - z) + (j.r === r ? 0 : 25))) stuck++; } }
  tab = null; if (sel && !find(sel)) sel = null; commit(prev); rebuild(); $('panel').hidden = true; const now = problems().msg.filter(m => !was.has(m)); return now.length ? 'Uwaga: ' + now[0].charAt(0).toLowerCase() + now[0].slice(1) + '.' : '';
}
$('go').onclick = send; $('cmd').onsubmit = e => { e.preventDefault(); }; $('q').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); send(); } };
$('hint').onpointerdown = e => e.preventDefault();
$('hint').onclick = e => { const b = e.target.closest('button'); if (b) { $('q').value = b.textContent; send(); } };
$('q').onfocus = () => { if ($('hint').hidden && !busy && !waiting) hints(AI.ready() ? START_AI : START); };
// Shrink the app to the area above the on-screen keyboard
if (window.visualViewport && matchMedia('(pointer:coarse)').matches) { const f = () => { const v = visualViewport, k = document.activeElement === $('q') && innerHeight - v.height > 120; document.body.classList.toggle('kb', k); document.body.style.height = k ? v.height + 'px' : ''; if (k) scrollTo(0, 0); }; visualViewport.addEventListener('resize', f); $('q').addEventListener('blur', () => setTimeout(f, 60)); }

function image() { E.pause = true; E.oroot.visible = E.ghost.visible = false; for (let k = E.n; k < 72; k++) E.frame(); E.n = 71; E.frame(); E.R.domElement.toBlob(async b => { E.oroot.visible = E.ghost.visible = true; E.pause = false; E.dirty(); try { const d = window.claude && window.claude.use && await window.claude.use('downloads'); if (d) return void await d.save({ filename: 'sypialnia.png', data: b }); } catch (x) { return toast('Nie zapisano obrazu'); } const f = new File([b], 'sypialnia.png', { type: 'image/png' }); try { if (navigator.canShare && navigator.canShare({ files: [f] }) && matchMedia('(pointer:coarse)').matches) return await navigator.share({ files: [f] }); } catch (x) { if (x.name === 'AbortError') return; } const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }, 'image/png'); }

/* ---------- touch and mouse on the model ---------- */
// First-person walk: drag to look, joystick or WASD / arrows to move
const BODY = 17, EYE = { adult: 165, child: 120 };
function standFree(x, z, x0, z0) { // a person is a 34 cm wide circle; walls and furniture stop them
  const R = P().room; if (x < BODY || z < BODY || x > R.W - BODY || z > R.D - BODY) return false; const top = E.walk ? E.walk.eye + 8 : 170, gap = (i, X, Z) => { const a = i.r * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), p = X - i.x, q = Z - i.z; return Math.hypot(Math.max(0, Math.abs(p * c - q * s) - i.w / 2), Math.max(0, Math.abs(p * s + q * c) - i.d / 2)); };
  for (const i of [...P().items.filter(solid), RAD()]) { if (i.y > top || i.y + i.h < 12) continue; const g = gap(i, x, z); if (g < BODY && (x0 === undefined || g <= gap(i, x0, z0))) return false; } // stepping out of something is always allowed
  return true;
}
function walkOn() { sel = tab = null; panel(); refresh(); document.body.classList.add('walk'); $('walkui').hidden = false; $('stage').append($('walkui')); E.enter(standFree, EYE.adult); $('tall').textContent = 'Wzrost: dorosły'; toast(matchMedia('(pointer:coarse)').matches ? 'Lewe kółko: chodzenie. Przeciągnij obraz, żeby się rozejrzeć.' : 'Chodź klawiszami W A S D lub strzałkami. Przeciągnij myszą, żeby się rozejrzeć.'); }
function walkOff() { document.body.classList.remove('walk'); $('walkui').hidden = true; view = 'all'; E.leave(); refresh(); }
{ const K = new Set(), M = { w: [0, 1], arrowup: [0, 1], s: [0, -1], arrowdown: [0, -1], a: [-1, 0], arrowleft: [-1, 0], d: [1, 0], arrowright: [1, 0] }, apply = () => { if (!E.walk) return; let x = 0, y = 0; for (const k of K) { x += M[k][0]; y += M[k][1]; } E.walk.mx = x; E.walk.my = y; };
  addEventListener('keydown', e => { if (!E || !E.walk) return; const k = e.key.toLowerCase(); if (k === 'escape') { K.clear(); return walkOff(); } if (M[k]) { e.preventDefault(); K.add(k); apply(); } }); addEventListener('keyup', e => { if (K.delete(e.key.toLowerCase()) && E) apply(); }); addEventListener('blur', () => { K.clear(); if (E) apply(); });
  const j = $('joy'), nub = j.firstElementChild; let id = null; const mv = e => { if (e.pointerId !== id || !E.walk) return; const b = j.getBoundingClientRect(), r = b.width / 2, x = (e.clientX - b.left - r) / (r * .7), y = (e.clientY - b.top - r) / (r * .7), l = Math.max(1, Math.hypot(x, y)); E.walk.mx = x / l; E.walk.my = -y / l; nub.style.transform = `translate(${x / l * r * .55}px,${y / l * r * .55}px)`; }, end = e => { if (e.pointerId !== id) return; id = null; nub.style.transform = ''; if (E.walk) E.walk.mx = E.walk.my = 0; };
  j.onpointerdown = e => { id = e.pointerId; j.setPointerCapture(id); mv(e); }; j.onpointermove = mv; j.onpointerup = j.onpointercancel = end;
  $('exit').onclick = walkOff; $('tall').onclick = () => { const c = E.walk.eye === EYE.adult; E.walk.eye = c ? EYE.child : EYE.adult; $('tall').textContent = c ? 'Wzrost: dziecko' : 'Wzrost: dorosły'; }; }
function pointers(cv) {
  // Looking around in walk mode
  let L = null; cv.addEventListener('pointerdown', e => { if (!E.walk || L) return; L = [e.pointerId, e.clientX, e.clientY]; try { cv.setPointerCapture(e.pointerId); } catch (x) { /* pointer already gone */ } }); cv.addEventListener('pointermove', e => { if (!E.walk || !L || e.pointerId !== L[0]) return; const k = 1.5 * E.cam.fov / 60 / cv.clientHeight; E.look((e.clientX - L[1]) * k, (e.clientY - L[2]) * k); L[1] = e.clientX; L[2] = e.clientY; }); for (const n of ['pointerup', 'pointercancel']) cv.addEventListener(n, e => { if (L && e.pointerId === L[0]) L = null; });
  let down = null, pts = new Set();
  cv.addEventListener('pointerdown', e => {
    if (E.walk) return; pts.add(e.pointerId); if (pts.size > 1) { if (down && down.moved) finish(); down = null; E.O.enabled = true; return; }
    const id = E.pick(e, sel); down = { id, x: e.clientX, y: e.clientY, drag: id && id === sel };
    if (down.drag) { E.O.enabled = false; E.busy = true; const i = find(id), wall = CAT[i.t].wall; down.wall = wall && E.O.getPolarAngle() > .5; const p = down.wall ? E.onWall(e, i) : E.onPlane(e, i.y + (wall ? 0 : 0)); if (p) down.off = down.wall ? [p[0] - i.x, p[1] - i.y, p[2] - i.z] : [p[0] - i.x, p[1] - i.z]; else down.drag = false; before = snap(); down.ride = riders(i).map(j => [j, j.x - i.x, j.z - i.z]); }
  }, true);
  cv.addEventListener('pointermove', e => {
    if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) < 6 && !down.moved) return; down.moved = true; if (!down.drag) return; const i = find(sel); if (!i) return;
    if (down.wall) { const p = E.onWall(e, i); if (!p) return; place(i, p[0] - down.off[0], p[2] - down.off[2], 'wall'); if (i.t !== 'panel') { let y = p[1] - down.off[1]; i.y = Math.max(0, Math.min(P().room.H - i.h, Math.round(y))); } }
    else { const p = E.onPlane(e, i.y); if (!p) return; place(i, p[0] - down.off[0], p[1] - down.off[1], 'drag'); if (canSit(i)) i.y = surface(i); for (const [j, a, b] of down.ride) { j.x = i.x + a; j.z = i.z + b; E.move(j); } }
    i.x = Math.round(i.x * 10) / 10; i.z = Math.round(i.z * 10) / 10; E.move(i); refresh();
  });
  const finish = () => { E.O.enabled = true; E.busy = false; if (down && down.drag && down.moved) { E.env = true; E.relamp = true; E.dirty(); const i = find(sel); if (i) settle(i); commit(before); panel(); } };
  const up = e => { pts.delete(e.pointerId); if (E.walk) return; if (!down) { E.O.enabled = true; E.busy = false; return; } if (!down.moved && e.type === 'pointerup') { if (down.id !== sel) select(down.id); else if (down.id) { panel(); refresh(); } if (!down.id && tab) { tab = null; panel(); refresh(); } } finish(); down = null; };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
}
addEventListener('keydown', e => { if (E && E.walk) return; if (/INPUT|SELECT/.test(document.activeElement.tagName)) return; if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? step(fut, hist) : step(hist, fut); } const i = sel && find(sel); if (!i) return; if (e.key === 'Delete' || e.key === 'Backspace') $('panel').querySelector('[data-a=del]')?.click(); if (e.key === 'Escape') select(null); const m = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (m) { e.preventDefault(); const k = e.shiftKey ? 10 : 1; change(j => place(j, j.x + m[0] * k, j.z + m[1] * k, CAT[j.t].wall ? 'wall' : 0), false); } });

function fromLink(s) { const m = String(s).match(/#p=([\w-]+)/); if (!m) return false; try { const p = clean(JSON.parse(decodeURIComponent(escape(atob(m[1].replace(/-/g, '+').replace(/_/g, '/')))))); if (!p) return false; p.name = (p.name.replace(/ – z linku$/, '') + ' – z linku').slice(0, 40); S.list.push(p); S.cur = S.list.length - 1; save(); return true; } catch (e) { return false; } }
/* ---------- start ---------- */
try {
  if (/^#p=/.test(location.hash)) { if (!fromLink(location.hash)) setTimeout(() => toast('Ten link do projektu jest uszkodzony'), 500); history.replaceState(null, '', location.pathname); }
  AI.connect().then(ok => { $('ailink').hidden = ok || !!window.claude; if (ok) AI.photos().then(l => { $('cam').hidden = !l; if (l && l.mediaTypes) $('file').accept = l.mediaTypes.join(','); }); if (ok) $('q').placeholder = 'Napisz, czego chcesz, np. zrób przytulniej'; });
  await new Promise(r => setTimeout(r, 30)); makeTextures(); await loadCloth(); E = new Engine($('stage')); T.onload = () => E.dirty(); $('load').remove(); { const c = S.cur; S.list.forEach((p, n) => { S.cur = n; p.items.forEach(offRad); }); S.cur = c; } rebuild(); E.go('all'); pointers(E.R.domElement); window.app3d = { E, S, command, problems, send, apply, P, select, get sel() { return sel; } };
} catch (e) { console.error(e); const l = $('load'); if (l) l.textContent = 'Nie udało się uruchomić modelu 3D. Odśwież stronę albo otwórz ją w innej przeglądarce.'; }
