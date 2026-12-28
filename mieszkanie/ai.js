// Mieszkanie 3D - free-form requests answered by Claude
// Author: Marcin Lechowicz
// Inside Claude it uses the viewer's account. On lechowicz.org it uses the relay below, once its address is set.
// Without either one only the plain commands work.
const SERVER = ''; // address of the Cloudflare Worker, e.g. https://mieszkanie-ai.example.workers.dev
const PASS = 'mieszkanie3d-haslo'; let pass = ''; try { pass = localStorage.getItem(PASS) || ''; } catch (e) { /* storage blocked */ }
let sample = null; const talk = [];
export async function connect() { try { sample = window.claude && window.claude.use ? await window.claude.use('sample') : null; } catch (e) { sample = null; } if (!sample && SERVER) { sample = { json: relay }; remote = true; } return !!sample; }
let remote = false;
export const needsPassword = () => remote && !pass;
export function setPassword(v) { pass = v; try { v ? localStorage.setItem(PASS, v) : localStorage.removeItem(PASS); } catch (e) { /* kept for this visit only */ } }
async function relay(prompt, { signal }) {
  let r, d; try { r = await fetch(SERVER, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password: pass, prompt }), signal }); d = await r.json(); } catch (e) { throw { code: signal.aborted ? 'cancelled' : 'offline' }; }
  if (!r.ok) { if (d.error === 'bad_password') setPassword(''); throw { code: d.error || 'upstream' }; }
  try { const t = String(d.text); return JSON.parse(t.slice(t.indexOf('{'), t.lastIndexOf('}') + 1)); } catch (e) { throw { code: 'invalid_json' }; }
}
export const ready = () => !!sample;
const ERR = { not_granted: 'Claude nie dostał zgody na działanie w tej aplikacji. Proste polecenia nadal działają.', sampling_disabled: 'AI nie jest dostępne na tym koncie. Proste polecenia nadal działają.', rate_limited: 'Limit użycia Claude jest chwilowo wyczerpany. Spróbuj później.', session_expired: 'Zaloguj się ponownie do Claude i spróbuj jeszcze raz.', refused: 'Claude odmówił wykonania tej prośby. Napisz ją inaczej.', cancelled: 'Przerwano.', bad_password: 'Hasło jest nieprawidłowe. Wpisz je jeszcze raz.', no_credit: 'Skończyły się środki na AI. Proste polecenia nadal działają.', bad_key: 'Klucz AI jest nieprawidłowy. Trzeba go poprawić na serwerze.', not_configured: 'Serwer AI nie jest jeszcze skonfigurowany.', offline: 'Brak połączenia z serwerem AI.', invalid_json: 'Odpowiedź Claude była nieczytelna. Spróbuj jeszcze raz.' };
export const explain = e => ERR[e && e.code] || 'Nie udało się połączyć z Claude. Spróbuj jeszcze raz.';

function prompt(text, p, cat, issues, sel) {
  const r = p.room, W = r.W, D = r.D;
  return `You are an experienced interior designer working inside a 3D bedroom planner. The user writes in Polish. Do what they ask by returning operations, and answer in natural, friendly, short Polish (1-3 sentences, no lists, no ids or coordinates).

GEOMETRY (centimetres). x: 0 = window wall, ${W} = wall with the wardrobe. z: 0 = wall behind the bed, ${D} = opposite wall with the dresser and the door. Height ${r.H}. An item's x,z is the CENTRE of its footprint; y = height of its bottom above the floor.
r = rotation, back of the item against a wall: 0 = back to the bed wall (z=0), 180 = back to the dresser wall (z=${D}), 90 = back to the window wall (x=0), -90 = back to the wardrobe wall (x=${W}). For r 0/180 the footprint is w along x and d along z; for r 90/-90 it is d along x and w along z. An item flush to a wall has its centre d/2 from it.
Window: on x=0 from z=${(D - 150) / 2} to z=${(D + 150) / 2}, sill at 85, radiator below it (sticks out 13). Keep tall things away from it.
Door: opens into x ${W - 93}..${W - 13}, z ${D - 82}..${D}. That area must stay empty.
Leave about 60 cm for walking where possible (never under 45). Items must not overlap. If something does not fit, say so honestly and suggest what to remove; do not remove furniture unless the user asked for it or clearly agreed.
A bed is the frame: mattress width + 6 and length + 16.

A "drape" is a floor-to-ceiling curtain: its footprint is a storage niche whose front edge (away from the wall) carries the curtain. To hide furniture behind it, put the furniture back against the same wall INSIDE the drape's footprint and make the drape's d at least the furniture's d + 11. The room's "curtain" is different: those are the window curtains.

ROOM: ${JSON.stringify(r)} (accent = wall behind the bed, wall = other walls, curtain null = none, lamp globe|paper|slat)
ITEMS: ${JSON.stringify(p.items.map(i => ({ id: i.id, t: i.t, x: i.x, y: i.y, z: i.z, r: i.r, w: i.w, d: i.d, h: i.h, c: i.c, ...(i.set !== undefined ? { set: i.set } : {}), ...(i.bar ? { bar: 1 } : {}) })))}
SELECTED ITEM ID: ${sel || 'none'}
KNOWN PROBLEMS: ${issues.join('; ') || 'none'}
CATALOGUE type: Polish name, default w×d×h: ${Object.entries(cat).map(([k, c]) => `${k}: ${c.n} ${c.w}×${c.d}×${c.h}${c.wall ? ' (hangs on a wall, default y ' + (c.y || 0) + ')' : c.top ? ' (stands on furniture)' : ''}`).join('; ')}
Extra fields: bed "set" = bedding 0 grey, 1 plum, 2 navy, 3 clay; wardrobe/upper/dresser/nightstand "bar" = 1 brass bars, 0 black knobs; picture "art" 0 plain, 1 violet, 2 pink. Oak colour is #c9a67c, walnut #8a6242.

EARLIER IN THIS CHAT: ${talk.slice(-6).map(t => `${t.who}: ${t.text}`).join(' | ') || 'nothing'}

USER REQUEST: ${JSON.stringify(text)}

Reply with only one JSON object:
{"reply": "Polish answer", "ops": [ ... ]}
Operations, only the fields that change:
{"op":"add","t":"armchair","x":60,"z":250,"r":180,"c":"#b9836a"} (any of w,d,h,y,c,set,bar,art are optional)
{"op":"set","id":3,"x":120,"c":"#1c2a5c"}
{"op":"remove","id":7}
{"op":"room","accent":"#94a08c","wall":"#f1eeea","floor":"#ffffff","curtain":"#ece4d9","lamp":"paper"}
{"op":"night","on":true}
Colours are always #rrggbb. For a question or advice return "ops": [] unless the user wants the change made. For a general wish such as making the room cosier, make a tasteful, coherent set of 3-8 changes that keeps the large furniture.`;
}
// Resolves { reply, ops } with every field checked; the caller validates the resulting project once more
export async function ask(text, p, cat, issues, sel, signal) {
  const a = await sample.json(prompt(text.slice(0, 1000), p, cat, issues, sel), { cache: false, signal });
  const reply = String(a && a.reply || 'Gotowe.').slice(0, 900), ops = Array.isArray(a && a.ops) ? a.ops.filter(o => o && typeof o === 'object').slice(0, 60) : [];
  talk.push({ who: 'user', text: text.slice(0, 300) }, { who: 'designer', text: reply.slice(0, 400) }); if (talk.length > 12) talk.splice(0, 2); return { reply, ops };
}
