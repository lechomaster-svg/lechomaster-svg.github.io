// Mieszkanie 3D - plain Polish commands ("dodaj fotel przy oknie"), no AI and no network
// Author: Marcin Lechowicz
// run(text, A) changes the design through the small API object A and returns { say, chips }.

const strip = s => s.toLowerCase().replace(/beż/g, 'bezow').replace(/ł/g, 'l').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
// Furniture words, checked in this order; a longer phrase wins over a shorter one at the same place
const NOUNS = [
  ['officechair', /(krzesl\w*|krzesel\w*|fotel\w*) (biurow|obrotow|gabinetow|na kolk)\w*/], ['laptop', /laptop\w*|notebook\w*|komputer\w*/], ['monitor', /monitor\w*/],
  ['nightfloat', /(wiszac\w* (szafk|stolik)\w* nocn\w*|(szafk|stolik)\w* nocn\w* wiszac\w*)/], ['nightstand', /((szafk|stolik)\w* nocn\w*|nocn\w* (szafk|stolik)\w*)/],
  ['upper', /(szafk\w* (gorn\w*|nad lozk\w*)|gorn\w* szafk\w*)/], ['drape', /schow(ek|k)\w*/], ['board', /desk\w* do pras\w*|\bdesk(a|e|i)\b/], ['vacuum', /miotl\w*|\bmat(a|e|y) do jogi|\bmat(a|e|y)\b/],
  ['floorlamp', /lamp\w* (stojac|podlogow)\w*/], ['tablelamp', /lamp\w* (stolow|nocn)\w*|lampk\w*/], ['sconce', /kinkiet\w*/], ['led', /(pas\w* )?\bled\w*/], ['projector', /projektor\w*|rzutnik\w*/], ['tv', /telewizor\w*|\btv\b/],
  ['bed', /lozk\w*|lozek/], ['wardrobe', /szaf(a|y|e|ie|om)?\b( gospodarcz\w*)?/], ['dresser', /komod\w*/], ['console', /konsol\w*/], ['bookcase', /regal\w*|polk(a|i|e)\b/], ['desk', /biurk\w*|biurek/], ['chair', /krzes\w*/], ['armchair', /fotel\w*/], ['bench', /lawk\w*|lawecz\w*/], ['pouf', /puf\w*/],
  ['rug', /dywan\w*/], ['plant', /roslin\w*|kwiat\w*|zamiokulkas\w*/], ['picture', /obraz\w*|plakat\w*|ramk\w*/], ['mirror', /lustr\w*|luster/], ['panel', /panel\w*/]];
const STEMS = 'szafk nocn stolik lozk szafa szafe komod konsol regal biurk krzesl fotel lawk dywan roslin kwiat obraz plakat lustr panel telewizor kinkiet lampa lampe lampk projektor miotl schowek dodaj wstaw postaw usun zabierz przesun przestaw obroc zmien zamien wymien cofnij ponow szerokosc glebokosc wysokosc dlugosc zaslon sciana sciane sciany podlog drzwi otworz zamknij wieczor kolor uchwyt poscie poduszk narzut granatow zielon niebiesk czerwon fioletow brazow bezow kremow szaro pomaranczow okno oknie okna srodek wszystkie szersz mniejsz wieksz powiel prawo prawa gospodarcz sufitow papierow lamelow'.split(' ');
const KNOWN = new Set('sciane sciana sciany oknie okna okno przy obok kolo lewo lewa lewy prawo prawa prawy metr metry szafa szafe szafy szafie lampa lampe lampy pokaz pokoj widok wariant projekt zrob daj chce prosze jeszcze obrotowy obrotowe obrotowego biurowe biurowy biurowego jeden jedna drugi druga trzeci nowy nowa duzy duza maly mala rogu rogi strone strony dalej blizej wyzej nizej ciemny ciemna jasny jasna bialy biala czarny czarna szary szara polka polke polki teraz lekko dziekuje'.split(' '));
function edit(a, b) { const d = [...Array(b.length + 1).keys()]; for (let i = 1; i <= a.length; i++) { let p = d[0]; d[0] = i; for (let j = 1; j <= b.length; j++) { const t = d[j]; d[j] = Math.min(d[j] + 1, d[j - 1] + 1, p + (a[i - 1] !== b[j - 1])); p = t; } } return d[b.length]; }
// Repair one wrong, missing or extra letter in longer words
const SIZEW = /^(szerok|szersz|wysok|wyzs|nizs|glebok|glebs|plyts|dlug|krots|wezs|wieks|mniejs|podwyz|obniz|naprzeciw|jasn|ciemn)/, FIX = {};
const known = w => KNOWN.has(w) || SIZEW.test(w) || Object.values(VERB).some(r => r.test(w)) || COL.some(c => new RegExp(c[0]).test(w)) || NOUNS.some(n => n[1].test(w));
const repair = w => FIX[w] ??= fix(w), fix = w => { if (w.length < 5 || known(w) || STEMS.some(s => w.startsWith(s))) return w; for (const s of STEMS) if (s.length >= 5 && s[0] === w[0]) for (const n of [s.length, s.length - 1, s.length + 1]) if (n <= w.length && edit(w.slice(0, n), s) === 1) return s + w.slice(n); return w; };
export const tidy = t => strip(t).replace(/\b(szer|wys|gleb|dlug)\./g, '$1 ').replace(/(\d),(\d)/g, '$1.$2').replace(/(\d)\s*(?:cm|centymetr\w*)\b/g, '$1 cm').replace(/[a-z]+/g, repair).replace(/\s+/g, ' ').trim();

