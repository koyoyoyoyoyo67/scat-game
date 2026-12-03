import { THREE, G, LEVELS } from './data.js?v=19';
import { makeToilet, makeSink, makeDonut, makeLabel, addFlies } from './entities.js?v=19';
import { makeWasher, makeFridge, makeVending, makeTrolley, makePile, makeBasket, makeTube, makeStrangeDonut } from './props.js?v=19';
import * as V from './vfx.js?v=19';
import { sfx } from './audio.js?v=19';

export const CELL = 2;
export let N = 168;
export function setN(n) { N = n; } // the surface is a bigger map than the sewers
export const WALL_H = 5;
const rand = (a, b) => a + Math.random() * (b - a);
const irand = (a, b) => Math.floor(rand(a, b + 1));

/* ---------- textures ---------- */
function canvasTex(w, h, draw, data) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = data ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}
const hex = c => '#' + c.toString(16).padStart(6, '0');
function shade(c, f) {
  const r = Math.min(255, (c >> 16 & 255) * f), g = Math.min(255, (c >> 8 & 255) * f), b = Math.min(255, (c & 255) * f);
  return `rgb(${r | 0},${g | 0},${b | 0})`;
}
function speckle(x, w, h, n, rgb, aMax, sMax) {
  for (let i = 0; i < n; i++) { x.fillStyle = `rgba(${rgb},${Math.random() * aMax})`; x.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * sMax, 1 + Math.random() * sMax); }
}
function blot(x, w, h, n, rgb, aMax, rMin, rMax) {
  for (let i = 0; i < n; i++) { const cx = Math.random() * w, cy = Math.random() * h, r = rMin + Math.random() * (rMax - rMin);
    const g = x.createRadialGradient(cx, cy, 0, cx, cy, r); g.addColorStop(0, `rgba(${rgb},${Math.random() * aMax})`); g.addColorStop(1, `rgba(${rgb},0)`);
    x.fillStyle = g; x.fillRect(cx - r, cy - r, r * 2, r * 2); }
}
/* Old sewer brick: uneven bricks, crumbly mortar, water streaks, moss and a wet tide-line */
function drawBricks(x, w, h, col, bump) {
  const rows = 16, bh = h / rows, bw = w / 3;
  x.fillStyle = bump ? '#3a3a3a' : shade(col, 0.42); x.fillRect(0, 0, w, h);
  for (let r = 0; r < rows; r++) for (let i = -1; i < 4; i++) {
    const ox = (r % 2) * bw / 2 + i * bw + rand(-2, 2), oy = r * bh + rand(-1, 1);
    const f = 0.7 + Math.random() * 0.45;
    x.fillStyle = bump ? `rgb(${170 + Math.random() * 60 | 0},${170 + Math.random() * 60 | 0},${170 + Math.random() * 60 | 0})` : shade(col, f);
    x.beginPath(); x.roundRect ? x.roundRect(ox + 3, oy + 3, bw - 6, bh - 6, 3) : x.rect(ox + 3, oy + 3, bw - 6, bh - 6); x.fill();
    if (!bump && Math.random() < 0.35) { x.fillStyle = `rgba(0,0,0,${Math.random() * 0.25})`; x.fillRect(ox + 3, oy + bh - 9, bw - 6, 6); }
    if (bump && Math.random() < 0.3) { x.fillStyle = 'rgba(40,40,40,.8)'; x.beginPath(); x.arc(ox + Math.random() * bw, oy + Math.random() * bh, 2 + Math.random() * 4, 0, 7); x.fill(); }
  }
  if (bump) { speckle(x, w, h, 1500, '0,0,0', 0.5, 3); return; }
  speckle(x, w, h, 2500, '0,0,0', 0.25, 2); speckle(x, w, h, 800, '255,255,255', 0.08, 2);
  // water streaks running down
  for (let i = 0; i < 14; i++) { const sx = Math.random() * w, sw = 3 + Math.random() * 10, sy = Math.random() * h * 0.4;
    const g = x.createLinearGradient(0, sy, 0, h); g.addColorStop(0, 'rgba(30,25,15,0)'); g.addColorStop(0.3, 'rgba(30,25,15,.35)'); g.addColorStop(1, 'rgba(30,25,15,.1)');
    x.fillStyle = g; x.fillRect(sx, sy, sw, h - sy); }
  blot(x, w, h, 10, '50,40,20', 0.4, 20, 60);
  // damp tide-line, moss and slime at the bottom
  const g = x.createLinearGradient(0, h * 0.62, 0, h); g.addColorStop(0, 'rgba(40,45,20,0)'); g.addColorStop(0.15, 'rgba(40,45,20,.45)'); g.addColorStop(1, 'rgba(25,35,10,.85)');
  x.fillStyle = g; x.fillRect(0, 0, w, h);
  for (let i = 0; i < 40; i++) { x.fillStyle = `rgba(${60 + Math.random() * 40 | 0},${90 + Math.random() * 50 | 0},${20 + Math.random() * 20 | 0},${0.4 + Math.random() * 0.4})`;
    x.beginPath(); x.arc(Math.random() * w, h * (0.78 + Math.random() * 0.22), 2 + Math.random() * 7, 0, 7); x.fill(); }
}
function brickTex(col, cracked, glow) {
  return canvasTex(256, 640, (x, w, h) => {
    drawBricks(x, w, h, col, false);
    if (cracked) {
      x.strokeStyle = glow ? '#ffe14a' : '#120c06'; x.lineWidth = glow ? 6 : 5; x.lineCap = 'round';
      for (let k = 0; k < 6; k++) { x.beginPath(); let px = w / 2 + rand(-40, 40), py = h * 0.1 + k * 90; x.moveTo(px, py);
        for (let s = 0; s < 6; s++) { px += rand(-40, 40); py += rand(15, 40); x.lineTo(px, py); } x.stroke(); }
      if (glow) { x.fillStyle = 'rgba(255,230,80,.22)'; x.fillRect(0, 0, w, h); }
    }
  });
}
function brickBump() { return canvasTex(256, 640, (x, w, h) => drawBricks(x, w, h, 0, true), true); }
/* Wet concrete slabs with seams, stains, cracks and shiny wet patches */
function floorTex(col) {
  return canvasTex(256, 256, (x, w, h) => {
    x.fillStyle = shade(col, 0.62); x.fillRect(0, 0, w, h);
    blot(x, w, h, 30, '255,255,255', 0.06, 10, 50); blot(x, w, h, 18, '20,15,5', 0.4, 15, 70);
    speckle(x, w, h, 4000, '0,0,0', 0.3, 2); speckle(x, w, h, 1500, '255,255,255', 0.06, 2);
    x.strokeStyle = 'rgba(10,8,4,.7)'; x.lineWidth = 3; x.strokeRect(1.5, 1.5, w - 3, h - 3);
    x.strokeStyle = 'rgba(10,8,4,.5)'; x.lineWidth = 1.5;
    for (let k = 0; k < 3; k++) { x.beginPath(); let px = Math.random() * w, py = Math.random() * h; x.moveTo(px, py); for (let s = 0; s < 6; s++) { px += rand(-20, 20); py += rand(-20, 20); x.lineTo(px, py); } x.stroke(); }
    blot(x, w, h, 6, '40,50,20', 0.35, 20, 50);
  });
}
function floorBump() {
  return canvasTex(256, 256, (x, w, h) => {
    x.fillStyle = '#909090'; x.fillRect(0, 0, w, h); speckle(x, w, h, 5000, '0,0,0', 0.5, 2); speckle(x, w, h, 2000, '255,255,255', 0.4, 2);
    x.strokeStyle = '#202020'; x.lineWidth = 4; x.strokeRect(2, 2, w - 4, h - 4);
  }, true);
}
/* Wetness: dark = shiny, light = rough */
function floorRough() {
  return canvasTex(256, 256, (x, w, h) => { x.fillStyle = '#d0d0d0'; x.fillRect(0, 0, w, h); blot(x, w, h, 14, '20,20,20', 1, 20, 70); }, true);
}
function sewageTex(col) {
  return canvasTex(256, 256, (x, w, h) => {
    x.fillStyle = shade(col, 0.55); x.fillRect(0, 0, w, h);
    blot(x, w, h, 30, '80,60,20', 0.5, 10, 40); blot(x, w, h, 20, '20,30,10', 0.6, 15, 50);
    for (let i = 0; i < 60; i++) { x.strokeStyle = `rgba(200,200,160,${Math.random() * 0.25})`; x.lineWidth = 1 + Math.random() * 2; x.beginPath();
      const px = Math.random() * w, py = Math.random() * h; x.moveTo(px, py); x.quadraticCurveTo(px + rand(-20, 20), py + rand(5, 15), px + rand(-10, 10), py + rand(15, 35)); x.stroke(); }
    speckle(x, w, h, 300, '220,210,170', 0.35, 3);
  });
}

