// Gra - silverfish hunt: behaviour of the silverfish, slipper, levels, points and sounds
// Author: Marcin Lechowicz
import * as THREE from 'three';
import { ROOMS, BLOCKS, HOLES } from './plan.js?v=3.5';
import { Street, clang, play } from './street.js?v=3.5';
import { VOICE } from './voice.js?v=3.5';
// The held slipper is drawn four times smaller and closer to the eye: it looks the same but never reaches a wall
const NEAR = .25, C = 8, X0 = -4, Z0 = -4, NX = 100, NZ = 166, REACH = 135, KEY = 'gra-rybik', $ = id => document.getElementById(id), rnd = (a, b) => a + Math.random() * (b - a);
const WHERE = { salon: 'w salonie', kuchnia: 'w kuchni', pokoj3: 'u Hani', pokoj4: 'w Pestce', sypialnia: 'w sypialni', lazienka: 'w łazience', korytarz: 'w korytarzu', przedpokoj: 'w przedpokoju' };
const inR = (r, x, z, e = 0) => x > r[0] - e && x < r[2] + e && z > r[1] - e && z < r[3] + e, IN = Object.values(ROOMS).filter(r => !r.out).flatMap(r => r.r), DOOR = HOLES.filter(h => h.y[0] === 0 && !['d0', 'b1'].includes(h.id));
const roomOf = (x, z) => { for (const k in WHERE) if (ROOMS[k].r.some(r => inR(r, x, z, 1))) return k; return ''; };

