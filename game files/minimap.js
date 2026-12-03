import { G } from './data.js?v=19';
import { N, CELL } from './world.js?v=19';

const PX = 4;            // pixels per map cell in the stored map
const VIEW = 46;         // cells shown across the small minimap
let base = null, fog = null, fctx = null, seenGrid = null;
let small, sctx, big, bctx, bigOn = false;

export function initMinimap() {
  small = document.getElementById('minimap'); sctx = small.getContext('2d');
  big = document.getElementById('bigmap'); bctx = big.getContext('2d');
}

/* draw the whole level once; a fog layer hides what you haven't explored */
export function buildMinimap() {
  const L = G.level; if (!L) return;
  base = document.createElement('canvas'); base.width = base.height = N * PX;
  const b = base.getContext('2d');
  const toxic = L.def.toxicWater;
  const get = (i, j) => (i < 0 || j < 0 || i >= N || j >= N) ? 0 : L.grid[j * N + i];
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const t = get(i, j);
    let c = null;
    if (L.surface) c = L.mapCol(i, j, t);
    else if (t === 1) c = '#b9b29a';
    else if (t === 2) c = toxic ? '#6fdc3a' : '#4f9aaa';
    else if (t === 4) c = '#e0822a';
    else if (t === 5) c = '#7a6040';
    else if (t === 0 || t === 3 || t === 7) {
      let adj = false;
      for (let y = -1; y <= 1 && !adj; y++) for (let x = -1; x <= 1; x++) { const n = get(i + x, j + y); if (n !== 0 && n !== 3 && n !== 7) { adj = true; break; } }
      if (adj) c = '#3a3226';
    }
    if (c) { b.fillStyle = c; b.fillRect(i * PX, j * PX, PX, PX); }
  }
  // the bathroom gets its tiles
  L.rooms.filter(r => r.type === 'bathroom').forEach(r => {
    for (let j = r.y; j < r.y + r.h; j++) for (let i = r.x; i < r.x + r.w; i++) if (get(i, j) === 1 && (i + j) % 2) { b.fillStyle = '#9ad6e8'; b.fillRect(i * PX, j * PX, PX, PX); }
  });
  fog = document.createElement('canvas'); fog.width = fog.height = N * PX;
  fctx = fog.getContext('2d'); fctx.fillStyle = '#0c0d09'; fctx.fillRect(0, 0, fog.width, fog.height);
  seenGrid = new Uint8Array(N * N);
  if (L.surface) { seenGrid.fill(1); fctx.clearRect(0, 0, fog.width, fog.height); const t = L.rooms.find(q => q.type === 'town'); b.fillStyle = '#b8a47a'; b.fillRect(t.x * PX, t.y * PX, t.w * PX, t.h * PX); }
}

function reveal() {
  const P = G.player, ci = Math.floor(P.x / CELL), cj = Math.floor(P.z / CELL), R = 9;
  for (let j = cj - R; j <= cj + R; j++) for (let i = ci - R; i <= ci + R; i++) {
    if (i < 0 || j < 0 || i >= N || j >= N || seenGrid[j * N + i]) continue;
    if ((i - ci) ** 2 + (j - cj) ** 2 > R * R) continue;
    seenGrid[j * N + i] = 1; fctx.clearRect(i * PX, j * PX, PX, PX);
  }
}
const seen = (x, z) => { const i = Math.floor(x / CELL), j = Math.floor(z / CELL); return i >= 0 && j >= 0 && i < N && j < N && seenGrid[j * N + i]; };