/* ---------- generation ---------- */
function roomSize(t) {
  if (t === 'start') return [10, 10];
  if (t === 'npc') return [18, 18];
  if (t === 'boss') return [28, 28];
  if (t === 'secret') return [8, 8];
  if (t === 'bathroom') return [16, 12];
  if (t === 'laundry') return [26, 20];
  if (t === 'fridge') return [22, 16];
  if (t === 'hidden') return [9, 9];
  return [irand(14, 20), irand(14, 20)];
}
const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]];
const BRANCH = new Set(['secret', 'hidden', 'laundry', 'fridge']);
function overlap(a, b, m) { return a.x - m < b.x + b.w && a.x + a.w + m > b.x && a.y - m < b.y + b.h && a.y + a.h + m > b.y; }
function inBounds(r) { return r.x > 2 && r.y > 2 && r.x + r.w < N - 3 && r.y + r.h < N - 3; }
function makeRoom(cx, cy, w, h, type) { return { x: Math.round(cx - w / 2), y: Math.round(cy - h / 2), w, h, type, state: 'idle' }; }
function corridorRect(a, b) {
  const ax = a.x + a.w / 2 | 0, ay = a.y + a.h / 2 | 0, bx = b.x + b.w / 2 | 0, by = b.y + b.h / 2 | 0;
  if (ay === by) return { x: Math.min(ax, bx), y: ay - 2, w: Math.abs(bx - ax), h: 4 };
  return { x: ax - 2, y: Math.min(ay, by), w: 4, h: Math.abs(by - ay) };
}
function tryAttach(prev, type, rooms, cors, dirs) {
  const [w, h] = roomSize(type);
  for (const d of dirs) {
    const gap = irand(4, 7);
    const pcx = prev.x + prev.w / 2 | 0, pcy = prev.y + prev.h / 2 | 0;
    const dist = (d[0] ? (prev.w + w) / 2 : (prev.h + h) / 2) + gap;
    const r = makeRoom(pcx + d[0] * dist, pcy + d[1] * dist, w, h, type);
    // keep rooms centred on the same axis as prev so corridor is straight
    if (d[0]) r.y = pcy - (h / 2 | 0); else r.x = pcx - (w / 2 | 0);
    if (!inBounds(r)) continue;
    if (rooms.some(o => overlap(o, r, 3))) continue;
    const c = corridorRect(prev, r);
    if (rooms.some(o => o !== prev && overlap(o, c, 1))) continue;
    if (cors.some(o => overlap(o, r, 1))) continue;
    if (BRANCH.has(type) && cors.some(o => overlap(o, trimRect(c, prev, d), 1))) continue;
    return { r, c, d };
  }
  return null;
}
// the part of a corridor that lies outside its starting room
function trimRect(c, room, d) {
  if (d[0] === 1) { const x = room.x + room.w; return { x, y: c.y, w: c.x + c.w - x, h: c.h }; }
  if (d[0] === -1) return { x: c.x, y: c.y, w: room.x - c.x, h: c.h };
  if (d[1] === 1) { const y = room.y + room.h; return { x: c.x, y, w: c.w, h: c.y + c.h - y }; }
  return { x: c.x, y: c.y, w: c.w, h: room.y - c.y };
}
function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; }

function generate(L) {
  const types = ['start'];
  for (let i = 0; i < L.rooms; i++) types.push('combat');
  types.splice(2, 0, 'npc');
  types.splice(3 + (Math.random() * (L.rooms - 1) | 0), 0, 'bathroom');
  types.push('boss');
  for (let attempt = 0; attempt < 200; attempt++) {
    const rooms = [makeRoom(N / 2, N / 2, ...roomSize('start'), 'start')], cors = [], links = [];
    let lastD = null, ok = true;
    for (let i = 1; i < types.length; i++) {
      const dirs = shuffle(DIRS.filter(d => !lastD || !(d[0] === -lastD[0] && d[1] === -lastD[1])));
      const res = tryAttach(rooms[i - 1], types[i], rooms, cors, dirs);
      if (!res) { ok = false; break; }
      rooms.push(res.r); cors.push(res.c); links.push(res); lastD = res.d;
    }
    if (!ok) continue;
    // secret room off a combat room
    let secret = null;
    for (const host of shuffle(rooms.filter(r => r.type === 'combat'))) {
      const res = tryAttach(host, 'secret', rooms, cors, shuffle(DIRS.slice()));
      if (res) { secret = { ...res, host }; break; }
    }
    if (!secret) continue;
    // NEW AREAS: the Laundry Room and the Milk Fridge Room branch off the main path,
    // plus a hidden maintenance room behind the washing machines
    const all = rooms.concat([secret.r]), allC = cors.concat([secret.c]), extras = [];
    const hosts = () => shuffle(rooms.filter(r => r.type === 'combat' || r.type === 'npc' || r.type === 'bathroom'));
    for (const type of ['laundry', 'fridge']) {
      let got = null;
      for (const host of hosts()) { got = tryAttach(host, type, all, allC, shuffle(DIRS.slice())); if (got) { got.host = host; break; } }
      if (!got) break;
      got.r.type = type; extras.push(got); all.push(got.r); allC.push(got.c);
    }
    if (extras.length < 2) continue;
    const hid = tryAttach(extras[0].r, 'hidden', all, allC, shuffle(DIRS.slice()));
    if (!hid) continue;
    hid.host = extras[0].r; hid.r.type = 'hidden'; extras.push(hid);
    return { rooms, cors, links, secret, extras };
  }
  throw new Error('level gen failed');
}