/* ---------- sound, made in the browser ---------- */
let A, quiet = false; const noise = () => { const b = A.createBuffer(1, A.sampleRate * .3, A.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; }; let NB;
// iPhone: the sound engine gets interrupted by calls, screen lock or switching apps and may then stay silent while claiming to run.
// So it is woken by every touch, and replaced with a new one after the page was hidden or when its clock stands still.
let stale = false, wanted = false, fails = 0, seenT = -1, seenAt = 0;
function fresh() { const o = A; A = new (window.AudioContext || window.webkitAudioContext)(); stale = false; fails = 0; seenT = -1; NB ||= noise(); if (o) o.close().catch(() => { /* already closed */ }); }
function audio(force) {
  wanted = true; try {
    if (navigator.audioSession) navigator.audioSession.type = 'playback'; // play also with the silent switch on
    const now = performance.now(); if (A && A.state === 'running') { fails = 0; if (seenT >= 0 && now - seenAt > 700 && A.currentTime <= seenT) stale = true; if (now - seenAt > 700) { seenT = A.currentTime; seenAt = now; } } else if (A) fails++;
    if (!A || A.state === 'closed' || stale || force || fails > 2) fresh(); if (A.state !== 'running') A.resume().catch(() => { /* next touch tries again */ });
  } catch (e) { /* no sound on this device */ }
}
for (const n of ['touchend', 'pointerup', 'click', 'keydown']) addEventListener(n, () => { if (wanted) audio(); }, { capture: true, passive: true });
document.addEventListener('visibilitychange', () => { if (!A) return; if (document.hidden) { stale = true; A.suspend().catch(() => { /* already stopped */ }); } else A.resume().catch(() => { /* needs a touch */ }); });
addEventListener('pageshow', e => { if (e.persisted) stale = true; });
function hiss(t, dur, f, vol, pan = 0, q = 1) { if (!A || quiet || A.state !== 'running') return; const s = A.createBufferSource(), b = A.createBiquadFilter(), g = A.createGain(), o = A.currentTime + t; s.buffer = NB; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; g.gain.setValueAtTime(vol, o); g.gain.exponentialRampToValueAtTime(.0005, o + dur); s.connect(b).connect(g); if (A.createStereoPanner) { const p = A.createStereoPanner(); p.pan.value = pan; g.connect(p).connect(A.destination); } else g.connect(A.destination); s.start(o, Math.random() * .1); s.stop(o + dur); }
function tone(t, f, dur, vol = .12, type = 'triangle') { if (!A || quiet || A.state !== 'running') return; const s = A.createOscillator(), g = A.createGain(), o = A.currentTime + t; s.type = type; s.frequency.value = f; g.gain.setValueAtTime(vol, o); g.gain.exponentialRampToValueAtTime(.0005, o + dur); s.connect(g).connect(A.destination); s.start(o); s.stop(o + dur); }

/* ---------- dad, calling from another room ---------- */
export class Dad {
  constructor(w) { this.w = w; this.next = 7; this.busy = 0; this.used = []; this.buf = new Map(); this.wait = null; }
  // An event line is said after a short pause and not too often
  react(kind, chance = 1, delay = .7) { if (this.busy > -3 || this.wait || Math.random() > chance) return; this.wait = [kind, delay]; }
  update(dt) { this.busy -= dt; this.next -= dt; if (this.wait && (this.wait[1] -= dt) <= 0) { const k = this.wait[0]; this.wait = null; this.say(k); } else if (this.next <= 0 && this.busy <= 0) this.say('idle'); }
  async say(kind) {
    this.next = rnd(13, 26); let L = VOICE.map((v, i) => i).filter(i => VOICE[i][0] === kind && !this.used.includes(i)); if (!L.length) { this.used = this.used.filter(i => VOICE[i][0] !== kind); L = VOICE.map((v, i) => i).filter(i => VOICE[i][0] === kind); } const i = L[Math.random() * L.length | 0]; this.used.push(i); this.busy = 3;
    this.last = i; if (!A || quiet || A.state !== 'running') return;
    try {
      if (!this.buf.has(i)) this.buf.set(i, await new Promise((ok, no) => A.decodeAudioData(Uint8Array.from(atob(VOICE[i][2]), c => c.charCodeAt(0)).buffer, ok, no)));
      // He is always in some other room: farther means quieter, a little softer and with more of the flat's own reverberation
      const w = this.w, here = roomOf(w.x, w.z), R = Object.keys(WHERE).filter(k => k !== here && !['korytarz', 'przedpokoj'].includes(k)), c = ROOMS[R[Math.random() * R.length | 0]].c, s = this.wire(A, this.buf.get(i), Math.hypot(c[0] - w.x, c[1] - w.z), Math.atan2(c[0] - w.x, c[1] - w.z) - w.yaw);
      s.start(); this.src = s; this.busy = s.buffer.duration + .5;
    } catch (x) { /* no sound this time */ }
  }
  // Voice in a furnished flat: direct sound plus a dense stereo reverberation (short scattered reflections, highs dying first)
  wire(c, buf, d, a) {
    if (this.irOf !== c) { this.irOf = c; const sr = c.sampleRate, n = sr * .6 | 0, b = this.ir = c.createBuffer(2, n, sr); for (let ch = 0; ch < 2; ch++) { const q = b.getChannelData(ch); let lp = 0, e = 0; for (let i = sr * .011 | 0; i < n; i++) { const t = i / sr, k = Math.exp(-2 * Math.PI * (7000 * Math.exp(-t * 5) + 900) / sr); lp = (Math.random() * 2 - 1) * (1 - k) + lp * k; q[i] = lp * Math.exp(-t * 15) * Math.min(1, (t - .008) / .012); } for (let r = 0; r < 14; r++) { const t = .009 + .055 * Math.pow(Math.random(), 1.3), at = t * sr | 0, v = (Math.random() < .5 ? -1 : 1) * .3 * Math.exp(-t * 28); for (let m = 0; m < 24; m++) q[at + m] += v * Math.sin(Math.PI * (m + .5) / 24) * .35; } for (let i = 0; i < n; i++) e += q[i] * q[i]; e = Math.sqrt(e); for (let i = 0; i < n; i++) q[i] /= e; } }
    const s = c.createBufferSource(), sh = c.createBiquadFilter(), f = c.createBiquadFilter(), dry = c.createGain(), wet = c.createGain(), cv = c.createConvolver(), far = Math.min(1, d / 900), v = 1.65 * Math.max(.5, Math.min(1, 330 / d)); s.buffer = buf; sh.type = 'highshelf'; sh.frequency.value = 2600; sh.gain.value = -1 - 4 * far; f.type = 'lowpass'; f.Q.value = .5; f.frequency.value = 12000 - 5500 * far; cv.normalize = false; cv.buffer = this.ir; dry.gain.value = v * (1 - .3 * far); wet.gain.value = v * (.28 + .3 * far);
    let o = c.destination; if (c.createStereoPanner) { o = c.createStereoPanner(); o.pan.value = -Math.sin(a) * .5; o.connect(c.destination); }
    s.connect(sh).connect(f); f.connect(dry).connect(o); f.connect(cv).connect(wet).connect(c.destination); return s;
  }
  hush() { try { this.src && this.src.stop(); } catch (e) { /* not playing */ } this.wait = null; }
}

/* ---------- models ---------- */
function fishModel() { // 11 cm long, head towards +z
  const g = new THREE.Group(), body = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: '#b9c0c9', metalness: .75, roughness: .32 }), d = new THREE.MeshStandardMaterial({ color: '#6d737c', metalness: .4, roughness: .5 }), seg = [];
  for (let i = 0; i < 11; i++) { const t = i / 10, r = .0135 * Math.pow(1 - t, .55) + .003, s = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), i % 2 ? d : m); s.scale.set(r, r * .55, .0066); s.position.set(0, .0075, .03 - t * .066); body.add(s); seg.push(s); }
  const head = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), m); head.scale.set(.0115, .007, .0095); head.position.set(0, .0075, .037); body.add(head); seg.unshift(head); for (const a of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(.0018, 8, 6), new THREE.MeshStandardMaterial({ color: '#111' })); e.position.set(a * .008, .011, .041); body.add(e); }
  const hair = (x, z, len, yaw, r = .0006) => { const h = new THREE.Mesh(new THREE.CylinderGeometry(r * .3, r, len, 5), d), p = new THREE.Group(); h.rotation.x = Math.PI / 2; h.position.z = len / 2; p.add(h); p.position.set(x, .008, z); p.rotation.y = yaw; body.add(p); return p; };
  const feel = [hair(-.005, .044, .04, -.45), hair(.005, .044, .04, .45)], tail = [hair(0, -.035, .04, Math.PI), hair(-.002, -.034, .034, Math.PI + .5), hair(.002, -.034, .034, Math.PI - .5)], legs = []; for (const s of [-1, 1]) for (let i = 0; i < 3; i++) legs.push(hair(s * .008, .024 - i * .011, .014, s * (Math.PI / 2 + (i - 1) * .4), .0008));
  const sh = new THREE.Mesh(new THREE.CircleGeometry(1, 20), new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: .34, depthWrite: false })); sh.rotation.x = -Math.PI / 2; sh.scale.set(.02, .046, 1); sh.position.y = .0012; g.add(sh, body); g.userData = { body, seg, feel, tail, legs, sh }; g.scale.setScalar(1.5); return g;
}
function slipperModel() { // toe towards -z
  const g = new THREE.Group(), out = new THREE.Shape(); out.moveTo(-.035, .12); out.bezierCurveTo(-.045, .15, .045, .15, .037, .12); out.bezierCurveTo(.03, .05, .05, -.02, .047, -.08); out.bezierCurveTo(.045, -.15, -.045, -.15, -.045, -.08); out.bezierCurveTo(-.045, -.02, -.032, .05, -.035, .12);
  const sole = new THREE.Mesh(new THREE.ExtrudeGeometry(out, { depth: .014, bevelSize: .003, bevelThickness: .003, bevelSegments: 2 }), new THREE.MeshStandardMaterial({ color: '#e9dcc6', roughness: .9 })), top = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#7a2027', roughness: .85, side: THREE.DoubleSide })), fur = new THREE.Mesh(new THREE.TorusGeometry(.044, .009, 8, 24, Math.PI), new THREE.MeshStandardMaterial({ color: '#f3ede2', roughness: 1 }));
  sole.rotation.x = Math.PI / 2; sole.position.y = .017; sole.scale.y = 1; top.scale.set(.05, .05, .085); top.position.set(0, .012, -.062); fur.position.set(0, .012, .012); g.add(sole, top, fur); g.scale.setScalar(1.15); return g;
}