function icon(ctx, x, y, text, size) { ctx.font = `${size}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, x, y); }
function dot(ctx, x, y, r, col) { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); ctx.strokeStyle = '#000'; ctx.lineWidth = 1; ctx.stroke(); }

/* draws markers; toScreen converts world x,z to canvas x,y */
function markers(ctx, toScreen, s) {
  const L = G.level;
  L.rooms.forEach(r => {
    if (!seen(r.wx, r.wz)) return;
    const [x, y] = toScreen(r.wx, r.wz);
    if (r.type === 'boss') icon(ctx, x, y, L.bossCleared ? '✔' : '☠', 14 * s);
    if (r.type === 'bathroom') icon(ctx, x, y, '🚽', 12 * s);
    if (r.type === 'npc') icon(ctx, x, y, '🏠', 12 * s);
    if (r.type === 'laundry') icon(ctx, x, y, '🧺', 13 * s);
    if (r.type === 'fridge') icon(ctx, x, y, '🥛', 13 * s);
    if (r.type === 'hidden') icon(ctx, x, y, '🔧', 12 * s);
    if (r.type === 'town') icon(ctx, x, y, '🏘️', 14 * s);
    if (r.type === 'arena') icon(ctx, x, y, G.save.surface && G.save.surface.bosses[r.boss] ? '✔' : { bog: '🐊', mosquito: '🦟', yeti: '❄️', titan: '☢️', fungus: '🍄' }[r.boss], 15 * s);
  });
  for (const p of G.pickups) {
    if (!seen(p.x, p.z)) continue;
    const [x, y] = toScreen(p.x, p.z);
    if (p.kind === 'chest' && !p.opened) icon(ctx, x, y, '💰', 11 * s);
    else if (p.kind === 'exit') icon(ctx, x, y, '🪜', 13 * s);
    else if (p.kind === 'donut') dot(ctx, x, y, 1.8 * s, '#ff7ab8');
  }
  for (const n of G.npcs) { if (n.hiding && !seen(n.x, n.z)) continue; const [x, y] = toScreen(n.x, n.z); dot(ctx, x, y, 3 * s, '#ffd23f'); }
  for (const o of (L.inter || [])) { if (o.type === 'stairsUp' || o.type === 'stairsDown') { if (seen(o.x, o.z)) { const [x, y] = toScreen(o.x, o.z); icon(ctx, x, y, o.type === 'stairsUp' ? '☀️' : '🪜', 13 * s); } continue; } if (o.type !== 'strange' || o.eaten || !seen(o.x, o.z)) continue; const [x, y] = toScreen(o.x, o.z); dot(ctx, x, y, 2.4 * s, '#b060ff'); }
  for (const a of G.allies) { const [x, y] = toScreen(a.x, a.z); dot(ctx, x, y, 3 * s, '#6fa8ff'); }
  for (const e of G.enemies) {
    if (e.dead || !seen(e.x, e.z)) continue;
    const [x, y] = toScreen(e.x, e.z);
    dot(ctx, x, y, (e.boss ? 6 : e.giant ? 3.6 : 2.4) * s, e.boss ? '#ff3a6a' : e.type === 'swarm' ? '#222' : '#e8402a');
  }
  if (G.level.secretRevealed && !G.level.secretBroken) { const [i, j] = G.level.crackCells[0]; const [x, y] = toScreen(i * CELL + 1, j * CELL + 1); icon(ctx, x, y, '★', 13 * s); }
}
function arrow(ctx, x, y, s) {
  const fx = Math.sin(G.yaw), fz = Math.cos(G.yaw);
  ctx.save(); ctx.translate(x, y); ctx.rotate(Math.atan2(fz, fx));
  ctx.fillStyle = 'rgba(157,255,74,.18)'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, 26 * s, -0.55, 0.55); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#9dff4a'; ctx.strokeStyle = '#0c1406'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(8 * s, 0); ctx.lineTo(-5 * s, -5 * s); ctx.lineTo(-2 * s, 0); ctx.lineTo(-5 * s, 5 * s); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
}

export function updateMinimap() {
  if (!G.level || !G.player || !base) return;
  reveal();
  const P = G.player, W = small.width, sc = W / VIEW / PX;
  const cx = P.x / CELL * PX, cz = P.z / CELL * PX;
  sctx.save();
  sctx.fillStyle = '#0c0d09'; sctx.fillRect(0, 0, W, W);
  sctx.beginPath(); sctx.arc(W / 2, W / 2, W / 2 - 2, 0, 7); sctx.clip();
  sctx.imageSmoothingEnabled = false;
  sctx.setTransform(sc, 0, 0, sc, W / 2 - cx * sc, W / 2 - cz * sc);
  sctx.drawImage(base, 0, 0); sctx.drawImage(fog, 0, 0);
  sctx.setTransform(1, 0, 0, 1, 0, 0);
  const toScreen = (x, z) => [W / 2 + (x / CELL * PX - cx) * sc, W / 2 + (z / CELL * PX - cz) * sc];
  markers(sctx, toScreen, 1);
  arrow(sctx, W / 2, W / 2, 1);
  sctx.restore();
  if (bigOn) drawBig();
}
function drawBig() {
  const W = big.width, L = G.level;
  // fit the explored area
  let x0 = N, y0 = N, x1 = 0, y1 = 0;
  L.rooms.forEach(r => { x0 = Math.min(x0, r.x - 3); y0 = Math.min(y0, r.y - 3); x1 = Math.max(x1, r.x + r.w + 3); y1 = Math.max(y1, r.y + r.h + 3); });
  const span = Math.max(x1 - x0, y1 - y0), sc = W / (span * PX);
  bctx.fillStyle = '#0c0d09'; bctx.fillRect(0, 0, W, W);
  bctx.imageSmoothingEnabled = false;
  bctx.setTransform(sc, 0, 0, sc, -x0 * PX * sc, -y0 * PX * sc);
  bctx.drawImage(base, 0, 0); bctx.drawImage(fog, 0, 0);
  bctx.setTransform(1, 0, 0, 1, 0, 0);
  const toScreen = (x, z) => [(x / CELL - x0) * PX * sc, (z / CELL - y0) * PX * sc];
  markers(bctx, toScreen, 1.6);
  const [px, py] = toScreen(G.player.x, G.player.z); arrow(bctx, px, py, 1.5);
}
export function toggleBigMap(force) {
  bigOn = force === undefined ? !bigOn : force;
  document.getElementById('bigmapWrap').classList.toggle('hidden', !bigOn);
}