/* ---------- build ---------- */
export function buildLevel(idx) {
  const L = LEVELS[idx];
  const { rooms, cors, links, secret, extras } = generate(L);
  const grid = new Uint8Array(N * N); buildGrid = grid;
  const set = (i, j, v) => { if (i >= 0 && j >= 0 && i < N && j < N) grid[j * N + i] = v; };
  const get = (i, j) => (i < 0 || j < 0 || i >= N || j >= N) ? 0 : grid[j * N + i];
  const fill = (r, v) => { for (let j = r.y; j < r.y + r.h; j++) for (let i = r.x; i < r.x + r.w; i++) set(i, j, v); };

  rooms.forEach(r => fill(r, 1)); cors.forEach(c => fill(c, 1));
  secret.r.type = 'secret'; fill(secret.r, 1); fill(secret.c, 1);

  // edge cells of a corridor touching a room boundary
  function edgeCells(c, room, d, outside) {
    const cells = [];
    for (let j = c.y; j < c.y + c.h; j++) for (let i = c.x; i < c.x + c.w; i++) {
      const inR = i >= room.x && i < room.x + room.w && j >= room.y && j < room.y + room.h;
      if (inR) continue;
      const ni = i + (outside ? d[0] : -d[0]), nj = j + (outside ? d[1] : -d[1]);
      const nIn = ni >= room.x && ni < room.x + room.w && nj >= room.y && nj < room.y + room.h;
      if (nIn) cells.push([i, j]);
    }
    return cells;
  }
  // boss gate: corridor cells just outside the boss room
  const bossLink = links[links.length - 1], bossRoom = rooms[rooms.length - 1];
  const gateCells = edgeCells(bossLink.c, bossRoom, bossLink.d, true);
  gateCells.forEach(([i, j]) => set(i, j, 4));
  // cracked wall: corridor cells just outside the host room
  const crackCells = edgeCells(secret.c, secret.host, secret.d, false);
  crackCells.forEach(([i, j]) => set(i, j, 3));
  // new areas: carve them, then block the hidden room with washing machines (tile 7)
  extras.forEach(x => { fill(x.r, 1); fill(x.c, 1); });
  const hid = extras[2];
  const washerDoorCells = edgeCells(hid.c, hid.host, hid.d, false);
  washerDoorCells.forEach(([i, j]) => set(i, j, 7));
  const bossRoomRef = bossRoom;
  extras.forEach(x => { rooms.push(x.r); cors.push(x.c); });

  // pillars + water in combat / boss rooms
  rooms.forEach(r => {
    if (r.type === 'combat' && Math.random() < 0.75) {
      const n = irand(1, 3);
      for (let k = 0; k < n; k++) {
        const pi = irand(r.x + 3, r.x + r.w - 5), pj = irand(r.y + 3, r.y + r.h - 5);
        if (Math.abs(pi - (r.x + r.w / 2)) < 3 && Math.abs(pj - (r.y + r.h / 2)) < 3) continue;
        for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) set(pi + a, pj + b, 0);
      }
    }
    if ((r.type === 'combat' || (r.type === 'boss' && L.toxicWater)) && Math.random() < 0.85) {
      const n = irand(1, 3);
      for (let k = 0; k < n; k++) {
        const wx = rand(r.x + 2, r.x + r.w - 2), wy = rand(r.y + 2, r.y + r.h - 2), rad = rand(1.5, 3.5);
        for (let j = r.y; j < r.y + r.h; j++) for (let i = r.x; i < r.x + r.w; i++)
          if ((i - wx) ** 2 + (j - wy) ** 2 < rad * rad && get(i, j) === 1) set(i, j, 2);
      }
    }
    if (r.type === 'combat' && Math.random() < 0.85) { // wooden crates to hide behind
      r.crates = [];
      const shapes = [[[0, 0], [1, 0], [0, 1]], [[0, 0], [1, 0]], [[0, 0], [0, 1]], [[0, 0]]];
      for (let k = 0, n = irand(1, 3); k < n; k++) {
        const ci = irand(r.x + 2, r.x + r.w - 4), cj = irand(r.y + 2, r.y + r.h - 4);
        if (Math.abs(ci - (r.x + r.w / 2)) < 3 && Math.abs(cj - (r.y + r.h / 2)) < 3) continue;
        for (const [a, b] of shapes[Math.random() * shapes.length | 0]) if (get(ci + a, cj + b) === 1) { set(ci + a, cj + b, 5); r.crates.push([ci + a, cj + b]); }
      }
    }
    if (r.type === 'bathroom') { // toilets along one wall, sinks along the other (kept clear of doorways)
      r.toilets = []; r.sinks = []; const mid = r.x + r.w / 2;
      for (let i = r.x + 1; i < r.x + r.w - 1; i += 3) { if (Math.abs(i + 0.5 - mid) < 3.5) continue; set(i, r.y, 5); r.toilets.push([i, r.y]); }
      for (let i = r.x + 2; i < r.x + r.w - 1; i += 3) { if (Math.abs(i + 0.5 - mid) < 3.5) continue; set(i, r.y + r.h - 1, 5); r.sinks.push([i, r.y + r.h - 1]); }
    }
    const midX = r.x + r.w / 2, midY = r.y + r.h / 2;
    const clearOfDoor = (i, j) => Math.abs(i + 0.5 - midX) >= 3.5 && Math.abs(j + 0.5 - midY) >= 3.5;
    r.toilets2 = []; r.vending = [];
    if (r.type === 'laundry') {
      r.washers = []; r.piles = []; r.drains = []; r.trolleys = [];
      for (let i = r.x + 1; i < r.x + r.w - 1; i += 2) if (clearOfDoor(i, r.y)) { set(i, r.y, 5); r.washers.push({ i, j: r.y, rot: 0, broken: Math.random() < 0.2, ambush: Math.random() < 0.2 }); }
      for (let row = 0, j = r.y + 4; j < r.y + r.h - 4; j += 4, row++)
        for (let i = r.x + 3; i < r.x + r.w - 3; i += 2) if (Math.abs(i + 0.5 - midX) >= 3) { set(i, j, 5); r.washers.push({ i, j, rot: row % 2 ? Math.PI : 0, broken: Math.random() < 0.25, ambush: Math.random() < 0.22 }); }
      for (let k = 0; k < 2; k++) { const di = irand(r.x + 3, r.x + r.w - 4), dj = r.y + r.h - 3; r.drains.push([di, dj]);
        for (let j = dj - 2; j <= dj + 2; j++) for (let i = di - 2; i <= di + 2; i++) if ((i - di) ** 2 + (j - dj) ** 2 <= 4 && get(i, j) === 1) set(i, j, 2); }
      for (let k = 0; k < 9; k++) { const i = irand(r.x + 1, r.x + r.w - 2), j = irand(r.y + 1, r.y + r.h - 2); if (get(i, j) === 1) r.piles.push([i, j, rand(0.7, 1.4)]); }
      for (let k = 0; k < 2; k++) { const i = irand(r.x + 2, r.x + r.w - 3), j = irand(r.y + 2, r.y + r.h - 3); if (get(i, j) === 1) r.trolleys.push([i, j]); }
      if (get(r.x, r.y + r.h - 1) === 1 && clearOfDoor(r.x, r.y + r.h - 1)) { set(r.x, r.y + r.h - 1, 5); r.toilets2.push([r.x, r.y + r.h - 1, Math.PI / 2]); }
    }
    if (r.type === 'fridge') {
      r.fridges = []; r.milk = [];
      let sym = 0;
      const addF = (i, j, rot) => { set(i, j, 5); r.fridges.push({ i, j, rot, loot: Math.random() < 0.4, broken: Math.random() < 0.2, symbol: sym++ % 4 }); };
      for (let i = r.x + 1; i < r.x + r.w - 1; i += 2) { if (clearOfDoor(i, r.y)) addF(i, r.y, 0); if (clearOfDoor(i, r.y + r.h - 1)) addF(i, r.y + r.h - 1, Math.PI); }
      const isl = Math.floor(midY);
      for (let i = r.x + 4; i < r.x + r.w - 4; i += 2) if (Math.abs(i + 0.5 - midX) >= 3) addF(i, isl, 0);
      r.normanSpot = [r.x + 4, isl - 1];
      for (let k = 0; k < 7; k++) { const i = irand(r.x + 2, r.x + r.w - 3), j = irand(r.y + 2, r.y + r.h - 3); if (get(i, j) === 1) r.milk.push([i, j, rand(0.8, 1.6)]); }
      if (get(r.x, r.y + 2) === 1) { set(r.x, r.y + 2, 5); r.vending.push([r.x, r.y + 2, Math.PI / 2]); }
      if (get(r.x + r.w - 1, r.y + r.h - 3) === 1) { set(r.x + r.w - 1, r.y + r.h - 3, 5); r.toilets2.push([r.x + r.w - 1, r.y + r.h - 3, -Math.PI / 2]); }
    }
    if (r.type === 'hidden') { set(r.x, r.y, 5); r.toilets2.push([r.x, r.y, Math.PI / 4]); }
    if (r.type === 'npc' && get(r.x, r.y + 2) === 1) { set(r.x, r.y + 2, 5); r.vending.push([r.x, r.y + 2, Math.PI / 2]); }
    if (r.type === 'combat' && Math.random() < 0.4) { const c = [[r.x, r.y, Math.PI / 4], [r.x + r.w - 1, r.y, -Math.PI / 4]][Math.random() * 2 | 0]; if (get(c[0], c[1]) === 1) { set(c[0], c[1], 5); r.toilets2.push(c); } }
    if (r.type === 'npc' && L.city) { // ruined buildings in the corners
      for (const [ox, oy] of [[2, 2], [r.w - 5, 2], [2, r.h - 5], [r.w - 5, r.h - 5]])
        for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) set(r.x + ox + a, r.y + oy + b, 0);
    }
  });
  rooms.forEach(r => { r.cx = r.x + r.w / 2; r.cy = r.y + r.h / 2; r.wx = r.cx * CELL; r.wz = r.cy * CELL; });
  rooms.push(secret.r); secret.r.cx = secret.r.x + secret.r.w / 2; secret.r.cy = secret.r.y + secret.r.h / 2;
  secret.r.wx = secret.r.cx * CELL; secret.r.wz = secret.r.cy * CELL;

  /* ----- meshes ----- */
  const group = new THREE.Group();
  const fMap = floorTex(L.floor), fBump = floorBump(), fRough = floorRough();
  const floorMat = new THREE.MeshStandardMaterial({ map: fMap, bumpMap: fBump, bumpScale: 1.5, roughnessMap: fRough, roughness: 0.85, metalness: 0.05 });
  const wBump = brickBump();
  const wallMat = new THREE.MeshStandardMaterial({ map: brickTex(L.brick), bumpMap: wBump, bumpScale: 2, roughness: 0.9, metalness: 0.02 });
  const crackMat = new THREE.MeshStandardMaterial({ map: brickTex(L.brick, true, false), bumpMap: wBump, bumpScale: 2, roughness: 0.9 });
  const crackGlowMat = new THREE.MeshStandardMaterial({ map: brickTex(L.brick, true, true), bumpMap: wBump, bumpScale: 2, roughness: 0.8, emissive: 0x554400 });
  const waterMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(L.water).multiplyScalar(L.toxicWater ? 0.8 : 0.5), map: sewageTex(L.water),
    emissive: L.toxicWater ? L.water : 0x000000, emissiveIntensity: 0.3, roughness: 0.08, metalness: 0.35, transparent: true, opacity: 0.88 });

  let nFloor = 0, nWater = 0, nWall = 0;
  const wallCells = [];
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const t = get(i, j);
    if (t === 2) nWater++;
    if (t !== 0) nFloor++;
    else {
      let adj = false;
      for (let b = -1; b <= 1 && !adj; b++) for (let a = -1; a <= 1; a++) if (get(i + a, j + b) !== 0) { adj = true; break; }
      if (adj) { nWall++; wallCells.push([i, j]); }
    }
  }
  const m4 = new THREE.Matrix4(), col = new THREE.Color();
  const floorMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(CELL, 0.4, CELL), floorMat, nFloor);
  const waterMesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(CELL, CELL).rotateX(-Math.PI / 2), waterMat, Math.max(1, nWater));
  const wallMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(CELL, WALL_H, CELL), wallMat, nWall);
  let fi = 0, wi = 0;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const t = get(i, j); if (t === 0) continue;
    const x = i * CELL + CELL / 2, z = j * CELL + CELL / 2;
    m4.makeTranslation(x, t === 2 ? -0.55 : -0.2, z); floorMesh.setMatrixAt(fi, m4);
    col.setHSL(0, 0, 0.85 + Math.random() * 0.2); floorMesh.setColorAt(fi++, col);
    if (t === 2) { m4.makeTranslation(x, -0.12, z); waterMesh.setMatrixAt(wi++, m4); }
  }
  waterMesh.count = wi;
  wallCells.forEach(([i, j], k) => {
    m4.makeTranslation(i * CELL + CELL / 2, WALL_H / 2 - 0.2, j * CELL + CELL / 2); wallMesh.setMatrixAt(k, m4);
    col.setHSL(0, 0, 0.82 + Math.random() * 0.25); wallMesh.setColorAt(k, col);
  });
  group.add(floorMesh, waterMesh, wallMesh);

  // concrete ceiling
  const cTex = floorTex(0x55534a); cTex.repeat.set(N, N);
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(N * CELL, N * CELL), new THREE.MeshStandardMaterial({ map: cTex, color: 0x8a8880, roughness: 0.95 }));
  ceil.rotation.x = Math.PI / 2; ceil.position.set(N * CELL / 2, WALL_H - 0.2, N * CELL / 2); group.add(ceil);
  // rusty pipes running along the tunnel ceilings
  const rust = new THREE.MeshStandardMaterial({ color: 0x5e4a38, metalness: 0.6, roughness: 0.55 });
  cors.forEach(c => {
    const horiz = c.w > c.h, len = Math.max(c.w, c.h) * CELL;
    for (const [off, rad, y] of [[0.5, 0.28, WALL_H - 0.65], [1.3, 0.15, WALL_H - 0.45]]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(rad, rad, len, 12), rust);
      if (horiz) { p.rotation.z = Math.PI / 2; p.position.set((c.x + c.w / 2) * CELL, y, c.y * CELL + off); }
      else { p.rotation.x = Math.PI / 2; p.position.set(c.x * CELL + off, y, (c.y + c.h / 2) * CELL); }
      group.add(p);
    }
  });

  // cracked secret wall
  const crackGroup = new THREE.Group();
  const crackGeo = new THREE.BoxGeometry(CELL, WALL_H, CELL);
  crackCells.forEach(([i, j]) => { const m = new THREE.Mesh(crackGeo, crackMat); m.position.set(i * CELL + CELL / 2, WALL_H / 2 - 0.2, j * CELL + CELL / 2); crackGroup.add(m); });
  group.add(crackGroup);

  // boss gate bars
  const gateGroup = new THREE.Group();
  const barMat = new THREE.MeshLambertMaterial({ color: 0xd6692b, emissive: 0x401000 });
  const barGeo = new THREE.CylinderGeometry(0.12, 0.12, WALL_H, 6);
  gateCells.forEach(([i, j]) => {
    for (let k = 0; k < 3; k++) {
      const b = new THREE.Mesh(barGeo, barMat);
      const off = (k - 1) * 0.6;
      b.position.set(i * CELL + CELL / 2 + (bossLink.d[1] ? off : 0), WALL_H / 2 - 0.2, j * CELL + CELL / 2 + (bossLink.d[0] ? off : 0));
      gateGroup.add(b);
    }
  });
  group.add(gateGroup);

  addDecor(group, L, rooms, get);
  addArches(group, L, rooms, get);
  const NEW = addNewAreas(group, L, rooms, washerDoorCells, hid.d);
  addCratesAndGrates(group, rooms);
  { // warning sign over the boss gate
    const [gi, gj] = gateCells[Math.floor(gateCells.length / 2)];
    const s = makeLabel('☠ BOSS AHEAD ☠', '#ff6a3a'); s.position.set(gi * CELL + 1, 4.0, gj * CELL + 1); s.scale.set(5.5, 1, 1); group.add(s);
  }

  // dim sewer ambience + hanging work lamps (some of them flicker)
  group.add(new THREE.HemisphereLight(new THREE.Color(L.sky).multiplyScalar(0.55), 0x1a140c, 0.9));
  const dir = new THREE.DirectionalLight(0xfff0d8, 0.3); dir.position.set(0.4, 1, 0.3); group.add(dir);
  const lamps = [];
  const shadeMat = new THREE.MeshStandardMaterial({ color: 0x3a3f38, metalness: 0.7, roughness: 0.45, side: THREE.DoubleSide });
  const cableMat = new THREE.MeshBasicMaterial({ color: 0x111111 });
  function hangLamp(x, z, color, power, dist, flick) {
    const light = new THREE.PointLight(color, power, dist, 1.4); light.position.set(x, WALL_H - 1.65, z); group.add(light);
    const shade = new THREE.Mesh(new THREE.ConeGeometry(0.55, 0.45, 14, 1, true), shadeMat); shade.position.set(x, WALL_H - 1.4, z); group.add(shade);
    const bulbMat = new THREE.MeshBasicMaterial({ color });
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), bulbMat); bulb.position.set(x, WALL_H - 1.58, z); group.add(bulb);
    const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.2, 4), cableMat); cable.position.set(x, WALL_H - 0.75, z); group.add(cable);
    lamps.push({ light, base: power, bulbMat, flick, col: new THREE.Color(color), t: Math.random() * 10, on: 1 });
  }
  // buzzing fluorescent tube lights (they flicker a lot)
  function tubeLight(x, z, color, power, dist, flick) {
    const light = new THREE.PointLight(color, power, dist, 1.3); light.position.set(x, WALL_H - 0.8, z); group.add(light);
    const tube = makeTube(); tube.position.set(x, WALL_H - 0.35, z); group.add(tube);
    const tm = tube.userData.tube.material.clone(); tube.userData.tube.material = tm;
    const bulbMat = new THREE.MeshBasicMaterial({ color });
    lamps.push({ light, base: power, bulbMat, flick, col: new THREE.Color(color), t: Math.random() * 10, on: 1, tube: tm });
  }
  rooms.forEach(r => {
    if (r.type === 'secret') { hangLamp(r.wx, r.wz, 0xffe08a, 50, 14, false); return; }
    if (r.type === 'laundry' || r.type === 'fridge') { for (const s of [-1, 1]) tubeLight(r.wx + s * r.w * 0.5, r.wz, r.type === 'fridge' ? 0xe8f4ff : 0xe0ffe8, 110, 26, Math.random() < 0.7); return; }
    if (r.type === 'hidden') { hangLamp(r.wx, r.wz, 0xffc070, 60, 16, true); return; }
    const boss = r.type === 'boss';
    hangLamp(r.wx, r.wz, boss ? 0xff9a6a : r.type === 'bathroom' ? 0xe8f4ff : 0xffd9a0, boss ? 240 : 150, boss ? 46 : 34, Math.random() < 0.35);
  });
  if (G.settings.quality !== 'low') cors.filter(c => Math.max(c.w, c.h) >= 7).slice(0, 6)
    .forEach(c => hangLamp((c.x + c.w / 2) * CELL, (c.y + c.h / 2) * CELL, 0xcfe0a0, 45, 16, Math.random() < 0.5));
  // low-lying sewer mist
  const mistTex = canvasTex(256, 256, (x, w, h) => blot(x, w, h, 40, '225,232,215', 0.4, 20, 70));
  rooms.forEach(r => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(r.w * CELL, r.h * CELL), new THREE.MeshBasicMaterial({ map: mistTex, transparent: true, opacity: 0.3, depthWrite: false, color: L.toxicWater ? 0xb8ff9a : 0xe0e4d8 }));
    m.rotation.x = -Math.PI / 2; m.position.set(r.wx, 0.4, r.wz); group.add(m);
  });

  G.scene.add(group);
  const fogCol = new THREE.Color(L.fog).multiplyScalar(0.42);
  G.scene.fog = new THREE.Fog(fogCol, 6, 46);
  G.scene.background = fogCol;

  G.level = { idx, def: L, grid, rooms, group, gateOpen: false, gateGroup, gateCells, crackGroup, crackCells, crackGlowMat,
              secretRoom: secret.r, secretBroken: false, waterMat, bossRoom, start: rooms[0], bossCleared: false, lamps, mistTex, drips: [], dripT: 0,
              inter: NEW.inter, anim: NEW.anim, washerOpen: false, laundryRoom: rooms.find(r => r.type === 'laundry'), fridgeRoom: rooms.find(r => r.type === 'fridge'), hiddenRoom: rooms.find(r => r.type === 'hidden') };
  return G.level;
}