const OUT = [...ROOMS.balkon.r[0]], GATE = [-34, 1102, 0, 1177]; OUT[0] += 7; OUT[1] += 7; OUT[3] -= 7;
// Sound of something that moves: kind, speed of the impact, place
export function knock(kind, v, p, w) { if (!A || quiet || A.state !== 'running') return; const d = Math.hypot(p.x * 100 - w.x, p.z * 100 - w.z); play(A, A.destination, kind + (1 + Math.random() * 2 | 0), -.03, Math.min(.75, .12 + v * .16) / (1 + d / 260), rnd(.9, 1.1)); }
export class Hunt {
  constructor(c) { // c: scene, cam, w (player), doors, solids, toast, dirty(), go
    Object.assign(this, c); this.dad = new Dad(this.w); this.street = new Street({ scene: this.scene, w: this.w, doors: this.doors, room: this.room, toast: this.toast, dirty: this.dirty, quiet: () => quiet, ctx: any => A && (any || A.state === 'running') ? A : null }); this.fish = []; this.state = 'menu'; this.best = 0; try { this.best = +localStorage.getItem(KEY) || 0; } catch (e) { /* storage blocked */ }
    this.slip = slipperModel(); this.slip.visible = false; this.slip.traverse(o => { o.receiveShadow = true; }); this.scene.add(this.slip); this.puffs = []; this.cool = 0; this.from = new Int32Array(NX * NZ); this.grid = new Uint8Array(NX * NZ); this.base = new Uint8Array(NX * NZ);
    const ok = (x, z) => IN.some(r => inR(r, x, z, .5)) && !BLOCKS.some(r => inR(r, x, z)) && !this.solids.some(i => { if (i.flat || i.y > 3) return false; const a = i.r * Math.PI / 180, k = Math.cos(a), s = Math.sin(a), p = x - i.x, q = z - i.z; return Math.abs(p * k - q * s) < i.w / 2 && Math.abs(p * s + q * k) < i.d / 2; });
    const near = (x, z) => [[0, 0], [5, 0], [-5, 0], [0, 5], [0, -5]].every(([a, b]) => ok(x + a, z + b)); for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const [x, z] = this.pos(j * NX + i), d = DOOR.findIndex(h => { const [a, b, c, e] = h.r; return c - a > e - b ? inR([a + 9, b - 6, c - 9, e + 6], x, z) : inR([a - 6, b + 9, c + 6, e - 9], x, z); }); this.base[j * NX + i] = d >= 0 ? 10 + d : near(x, z) ? 1 : 0; }
    // Keep only the area connected to the hall when all doors are open
    const seen = this.flood(this.cell(610, 655), () => true); for (let k = 0; k < NX * NZ; k++) if (!seen[k]) this.base[k] = 0;
    $('start').onclick = () => { audio(); this.begin(); }; $('tour').onclick = () => { audio(); this.stop(); }; $('hunt').onclick = () => this.menu(); const mute = () => { quiet = !quiet; for (const b of ['mute', 'snd']) $(b).setAttribute('aria-pressed', quiet); $('snd').setAttribute('aria-label', quiet ? 'Włącz dźwięk' : 'Wyłącz dźwięk'); if (quiet) this.dad.hush(); else { audio(true); setTimeout(() => tone(0, 660, .15), 150); } }; $('mute').onclick = $('snd').onclick = mute; this.menu();
  }
  cell(x, z) { return Math.max(0, Math.min(NZ - 1, Math.round((z - Z0) / C))) * NX + Math.max(0, Math.min(NX - 1, Math.round((x - X0) / C))); }
  pos(k) { return [X0 + (k % NX) * C, Z0 + (k / NX | 0) * C]; }
  size() { return [NX, NZ]; }
  open(k) { const b = this.base[k]; return b === 1 || b >= 10 && this.doors.get(DOOR[b - 10].id).isOpen; }
  flood(s, ok, out) { const from = out || new Int32Array(NX * NZ); from.fill(0); const q = new Int32Array(NX * NZ); let a = 0, b = 0; q[b++] = s; from[s] = -1; while (a < b) { const k = q[a++], x = k % NX, y = k / NX | 0; for (let d = 0; d < 8; d++) { const dx = [1, -1, 0, 0, 1, 1, -1, -1][d], dy = [0, 0, 1, -1, 1, -1, 1, -1][d], X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= NX || Y >= NZ) continue; const n = Y * NX + X; if (from[n] || !this.base[n] || !ok(n)) continue; if (d > 3 && !(this.base[y * NX + X] && this.base[Y * NX + x])) continue; from[n] = k + 1; q[b++] = n; } } this.last = q.subarray(0, b); return from; }
  // Path for a silverfish; run = away from the player, otherwise a short stroll along the walls
  plan(f, run) {
    const s = this.cell(f.x, f.z), w = this.w; let best = null; for (const keep of run ? [60, 34, 0] : [70, 0]) {
      const from = this.flood(s, k => { if (!this.open(k)) return false; const [x, z] = this.pos(k); return !keep || Math.hypot(x - w.x, z - w.z) > keep; }, this.from), n = this.last.length; if (n < 6 && keep) continue; let bs = -1e9;
      for (let i = 0; i < (run ? 60 : 24); i++) { const k = this.last[Math.random() * (run ? n : Math.min(n, 700)) | 0], [x, z] = this.pos(k), away = Math.hypot(x - w.x, z - w.z), own = Math.hypot(x - f.x, z - f.z), wall = [1, -1, NX, -NX].some(d => !this.base[k + d]); const sc = run ? Math.min(away, 420) - own * .35 + (wall ? 25 : 0) + rnd(0, 60) : (wall ? 60 : 0) + rnd(0, 60) - (own < 40 ? 80 : 0); if (sc > bs) { bs = sc; best = k; } }
      if (best !== null) { const p = []; for (let k = best; k !== s && p.length < 400; k = from[k] - 1) p.push(k); f.path = p.reverse().map(k => this.pos(k)); break; } }
  }
  spawn() {
    const f = { g: fishModel(), path: [], a: rnd(0, 6), v: 0, t: rnd(.3, 1.2), mode: 'rest', ph: 0, tired: 0, dead: 0, run: 0 }, ks = []; for (let k = 0; k < NX * NZ; k++) if (this.base[k] === 1) ks.push(k); for (let i = 0; i < 300; i++) { [f.x, f.z] = this.pos(ks[Math.random() * ks.length | 0]); if (Math.hypot(f.x - this.w.x, f.z - this.w.z) > 260) break; } f.g.traverse(o => { o.receiveShadow = true; }); this.scene.add(f.g); this.fish.push(f); this.draw(f);
  }
  clear() { for (const f of this.fish) this.scene.remove(f.g); this.fish = []; for (const p of this.puffs) this.scene.remove(p.o); this.puffs = []; }
  /* ---------- game flow ---------- */
  // Outside a hunt nobody holds the slipper and the map shows no silverfish
  drop() { this.hit = null; this.cool = 0; this.slip.visible = false; for (const e of document.querySelectorAll('.fd')) e.style.display = 'none'; }
  menu(end) { this.state = 'menu'; this.drop(); if (!end) this.clear(); $('menu').hidden = false; $('hud').hidden = $('slap').hidden = $('arrow').hidden = true; $('mt').textContent = end ? 'Rybiki uciekły!' : 'Polowanie na rybika'; $('ms').innerHTML = end ? `Poziom <b>${this.level}</b>, punkty <b>${this.points}</b>${this.points && this.points >= this.best ? '. Nowy rekord!' : `. Rekord: <b>${this.best}</b>`}` : 'Po mieszkaniu ucieka rybik cukrowy. Znajdź go i trafij kapciem, zanim skończy się czas.' + (this.best ? ` Rekord: <b>${this.best}</b>.` : ''); $('tips').hidden = !!end; $('start').textContent = end ? 'Jeszcze raz' : 'Start'; this.dirty(); }
  begin() { this.props.reset(); this.level = 0; this.points = 0; this.go('przedpokoj'); this.w.pitch = -.5; $('menu').hidden = true; $('hud').hidden = $('slap').hidden = false; $('hunt').hidden = true; this.next(); }
  stop() { this.state = 'tour'; this.drop(); this.clear(); $('menu').hidden = true; $('hud').hidden = $('slap').hidden = $('arrow').hidden = true; $('hunt').hidden = false; this.dirty(); }
  next() { this.level++; this.clear(); this.total = Math.min(6, 1 + (this.level >> 1)); this.got = 0; this.time = 70 + this.total * 25; for (let i = 0; i < this.total; i++) this.spawn(); this.state = 'play'; this.shown = ''; this.toast(this.level === 1 ? 'Poziom 1. Podejdź do rybika i uderz, gdy odpoczywa.' : `Poziom ${this.level}. ${this.total === 1 ? 'Jest szybszy.' : 'Rybiki: ' + this.total + '. Są szybsze.'}`); }
  /* ---------- slipper ---------- */
  // Without a point the slipper is aimed at the nearest silverfish in front of the player
  slap(pt, metal) {
    if (this.state !== 'play' || this.cool > 0) return; const w = this.w, fx = -Math.sin(w.yaw), fz = -Math.cos(w.yaw); let t = null;
    if (pt) { const d = Math.hypot(pt[0] - w.x, pt[1] - w.z); t = d > REACH ? [w.x + (pt[0] - w.x) / d * REACH, w.z + (pt[1] - w.z) / d * REACH] : pt; }
    let b = pt ? 32 : 1e9; for (const f of this.fish) { if (f.dead) continue; const dx = f.x - w.x, dz = f.z - w.z, d = Math.hypot(dx, dz); if (d > REACH) continue; const e = pt ? Math.hypot(f.x - t[0], f.z - t[1]) : (dx * fx + dz * fz) / (d || 1) > .72 || d < 40 ? d : 1e9; if (e < b) { b = e; t = [f.x, f.z]; } }
    // Nothing to catch: the slipper goes where the player looks, also at a radiator
    const eye = new THREE.Ray(this.cam.position.clone(), this.cam.getWorldDirection(new THREE.Vector3())); if (!t && !metal) metal = this.aim(eye) || this.props.aim(eye, REACH / 100 + .35, .22) || this.metal(new THREE.Ray(new THREE.Vector3(w.x / 100, .6, w.z / 100), new THREE.Vector3(fx, 0, fz)), 1.05);
    if (metal) { if (this.child(metal.x * 100, metal.z * 100)) return; this.cool = .5; this.hit = { x: metal.x * 100, y: metal.y, z: metal.z * 100, up: 1, prop: metal.prop, p: metal, t: 0, done: false }; return this.dirty(); }
    if (!t) t = [w.x + fx * 90, w.z + fz * 90]; const wall = this.blocked(w.x, w.z, t[0], t[1]); if (wall) t = wall; if (this.child(t[0], t[1])) return; this.cool = .5; this.hit = { x: t[0], z: t[1], t: 0, done: false }; this.dirty();
  }
  // Children are never a target: the slipper stays in the hand and they run off
  child(x, z) { const w = this.w; if (!this.kids) return false; const q = this.kids.near(x, z) || this.kids.near((x + w.x) / 2, (z + w.z) / 2, 42); if (!q) return false; this.cool = .3; if (performance.now() - (this.told || -1e5) > 6000) { this.told = performance.now(); this.toast(`Uwaga, ${q.n}! Poczekaj, aż się odsunie.`); } return true; }
  // What the slipper would hit on a ray: a radiator or something that moves
  aim(ray) { const p = this.props.aim(ray, REACH / 100 + .35), m = this.metal(ray), d = q => q ? q.distanceTo(ray.origin) : 1e9; return d(p) < d(m) ? p : m; }
  // Point where a ray meets a radiator within reach, or null
  metal(ray, bd = REACH / 100 + .35) { const w = this.w; let b = null; for (const r of this.rads) { const p = ray.intersectBox(r, new THREE.Vector3()); if (!p) continue; const d = Math.hypot(p.x - w.x / 100, p.z - w.z / 100), k = Math.max(0, 1 - .2 / (d || 1)); if (d < bd && !this.blocked(w.x, w.z, w.x + (p.x * 100 - w.x) * k, w.z + (p.z * 100 - w.z) * k)) { b = p; bd = d; } } return b; }
  blocked(x, z, X, Z) { const n = Math.ceil(Math.hypot(X - x, Z - z) / 6); let l = [x, z]; for (let i = 1; i <= n; i++) { const p = [x + (X - x) * i / n, z + (Z - z) * i / n]; if (!(IN.some(r => inR(r, p[0], p[1], 1)) && !BLOCKS.some(r => inR(r, p[0], p[1])) || DOOR.some(h => this.doors.get(h.id).isOpen && inR(h.r, p[0], p[1], 1)) || inR(OUT, p[0], p[1]) || this.doors.get('b1').isOpen && inR(GATE, p[0], p[1], 1))) return l; l = p; } return null; }
  land() {
    const h = this.hit, pr = h.up ? h.prop && h.p : this.props.near(h.x / 100, h.z / 100); if (pr) this.props.hit(pr.prop, pr, h.up ? 1 : .8); const steel = h.up && !h.prop || this.rads.some(r => h.x > r.min.x * 100 - 7 && h.x < r.max.x * 100 + 7 && h.z > r.min.z * 100 - 7 && h.z < r.max.z * 100 + 7); if (!h.prop) { hiss(0, .12, 420, h.up ? .4 : .9, 0, .7); hiss(0, .05, 1800, .4); } if (steel && A && !quiet && A.state === 'running') clang(A, A.destination, A.currentTime); let n = 0; for (const f of this.fish) { if (f.dead) continue; const d = Math.hypot(f.x - h.x, f.z - h.z); if (d < 17 && !h.up) { f.dead = .001; n++; this.got++; this.points += 100; this.puff(f.x, f.z); } else if (d < 260) { f.mode = 'rest'; f.t = 0; f.tired = Math.min(f.tired, .15); f.scare = 1; } }
    if (n) { tone(.02, 660, .12); tone(.1, 990, .18); if (navigator.vibrate) navigator.vibrate(40); this.dad.react('hit', .55); if (this.got >= this.total) { const b = Math.ceil(this.time) * 2; this.points += b; this.state = 'won'; this.wait = 2.6; [523, 659, 784, 1047].forEach((f, i) => tone(.25 + i * .11, f, .22)); this.toast(`Mamy go! +${n * 100} i ${b} za czas.`); } else this.toast(`Trafiony! Zostało: ${this.total - this.got}`); this.save(); } else this.dad.react('miss', steel || pr ? .7 : .3);
  }
  // The intercom button works like a door button
  answer() { if (!this.street.answer()) return; if (this.state === 'play') { this.points += 50; this.save(); } }
  save() { if (this.points > this.best) { this.best = this.points; try { localStorage.setItem(KEY, this.best); } catch (e) { /* storage blocked */ } } }
  puff(x, z) { for (let i = 0; i < 14; i++) { const o = new THREE.Mesh(new THREE.OctahedronGeometry(rnd(.003, .008)), new THREE.MeshStandardMaterial({ color: '#cfd5dc', metalness: .7, roughness: .3 })), a = rnd(0, 6.3), v = rnd(.3, .9); o.position.set(x / 100, .02, z / 100); this.scene.add(o); this.puffs.push({ o, v: [Math.cos(a) * v, rnd(.8, 1.8), Math.sin(a) * v], t: 0 }); } }
  /* ---------- every frame ---------- */
  update(dt) {
    if (this.state === 'menu') { this.dad.busy -= dt; return; } this.dad.update(dt); this.street.update(dt); if (this.w.fast && Math.hypot(this.w.mx, this.w.my) > .9) { this.ran = (this.ran || 0) + dt; if (this.ran > 7) { this.ran = -25; this.dad.react('run', .6, .1); } } if (this.state === 'tour') return; this.dirty(); this.cool -= dt;
    if (this.state === 'play') { this.time -= dt; if (this.time <= 0) { this.save(); hiss(0, .3, 200, .3); tone(0, 330, .25); tone(.2, 247, .4); this.dad.wait = null; this.dad.say('lose'); return this.menu(true); } if (this.time < 10 && Math.ceil(this.time) !== this.tk) { this.tk = Math.ceil(this.time); if (this.tk === 9) this.dad.react('low', .8, 0); tone(0, 880, .05, .05); } } else if ((this.wait -= dt) <= 0) this.next();
    for (const f of this.fish) this.live(f, dt);
    for (const p of [...this.puffs]) { p.t += dt; p.v[1] -= 6 * dt; p.o.position.x += p.v[0] * dt; p.o.position.z += p.v[2] * dt; p.o.position.y = Math.max(.004, p.o.position.y + p.v[1] * dt); p.o.rotation.x += dt * 9; if (p.t > .9) { this.scene.remove(p.o); this.puffs.splice(this.puffs.indexOf(p), 1); } }
    const h = this.hit, s = this.slip, c = this.cam; if (h) { h.t += dt; const u = Math.min(1, h.t / .13), back = Math.max(0, Math.min(1, (h.t - .2) / .22)), hand = new THREE.Vector3(c.aspect < 1 ? .05 : .2, -.26, -.45).multiplyScalar(NEAR).applyQuaternion(c.quaternion).add(c.position), fl = new THREE.Vector3(h.x / 100, h.up ? h.y : .012, h.z / 100), k = h.t < .2 ? u * u : 1 - back; s.visible = true; s.scale.setScalar(k * 1.15 + (1 - k) * (c.aspect < 1 ? .8 : 1.15) * NEAR); s.position.lerpVectors(hand, fl, k); s.position.y += Math.sin(k * Math.PI) * .06; s.rotation.set((1 - k) * 1.1 + (h.up ? k * 1.35 : 0), this.w.yaw, 0, 'YXZ'); if (u >= 1 && !h.done) { h.done = true; this.land(); } if (back >= 1) this.hit = null; }
    else { s.visible = this.state === 'play'; s.scale.setScalar((c.aspect < 1 ? .8 : 1.15) * NEAR); s.position.copy(new THREE.Vector3(c.aspect < 1 ? .05 : .22, c.aspect < 1 ? -.355 : -.28, -.44).multiplyScalar(NEAR).applyQuaternion(c.quaternion).add(c.position)); s.quaternion.copy(c.quaternion); s.rotateX(.9); s.rotateY(-.25); }
    const alive = this.fish.filter(f => !f.dead), near = this.target(alive, dt), t = `<b>Poziom ${this.level}</b> · ${this.got}/${this.total} · ${this.points} pkt · <b>${Math.max(0, Math.ceil(this.time))} s</b><br>${near ? (alive.length > 1 ? 'Najbliższy: ' : 'Rybik jest ') + (WHERE[near.at] || 'w przejściu') : 'Czysto!'}`; if (t !== this.shown) { this.shown = t; $('hud').innerHTML = t; $('hud').classList.toggle('low', this.time < 10); }
    // Arrow showing the way to the nearest silverfish, through doors
    const ar = $('arrow'), nd = near ? Math.hypot(near.x - this.w.x, near.z - this.w.z) : 0, see = near && nd < 330 && !this.blocked(this.w.x, this.w.z, near.x, near.z); ar.hidden = !near || this.state !== 'play'; if (near) { const [x, z] = see || !this.way ? [near.x, near.z] : this.way; ar.firstElementChild.style.transform = `rotate(${Math.atan2(x - this.w.x, -(z - this.w.z)) + this.w.yaw}rad)`; }
    // Touch only: the view turns gently towards a silverfish that is close, unless the player is looking around
    if (this.touch && see && !this.hit && performance.now() - this.w.looked > 350) { const e = (Math.atan2(this.w.x - near.x, this.w.z - near.z) - this.w.yaw + Math.PI * 101) % (Math.PI * 2) - Math.PI; if (Math.abs(e) < 1.25) { const k = Math.min(1, dt * (Math.abs(this.w.turn) > .3 ? .8 : 3.2)); this.w.yaw += e * k; const p = -Math.min(1.05, Math.max(.35, Math.atan2(this.w.eye, nd) - .12)); this.w.pitch += (p - this.w.pitch) * Math.min(1, dt * 2.4); } }
    // Early levels: every silverfish has its own dot on the map
    for (const s of document.querySelectorAll('#mini, #bigmap')) s.querySelectorAll('.fd').forEach((e, i) => { const q = this.level < 3 && alive[i]; e.classList.toggle('far', q !== near); e.style.display = q ? '' : 'none'; if (q) e.setAttribute('transform', `translate(${q.x} ${q.z})`); });
  }
  // The silverfish with the shortest way to walk, not the shortest line through walls; also sets the point the arrow shows
  target(alive, dt) {
    this.navT = (this.navT || 0) - dt; if (this.goal && !this.goal.dead && alive.includes(this.goal) && this.navT > 0) return this.goal; this.navT = .25; if (!alive.length) return this.goal = undefined;
    let s = this.cell(this.w.x, this.w.z); for (let r = 1; r < 8 && !this.base[s]; r++) for (const d of [1, -1, NX, -NX]) if (this.base[s + d * r]) { s += d * r; break; }
    const from = this.flood(s, () => true, this.nav ||= new Int32Array(NX * NZ)), far = this.far ||= new Int32Array(NX * NZ); for (const k of this.last) far[k] = from[k] < 0 ? 0 : far[from[k] - 1] + 1;
    let b, bd = 1e9; for (const f of alive) { const k = this.cell(f.x, f.z), d = (from[k] ? far[k] : 500) - (f === this.goal ? 6 : 0); if (d < bd) { bd = d; b = f; } }
    this.way = null; let k = this.cell(b.x, b.z); if (from[k]) { while (from[k] > 0 && far[k] > 14) k = from[k] - 1; this.way = this.pos(k); } return this.goal = b;
  }
  live(f, dt) {
    if (f.dead) { f.dead += dt; const b = f.g.userData.body; b.scale.set(1.35, .12, 1.15); f.g.visible = f.dead < 6; return; }
    const w = this.w, d = Math.hypot(f.x - w.x, f.z - w.z), top = Math.min(330, 195 + this.level * 14), sees = d < (Math.hypot(w.mx, w.my) > .05 ? 150 : 95) && !this.blocked(w.x, w.z, f.x, f.z); f.tired -= dt; f.t -= dt;
    if (f.mode !== 'run' && f.tired <= 0 && (sees || f.scare)) { f.scare = 0; this.plan(f, true); f.mode = 'run'; f.run = rnd(1.1, 1.7) + this.level * .06; }
    if (f.mode === 'run') { f.run -= dt; if (f.run <= 0 || !f.path.length) { f.mode = 'rest'; f.t = rnd(1.2, 2); f.tired = Math.max(.65, 1.5 - this.level * .09); f.path = []; } }
    else if (f.t <= 0) { if (f.mode === 'rest') { this.plan(f, false); f.mode = 'walk'; f.t = rnd(1, 3.5); } else { f.mode = 'rest'; f.t = rnd(.4, 1.6); f.path = []; } }
    const goal = f.path.length ? f.mode === 'run' ? top : 48 : 0; f.v += (goal - f.v) * Math.min(1, dt * (goal ? 14 : 20)); let go = f.v * dt; while (go > 0 && f.path.length) { const [x, z] = f.path[0]; if (!this.open(this.cell(x, z))) { f.path = []; break; } const l = Math.hypot(x - f.x, z - f.z); if (l <= go) { f.x = x; f.z = z; f.path.shift(); go -= l; } else { f.x += (x - f.x) / l * go; f.z += (z - f.z) / l * go; go = 0; } }
    if (f.path.length) { const p = f.path[Math.min(2, f.path.length - 1)], want = Math.atan2(p[0] - f.x, p[1] - f.z); let e = (want - f.a + Math.PI * 3) % (Math.PI * 2) - Math.PI; f.a += e * Math.min(1, dt * 16); } f.at = roomOf(f.x, f.z) || f.at; f.ph += dt * (3 + f.v * .16); this.draw(f);
    if (f.v > 90 && d < 450) { f.snd = (f.snd || 0) - dt; if (f.snd <= 0) { f.snd = .055; const a = Math.atan2(f.x - w.x, f.z - w.z) - w.yaw; hiss(0, .03, rnd(3800, 6200), .16 * Math.min(1, 90 / d), Math.max(-1, Math.min(1, -Math.sin(a))), 3); } }
  }
  draw(f) { const g = f.g, u = g.userData, k = Math.min(1, f.v / 120); g.position.set(f.x / 100, 0, f.z / 100); g.rotation.y = f.a; u.seg.forEach((s, i) => { s.position.x = Math.sin(f.ph * 2.2 - i * .55) * .0032 * k * (i / 11 + .25); }); u.feel.forEach((h, i) => h.rotation.y = (i ? .45 : -.45) + Math.sin(f.ph * 1.7 + i * 2) * .22); u.tail.forEach((h, i) => h.rotation.y = Math.PI + [0, .5, -.5][i] + Math.sin(f.ph * 2.2 - 6) * .12 * (k + .3)); u.legs.forEach((h, i) => h.rotation.y = (i < 3 ? -1 : 1) * (Math.PI / 2 + (i % 3 - 1) * .4) + Math.sin(f.ph * 5 + i * 2.1) * .35 * k); }
}

export const sound = () => A; // for tests
