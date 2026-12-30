// Gra - walk through the flat in first person
// v3.5 (2026-12-30)
// Author: Marcin Lechowicz
import * as THREE from 'three';
import { mat, makeTextures, T } from './furniture.js?v=3.5';
import { ROOMS, BLOCKS, HOLES, DOORS, SUN } from './plan.js?v=3.5';
import { Hunt, knock } from './hunt.js?v=3.5';
import { Weather, NAMES } from './weather.js?v=3.5';
import { VIEW } from './view.js?v=3.5';
import { Props } from './props.js?v=3.5';
import { Kids } from './kids.js?v=3.5';
import { Dog } from './dog.js?v=3.5';
import { MODEL } from './model.js?v=3.5';
const VERSION = 'v3.5 (2026-12-30)', AUTHOR = 'Marcin Lechowicz'; console.log(`Gra ${VERSION} - ${AUTHOR}`);
const $ = id => document.getElementById(id), BODY = 17, EYE = { adult: 165, child: 120 }, touch = matchMedia('(pointer:coarse)').matches;
$('ver').textContent = `${VERSION} · ${AUTHOR}`;

/* ---------- renderer ---------- */
// Same tone curve as in the room planner, only for the final picture
THREE.ShaderChunk.colorspace_fragment += '\n#ifdef TONE_MAPPING\n{ vec3 q = clamp(gl_FragColor.rgb, 0., 1.); q = mix(q, q*q*(3.-2.*q), .45); float g = dot(q, vec3(.3,.59,.11)); gl_FragColor.rgb = mix(vec3(g), q, 1.12); }\n#endif';
let R, S = new THREE.Scene(), cam = new THREE.PerspectiveCamera(70, 1, .05, 400), U = { night: { value: 0 }, mD: { value: 1 }, mE: { value: 1 }, ref: { value: 1 } }, sun, weather, glow, M, night = 0, dirty = 2, pr = Math.min(devicePixelRatio || 1, 2);
let props, things, kids, dog; const doors = new Map(), light = {}, envs = {};
async function load() {
  const z = Uint8Array.from(atob(MODEL), c => c.charCodeAt(0)), b = await new Response(new Blob([z]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(), n = new DataView(b).getUint32(0, true); M = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))); M.b = b; M.o = 4 + n + (4 - n % 4) % 4;
}
function patch(m) { // adds the baked light stored in vertices; reflections are dimmed in dark places
  if (m.isMeshBasicMaterial) return m; m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uNight: U.night, uMD: U.mD, uME: U.mE, uRef: U.ref });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 irrD; attribute vec3 irrE; uniform float uNight,uMD,uME; varying vec3 vIrr;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvIrr = mix(irrD*irrD*uMD, irrE*irrE*uME, uNight);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uRef; varying vec3 vIrr;').replace('#include <lights_fragment_begin>', '#include <lights_fragment_begin>\nirradiance += vIrr;').replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\niblIrradiance = vec3(0.); radiance *= clamp(dot(vIrr, vec3(.333)) / uRef, 0., 1.4);');
  }; return m;
}
function scene(maps) {
  R = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }); R.toneMapping = THREE.AgXToneMapping; R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap; R.shadowMap.autoUpdate = false; $('stage').prepend(R.domElement); R.domElement.setAttribute('role', 'img'); R.domElement.setAttribute('aria-label', 'Widok mieszkania z oczu osoby, która po nim chodzi');
  const at = (C, o, n) => new C(M.b, M.o + o, n), mats = M.mats.map(m => { const q = patch(mat(m.kind, m.color, m.extra)); if (m.kind === 'glass') { q.opacity = .1; q.color.set('#9fb4ba'); } if (m.kind === 'paint') q.side = THREE.DoubleSide; if (m.kind === 'glow') (glow ||= []).push([q, m.color]); return q; }); U.mD.value = M.max[0]; U.mE.value = M.max[1];
  for (const d of DOORS) { const g = new THREE.Group(); g.position.set(d.x / 100, 0, d.z / 100); const a0 = d.closed ? d.shut : d.open; g.rotation.y = a0; S.add(g); doors.set(d.id, { ...d, g, a: a0, to: a0, isOpen: d.open !== d.shut && !d.closed }); }
  const groups = new Map(), acc = {}; for (const p of M.parts) {
    const g = new THREE.BufferGeometry(), pos = at(Int16Array, p.p, p.n * 3), d = at(Uint8Array, p.d, p.n * 3), e = at(Uint8Array, p.e, p.n * 3); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(at(Int8Array, p.k, p.n * 3), 3, true)); g.setAttribute('uv', new THREE.BufferAttribute(at(Float32Array, p.u, p.n * 2), 2)); g.setAttribute('irrD', new THREE.BufferAttribute(d, 3, true)); g.setAttribute('irrE', new THREE.BufferAttribute(e, 3, true)); g.setIndex(new THREE.BufferAttribute(at(p.w ? Uint32Array : Uint16Array, p.i, p.t), 1));
    const k = M.mats[p.m].kind, o = new THREE.Mesh(g, mats[p.m]); o.scale.setScalar(.0005); o.receiveShadow = true; o.castShadow = !['glass', 'glow'].includes(k); if (k === 'glass') { o.renderOrder = 2; o.userData.glass = 1; } let to = p.id === 'flat' ? S : doors.has(p.id) ? doors.get(p.id).g : groups.get(p.id); if (!to) { to = new THREE.Group(); groups.set(p.id, to); S.add(to); } to.add(o);
    // Mean light in every room drives the eye adaptation
    if (p.id === 'flat' && (k === 'paint' || k === 'floor' || k === 'tile')) for (let i = 0; i < p.n; i += 2) { const x = pos[i * 3] / 20, y = pos[i * 3 + 1] / 20, z = pos[i * 3 + 2] / 20; if (y > 200 || y < 0) continue; const r = roomAt(x, z, 2); if (!r) continue; const q = acc[r] ||= [[], []], f = (a, m) => { let s = 0; for (let j = 0; j < 3; j++) s += (a[i * 3 + j] / 255) ** 2 * m / 3; return s; }; q[0].push(f(d, M.max[0])); q[1].push(f(e, M.max[1])); }
  }
  for (const r in ROOMS) light[r] = acc[r] ? acc[r].map(a => { a.sort((p, q) => p - q); const h = a.slice(a.length * .4 | 0, a.length * .95 | 0); return h.reduce((p, q) => p + q, 0) / h.length; }) : [11, .5];
  things = groups;
  sun = new THREE.DirectionalLight(new THREE.Color(1, .84, .64), 15); sun.position.set(...SUN).normalize().multiplyScalar(14).add(new THREE.Vector3(3.8, 1.3, 6.5)); sun.target.position.set(3.8, 1.3, 6.5); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); Object.assign(sun.shadow.camera, { left: -8.5, right: 8.5, top: 8, bottom: -8, near: 1, far: 30 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .02; S.add(sun, sun.target);
 
  weather = new Weather({ S, cam: w, sun, U, max: M.max[0], maps, doors, night: () => night, room: () => room || 'salon', toast, chirp: () => hunt && hunt.street.chirp() });
  new ResizeObserver(size).observe($('stage')); size();
}
// Photos of the real surroundings, with the sky cut out
async function outside(n) { const i = new Image(); i.src = VIEW[n]; await i.decode(); const t = new THREE.Texture(i); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.needsUpdate = true; return t; }
function size() { const w = $('stage').clientWidth, h = $('stage').clientHeight; if (!w || !h) return; R.setPixelRatio(pr); R.setSize(w, h, false); cam.aspect = w / h; cam.fov = w < h ? 80 : 66; cam.updateProjectionMatrix(); dirty = 2; }
function setNight(v) { night = v; U.night.value = v; sun.visible = !v; weather.update(0); for (const [m, c] of glow) m.color.set(c).multiplyScalar(v ? 6 : 2.2); for (const k in envs) { envs[k].dispose(); delete envs[k]; } R.shadowMap.needsUpdate = true; exp = 0; $('night').setAttribute('aria-pressed', !!v); dirty = 2; }
// Reflections are captured once per room
function env(r) { if (!envs[r]) { const o = ROOMS[r].c, t = new THREE.WebGLCubeRenderTarget(128, { type: THREE.HalfFloatType }), c = new THREE.CubeCamera(.1, 300, t), p = new THREE.PMREMGenerator(R); c.position.set(o[0] / 100, 1.4, o[1] / 100); S.add(c); S.environment = null; c.update(R, S); envs[r] = p.fromCubemap(t.texture); S.remove(c); t.dispose(); p.dispose(); } S.environment = envs[r].texture; U.ref.value = Math.max(.15, light[r][night]); }

/* ---------- moving ---------- */
const w = { x: 735, z: 640, yaw: 1.5, pitch: -.08, at: EYE.adult, eye: EYE.adult, mx: 0, my: 0, fast: 0, turn: 0, looked: 0, push: 0 }; let room = '', exp = 0;
const inR = (r, x, z, e = 0) => x > r[0] - e && x < r[2] + e && z > r[1] - e && z < r[3] + e;
function roomAt(x, z, e = .1) { for (const k in ROOMS) if (ROOMS[k].r.some(r => inR(r, x, z, e))) return k; return ''; }
const RADS = [[205, 0, 302, 13], [581.6, 0, 661.6, 13], [0, 325, 13, 419], [140, 1298, 262, 1311], [0, 850, 13, 950], [436, 516, 449.2, 569], [486, 545, 540, 557.9]];
const PASS = HOLES.filter(h => h.y[0] === 0 && h.id !== 'd0').map(h => { const [a, b, c, d] = h.r, g = h.id === 'b1'; return { id: h.id, r: c - a > d - b ? [a + 6, b - 1, c - 6, d + 1] : [a - 1, b + 6 + (g ? 0 : 0), c + 1, g ? d - 0 : d - 6] }; });
PASS.find(p => p.id === 'b1').r[1] = 1102; // only the wing that opens
const walk = Object.values(ROOMS).flatMap(r => r.r.map(q => r.out ? [q[0] + 6, q[1] + 6, q[2], q[3] - 6] : q));
const spot = (x, z) => (walk.some(r => inR(r, x, z, .2)) && !BLOCKS.some(r => inR(r, x, z)) && !RADS.some(r => inR(r, x, z))) || PASS.some(p => doors.get(p.id).isOpen && inR(p.r, x, z));
const RING = [...Array(16)].map((_, i) => [Math.cos(i / 16 * Math.PI * 2) * BODY, Math.sin(i / 16 * Math.PI * 2) * BODY]);
// Door leaves and window sashes stop the player too (hinge, angle and width give a line on the floor)
const LEAF = 12, reach = (d, x, z, a = d.a) => { const c = Math.cos(a), s = -Math.sin(a), u = Math.max(0, Math.min(d.w, (x - d.x) * c + (z - d.z) * s)); return Math.hypot(x - d.x - c * u, z - d.z - s * u); };
function free(x, z, x0, z0) {
  for (const d of doors.values()) { if (d.lock || Math.abs(x - d.x) > 110 || Math.abs(z - d.z) > 110) continue; const l = reach(d, x, z); if (l < LEAF && (x0 === undefined || l <= reach(d, x0, z0))) return false; }
  if (!spot(x, z)) return false; const bad = (x, z) => RING.reduce((n, [a, b]) => n + !spot(x + a, z + b), 0), n = bad(x, z); if (n && (x0 === undefined || n >= bad(x0, z0))) return false;
  for (const i of M.solids) { if (i.flat || i.y > w.eye + 8 || i.y + i.h < 12) continue; const a = i.r * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), g = (X, Z) => { const p = X - i.x, q = Z - i.z; return Math.hypot(Math.max(0, Math.abs(p * c - q * s) - i.w / 2), Math.max(0, Math.abs(p * s + q * c) - i.d / 2)); }, d = g(x, z); if (d < BODY && (x0 === undefined || d <= g(x0, z0))) return false; } return true;
}
const side = (d, x, z) => (x - d.x) * Math.sin(d.a) + (z - d.z) * Math.cos(d.a);
const roomy = (x, z, l) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => { for (let q = 4; q <= l; q += 4) if (!free(x + a * q, z + b * q)) return false; return true; });
// Caught between a door and a wall: step to the nearest spot that has room once the door has moved
function squeezed(d) { const a0 = d.a, me = roomAt(w.x, w.z); d.a = d.to; let q = null; for (let r = 4; r <= 110 && !q; r += 4) for (let i = 0; i < 24 && !q; i++) { const x = w.x + Math.cos(i / 12 * Math.PI) * r, z = w.z + Math.sin(i / 12 * Math.PI) * r; if ((!me || roomAt(x, z) === me) && free(x, z) && reach(d, x, z) > LEAF + 2 && roomy(x, z, 40)) q = [x, z]; } d.a = a0; if (q) { [w.x, w.z] = q; dirty = 2; } }
function step(dt) {
  if (Math.abs(w.at - w.eye) > .3) { w.at += (w.eye - w.at) * Math.min(1, dt * 7); dirty = 2; }
  if (w.turn) { w.yaw -= w.turn * 3.3 * dt; dirty = 2; }
  const l = Math.hypot(w.mx, w.my), px = w.x, pz = w.z; if (l > .05) { const v = (w.fast ? 330 : 185) * dt / Math.max(1, l), s = Math.sin(w.yaw), c = Math.cos(w.yaw), n = Math.ceil(v / 4) || 1, dx = (w.mx * c - w.my * s) * v / n, dz = (-w.mx * s - w.my * c) * v / n; for (let i = 0; i < n; i++) { const x = w.x, z = w.z; if (free(x + dx, z, x, z)) w.x += dx; if (free(w.x, z + dz, w.x, z)) w.z += dz; } dirty = 2;
    // Walking into a closed door opens it
    if (w.my > .4 && Math.hypot(w.x - px, w.z - pz) < v * .35) { const d = near(); w.push += dt; if (w.push > .22 && d && !d.isOpen && !d.win && Math.hypot(...middle(d).map((q, i) => q - (i ? w.z : w.x))) < 62) { w.push = -1; toggle(d); } } else w.push = 0; }
  for (const d of doors.values()) if (Math.abs(d.a - d.to) > .004) { const a = d.a + Math.sign(d.to - d.a) * Math.min(Math.abs(d.to - d.a), dt * 2.6);
    // A moving leaf pushes the player aside; when there is no room it waits a moment
    if (!d.lock && reach(d, w.x, w.z, a) < LEAF && !(d.wait > .7)) { let best = null; for (let r = 2; r <= 14 && !best; r += 3) for (let i = 0; i < 16; i++) { const x = w.x + Math.cos(i / 8 * Math.PI) * r, z = w.z + Math.sin(i / 8 * Math.PI) * r; if (reach(d, x, z, a) > LEAF - .5 && Math.sign(side(d, x, z)) === Math.sign(side(d, w.x, w.z)) && free(x, z)) { best = [x, z]; break; } } if (best) [w.x, w.z] = best; else { d.wait = (d.wait || 0) + dt; dirty = 2; if (d.wait > .35) { squeezed(d); d.wait = 1; } continue; } }
    // Something that lies in the way is pushed; when it is wedged, the leaf stops and swings back
    if (props && !d.lock && !d.win && !d.back && props.jam(d, a)) { dirty = 2; d.stuck = (d.stuck || 0) + dt; if (d.stuck > .9) { d.stuck = 0; d.back = 1; d.isOpen = !d.isOpen; d.to = d.isOpen ? d.open : d.shut; seen = '?'; toast('Coś leży w drzwiach.'); } continue; }
    d.a = a; if (d.a === d.to) { d.wait = d.stuck = d.back = 0; if (!d.lock && reach(d, w.x, w.z) < 60 && !roomy(w.x, w.z, 16)) squeezed(d); } d.g.rotation.y = d.a; R.shadowMap.needsUpdate = true; dirty = 2; }
  const r = roomAt(w.x, w.z); if (r && r !== room) { room = r; $('room').innerHTML = `<b>${ROOMS[r].n}</b> ${ROOMS[r].a} m²`; env(r); map(); dirty = 2; }
  const want = Math.min(6, Math.max(.35, 1.75 / Math.pow(light[room || 'salon'][night], .8) / Math.pow(weather.level, .2))); if (!exp) exp = want; if (Math.abs(exp - want) > want * .004) { exp += (want - exp) * Math.min(1, dt * 2.4); dirty = 2; } R.toneMappingExposure = exp;
}
let oops = false, hunt = null, last = 0, slow = 16, run = true, seen = '';
function place() { cam.position.set(w.x / 100, w.at / 100, w.z / 100); cam.rotation.set(w.pitch, w.yaw, 0, 'YXZ'); cam.updateMatrixWorld(); }
function frame(t) {
  requestAnimationFrame(frame); if (!run) return; const dt = Math.min(.1, (t - last) / 1000); last = t; if (weather.update(dt)) dirty = Math.max(dirty, 1); const was = dirty; if ($('big').hidden) { step(dt); if (hunt) { place(); try { props.update(dt); hunt.update(dt); kids.update(dt, hunt.state === 'play'); dog.update(dt, hunt.state === 'play'); } catch (e) { if (!oops) console.error(e); oops = true; } } } if (dirty <= 0) return; dirty--; place(); R.render(S, cam);
  if (was > 0 && dt < .1) { slow = slow * .95 + dt * 50; if (slow > 34 && pr > 1) { pr = Math.max(1, pr - .5); slow = 16; size(); } } const call = hunt && hunt.street.near(), k = call ? null : near(), id = call ? 'call' : k ? k.id + k.isOpen : ''; if (id !== seen) { seen = id; $('door').hidden = !k && !call; if (call) $('door').textContent = 'Odbierz domofon' + (touch ? '' : ' (E)'); if (k) $('door').textContent = (k.isOpen ? 'Zamknij ' : 'Otwórz ') + (k.win ? 'okno' : 'drzwi') + (touch ? '' : ' (E)'); } dot();
}
/* ---------- doors ---------- */
const middle = d => { const h = HOLES.find(h => h.id === (d.win || d.id)).r; return [(h[0] + h[2]) / 2, (h[1] + h[3]) / 2]; };
function near() { let b = null, bd = 170; for (const d of doors.values()) { if (d.lock || d.sub) continue; const [x, z] = middle(d), l = Math.hypot(x - w.x, z - w.z), f = (-Math.sin(w.yaw) * (x - w.x) - Math.cos(w.yaw) * (z - w.z)) / (l || 1); if (l < bd && (f > .45 || l < 45)) { b = d; bd = l; } } return b; }
const use = () => hunt && hunt.street.near() ? hunt.answer() : toggle(near());
// Opens or closes one window (or every window when id is empty)
function sash(id, on) { for (const d of doors.values()) if (d.win && (!id || d.win === id)) { d.isOpen = on; d.to = on ? d.open : d.shut; } seen = '?'; dirty = 2; }
const allOpen = () => [...doors.values()].every(d => !d.win || d.isOpen);
function toggle(d) { if (!d) return; if (d.win) return sash(d.win, !d.isOpen); if (d.lock) return toast('To drzwi na klatkę. Tu kończy się mapa.'); if (d.isOpen) { const h = HOLES.find(h => h.id === d.id).r; if (inR(h, w.x, w.z, BODY + 2)) return toast('Odsuń się od drzwi, żeby je zamknąć.'); } d.isOpen = !d.isOpen; if (hunt) hunt.dad.react('door', d.isOpen ? .12 : .4); d.to = d.isOpen ? d.open : d.shut; seen = '?'; dirty = 2; }
/* ---------- controls ---------- */
let release = () => {}, tt; function toast(s) { const e = $('toast'); e.textContent = s; e.hidden = false; clearTimeout(tt); tt = setTimeout(() => e.hidden = true, 3500); }
function controls() {
  // Touch: a thumb put anywhere on the lower left part becomes the stick (forward/back = walk, sideways = turn), the rest of the picture is for looking around. A short tap hits or opens a door.
  const cv = R.domElement, j = $('joy'), nub = j.firstElementChild, RAD = 58, P = new Map(); let stick = null;
  const rest = () => { stick = null; j.style.left = j.style.top = ''; j.classList.remove('live'); nub.style.transform = ''; w.mx = w.my = w.fast = w.turn = 0; };
  const tap = (x, y) => { const b = cv.getBoundingClientRect(), r = new THREE.Raycaster(); r.setFromCamera(new THREE.Vector2((x - b.left) / b.width * 2 - 1, 1 - (y - b.top) / b.height * 2), cam); r.far = 2.8; if (hunt.street.near() && r.intersectObject(hunt.street.box, true).length) return hunt.answer(); const o = r.intersectObjects([...doors.values()].map(d => d.g), true)[0], f = r.ray.direction.y < 0 ? r.ray.at(-r.ray.origin.y / r.ray.direction.y, new THREE.Vector3()) : null, fd = f ? f.distanceTo(cam.position) : 99; if (o && o.distance < fd) { for (const d of doors.values()) if (d.g === o.object.parent) toggle(d); } else if (hunt.state === 'play') { const m = hunt.aim(r.ray); if (m && m.distanceTo(cam.position) < fd) hunt.slap(null, m); else if (f) hunt.slap([f.x * 100, f.z * 100]); } else { const m = props.aim(r.ray, 1.7); if (m) props.hit(m.prop, m, .8); } };
  const down = (e, btn) => { const t = e.pointerType !== 'mouse', q = { x: e.clientX, y: e.clientY, m: 0, t: performance.now(), btn, touch: t }; if (t && !btn && !stick && e.clientX < innerWidth * .5 && e.clientY > innerHeight * .4) { stick = q; q.ox = q.x; q.oy = q.y; j.style.left = q.x - 64 + 'px'; j.style.top = q.y - 64 + 'px'; j.classList.add('live'); } P.set(e.pointerId, q); try { e.currentTarget.setPointerCapture(e.pointerId); } catch (x) { /* pointer already gone */ } };
  const move = e => {
    const q = P.get(e.pointerId); if (!q) return; const a = e.clientX - q.x, b = e.clientY - q.y; q.m += Math.abs(a) + Math.abs(b); q.x = e.clientX; q.y = e.clientY;
    if (q === stick) { let x = q.x - q.ox, y = q.y - q.oy; const l = Math.hypot(x, y); if (l > RAD) { q.ox += x * (1 - RAD / l); q.oy += y * (1 - RAD / l); x *= RAD / l; y *= RAD / l; j.style.left = q.ox - 64 + 'px'; j.style.top = q.oy - 64 + 'px'; } nub.style.transform = `translate(${x * .64}px,${y * .64}px)`; const c = (v, d) => { const u = Math.max(0, Math.abs(v) / RAD - d) / (1 - d); return Math.sign(v) * u; }, f = c(y, .14), s = c(x, .2); w.my = -Math.sign(f) * Math.pow(Math.abs(f), 1.3) * (f > 0 ? .6 : 1); w.turn = s * Math.abs(s); w.fast = 1; return; }
    const sp = q.touch ? Math.min(2.1, 1 + Math.hypot(a, b) * .05) * 2 / Math.min(innerWidth, innerHeight) : 1.5 * cam.fov / 60 / cv.clientHeight; w.yaw += a * sp; w.pitch = Math.max(-1.4, Math.min(1.4, w.pitch + b * sp * (q.touch ? .7 : 1))); if (q.m > 6) w.looked = performance.now(); dirty = 2;
  };
  const up = (e, off) => { const q = P.get(e.pointerId); if (!q) return; P.delete(e.pointerId); if (q === stick) rest(); if (!off && !q.btn && q.m < 10 && performance.now() - q.t < 350) tap(q.x, q.y); };
  cv.addEventListener('pointerdown', e => down(e)); $('slap').addEventListener('pointerdown', e => { hunt.slap(); down(e, 1); }); for (const o of [cv, $('slap')]) { o.addEventListener('pointermove', move); o.addEventListener('pointerup', e => up(e)); o.addEventListener('pointercancel', e => up(e, 1)); o.addEventListener('contextmenu', e => e.preventDefault()); } document.addEventListener('gesturestart', e => e.preventDefault()); release = () => { P.clear(); rest(); };
  const K = new Set(), D = { KeyW: [0, 1], ArrowUp: [0, 1], KeyS: [0, -1], ArrowDown: [0, -1], KeyA: [-1, 0], KeyD: [1, 0], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }, go = () => { let x = 0, y = 0; for (const k of K) { x += D[k][0]; y += D[k][1]; } w.mx = x; w.my = y; };
  addEventListener('keydown', e => { if (e.key === 'Escape') return big(false); if (!$('big').hidden || !$('menu').hidden || e.ctrlKey || e.metaKey || e.altKey) return; w.fast = e.shiftKey; if (D[e.code]) { e.preventDefault(); K.add(e.code); go(); } else if (e.code === 'KeyE' && !e.repeat) use(); else if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) hunt.slap(); } else if (e.code === 'KeyM' && !e.repeat) big(true); }); addEventListener('keyup', e => { w.fast = e.shiftKey; if (K.delete(e.code)) go(); }); addEventListener('blur', () => { K.clear(); go(); });
  $('door').onclick = use; $('night').onclick = () => { setNight(night ? 0 : 1); env(room); }; $('tall').onclick = () => { const c = w.eye === EYE.adult; w.eye = c ? EYE.child : EYE.adult; $('tall').textContent = c ? 'Dziecko' : 'Dorosły'; }; $('mini').onclick = () => big(true); $('close').onclick = () => big(false); $('kd').onclick = () => { kids.show(!kids.on); $('kd').textContent = 'Dzieci: ' + (kids.on ? 'są' : 'nie ma'); }; $('dg').onclick = () => { dog.show(!dog.on); if (!dog.on) dog.drop(); dirty = 2; $('dg').textContent = 'Pies: ' + (dog.on ? 'jest' : 'nie ma'); }; $('wx').onclick = () => { const k = Object.keys(NAMES), n = k[(k.indexOf(weather.pick) + 1) % k.length]; weather.choose(n); $('wx').textContent = 'Pogoda: ' + NAMES[n]; }; $('wins').onclick = () => { const on = !allOpen(); sash('', on); big(false); toast(on ? 'Wszystkie okna otwarte.' : 'Wszystkie okna zamknięte.'); };
}
/* ---------- map ---------- */
const VB = '-190 -45 1000 1400'; let me;
function plan(names) { const rc = (r, c, a = '') => `<rect x="${r[0]}" y="${r[1]}" width="${r[2] - r[0]}" height="${r[3] - r[1]}" class="${c}" ${a}/>`; return [[41, -34, 800, 260], [-34, 222, 800, 761], [-34, 740, 470, 1345]].map(r => rc(r, 'wa')).join('') + Object.entries(ROOMS).map(([k, r]) => `<g class="rm" data-r="${k}" ${names ? `role="button" tabindex="0" aria-label="${r.n}"` : ''}>${r.r.map(q => rc([q[0] - .5, q[1] - .5, q[2] + .5, q[3] + .5], 'ro')).join('')}</g>`).join('') + HOLES.map(h => rc(h.r, h.y[0] ? 'wi' : h.id === 'd0' ? 'en' : 'ho')).join('') + BLOCKS.map(r => rc(r, 'wa')).join('') + (names ? Object.values(ROOMS).map(r => `<text x="${r.c[0]}" y="${r.c[1]}"${r.n.length > 8 && (r.n === 'Korytarz' || r.n === 'Balkon') || r.n === 'Korytarz' || r.n === 'Balkon' ? ` transform="rotate(-90 ${r.c[0]} ${r.c[1]})"` : ''}>${r.n}</text>`).join('') : ''); }
function map() { for (const e of document.querySelectorAll('.rm')) e.classList.toggle('on', e.dataset.r === room); }
function dot() { const s = `translate(${w.x} ${w.z}) rotate(${-w.yaw * 180 / Math.PI})`; for (const e of me) e.setAttribute('transform', s); }
function big(v) { if (v === !$('big').hidden) return; $('big').hidden = !v; if (v) { $('wins').textContent = allOpen() ? 'Zamknij wszystkie okna' : 'Otwórz wszystkie okna'; $('bt').textContent = hunt.state === 'play' ? 'Mapa (pauza)' : 'Dokąd chcesz przejść?'; release(); $('close').focus(); } }
function go(k) { const r = ROOMS[k]; let [x, z, a] = r.go; if (!free(x, z)) { let b = 1e9; for (const q of r.r) for (let i = q[0] + 18; i < q[2] - 17; i += 8) for (let j = q[1] + 18; j < q[3] - 17; j += 8) { const d = Math.hypot(i - r.go[0], j - r.go[1]); if (d < b && free(i, j)) { b = d; x = i; z = j; } } } w.x = x; w.z = z; w.yaw = a; w.pitch = -.08; exp = 0; dirty = 2; big(false); }
function maps() { for (const [id, n] of [['mini', 0], ['bigmap', 1]]) $(id).innerHTML = `<svg viewBox="${VB}" ${n ? '' : 'aria-hidden="true"'}>${plan(n)}${`<circle class="fd" r="${n ? 24 : 44}" style="display:none"/>`.repeat(2)}<g class="me"><path d="M0 -${n ? 46 : 90} L${n ? 28 : 56} ${n ? 30 : 60} L0 ${n ? 14 : 28} L-${n ? 28 : 56} ${n ? 30 : 60} Z"/></g></svg>`; me = document.querySelectorAll('.me'); const f = e => { const g = e.target.closest('.rm'); if (!g) return; if (hunt.state === 'play') { big(false); return toast('W czasie polowania chodzisz pieszo.'); } go(g.dataset.r); }; $('bigmap').onclick = f; $('bigmap').onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); f(e); } }; }