function addDecor(group, L, rooms, get) {
  const pipeMat = new THREE.MeshStandardMaterial({ color: L.kingdom ? 0x9a7a3a : 0x5e4a38, metalness: 0.65, roughness: 0.5 });
  const streamMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(L.water).multiplyScalar(0.6), transparent: true, opacity: 0.75, roughness: 0.1, metalness: 0.3 });
  const darkMat = new THREE.MeshBasicMaterial({ color: 0x0a0806 });
  const foamMat = new THREE.MeshBasicMaterial({ color: 0xd8dcc8, transparent: true, opacity: 0.45, depthWrite: false });
  const barrelMat = new THREE.MeshLambertMaterial({ color: 0x3f9a3a, emissive: 0x1a4a10 });
  const glowMat = new THREE.MeshBasicMaterial({ color: 0x9dff4a });
  const tubeMat = new THREE.MeshLambertMaterial({ color: 0xaadfff, transparent: true, opacity: 0.35 });
  const fluidMat = new THREE.MeshBasicMaterial({ color: 0xc04fff, transparent: true, opacity: 0.55 });
  const bannerMat = new THREE.MeshLambertMaterial({ color: 0x8a2a2a, side: THREE.DoubleSide });
  rooms.forEach(r => {
    if (r.type === 'secret') return;
    if (r.type === 'bathroom') { addBathroom(group, r); return; }
    if (r.type === 'laundry' || r.type === 'fridge' || r.type === 'hidden') return;
    for (const [cx, cy] of [[r.x + 0.6, r.y + 0.6], [r.x + r.w - 0.6, r.y + 0.6], [r.x + 0.6, r.y + r.h - 0.6], [r.x + r.w - 0.6, r.y + r.h - 0.6]]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, WALL_H, 10), pipeMat);
      p.position.set(cx * CELL, WALL_H / 2 - 0.2, cy * CELL); group.add(p);
    }
    // horizontal pipe along one wall
    const hp = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, r.w * CELL, 10), pipeMat);
    hp.rotation.z = Math.PI / 2; hp.position.set(r.wx, WALL_H - 1.3, r.y * CELL + 0.4); group.add(hp);
    // outflow pipe pouring sewage down the wall
    const oj = Math.floor(r.y + r.h * 0.75);
    if ((r.type === 'combat' || r.type === 'npc' || r.type === 'boss') && get(r.x - 1, oj) === 0 && get(r.x, oj) === 1) {
      const z = oj * CELL + 1, x0 = r.x * CELL;
      const op = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 1.0, 16), pipeMat); op.rotation.z = Math.PI / 2; op.position.set(x0 + 0.3, 2.6, z); group.add(op);
      const hole = new THREE.Mesh(new THREE.CircleGeometry(0.45, 16), darkMat); hole.rotation.y = Math.PI / 2; hole.position.set(x0 + 0.81, 2.6, z); group.add(hole);
      const st = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.32, 2.5, 10), streamMat); st.position.set(x0 + 1.0, 1.3, z); group.add(st);
      const foam = new THREE.Mesh(new THREE.CircleGeometry(0.9, 16), foamMat); foam.rotation.x = -Math.PI / 2; foam.position.set(x0 + 1.0, 0.04, z); group.add(foam);
    }
    const n = r.type === 'boss' ? 6 : 3;
    for (let k = 0; k < n; k++) {
      const edge = Math.random() * 4 | 0;
      const t = Math.random();
      let cx = r.x + 1.2 + t * (r.w - 2.4), cy = r.y + 1.2 + t * (r.h - 2.4);
      if (edge === 0) cy = r.y + 1.2; else if (edge === 1) cy = r.y + r.h - 1.2; else if (edge === 2) cx = r.x + 1.2; else cx = r.x + r.w - 1.2;
      if (get(cx | 0, cy | 0) !== 1) continue;
      const x = cx * CELL, z = cy * CELL;
      if (L.lab && Math.random() < 0.6) {
        const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 3, 14), tubeMat); tube.position.set(x, 1.5, z);
        const fl = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 2.2, 14), fluidMat); fl.position.set(x, 1.2, z);
        const blob = new THREE.Mesh(new THREE.SphereGeometry(0.4, 10, 8), new THREE.MeshLambertMaterial({ color: 0x9a6233 })); blob.position.set(x, 1.4, z);
        group.add(fl, blob, tube);
      } else if (L.kingdom && Math.random() < 0.5) {
        const b = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 3), bannerMat); b.position.set(x, 2.6, z); b.rotation.y = Math.random() * 3; group.add(b);
        const crown = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.12, 6, 10), new THREE.MeshLambertMaterial({ color: 0xffd23f, emissive: 0x553300 }));
        crown.position.set(x, 3.6, z); group.add(crown);
      } else {
        const br = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 1.2, 12), barrelMat); br.position.set(x, 0.6, z);
        const top = new THREE.Mesh(new THREE.CircleGeometry(0.42, 12), glowMat); top.rotation.x = -Math.PI / 2; top.position.set(x, 1.21, z);
        group.add(br, top);
      }
    }
  });
}

