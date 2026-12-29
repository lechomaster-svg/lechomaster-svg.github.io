// Gra - flat plan in centimetres, read from the developer's vector drawing (x right, z down the page)
// Author: Marcin Lechowicz
export const H = 260;
export const ROOMS = {
  salon: { n: 'Salon', a: '22,8', r: [[0, 835.2, 449.2, 1311], [266, 740, 449.2, 835.2]], c: [230, 1070], go: [400, 880, 2.5] },
  kuchnia: { n: 'Kuchnia', a: '7,5', r: [[0, 559.2, 323.9, 740], [0, 740, 214, 823.2], [214, 740, 266, 751.2]], c: [140, 690], go: [290, 700, 1.35] },
  pokoj3: { n: 'Hania', a: '8,9', r: [[0, 256.1, 312, 546.9]], c: [150, 400], go: [285, 430, 1.4] },
  pokoj4: { n: 'Pestka', a: '8,9', r: [[75, 0, 449.2, 244.2]], c: [260, 120], go: [385, 215, .75] },
  sypialnia: { n: 'Sypialnia', a: '11,3', r: [[464, 0, 779.4, 366.2]], c: [622, 183], go: [505, 305, -.75] },
  lazienka: { n: 'Łazienka', a: '5,2', r: [[464, 378, 779.4, 557.9]], c: [610, 466], go: [745, 400, 2.05] },
  korytarz: { n: 'Korytarz', a: '5,9', r: [[323.9, 256.1, 449.2, 740]], c: [386, 460], go: [386, 700, 0] },
  przedpokoj: { n: 'Przedpokój', a: '5,1', r: [[449.2, 570.2, 779.4, 740]], c: [610, 655], go: [735, 640, 1.5] },
  balkon: { n: 'Balkon', a: '4,2', r: [[-172, 893, -34, 1194]], c: [-103, 1043], go: [-80, 1100, 1.3], out: 1 }
};
// Solid blocks standing inside rooms: flues and shafts
export const BLOCKS = [[213.9, 751.2, 266, 835.2], [713.4, 514, 779.4, 557.9], [744.4, 705, 779.4, 740], [311.9, 477, 323.9, 629.1]];
export const HULL = [[41, -34, 800, 222], [-34, 222, 800, 761], [-34, 740, 470, 1345]];
// Holes in walls: rectangle, bottom, top
export const HOLES = [
  { id: 'd4', r: [340.4, 244.2, 432.3, 256.1], y: [0, 206] }, { id: 'd5', r: [449.2, 267.1, 464, 359], y: [0, 206] }, { id: 'd3', r: [312, 385.2, 323.9, 477.1], y: [0, 206] },
  { id: 'd6', r: [564.3, 557.9, 656.2, 570.2], y: [0, 206] }, { id: 'd0', r: [779.4, 579.9, 800, 682], y: [0, 206] },
  { id: 'w4', r: [202, -34, 322.2, 0], y: [85, 235] }, { id: 'w5', r: [546.6, -34, 696.8, 0], y: [85, 235] }, { id: 'w3', r: [-34, 320, 0, 440.2], y: [85, 235] },
  { id: 'wk', r: [-34, 629.1, 0, 719.2], y: [85, 235] }, { id: 'ws', r: [125.8, 1311, 276.1, 1345], y: [85, 235] }, { id: 'b1', r: [-34, 1027, 0, 1177.3], y: [0, 235] }];
// Door leaves: hinge point, width, closed and open angle (0 = leaf runs along +x, PI/2 = along -z)
const Q = Math.PI / 2;
export const DOORS = [
  { id: 'd4', x: 426.3, z: 246.5, w: 80, shut: 2 * Q, open: Q, n: 'Drzwi do pokoju Pestki' }, { id: 'd5', x: 461.5, z: 353, w: 80, shut: Q, open: .28, n: 'Drzwi do sypialni' },
  { id: 'd3', x: 314.5, z: 471, w: 80, shut: Q, open: 2 * Q, n: 'Drzwi do pokoju Hani' }, { id: 'd6', x: 650.2, z: 567.8, w: 80, shut: 2 * Q, open: 3 * Q, closed: 1, n: 'Drzwi do łazienki' },
  { id: 'd0', x: 784, z: 586, w: 90, shut: -Q, open: -Q, lock: 1 }, { id: 'b1', x: -17, z: 1171, w: 70, shut: Q, open: 0.02, glass: 1, closed: 1, h: 224, n: 'Drzwi balkonowe' }];
export const LAMPS = [['salon', 225, 1075], ['kuchnia', 150, 680], ['pokoj3', 156, 400], ['pokoj4', 262, 122], ['lazienka', 600, 466], ['korytarz', 386, 440], ['korytarz', 386, 690], ['przedpokoj', 600, 655]];
export const SUN = [-.52, .5, -.69]; // direction towards the sun
// Window sashes open into the room. win = hole they belong to, side = which face looks into the room
export const WINDOWS = [['w4', 'pokoj4', 0], ['w5', 'sypialnia', 0], ['w3', 'pokoj3', Q], ['wk', 'kuchnia', Q], ['ws', 'salon', 2 * Q]];
for (const [id, room, f] of WINDOWS) {
  const [x0, z0, x1, z1] = HOLES.find(h => h.id === id).r, W = f === Q ? z1 - z0 : x1 - x0, n = W > 100 ? 2 : 1, o = f === 0 ? [x0, z1] : f === Q ? [x1, z1] : [x1, z0], c = Math.cos(f), s = Math.sin(f), at = (u, v) => ({ x: o[0] + u * c + v * s, z: o[1] - u * s + v * c });
  for (let i = 0; i < n; i++) DOORS.push({ id: id + 'ab'[i], win: id, room, sub: i, ...at(i ? W - 3.5 : 3.5, -13), w: (W - 7) / n - .2, side: i ? -1 : 1, grip: !i, shut: f + i * 2 * Q, open: f + i * 2 * Q + (i ? 1.42 : -1.42), closed: 1 });
}