/* ---------- colours ---------- */
const COL = [['bial', '#f3f1ed'], ['kremow|ecru|kosc slon', '#ebe0cb'], ['bezow|piask', '#cbb799'], ['grafit|antracyt', '#3b3c42'], ['szar|popiel', '#a3a3a6'], ['czarn', '#232327'], ['granat', '#1c2a5c'], ['blekit', '#a9c4dc'], ['niebiesk', '#4a6fa5'], ['turkus|morsk', '#3f8f91'], ['butelkow', '#23493c'], ['oliwk', '#7d8050'], ['szalwi', '#9caa90'], ['mietow', '#b5d3c0'], ['zielon', '#5f8262'], ['musztard|miodow', '#c39a3a'], ['zolt', '#e3c257'], ['pomaranc', '#cf7a3c'], ['terakot|glin|cegl|\\brud', '#b9836a'], ['bordo', '#6d2436'], ['czerwon', '#a8322f'], ['pudrow', '#dcb8b4'], ['rozow', '#d69aa2'], ['sliwk', '#806b79'], ['lawend|wrzos', '#a898bd'], ['fiolet', '#7a5a92'], ['orzech', '#8a6242'], ['(?<!\\bo)braz', '#6f4b34'], ['\\bdab\\b|debow|dreni|drewn', '#c9a67c'], ['zlot|mosie', '#b08a48']];
const mix = (a, b, k) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - k) + parseInt(b.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('');
function colour(t, base) {
  const hx = t.match(/#[0-9a-f]{6}\b/); if (hx) return { hex: hx[0], word: hx[0] };
  let c = null, at = 1e9; for (const [re, h] of COL) { const m = t.match(new RegExp(re)); if (m && m.index < at) { at = m.index; c = { hex: h, key: re.split('|')[0], word: re }; } }
  const l = /jasn/.test(t), d = /ciemn/.test(t); if (!c && base && (l || d) && !/podlog/.test(t)) c = { hex: base, key: 'odcien' }; if (c && (l || d)) c.hex = mix(c.hex, l ? '#ffffff' : '#101014', l ? .4 : .38); return c;
}
/* ---------- sizes ---------- */
const N = '(\\d+(?:\\.\\d+)?)';
function sizes(t, type) {
  const o = {}, g = (k, re) => { const m = t.match(new RegExp(`(?:${re})\\w*(?: (?!wys|szer|gleb|dlug)[a-z:=]+){0,3}? ?${N}`)) || t.match(new RegExp(`${N}(?: cm)? (?:${re})`)); if (m) o[k] = +m[1]; };
  if (/\bo \d/.test(t) && !/[x×*]|\d na \d/.test(t)) return o;
  const m = t.match(new RegExp(`${N}(?: cm)? ?(?:x|×|\\*|na) ?${N}(?: cm)?(?: ?(?:x|×|\\*|na) ?${N})?`)); if (m) { o.w = +m[1]; o.d = +m[2]; if (m[3]) o.h = +m[3]; }
  g('w', 'szeroko|szerok|szer\\b'); g('d', 'gleboko|glebok|gleb\\b'); g('h', 'wysoko|wysok|wys\\b'); g(type === 'bed' ? 'd' : 'w', 'dlugo|dlug'); return o;
}
/* ---------- parser helpers ---------- */
function nouns(t, own = []) { const L = []; for (const i of own) if (i.name) { const w = strip(i.name).split(' ')[0].replace(/[^a-z0-9]/g, ''), m = w.length > 2 && t.match(new RegExp('\\b' + w.slice(0, Math.max(3, w.length - 2)) + '\\w*')); if (m) L.push({ type: 'custom', name: i.name, at: m.index, end: m.index + m[0].length, word: m[0] }); } for (const [type, re] of NOUNS) for (const m of t.matchAll(new RegExp(re.source, 'g'))) L.push({ type, at: m.index, end: m.index + m[0].length, word: m[0] }); L.sort((a, b) => a.at - b.at || b.end - a.end); const out = []; for (const n of L) if (!out.some(o => n.at < o.end && n.end > o.at)) out.push(n); return out; }
const VERB = { add: /\b(dodaj|dodac|wstaw|postaw|dostaw|dorzuc|powies|zawies|poloz|umiesc|chce|chcialb|daj|potrzebuj)\w*/, del: /\b(usun|zabierz|wyrzuc|skasuj|zlikwiduj|wywal|wynies|zdejmij)\w*/, move: /\b(przesun|przestaw|przenies|dosun|odsun|przysun|przeloz|przewies|schowaj|ukryj|wsun|zasun)\w*/, rot: /\b(obroc|odwroc|przekrec)\w*/, dup: /\b(powiel|skopiuj|zduplikuj)\w*/, swap: /\b(zamien|zastap|wymien|zmien)\w*/ };
const PLURAL = /\b(wszystk|obie|oba|obydw|kazd)\w*|(szafki|stoliki) nocne|\b(obrazy|plakaty|kinkiety|fotele|dywany|kwiaty|regaly)\b/;
const NOTE = 'Napisz np. „dodaj fotel przy oknie” albo „komoda zielona”.';

let memo = null; // piece changed by the previous command, so "szersza o 10" can follow
export function run(text, A) {
  // One input may hold several commands: split on punctuation and on "i" before a new verb
  const all = Object.values(VERB).map(r => r.source.replace(/^\\b/, '').replace(/\((?!\?)/g, '(?:')).join('|'), t0 = tidy(text), first = t0.split(new RegExp(`\\s*[;\\n]\\s*|\\.(?:\\s+|$)|,\\s*|\\s+(?:a potem|potem|oraz)\\s+|\\s+i\\s+(?=(?:${all}|sciany|podlog|zaslony|otworz|zamknij))`)).map(p => p.trim()).filter(Boolean);
  // "dodaj fotel i biurko": the second thing inherits the verb
  const parts = []; let carry = ''; for (const p of first) { const v = p.match(VERB.add) || p.match(VERB.del); const sub = v || carry ? p.split(/\s+i\s+/) : [p]; if (v) carry = v[0]; else if (Object.values(VERB).some(r => r.test(p))) carry = ''; let buf = ''; for (const q of sub) { const own = Object.values(VERB).some(r => r.test(q)), n = nouns(q)[0]; if (!n && buf) { parts[parts.length - 1] += ' i ' + q; continue; } const change = n && (colour(q) || /\d/.test(q)) && (VERB.del.test(carry) || !buf && A.items().some(i => i.t === n.type)); parts.push(own || !carry || !n || change ? q : carry + ' ' + q); buf = q; } }
  parts.length = Math.min(parts.length, 12);
  const say = []; let chips = [], ok = parts.length > 0, ctx = { last: null, prev: A.items().find(i => memo && i.id === memo.id && i.t === memo.t) };
  for (const p of parts) { const r = one(p, A, ctx); if (r) { say.push(r.say || r); if (r.chips) { chips = r.chips; ok = false; } if (/^(W projekcie nie ma|Nie ma tam|Ten element)|Nie zmieści/.test(r.say || r)) ok = false; } }
  memo = ctx.last && { id: ctx.last.id, t: ctx.last.t };
  return { ok, say: say.join(' ') || 'Napisz, co zmienić. ' + NOTE, chips };
}
function one(t, A, ctx) {
  const R = A.room(), nm = i => i.name || A.CAT[i.t].n, ns = nouns(t, A.items()), has = r => r.test(t), num = t.match(new RegExp(N)), cm = v => Math.round(v * 10) / 10 + ' cm';
  if (has(/\bcofnij\b/)) return A.undo() ? 'Cofnięto ostatnią zmianę.' : 'Nie ma czego cofnąć.';
  if (has(/\b(ponow|przywroc zmian)\w*/)) return A.redo() ? 'Przywrócono zmianę.' : 'Nie ma czego ponowić.';
  if (has(/\bkopi[ae]\b/) && !ns.length) { A.copy(); return 'Utworzono kopię projektu. Zmieniasz teraz kopię.'; }
  // Design, light and camera
  const act = Object.values(VERB).some(r => r.test(t));
  if (!act || has(/wariant|projekt\b/)) { const k = [/\bteraz\b|obecn/, /odswiez/, /zabudow/, /\blekko\b|\blekki/].findIndex(r => r.test(t)); if (k >= 0 && !ns.length) { A.design(k); return 'Pokazuję projekt: ' + ['Teraz', 'Odświeżenie', 'Zabudowa', 'Lekko'][k] + '.'; } }
  if (!ns.length && has(/wieczor|\bnoc\b|(wlacz|zapal)\w* (swiatl|lamp)/)) { A.night(true); return 'Włączono wieczór.'; }
  if (!ns.length && has(/\bdzien\b|\brano\b|(wylacz|zgas)\w* (swiatl|lamp)/)) { A.night(false); return 'Włączono dzień.'; }
  if (!ns.length && has(/\b(wejdz|wejsc|wchodze|spacer|przejdz sie|rozejrz)\w*/)) { A.walk(); return 'Jesteś w środku.'; }
  if (has(/\b(pokaz|widok|popatrz|zobacz)\w*/)) { const k = [['top', /gor(y|a)\b/], ['door', /drzwi/], ['bed', /lozk/], ['win', /okn/], ['all', /calosc|caly|pokoj/]].find(v => v[1].test(t)); if (k) { A.view(k[0]); return 'Zmieniono widok.'; } }
  // Room parts
  if (has(/drzwi/) && has(/otworz|zamknij|zamkn/)) { const o = has(/otworz/); A.roomApply(r => r.door = o ? 90 : 0); return o ? 'Otwarto drzwi.' : 'Zamknięto drzwi.'; }
  if (has(/pokoj|sufit/) && !has(/sufitow/) && num) { const k = has(/wysoko|sufit/) ? 'H' : has(/dlugo/) ? 'D' : has(/szeroko/) ? 'W' : null; if (k) { const L = { H: [220, 350], D: [250, 600], W: [300, 600] }[k], v = +num[1]; if (v < L[0] || v > L[1]) return `Podaj wartość od ${L[0]} do ${L[1]} cm.`; A.roomApply(r => r[k] = v); return `Zmieniono wymiar pokoju na ${cm(v)}.`; } }
  const hide = has(/\bza( \w+)? (zaslon|kotar|firan)/); if (has(/zaslon/) && !hide && !ns.some(n => n.type === 'drape' || n.at < t.search(/zaslon/))) { if (has(VERB.del) || has(/\bbez zaslon/)) { A.roomApply(r => r.curtain = null); return 'Usunięto zasłony.'; } const c = colour(t, R.curtain || '#cbbdab') || { hex: R.curtain || '#cbbdab' }; A.roomApply(r => r.curtain = c.hex); return 'Zmieniono zasłony.'; }
  const wallAt = t.search(/scian/), before = ns.filter(n => n.at < wallAt).length;
  if (wallAt >= 0 && !before && !has(VERB.move)) { const c = colour(t.replace(/za lozk\w*/, ''), R.accent); if (!c) return { say: 'Na jaki kolor pomalować ścianę?', chips: ['ściana za łóżkiem szałwiowa', 'ściana za łóżkiem granatowa', 'ściany białe'] }; const rest = has(/pozostal|reszt|inne/), one_ = has(/za lozk|sciana\b|sciane\b/) && !has(/wszystk/); A.roomApply(r => { if (!rest) r.accent = c.hex; if (rest || !one_) r.wall = c.hex; }); return rest ? 'Pomalowano pozostałe ściany.' : one_ ? 'Pomalowano ścianę za łóżkiem.' : 'Pomalowano wszystkie ściany.'; }
  if (has(/podlog/) && !ns.some(n => n.at < t.search(/podlog/))) { const c = colour(t), k = has(/orzech|braz|ciemn/) ? '#8c7466' : has(/dab|debow|drewn/) ? '#ffe2bd' : has(/szar/) ? '#dfe0e2' : has(/jasn|bial/) ? '#ffffff' : c && c.hex; if (!k) return { say: 'Jaka ma być podłoga?', chips: ['podłoga dębowa', 'podłoga orzechowa', 'podłoga szara'] }; A.roomApply(r => r.floor = k); return 'Zmieniono podłogę.'; }
  if (has(/lamp\w* sufitow|zyrandol|sufitow\w* lamp|lampa|lampe\b|lampy\b/) && !ns.length) { const k = has(/papier/) ? 'paper' : has(/lamel|azur/) ? 'slat' : has(/kul/) ? 'globe' : null; if (k) { A.roomApply(r => r.lamp = k); return 'Zmieniono lampę sufitową.'; } return { say: 'Która lampa?', chips: ['lampa sufitowa papierowa', 'lampa sufitowa lamelowa', 'dodaj lampę stojącą', 'dodaj kinkiet'] }; }
  if (has(/poscie|poduszk|narzut/)) { const k = has(/szar|popiel/) ? 0 : has(/sliwk|fiolet|wrzos/) ? 1 : has(/granat|niebiesk/) ? 2 : has(/glin|terakot|pomaranc|rud|bezow/) ? 3 : -1, b = A.items().find(i => i.t === 'bed'); if (!b) return 'W projekcie nie ma łóżka.'; if (k < 0) return { say: 'Pościel może być szara, śliwkowa, granatowa albo gliniana.', chips: ['pościel szara', 'pościel śliwkowa', 'pościel granatowa', 'pościel gliniana'] }; b.set = k; A.update(b); return 'Zmieniono pościel.'; }
  if (has(/uchwyt|galk/)) { const bar = has(/mosie|zlot|listw/) ? 1 : has(/czarn|galk/) ? 0 : -1; if (bar < 0) return { say: 'Jakie uchwyty?', chips: ['uchwyty mosiężne', 'uchwyty czarne'] }; const T = ['wardrobe', 'upper', 'dresser', 'nightstand'], ty = ns.map(n => n.type).filter(x => T.includes(x)); for (const i of A.items()) if ((ty.length ? ty : T).includes(i.t)) { i.bar = bar; A.update(i); } return 'Zmieniono uchwyty.'; }

  // Furniture: where to put it
  const verb = has(VERB.del) ? 'del' : has(VERB.rot) ? 'rot' : has(VERB.dup) ? 'dup' : has(VERB.move) ? 'move' : has(VERB.add) ? 'add' : has(VERB.swap) ? 'swap' : null, sel = A.sel();
  const PREP = /\b(dla|u|przy|obok|kolo|pod|nad|na|do|od|naprzeciw\w*|blisko|blizej|strone|miedzy|za|przed)( (?!i\b|okn|drzwi|scian)\w+)? ?$/, lead = n => { const m = PREP.exec(t.slice(0, n.at)); return !!m && !(m[2] && nouns(m[2], A.items()).length); }, loose = verb === 'add' && ns.length && lead(ns[0]) ? ns.find(n => !lead(n)) : null; let ref = ns.find((n, k) => (k > 0 || verb === 'move') && lead(n) && n !== ns[0]) || null; let tgt = ns[0] || null;
  if (verb === 'add' && tgt && lead(tgt)) { // "dodaj na biurko ...": the place comes first, or the thing itself is unknown
    if (!loose) return { say: 'Nie mam takiego przedmiotu w katalogu.', chips: ['dodaj laptop', 'dodaj monitor', 'dodaj roślinę'] }; ref = tgt; tgt = loose; }
  const place = () => { const C = [], refI = ref && pickRef(ref); const edge = (i, w) => { const [ex, ez] = A.ext(i); return w === 'x' ? i.x - ex : i.z - ez; };
    if (has(/okn/)) C.push(i => edge(i, 'x') + .25 * Math.abs(i.z - R.D / 2)); if (has(/drzwi/)) C.push(i => Math.hypot(i.x - (R.W - 53), i.z - R.D)); if (has(/\bro(g|gu|ga)\b|kac(ie|t)/)) C.push(i => { const [ex, ez] = A.ext(i); return Math.min(i.x - ex, R.W - i.x - ex) + Math.min(i.z - ez, R.D - i.z - ez); }); if (has(/srod/)) C.push(i => Math.hypot(i.x - R.W / 2, i.z - R.D / 2));
    if (refI && has(/naprzeciw/)) C.push(i => { const o = Math.abs(refI.r) === 180 ? 0 : refI.r === 0 ? 180 : -refI.r; return (i.r === o ? 0 : 300) + (refI.r % 180 ? Math.abs(i.z - refI.z) : Math.abs(i.x - refI.x)); }); else if (refI) C.push(i => { const a = A.ext(i), b = A.ext(refI), gx = Math.max(0, Math.abs(i.x - refI.x) - a[0] - b[0]), gz = Math.max(0, Math.abs(i.z - refI.z) - a[1] - b[1]); return Math.hypot(gx, gz) * 2 + .15 * Math.hypot(i.x - refI.x, i.z - refI.z); }); const all = A.items(); if (!C.length) C.push(i => { // sensible defaults next to the bed
      if (i.t === 'sconce') { const f = all.filter(j => /^night/.test(j.t) && !all.some(k => k !== i && k.t === 'sconce' && Math.abs(k.x - j.x) < 15 && Math.abs(k.z - j.z) < 40)); return f.length ? Math.min(...f.map(j => Math.hypot(i.x - j.x, i.z - j.z) + (i.r === j.r ? 0 : 200))) : 0; }
      if (/^night/.test(i.t)) { const b = all.find(j => j.t === 'bed'); return b ? Math.abs(Math.abs(i.x - b.x) - b.w / 2 - i.w / 2 - 3) + (i.r === b.r ? 0 : 200) : 0; } return 0; });
    return { cost: C.length ? i => C.reduce((s, f) => s + f(i), 0) : null, ref: refI, on: ref && /\bna( \w+)? ?$/.test(t.slice(0, ref.at)), over: ref && /\bnad( \w+)? ?$/.test(t.slice(0, ref.at)) }; };
  const pickRef = n => { const L = A.items().filter(i => i.t === n.type || n.type === 'nightstand' && i.t === 'nightfloat'); return L.length < 2 ? L[0] : has(/praw(a|y|e|ej|ym)\b/) ? L.reduce((a, b) => b.x > a.x ? b : a) : L.reduce((a, b) => b.w > a.w ? b : a); };
  let crowded = false;
  const put = i => { const p = place(); if (A.isSeat(i) && !has(/okn|drzwi|\brog|srod/)) { const d = p.ref ? p.ref.t === 'desk' && p.ref : A.items().filter(j => j.t === 'desk' && !A.items().some(c => c !== i && A.isSeat(c) && Math.hypot(c.x - j.x, c.z - j.z) < 75)).pop(); if (d) { if (A.atDesk(i, d, has(/\b(wsun|zasun|schowaj)\w*|\bpod\b/))) return true; crowded = true; } } if (p.ref && p.on && (A.CAT[i.t].top || i.sit || i.t === 'plant')) { A.onto(i, p.ref); return true; } if (p.ref && p.over && A.CAT[i.t].wall) { i.r = p.ref.r; i.y = Math.min(R.H - i.h, Math.max(i.y, p.ref.y + p.ref.h + 12)); i.x = p.ref.x; i.z = p.ref.z; A.place(i, i.x, i.z, 'wall'); return true; } return A.seek(i, p.cost); };
  const dims = (i, o) => { let note = ''; const top = A.riders(i), was = i.w, side = i.t !== 'bed' || i.r % 180 ? [] : A.items().filter(j => /^night|sconce/.test(j.t) && j.r === i.r && Math.abs(Math.abs(j.x - i.x) - (i.w + j.w) / 2) < 22).map(j => [j, Math.sign(j.x - i.x), j.t === 'sconce' ? [] : A.riders(j)]); const s = { ...o }; if (i.t === 'bed' && s.w && [200, 210, 220].includes(s.d) && s.w % 10 === 0) { s.w += 6; s.d += 16; note = ` To materac ${o.w} × ${o.d}, z ramą ${s.w} × ${s.d} cm.`; }
    const back = i.d; for (const k of ['w', 'd', 'h']) if (s[k]) i[k] = Math.min({ w: 500, d: 300, h: R.H }[k], Math.max({ w: 5, d: 1, h: 1 }[k], s[k])); const a = i.r * Math.PI / 180, q = (i.d - back) / 2; i.x += Math.sin(a) * q; i.z += Math.cos(a) * q; A.place(i, i.x, i.z, A.CAT[i.t].wall ? 'wall' : 0); for (const j of top) { j.y = i.y + i.h; A.moved(j); } const dw = (i.w - was) / 2; if (dw) for (const [j, k, l] of side) { const x = j.x; A.place(j, x + k * dw, j.z, A.CAT[j.t].wall ? 'wall' : 0); A.moved(j); for (const q of l) { q.x += j.x - x; A.moved(q); } } return note; };

  if (verb === 'add' && tgt) {
    const o = sizes(ref && !loose ? t.slice(0, ref.at) : t, tgt.type), col = colour(t), n = Math.min(4, /\b(dwa|dwie)\b/.test(t) ? 2 : /\btrzy\b/.test(t) ? 3 : /\bcztery\b/.test(t) ? 4 : 1), out = [], list = loose ? [loose] : ns.filter((x, k) => x !== ref && !(ref && x.at > ref.at) && (!k || /(\bi\b|\bz\b|\boraz\b|\bplus\b|,)/.test(t.slice(ns[k - 1].end, x.at)))); let miss = 0, note = '';
    for (const x of list) for (let k = 0; k < (list.length > 1 ? 1 : n); k++) { const i = A.make(x.type); if (col) i.c = col.hex; const s = { ...o }; if (i.t === 'bed' && s.w && s.d >= 200 && s.w % 10 === 0) { s.w += 6; s.d += 16; } for (const q of ['w', 'd', 'h']) if (s[q]) i[q] = s[q]; if (!put(i)) miss++; A.commitItem(i); ctx.last = i; out.push(nm(i).toLowerCase()); A.select(i.id); }
    return `Dodano: ${out.join(', ')}.` + (miss ? ' Nie zmieści się bez nachodzenia na inne meble, więc przesuń ten mebel albo coś usuń.' : crowded ? ' Przy biurku jest za ciasno, więc stoi w innym miejscu.' : '');
  }
  // Which existing piece is meant
  let L = tgt ? A.items().filter(i => i.t === tgt.type && (!tgt.name || i.name === tgt.name) || tgt.type === 'nightstand' && i.t === 'nightfloat') : [];
  if (!tgt) { const i = ctx.last && A.items().includes(ctx.last) ? ctx.last : sel || ctx.prev; if (!i || !act && !num && !colour(t, '#888888') && !/sz(y|a|e)\b/.test(t)) return { say: act || num || colour(t, '#888888') ? 'Którego mebla to dotyczy? Napisz nazwę albo najpierw go zaznacz.' : 'Nie rozumiem: „' + t.slice(0, 60) + '”. ' + NOTE, chips: ['dodaj fotel przy oknie', 'łóżko 180x200', 'ściana za łóżkiem szałwiowa'] }; L = [i]; }
  if (!L.length && tgt && tgt.type === 'chair') L = A.items().filter(i => i.t === 'officechair'); // people just say "krzesło"
  if (!L.length) return { say: `W projekcie nie ma: ${A.CAT[tgt.type].n.toLowerCase()}.`, chips: ['dodaj ' + A.CAT[tgt.type].n.toLowerCase()] };
  if (hide && tgt.type !== 'drape') { // stand pieces against the wall and hang a curtain in front of them
    let c = A.items().filter(i => i.t === 'drape').sort((a, b) => Math.hypot(a.x - L[0].x, a.z - L[0].z) - Math.hypot(b.x - L[0].x, b.z - L[0].z))[0]; const isNew = !c, ax = r => r % 180 ? 'z' : 'x';
    if (c) { const k = ax(c.r), front = L.filter(i => Math.abs(i[k] - c[k]) < (i.w + c.w) / 2 && !A.inside(i, c)); if (front.length) L = front; } else { c = A.make('drape'); c.r = [0, 90, 180, -90].reduce((a, b) => Math.abs(b - L[0].r) < Math.abs(a - L[0].r) ? b : a); if (R.curtain) c.c = R.curtain; }
    const k = ax(c.r), len = k === 'z' ? R.D : R.W, sum = L.reduce((s, i) => s + i.w, 0), deep = Math.max(...L.map(i => i.d)); L.sort((a, b) => a[k] - b[k]); if (isNew) { c.w = sum + 4; c.h = Math.min(R.H - 6, 250); c[k] = L.reduce((s, i) => s + i[k], 0) / L.length; }
    c.w = Math.min(len, Math.max(c.w, sum + 2)); c.d = Math.max(isNew ? 0 : c.d, deep + 11); c[k] = Math.max(c.w / 2, Math.min(len - c.w / 2, c[k])); const wall = i => { const o = i.d / 2; if (c.r === 0) i.z = o; else if (Math.abs(c.r) === 180) i.z = R.D - o; else if (c.r === 90) i.x = o; else i.x = R.W - o; }; wall(c);
    let u = c[k] - sum / 2; for (const i of L) { const ride = A.riders(i).map(j => [j, j.x - i.x, j.z - i.z]); i.r = c.r; i[k] = u + i.w / 2; u += i.w; wall(i); A.moved(i); for (const [j, a, b] of ride) { j.x = i.x + a; j.z = i.z + b; A.moved(j); } } if (isNew) A.commitItem(c); else A.update(c); ctx.last = L[0]; return `Za zasłoną stoi teraz: ${nm(L[0]).toLowerCase()}${L.length > 1 ? ` (${L.length})` : ''}.`;
  }
  if (L.length > 1) {
    if (has(PLURAL)) { /* all of them */ }
    else if (has(/\blew(a|y|e|ej|ym)\b/)) L = [L.reduce((a, b) => b.x < a.x ? b : a)]; else if (has(/\bpraw(a|y|e|ej|ym)\b/)) L = [L.reduce((a, b) => b.x > a.x ? b : a)]; else if (has(/\bdrug(i|a|ie)\b|ostatni|dodan|\bnow(y|a|e)\b/)) L = [L.reduce((a, b) => b.id > a.id ? b : a)];
    else if (has(/gospodarcz|\bmal|mniejsz(a|y|e)\b(?! o)/)) L = [L.reduce((a, b) => b.w < a.w ? b : a)]; else if (has(/\bduz|glown/)) L = [L.reduce((a, b) => b.w > a.w ? b : a)];
    else if (sel && L.includes(sel)) L = [sel]; else if (ctx.last && L.includes(ctx.last)) L = [ctx.last];
    else { const q = tgt.type === 'wardrobe' ? ['duża', 'mała', 'wszystkie'] : ['lewa', 'prawa', 'wszystkie']; return { say: `${A.CAT[tgt.type].n}: w projekcie jest ${L.length}. Które zmienić?`, chips: q.map(x => t + ' ' + x) }; }
  }
  const names = nm(L[0]) + (L.length > 1 ? ` (${L.length})` : ''); ctx.last = L[0];
  if (verb === 'del') { for (const i of L) A.remove(i); ctx.last = null; return `Usunięto: ${names.toLowerCase()}.`; }
  if (verb === 'dup') { for (const i of L) { const n = A.make(i.t, i); A.seek(n, null); A.commitItem(n); ctx.last = n; A.select(n.id); } return `Powielono: ${names.toLowerCase()}.`; }
  // "zamień komodę na konsolę"
  const other = ns.find(n => n !== tgt && n.type !== tgt?.type && /\bna( \w+)?( \w+)? ?$/.test(t.slice(0, n.at)));
  if (verb === 'swap' && other) { for (const i of L) { const n = A.make(other.type), c = colour(t); if (c) n.c = c.hex; const s = sizes(t.slice(other.at), n.t); Object.assign(n, s); const a = i.r * Math.PI / 180, b = (n.d - i.d) / 2; n.r = i.r; n.x = i.x + Math.sin(a) * b; n.z = i.z + Math.cos(a) * b; A.remove(i); A.place(n, n.x, n.z, A.CAT[n.t].wall ? 'wall' : 0); A.commitItem(n); ctx.last = n; } return `Zamieniono: ${names.toLowerCase()} na: ${A.CAT[other.type].n.toLowerCase()}.`; }
  if (verb === 'rot') { const d = num ? +num[1] : 90; for (const i of L) { if (A.CAT[i.t].wall) return 'Ten element wisi na ścianie. Przesuń go na inną ścianę.'; i.r = ((i.r + (has(/w lewo/) ? d : num ? -d : d) + 180) % 360 + 360) % 360 - 180; if (i.r === -180) i.r = 180; A.place(i, i.x, i.z, 0); A.moved(i); } return `Obrócono: ${names.toLowerCase()}, o ${d}°.`; }
  if (verb === 'move' || !verb && has(/\b(w lewo|w prawo|wyzej|nizej|blizej|dalej)\b|\d(?: cm)? od (okn|scian)/)) {
    const v = num ? +num[1] : 20; let ok = true;
    for (const i of L) { const ride = A.riders(i).map(j => [j, j.x - i.x, j.z - i.z]), W = A.CAT[i.t].wall ? 'wall' : 0, [ex, ez] = A.ext(i);
      if (has(/wyzej|w gore/)) i.y = Math.min(R.H - i.h, i.y + v); else if (has(/nizej|w dol/)) i.y = Math.max(0, i.y - v);
      else if (num && has(/od okn/)) A.place(i, v + ex, i.z, W); else if (num && has(/od szaf/)) A.place(i, R.W - 60 - v - ex, i.z, W); else if (num && has(/od scian/)) A.place(i, i.x, has(/lozk/) ? v + ez : R.D - v - ez, W);
      else if (has(/w lewo|(strone|blizej) okn/)) A.place(i, i.x - v, i.z, W); else if (has(/w prawo|dalej od okn|(strone|blizej) szaf/)) A.place(i, i.x + v, i.z, W); else if (has(/(strone|blizej) (komod|drzwi)|do tylu/)) A.place(i, i.x, i.z + v, W); else if (has(/(strone|blizej) lozk|do przodu/)) A.place(i, i.x, i.z - v, W);
      else if (has(/do scian/) && !W) { const d = [[i.x - ex, ex, i.z], [R.W - i.x - ex, R.W - ex, i.z], [i.z - ez, i.x, ez], [R.D - i.z - ez, i.x, R.D - ez]].sort((a, b) => a[0] - b[0])[0]; A.place(i, d[1], d[2], 0); }
      else if (has(/okn|drzwi|rog|kac|srod/) || ref) ok = put(i); else return { say: 'Dokąd przesunąć? „W lewo” oznacza w stronę okna.', chips: ['w lewo o 20', 'w prawo o 20', 'do okna', 'w róg'].map(x => 'przesuń ' + tgtName(t, tgt) + ' ' + x) };
      A.moved(i); for (const [j, a, b] of ride) { j.x = i.x + a; j.z = i.z + b; A.moved(j); } }
    return ok ? `Przesunięto: ${names.toLowerCase()}.` : 'Nie ma tam wolnego miejsca. Najpierw przesuń lub usuń inny mebel.';
  }
  // Size and colour
  const done = []; let note = ''; const step = num && /\bo \d/.test(t) ? +num[1] : 10, D = {}, add = (k, s) => D[k] = (D[k] || 0) + s * step, long = L[0].t === 'bed' ? 'd' : 'w';
  if (has(/szersz|poszerz/)) add('w', 1); if (has(/wezsz|zwez/)) add('w', -1); if (has(/wyzsz|podwyzsz/)) add('h', 1); if (has(/nizsz|obniz/)) add('h', -1); if (has(/glebsz/)) add('d', 1); if (has(/plytsz/)) add('d', -1); if (has(/dluzsz|wydluz/)) add(long, 1); if (has(/krotsz|skroc/)) add(long, -1); if (has(/wieksz|powieksz/)) { add('w', 1); if (!A.CAT[L[0].t].wall) add('d', 1); else add('h', 1); } if (has(/mniejsz|pomniejsz|zmniejsz/)) { add('w', -1); if (!A.CAT[L[0].t].wall) add('d', -1); else add('h', -1); }
  const o = sizes(t, L[0].t); for (const i of L) { const s = { ...o }; for (const k in D) s[k] = i[k] + D[k]; if (Object.keys(s).length) { note = dims(i, s); done.push('wymiary'); } }
  const c = colour(t, L[0].c); if (c && !['led', 'tv', 'custom'].includes(L[0].t)) { for (const i of L) i.c = c.hex; done.push('kolor'); }
  if (!done.length) { A.select(L[0].id); const n = tgtName(t, tgt) || nm(L[0]).toLowerCase(), b = L[0].t === 'bed'; return { say: `Co zmienić? ${nm(L[0])} ma teraz ${dim(L[0])}.`, chips: b ? ['łóżko 180x200', 'łóżko 140x200', 'łóżko beżowe', 'pościel granatowa'] : [n + ' szersza o 20', n + ' dębowa', n + ' biała', 'usuń ' + n] }; }
  for (const i of L) A.update(i); return `${names}: zmieniono ${[...new Set(done)].join(' i ')}.` + (done.includes('wymiary') ? ` Teraz ${dim(L[0])}.` : '') + note;
}
const dim = i => [i.w, i.d, i.h].map(v => Math.round(v * 10) / 10).join(' × ') + ' cm';
const tgtName = (t, n) => n ? n.word : '';