function addBathroom(group, r) {
  const tex = canvasTex(64, 64, (x, w, h) => { x.fillStyle = '#f4f8fa'; x.fillRect(0, 0, w, h); x.fillStyle = '#7ec8e3'; x.fillRect(0, 0, 32, 32); x.fillRect(32, 32, 32, 32); x.strokeStyle = 'rgba(0,0,0,.12)'; x.strokeRect(0, 0, w, h); });
  tex.repeat.set(r.w, r.h); tex.magFilter = THREE.NearestFilter;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(r.w * CELL, r.h * CELL), new THREE.MeshLambertMaterial({ map: tex }));
  floor.rotation.x = -Math.PI / 2; floor.position.set(r.wx, 0.02, r.wz); group.add(floor);
  const divMat = new THREE.MeshLambertMaterial({ color: 0x8ad0e8 });
  r.toilets.forEach(([i, j], k) => {
    const t = makeToilet(); t.scale.setScalar(1.25); t.position.set(i * CELL + 1, 0, j * CELL + 0.9); group.add(t);
    const next = r.toilets[k + 1];
    if (next && next[0] === i + 3) { const d = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.2, 3.2), divMat); d.position.set(i * CELL + 4, 1.1, j * CELL + 1.6); group.add(d); }
  });
  r.sinks.forEach(([i, j]) => {
    const s = makeSink(); s.rotation.y = Math.PI; s.position.set(i * CELL + 1, 0, j * CELL + 1.1); group.add(s);
    const d = makeDonut([0xff7ab8, 0x7a4b2a, 0xfff4e0][Math.random() * 3 | 0]); d.scale.setScalar(1.3); d.position.set(i * CELL + 1.35, 1.25, j * CELL + 1.1); group.add(d);
  });
  const sign = makeLabel('🚽 BATHROOM 🍩', '#7ec8e3'); sign.position.set(r.wx, 4.1, r.wz); sign.scale.set(6, 1.1, 1); group.add(sign);
}