try {
  await new Promise(r => setTimeout(r, 30)); const [views] = await Promise.all([Promise.all([outside(0), outside(1)]), load()]); makeTextures(); T.onload = () => dirty = 2; scene(views); maps(); controls(); setNight(0); $('load').remove(); $('ui').hidden = false; $('tips').innerHTML = touch ? '<li>Lewy kciuk, w dowolnym miejscu na dole: góra i dół to chodzenie, boki to skręcanie.</li><li>Prawy kciuk: rozglądanie. Blisko rybika widok sam się na niego ustawia.</li><li>W zamknięte drzwi wystarczy wejść.</li><li>Uderzasz przyciskiem „Klap!” albo stukając w podłogę.</li><li>Zamknij drzwi, żeby odciąć rybikowi drogę.</li>' : '<li>Chodzenie: W A S D lub strzałki, Shift: bieg.</li><li>Rozglądanie: przeciągnij myszą.</li><li>Uderzenie: spacja albo kliknięcie w podłogę.</li><li>Zamknij drzwi (E), żeby odciąć rybikowi drogę.</li>'; const rads = RADS.map((r, i) => new THREE.Box3(new THREE.Vector3(r[0] / 100, i === 6 ? .55 : .14, r[1] / 100), new THREE.Vector3(r[2] / 100, i === 6 ? 1.73 : .745, r[3] / 100))); props = new Props({ list: M.props, groups: things, solids: M.solids, doors, w, light, room: roomAt, rads, dirty: () => dirty = 2, moved: () => R.shadowMap.needsUpdate = true, sound: (k, v, p) => knock(k, v, p, w) }); hunt = new Hunt({ scene: S, cam, w, doors, solids: M.solids, touch, toast, dirty: () => dirty = 2, go, room: () => room, rads: rads, props }); hunt.street.rain = () => weather.v[4]; kids = hunt.kids = new Kids({ scene: S, w, hunt, cam, doors, props, dirty: () => dirty = 2 }); dog = kids.dog = new Dog({ scene: S, w, hunt, kids, cam, dirty: () => dirty = 2, bark: (x, z) => knock('dog', 2.2, { x: x / 100, z: z / 100 }, w) }); requestAnimationFrame(frame); hunt.street.rain = () => weather.v[4];
  window.game = { get weather() { return weather; }, get props() { return props; }, get kids() { return kids; }, get dog() { return dog; }, hunt, place, w, S, R, cam, doors, light, free, go, toggle, near, step, setNight, env, draw() { place(); R.render(S, cam); dot(); }, set run(v) { run = v; }, get room() { return room; }, get exp() { return exp; } };
} catch (e) { console.error(e); $('load').textContent = 'Nie udało się uruchomić gry. Odśwież stronę albo otwórz ją w nowszej przeglądarce.'; }