/* ===== NEW AREAS: laundry room, milk fridge room, hidden room, toilets with strange donuts, vending machines ===== */
function mudTex() { return canvasTex(128, 128, (x, w, h) => blot(x, w, h, 14, '70,45,20', 0.9, 10, 50)); }
function addNewAreas(group, L, rooms, washerDoorCells, hidD) {
  const inter = [], anim = { washers: [], fridges: [], milk: [], flies: [], toilets: [], leaks: [], fridgeRoom: null };
  const C = i => i * CELL + CELL / 2;
  const mud = new THREE.MeshStandardMaterial({ map: mudTex(), transparent: true, opacity: 0.85, roughness: 0.35, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 });
  const decalAt = (x, z, s, m) => { const d = new THREE.Mesh(new THREE.PlaneGeometry(s, s), m); d.rotation.x = -Math.PI / 2; d.rotation.z = Math.random() * 6; d.position.set(x, 0.03, z); group.add(d); };
  const flyCloud = (x, y, z, n) => { const g = new THREE.Group(); g.position.set(x, y, z); group.add(g); anim.flies.push({ g, flies: addFlies(g, n), t: Math.random() * 10 }); };
  const strange = (x, y, z) => { const d = makeStrangeDonut(); d.position.set(x, y, z); group.add(d); inter.push({ type: 'strange', x, z, mesh: d, eaten: false }); };
  rooms.forEach(r => {
    // lone toilets (some with strange donuts on the tank)
    (r.toilets2 || []).forEach(([i, j, rot]) => {
      const x = C(i), z = C(j), t = makeToilet(); t.scale.setScalar(1.25); t.position.set(x, 0, z); t.rotation.y = rot; group.add(t);
      anim.toilets.push({ x, z, t: rand(3, 10) });
      if (Math.random() < 0.85) strange(x - Math.sin(rot) * 0.5, 1.95, z - Math.cos(rot) * 0.5);
    });
    if (r.type === 'bathroom') r.toilets.forEach(([i, j]) => { anim.toilets.push({ x: i * CELL + 1, z: j * CELL + 0.9, t: rand(3, 10) }); if (Math.random() < 0.6) strange(i * CELL + 1, 1.95, j * CELL + 0.4); });
    (r.vending || []).forEach(([i, j, rot]) => {
      const v = makeVending(); v.position.set(C(i), 0, C(j)); v.rotation.y = rot; group.add(v);
      inter.push({ type: 'vending', x: C(i) + Math.sin(rot) * 1.6, z: C(j) + Math.cos(rot) * 1.6, uses: 3 });
    });
    if (r.type === 'laundry') {
      r.washers.forEach(w => {
        const m = makeWasher(w.broken); m.position.set(C(w.i), 0, C(w.j)); m.rotation.y = w.rot; group.add(m);
        anim.washers.push({ m, t: Math.random() * 10, shake: !w.broken && Math.random() < 0.45, ambush: w.ambush && !w.broken, triggered: false, x: C(w.i), z: C(w.j), rot: w.rot });
      });
      r.piles.forEach(([i, j, s]) => { const p = makePile(s); p.position.set(C(i), 0, C(j)); group.add(p); if (Math.random() < 0.6) flyCloud(C(i), 0.9, C(j), 6); });
      r.trolleys.forEach(([i, j]) => { const t = makeTrolley(); t.position.set(C(i), 0, C(j)); t.rotation.y = Math.random() * 6; if (Math.random() < 0.4) { t.rotation.z = 1.35; t.position.y = 0.55; } group.add(t); });
      for (let k = 0; k < 6; k++) { const s = randomSpotIn(r); const b = makeBasket(); b.position.set(s.x, 0, s.z); group.add(b); }
      for (let k = 0; k < 10; k++) { const s = randomSpotIn(r); decalAt(s.x, s.z, rand(1.5, 3.5), mud); }
      r.drains.forEach(([i, j]) => {
        const g = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.4), new THREE.MeshStandardMaterial({ map: grateTex(), metalness: 0.7, roughness: 0.5 })); g.rotation.x = -Math.PI / 2; g.position.set(C(i), -0.08, C(j)); group.add(g);
        anim.leaks.push({ x: C(i) + rand(-1, 1), z: C(j) + rand(-1, 1), t: 0 });
      });
      // the washing machines blocking the hidden room
      const rot = Math.atan2(-hidD[0], -hidD[1]), meshes = [];
      let ax = 0, az = 0;
      washerDoorCells.forEach(([i, j]) => { const m = makeWasher(false); m.position.set(C(i), 0, C(j)); m.rotation.y = rot; group.add(m); meshes.push(m); ax += C(i); az += C(j); });
      inter.push({ type: 'washerDoor', x: ax / washerDoorCells.length - hidD[0] * 1.5, z: az / washerDoorCells.length - hidD[1] * 1.5, meshes, done: false, cells: washerDoorCells, d: hidD });
      const sign = makeLabel('🧺 LAUNDRY ROOM', '#c8e0ff'); sign.position.set(r.wx, 4.2, r.wz); sign.scale.set(6, 1.1, 1); group.add(sign);
    }
    if (r.type === 'fridge') {
      anim.fridgeRoom = r;
      const milkMat = () => new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xeef6ff, emissiveIntensity: 0.6, roughness: 0.08, metalness: 0.05, transparent: true, opacity: 0.92, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 });
      r.fridges.forEach(f => {
        const m = makeFridge(f); m.position.set(C(f.i), 0, C(f.j)); m.rotation.y = f.rot; group.add(m);
        const fx = C(f.i) + Math.sin(f.rot) * 1.7, fz = C(f.j) + Math.cos(f.rot) * 1.7;
        const e = { m, door: m.userData.door, open: f.broken ? 1 : 0, target: f.broken ? 1 : 0, idle: !f.loot && !f.broken && Math.random() < 0.35, t: rand(2, 8), x: C(f.i), z: C(f.j), fx, fz, rot: f.rot, broken: f.broken };
        anim.fridges.push(e);
        if (!f.broken) inter.push({ type: 'fridge', x: fx, z: fz, f: e, loot: f.loot, opened: false });
        if (Math.random() < 0.5) { const p = new THREE.Mesh(new THREE.CircleGeometry(rand(0.5, 0.9), 20), milkMat()); p.rotation.x = -Math.PI / 2; p.position.set(C(f.i) + Math.sin(f.rot) * 1.1, 0.04, C(f.j) + Math.cos(f.rot) * 1.1); group.add(p); anim.milk.push({ m: p, ph: Math.random() * 6, x: p.position.x, z: p.position.z, r: 0.8 }); }
      });
      r.milk.forEach(([i, j, s]) => { const p = new THREE.Mesh(new THREE.CircleGeometry(s, 24), milkMat()); p.rotation.x = -Math.PI / 2; p.position.set(C(i), 0.04, C(j)); group.add(p); anim.milk.push({ m: p, ph: Math.random() * 6, x: C(i), z: C(j), r: s }); });
      const sign = makeLabel('🥛 MILK FRIDGE ROOM', '#f4f8ff'); sign.position.set(r.wx, 4.2, r.wz); sign.scale.set(6.5, 1.1, 1); group.add(sign);
    }
    if (r.type === 'hidden') {
      for (let k = 0; k < 4; k++) { const s = randomSpotIn(r); decalAt(s.x, s.z, rand(1.2, 2.5), mud); }
      const sign = makeLabel('🔧 SECRET MAINTENANCE ROOM', '#ffd23f'); sign.position.set(r.wx, 4.0, r.wz); sign.scale.set(7, 1.1, 1); group.add(sign);
      for (let k = 0; k < 2; k++) { const s = randomSpotIn(r); const t = makeTrolley(); t.position.set(s.x, 0, s.z); t.rotation.y = Math.random() * 6; group.add(t); }
    }
  });
  return { inter, anim };
}
function randomSpotIn(r) {
  for (let k = 0; k < 40; k++) { const i = irand(r.x, r.x + r.w - 1), j = irand(r.y, r.y + r.h - 1); if (buildGrid[j * N + i] === 1) return { x: i * CELL + 1 + rand(-0.5, 0.5), z: j * CELL + 1 + rand(-0.5, 0.5) }; }
  return { x: r.wx, z: r.wz };
}

/* stone archways framing every doorway */
function addArches(group, L, rooms, get) {
  const stone = new THREE.MeshStandardMaterial({ color: new THREE.Color(L.wall).multiplyScalar(0.75), roughness: 0.92, metalness: 0.02 });
  const key = new THREE.MeshStandardMaterial({ color: new THREE.Color(L.wall).multiplyScalar(0.95), roughness: 0.85 });
  const open = (i, j) => { const t = get(i, j); return t !== 0 && t !== 3 && t !== 7; };
  rooms.forEach(r => {
    const sides = [
      { cells: k => [r.x + k, r.y - 1], n: r.w, horiz: true, face: (r.y) * CELL + 0.25 },
      { cells: k => [r.x + k, r.y + r.h], n: r.w, horiz: true, face: (r.y + r.h) * CELL - 0.25 },
      { cells: k => [r.x - 1, r.y + k], n: r.h, horiz: false, face: (r.x) * CELL + 0.25 },
      { cells: k => [r.x + r.w, r.y + k], n: r.h, horiz: false, face: (r.x + r.w) * CELL - 0.25 },
    ];
    for (const s of sides) {
      let k = 0;
      while (k < s.n) {
        if (!open(...s.cells(k))) { k++; continue; }
        const a = k; while (k < s.n && open(...s.cells(k))) k++;
        const b = k - 1, span = (b - a + 1) * CELL, mid = (a + b + 1) / 2;
        const [ci, cj] = s.cells(0);
        const along = (s.horiz ? r.x : r.y) * CELL + mid * CELL;
        const place = (m, u, y) => { if (s.horiz) m.position.set(u, y, s.face); else { m.position.set(s.face, y, u); m.rotation.y = Math.PI / 2; } group.add(m); };
        for (const u of [along - span / 2 - 0.45, along + span / 2 + 0.45]) place(new THREE.Mesh(new THREE.BoxGeometry(1.0, WALL_H, 0.6), stone), u, WALL_H / 2 - 0.2);
        place(new THREE.Mesh(new THREE.BoxGeometry(span + 1.9, 0.8, 0.7), stone), along, WALL_H - 0.75);
        place(new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.0, 0.8), key), along, WALL_H - 0.85);
      }
    }
  });
}
function crateTex() {
  return canvasTex(128, 128, (x, w, h) => {
    x.fillStyle = '#7a5530'; x.fillRect(0, 0, w, h);
    for (let k = 0; k < 4; k++) { x.fillStyle = `rgb(${120 + Math.random() * 30 | 0},${82 + Math.random() * 20 | 0},${45 + Math.random() * 15 | 0})`; x.fillRect(4, 4 + k * 30, w - 8, 26); }
    speckle(x, w, h, 600, '40,25,10', 0.4, 2);
    x.strokeStyle = '#4a3018'; x.lineWidth = 10; x.strokeRect(5, 5, w - 10, h - 10);
    x.beginPath(); x.moveTo(10, 10); x.lineTo(w - 10, h - 10); x.stroke();
    blot(x, w, h, 4, '30,40,10', 0.4, 10, 30);
  });
}
function grateTex() {
  return canvasTex(64, 64, (x, w, h) => {
    x.fillStyle = '#050403'; x.fillRect(0, 0, w, h);
    x.fillStyle = '#4a4a44'; for (let k = 0; k < 7; k++) x.fillRect(4 + k * 8.5, 2, 4, h - 4);
    x.strokeStyle = '#3a3a34'; x.lineWidth = 4; x.strokeRect(2, 2, w - 4, h - 4);
  });
}
function addCratesAndGrates(group, rooms) {
  const cm = new THREE.MeshStandardMaterial({ map: crateTex(), roughness: 0.85 });
  const gm = new THREE.MeshStandardMaterial({ map: grateTex(), roughness: 0.5, metalness: 0.7, transparent: true, opacity: 0.95 });
  const barrel = new THREE.MeshStandardMaterial({ color: 0x3a6a8a, roughness: 0.5, metalness: 0.6 });
  rooms.forEach(r => {
    (r.crates || []).forEach(([i, j]) => {
      const x = i * CELL + 1, z = j * CELL + 1;
      const c = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.8, 1.8), cm); c.position.set(x, 0.9, z); c.rotation.y = (Math.random() - 0.5) * 0.3; group.add(c);
      if (Math.random() < 0.35) { const t = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.3, 1.3), cm); t.position.set(x + rand(-0.2, 0.2), 2.45, z + rand(-0.2, 0.2)); t.rotation.y = Math.random(); group.add(t); }
      else if (Math.random() < 0.3) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 1.1, 14), barrel); b.position.set(x, 2.35, z); group.add(b); }
    });
    if (r.type === 'secret') return;
    for (let k = 0; k < (r.type === 'boss' ? 3 : 1 + (Math.random() < 0.5)); k++) {
      const x = (r.x + 2 + Math.random() * (r.w - 4)) * CELL, z = (r.y + 2 + Math.random() * (r.h - 4)) * CELL;
      if (tileAtGrid(x, z, r) !== 1) continue;
      const g = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.6), gm); g.rotation.x = -Math.PI / 2; g.position.set(x, 0.03, z); group.add(g);
    }
  });
}
function tileAtGrid(x, z) { const i = Math.floor(x / CELL), j = Math.floor(z / CELL); return buildGrid ? buildGrid[j * N + i] : 0; }
let buildGrid = null;

/* ---------- living environment: shaking washers, creaky fridges, glowing milk, flies, gurgling toilets ---------- */
let humT = 0;
function animateNewAreas(L, dt) {
  const A = L.anim, P = G.player; if (!A || !P) return;
  const near = (x, z, d) => (x - P.x) ** 2 + (z - P.z) ** 2 < d * d;
  for (const w of A.washers) {
    w.t += dt;
    const body = w.m.userData.body, on = w.shake && (w.t % 7) < 2.2;
    body.position.set(on ? Math.sin(w.t * 45) * 0.035 : 0, on ? Math.abs(Math.sin(w.t * 30)) * 0.03 : 0, 0);
    body.rotation.z = on ? Math.sin(w.t * 37) * 0.012 : 0;
    if (on && near(w.x, w.z, 9) && Math.random() < dt * 2.5) sfx('thump');
    if (w.ambush && !w.triggered) { // something is moving in there...
      body.position.x += Math.sin(w.t * 60) * 0.02;
      if (near(w.x, w.z, 4.5)) { w.triggered = true; w.m.userData.door.rotation.y = -2.0; if (G.api.washerAmbush) G.api.washerAmbush(w); }
    }
  }
  for (const f of A.fridges) {
    f.t -= dt;
    if (f.idle && f.t <= 0) { f.target = f.target > 0.5 ? 0 : rand(0.4, 1); f.t = rand(2, 7); if (near(f.x, f.z, 12)) sfx('creak'); }
    f.open += (f.target - f.open) * Math.min(1, dt * 3);
    if (!f.broken) f.door.rotation.y = -1.7 * f.open;
    if ((f.open > 0.3 || f.broken) && near(f.x, f.z, 18) && Math.random() < dt * 1.2)
      V.drip(f.x + Math.sin(f.rot) * 0.9 + rand(-0.6, 0.6), rand(0.8, 3.0), f.z + Math.cos(f.rot) * 0.9 + rand(-0.6, 0.6), 0xf4f8ff, true);
  }
  for (const m of A.milk) { m.ph += dt; m.m.material.emissiveIntensity = 0.45 + Math.sin(m.ph * 2) * 0.3; if (near(m.x, m.z, 14) && Math.random() < dt * 0.6) V.rise(m.x + rand(-0.4, 0.4), 0.1, m.z + rand(-0.4, 0.4), 0xf0f6ff, 1); }
  for (const f of A.flies) { f.t += dt; f.flies.forEach(q => { const a = f.t * q.sp + q.ph; q.m.position.set(Math.cos(a) * q.rad * 1.3, q.h * 1.2 + Math.sin(a * 2.3) * 0.25, Math.sin(a) * q.rad * 1.3); q.m.rotation.y = -a; }); }
  for (const t of A.toilets) {
    t.t -= dt;
    if (t.t <= 0) { t.t = rand(4, 12); if (near(t.x, t.z, 10)) { sfx(Math.random() < 0.5 ? 'gurgle' : 'flush'); for (let k = 0; k < 4; k++) V.rise(t.x, 0.9, t.z, 0x9ad6e8, 2); } }
  }
  for (const l of A.leaks) { l.t -= dt; if (l.t <= 0 && near(l.x, l.z, 20)) { l.t = 0.08; V.drip(l.x + rand(-0.15, 0.15), WALL_H - 0.4, l.z + rand(-0.15, 0.15), 0x9ab89a, false); } }
  if (A.fridgeRoom && roomAt(P.x, P.z) === A.fridgeRoom) { humT -= dt; if (humT <= 0) { humT = 2.2; sfx('hum'); } }
  if (L.sliding) for (const m of L.sliding) { const s = m.userData.slide; if (s.t >= 1) continue; s.t = Math.min(1, s.t + dt * 1.6); const e = 1 - (1 - s.t) ** 3;
    m.position.x = s.x0 + s.dx * e; m.position.z = s.z0 + s.dz * e; m.rotation.y = s.ry0 + (s.ry - s.ry0) * e; m.rotation.z = Math.sin(s.t * Math.PI) * 0.15; }
}
export function openWasherDoor(d) {
  const L = G.level; if (d.done) return; d.done = true; L.washerOpen = true;
  d.cells.forEach(([i, j]) => L.grid[j * N + i] = 1);
  d.meshes.forEach((m, k) => { m.userData.slide = { t: 0, dx: -d.d[0] * 2.6 + d.d[1] * (k - 1.5) * 0.6, dz: -d.d[1] * 2.6 + d.d[0] * (k - 1.5) * 0.6, x0: m.position.x, z0: m.position.z, ry: m.rotation.y + rand(-0.6, 0.6), ry0: m.rotation.y }; L.sliding = (L.sliding || []).concat([m]); });
}

/* ---------- queries ---------- */
export function tileAt(x, z) {
  const i = Math.floor(x / CELL), j = Math.floor(z / CELL);
  if (i < 0 || j < 0 || i >= N || j >= N) return 0;
  return G.level.grid[j * N + i];
}
export function solidTile(t) { return t === 0 || t === 3 || t === 5 || (t === 7 && !G.level.washerOpen) || (t === 4 && !G.level.gateOpen); }
export function blocked(x, z) { return solidTile(tileAt(x, z)); }
export function canStand(x, z, r) { return !blocked(x - r, z - r) && !blocked(x + r, z - r) && !blocked(x - r, z + r) && !blocked(x + r, z + r) && !blocked(x, z); }
export function moveCircle(o, dx, dz, r) {
  let hit = false;
  if (canStand(o.x + dx, o.z, r)) o.x += dx; else hit = true;
  if (canStand(o.x, o.z + dz, r)) o.z += dz; else hit = true;
  return hit;
}
export function roomAt(x, z) {
  const i = x / CELL, j = z / CELL;
  return G.level.rooms.find(r => i > r.x + 0.5 && i < r.x + r.w - 0.5 && j > r.y + 0.5 && j < r.y + r.h - 0.5) || null;
}
export function randomSpot(room, margin = 1.5) {
  for (let k = 0; k < 60; k++) {
    const x = (room.x + margin + Math.random() * (room.w - margin * 2)) * CELL, z = (room.y + margin + Math.random() * (room.h - margin * 2)) * CELL;
    if (canStand(x, z, 1.2)) return { x, z };
  }
  return { x: room.wx, z: room.wz };
}
export function lineClear(x1, z1, x2, z2) {
  const d = Math.hypot(x2 - x1, z2 - z1), n = Math.ceil(d / 0.5);
  for (let k = 1; k < n; k++) { const t = k / n; if (blocked(x1 + (x2 - x1) * t, z1 + (z2 - z1) * t)) return false; }
  return true;
}

/* ---------- changes ---------- */
export function revealSecret() {
  if (!G.level || G.level.secretBroken) return;
  G.level.crackGroup.children.forEach(m => m.material = G.level.crackGlowMat);
  G.level.secretRevealed = true;
}
export function breakSecret() {
  const L = G.level; if (L.secretBroken) return false;
  L.secretBroken = true;
  L.crackCells.forEach(([i, j]) => L.grid[j * N + i] = 1);
  L.crackGroup.visible = false;
  return true;
}
export function openGate() { G.level.gateOpen = true; }
const DRIP_GEO = new THREE.SphereGeometry(0.04, 6, 4);
const DRIP_MAT = new THREE.MeshBasicMaterial({ color: 0xcfd8c0, transparent: true, opacity: 0.8 });
const RIPPLE_GEO = new THREE.RingGeometry(0.8, 1, 20).rotateX(-Math.PI / 2);
export function updateWorld(dt) {
  const L = G.level; if (!L) return;
  if (L.gateOpen && L.gateGroup.position.y > -WALL_H) L.gateGroup.position.y -= dt * 4;
  L.waterMat.emissiveIntensity = (L.def.toxicWater ? 0.3 : 0.0) + Math.sin(G.time * 3) * 0.06;
  L.waterMat.map.offset.x += dt * 0.03; L.waterMat.map.offset.y += dt * 0.05;
  L.mistTex.offset.x += dt * 0.012; L.mistTex.offset.y += dt * 0.007;
  // flickering lamps
  for (const l of L.lamps) {
    if (!l.flick) continue;
    l.t -= dt;
    if (l.t <= 0) { l.on = l.on > 0.9 ? (Math.random() < 0.5 ? 0.12 : 0.55) : 1; l.t = l.on === 1 ? rand(0.6, 4) : rand(0.04, 0.18); }
    l.light.intensity = l.base * l.on; l.bulbMat.color.copy(l.col).multiplyScalar(0.25 + 0.75 * l.on);
    if (l.tube) l.tube.emissiveIntensity = 0.2 + 1.8 * l.on;
  }
  animateNewAreas(L, dt);
  // water dripping from the ceiling
  const P = G.player;
  L.dripT -= dt;
  if (P && !L.surface && L.dripT <= 0 && L.drips.length < 40) {
    L.dripT = 0.12; const x = P.x + rand(-12, 12), z = P.z + rand(-12, 12);
    if (!blocked(x, z)) { const m = new THREE.Mesh(DRIP_GEO, DRIP_MAT); m.scale.set(1, 2.5, 1); m.position.set(x, WALL_H - 0.3, z); L.group.add(m); L.drips.push({ m, vy: 0, drop: true }); }
  }
  for (let i = L.drips.length - 1; i >= 0; i--) {
    const d = L.drips[i];
    if (d.drop) {
      d.vy -= 20 * dt; d.m.position.y += d.vy * dt;
      if (d.m.position.y <= 0.02) {
        const { x, z } = d.m.position, wet = tileAt(x, z) === 2;
        L.group.remove(d.m); d.drop = false; d.t = 0.6;
        d.m = new THREE.Mesh(RIPPLE_GEO, new THREE.MeshBasicMaterial({ color: 0xdfe8d0, transparent: true, opacity: 0.5, depthWrite: false }));
        d.m.position.set(x, wet ? -0.1 : 0.03, z); d.m.scale.setScalar(0.05); L.group.add(d.m);
        if (P && Math.hypot(x - P.x, z - P.z) < 7 && Math.random() < 0.5) sfx('drip');
      }
    } else {
      d.t -= dt; d.m.scale.setScalar(0.05 + (0.6 - d.t) * 0.9); d.m.material.opacity = d.t * 0.8;
      if (d.t <= 0) { L.group.remove(d.m); d.m.material.dispose(); L.drips.splice(i, 1); }
    }
  }
}
export function disposeLevel() {
  const L = G.level; if (!L) return;
  G.scene.remove(L.group);
  if (L.envRT) { L.envRT.dispose(); G.scene.environment = null; G.camera.far = 200; G.camera.updateProjectionMatrix(); }
  L.group.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) { (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { if (m.map) m.map.dispose(); m.dispose(); }); } });
  G.level = null;
}
