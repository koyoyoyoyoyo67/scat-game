import { THREE } from './data.js?v=19';
import { makeDonut } from './entities.js?v=19';

/* ======== models for the Laundry Room, Milk Fridge Room and other interactive props ======== */
const mc = new Map();
const std = (c, r = 0.6, m = 0.1, e = 0, ei = 1, extra = {}) => {
  const k = [c, r, m, e, ei, JSON.stringify(extra)].join();
  if (!mc.has(k)) mc.set(k, new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, emissive: e, emissiveIntensity: ei, ...extra }));
  return mc.get(k);
};
function tex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
function stains(x, w, h, n, rgb, a) {
  for (let i = 0; i < n; i++) { const cx = Math.random() * w, cy = Math.random() * h, r = 6 + Math.random() * 30, g = x.createRadialGradient(cx, cy, 0, cx, cy, r);
    g.addColorStop(0, `rgba(${rgb},${Math.random() * a})`); g.addColorStop(1, `rgba(${rgb},0)`); x.fillStyle = g; x.fillRect(cx - r, cy - r, r * 2, r * 2); }
}
let grimeT = null, fridgeT = null, runesT = [], vendT = null, labelT = null;
function grime() { return grimeT || (grimeT = tex(128, 128, (x, w, h) => { x.fillStyle = '#e8e6dc'; x.fillRect(0, 0, w, h); stains(x, w, h, 20, '110,80,40', 0.5); stains(x, w, h, 6, '60,90,30', 0.4);
  for (let i = 0; i < 8; i++) { x.fillStyle = 'rgba(120,70,30,.35)'; x.fillRect(Math.random() * w, Math.random() * h * 0.4, 2 + Math.random() * 3, 20 + Math.random() * 50); } })); }
function fridgeTex() { return fridgeT || (fridgeT = tex(128, 256, (x, w, h) => { x.fillStyle = '#e9e2c8'; x.fillRect(0, 0, w, h); stains(x, w, h, 26, '120,100,60', 0.45);
  x.fillStyle = 'rgba(255,255,255,.4)'; for (let i = 0; i < 5; i++) x.fillRect(Math.random() * w, 0, 3, h); })); }
function runes(k) {
  if (runesT[k]) return runesT[k];
  return runesT[k] = tex(128, 256, (x, w, h) => {
    x.fillStyle = '#e4dcc0'; x.fillRect(0, 0, w, h); stains(x, w, h, 18, '120,100,60', 0.4);
    x.strokeStyle = '#7a1a1a'; x.lineWidth = 6; x.lineCap = 'round';
    const sym = [() => { x.beginPath(); x.arc(64, 90, 30, 0, 6.28); x.moveTo(64, 50); x.lineTo(64, 130); x.moveTo(30, 90); x.lineTo(98, 90); x.stroke(); },
      () => { x.beginPath(); x.moveTo(30, 130); x.lineTo(64, 50); x.lineTo(98, 130); x.closePath(); x.moveTo(64, 80); x.arc(64, 100, 10, 0, 6.28); x.stroke(); },
      () => { x.beginPath(); for (let i = 0; i < 3; i++) { x.moveTo(34 + i * 30, 50); x.quadraticCurveTo(20 + i * 30, 90, 34 + i * 30, 130); } x.moveTo(30, 90); x.lineTo(100, 90); x.stroke(); },
      () => { x.font = 'bold 70px serif'; x.fillStyle = '#7a1a1a'; x.textAlign = 'center'; x.fillText('ᛗ', 64, 120); x.fillText('ᛟ', 64, 200); }];
    sym[k % sym.length]();
    // milky drips running down
    for (let i = 0; i < 5; i++) { const dx = 20 + Math.random() * 90; const g = x.createLinearGradient(0, 140, 0, h); g.addColorStop(0, 'rgba(255,255,250,.9)'); g.addColorStop(1, 'rgba(255,255,250,0)');
      x.fillStyle = g; x.fillRect(dx, 140 + Math.random() * 40, 4 + Math.random() * 4, 60 + Math.random() * 60); }
    x.fillStyle = '#5a5a5a'; x.fillRect(10, 20, 8, 200);
  });
}
const box = (w, h, d, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); return o; };
const cyl = (r1, r2, h, m, x = 0, y = 0, z = 0, seg = 16, open = false) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, seg, 1, open), m); o.position.set(x, y, z); return o; };
const sph = (r, m, x, y, z, sx = 1, sy = 1, sz = 1) => { const o = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 9), m); o.position.set(x, y, z); o.scale.set(sx, sy, sz); return o; };
const CLOTH = [0xb0413e, 0x3e5fb0, 0x6a8a3a, 0xd8c070, 0x7a5aa0, 0xe0e0d8, 0x2a2a2a, 0xc07a3a, 0x5aa0a0, 0xd88aa8];
const cloth = () => std(CLOTH[Math.random() * CLOTH.length | 0], 1, 0);

/* front faces +z */
export function makeWasher(broken) {
  const g = new THREE.Group(), body = new THREE.MeshStandardMaterial({ map: grime(), roughness: 0.5, metalness: 0.15 });
  const inner = new THREE.Group(); g.add(inner); g.userData.body = inner;
  inner.add(box(1.75, 1.85, 1.6, body, 0, 0.93, 0));
  inner.add(box(1.75, 0.35, 0.3, std(0xcfccc0, 0.5, 0.2), 0, 1.7, 0.68));
  for (let k = 0; k < 3; k++) inner.add(cyl(0.07, 0.07, 0.08, std(0x444444, 0.4, 0.6), -0.5 + k * 0.25, 1.72, 0.85, 10).rotateX(Math.PI / 2));
  inner.add(box(0.35, 0.14, 0.02, std(0x1a3a1a, 0.3, 0.1, broken ? 0 : 0x2aff5a, 0.8), 0.45, 1.72, 0.84));
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.08, 10, 28), std(0xbfc5cc, 0.25, 0.9)); ring.position.set(0, 0.85, 0.81); inner.add(ring);
  inner.add(cyl(0.5, 0.5, 0.02, std(0x0a0a0a, 0.9, 0), 0, 0.85, 0.8, 24).rotateX(Math.PI / 2));
  for (let k = 0; k < 4; k++) inner.add(sph(0.18, cloth(), (Math.random() - 0.5) * 0.5, 0.75 + Math.random() * 0.3, 0.55, 1.3, 0.8, 1));
  const door = new THREE.Group(); door.position.set(-0.55, 0.85, 0.84); inner.add(door); g.userData.door = door;
  const dr = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.07, 8, 24), std(0xd8dde2, 0.3, 0.8)); dr.position.x = 0.55; door.add(dr);
  if (!broken) { const gl = cyl(0.45, 0.45, 0.04, new THREE.MeshStandardMaterial({ color: 0x9ab8c8, transparent: true, opacity: 0.35, roughness: 0.05, metalness: 0.2 }), 0.55, 0, 0, 24); gl.rotation.x = Math.PI / 2; door.add(gl); }
  if (broken) { door.rotation.y = -1.9; door.rotation.z = 0.3; }
  return g;
}
export function makeFridge(o = {}) {
  const g = new THREE.Group(), body = new THREE.MeshStandardMaterial({ map: fridgeTex(), roughness: 0.45, metalness: 0.1 });
  g.add(box(1.8, 3.4, 1.5, body, 0, 1.7, 0));
  g.add(box(1.7, 3.3, 0.05, std(0x1a1810, 0.9, 0), 0, 1.7, 0.73));
  const glow = box(1.5, 3.0, 0.02, std(0xffffff, 0.9, 0, 0xf4f8ff, o.loot ? 1.4 : 0.6), 0, 1.7, 0.7); g.add(glow);
  for (let k = 0; k < 3; k++) g.add(box(1.5, 0.05, 1.2, std(0xd8e0e8, 0.3, 0.5), 0, 0.8 + k * 0.9, 0.1));
  for (let k = 0; k < 3; k++) { g.add(box(0.28, 0.5, 0.28, std(0xffffff, 0.6, 0), -0.4 + k * 0.4, 1.12 + (k % 2) * 0.9, 0.2)); g.add(box(0.29, 0.14, 0.29, std(0x3a7ad6, 0.6, 0), -0.4 + k * 0.4, 1.26 + (k % 2) * 0.9, 0.2)); }
  const door = new THREE.Group(); door.position.set(-0.9, 1.7, 0.78); g.add(door); g.userData.door = door;
  const dm = new THREE.MeshStandardMaterial({ map: runes(o.symbol || 0), roughness: 0.45, metalness: 0.1 });
  door.add(box(1.8, 3.4, 0.12, dm, 0.9, 0, 0));
  door.add(box(0.08, 1.0, 0.1, std(0xbfc5cc, 0.25, 0.9), 1.6, 0.3, 0.12));
  if (o.loot) { g.add(box(0.2, 0.1, 0.2, std(0x2aff5a, 0.3, 0, 0x2aff5a, 2), 0.6, 3.45, 0.5)); g.userData.led = g.children[g.children.length - 1]; }
  if (o.broken) { door.rotation.y = -1.6; door.rotation.z = 0.12; }
  g.userData.milk = new THREE.Vector3(0, 0.4, 0.85);
  return g;
}
export function makeVending() {
  if (!vendT) vendT = tex(128, 256, (x, w, h) => {
    x.fillStyle = '#b02a2a'; x.fillRect(0, 0, w, h); stains(x, w, h, 16, '40,20,10', 0.5);
    x.fillStyle = '#0c1a10'; x.fillRect(10, 20, 80, 150);
    const cols = ['#ffd23f', '#3ad6ff', '#ff7ab8', '#7bd13a', '#ff8a3a'];
    for (let r = 0; r < 5; r++) for (let c = 0; c < 3; c++) { if (Math.random() < 0.3) continue; x.fillStyle = cols[(r + c) % 5]; x.fillRect(16 + c * 25, 28 + r * 28, 18, 20); }
    x.fillStyle = '#111'; x.fillRect(96, 40, 24, 40); x.fillStyle = '#ff3a3a'; x.font = 'bold 9px monospace'; x.fillText('OUT OF', 97, 55); x.fillText('ORDER', 98, 67);
    x.fillStyle = '#222'; x.fillRect(20, 190, 70, 30); x.fillStyle = '#fff'; x.font = 'bold 18px sans-serif'; x.fillText('SNAX', 30, 245);
  });
  const g = new THREE.Group();
  g.add(box(1.8, 3.2, 1.4, new THREE.MeshStandardMaterial({ map: vendT, roughness: 0.4, metalness: 0.3 }), 0, 1.6, 0));
  g.add(box(1.2, 1.9, 0.04, new THREE.MeshStandardMaterial({ color: 0xaaddff, transparent: true, opacity: 0.18, roughness: 0.05 }), -0.2, 2.0, 0.72));
  g.add(box(1.82, 0.12, 1.42, std(0x222222, 0.6, 0.6), 0, 3.2, 0));
  g.rotation.z = (Math.random() - 0.5) * 0.06;
  return g;
}
export function makeTrolley() {
  const g = new THREE.Group(), wire = std(0xbfc5cc, 0.35, 0.9), red = std(0xd63030, 0.5, 0.1);
  for (let k = 0; k <= 5; k++) { g.add(box(0.03, 0.8, 0.03, wire, -0.5 + k * 0.2, 1.0, -0.6)); g.add(box(0.03, 0.8, 0.03, wire, -0.5 + k * 0.2, 1.0, 0.6)); }
  for (let k = 0; k <= 6; k++) { g.add(box(0.03, 0.8, 0.03, wire, -0.5, 1.0, -0.6 + k * 0.2)); g.add(box(0.03, 0.8, 0.03, wire, 0.5, 1.0, -0.6 + k * 0.2)); }
  g.add(box(1.03, 0.03, 1.23, wire, 0, 0.6, 0)); g.add(box(1.03, 0.03, 1.23, wire, 0, 1.4, 0));
  g.add(box(1.1, 0.08, 0.08, red, 0, 1.6, -0.8)); g.add(box(0.04, 0.5, 0.04, wire, -0.5, 1.35, -0.7)); g.add(box(0.04, 0.5, 0.04, wire, 0.5, 1.35, -0.7));
  for (const [x, z] of [[-0.45, -0.55], [0.45, -0.55], [-0.45, 0.55], [0.45, 0.55]]) g.add(cyl(0.12, 0.12, 0.06, std(0x222222, 0.8, 0), x, 0.12, z, 12).rotateZ(Math.PI / 2));
  for (let k = 0; k < 3; k++) g.add(sph(0.25, cloth(), (Math.random() - 0.5) * 0.6, 0.85, (Math.random() - 0.5) * 0.8, 1.2, 0.6, 1));
  return g;
}
export function makePile(size = 1) {
  const g = new THREE.Group();
  for (let k = 0; k < 10; k++) { const a = Math.random() * 6.28, d = Math.random() * 0.9 * size;
    const m = sph(0.45 * size, cloth(), Math.cos(a) * d, 0.2 * size + Math.random() * 0.5 * size * (1 - d / size), Math.sin(a) * d, 1.4, 0.55, 1.1); m.rotation.set(Math.random(), Math.random() * 3, Math.random()); g.add(m); }
  for (let k = 0; k < 3; k++) { const s = box(0.9 * size, 0.04, 0.7 * size, cloth(), (Math.random() - 0.5) * 1.6 * size, 0.04, (Math.random() - 0.5) * 1.6 * size); s.rotation.y = Math.random() * 3; g.add(s); }
  return g;
}
export function makeBasket() {
  const g = new THREE.Group(), pl = std([0x3a8ad6, 0xd8d8d0, 0xe0a030][Math.random() * 3 | 0], 0.5, 0, 0, 1, { side: THREE.DoubleSide });
  const b = cyl(0.55, 0.45, 0.7, pl, 0, 0.35, 0, 14, true); g.add(b);
  g.add(cyl(0.45, 0.45, 0.03, pl, 0, 0.02, 0, 14));
  for (let k = 0; k < 3; k++) g.add(sph(0.22, cloth(), (Math.random() - 0.5) * 0.4, 0.6, (Math.random() - 0.5) * 0.4, 1.2, 0.7, 1));
  g.rotation.z = Math.random() < 0.35 ? 1.4 : 0; g.rotation.y = Math.random() * 3;
  return g;
}
export function makeTube() {
  const g = new THREE.Group();
  g.add(box(3.2, 0.12, 0.4, std(0x8a8a80, 0.5, 0.7), 0, 0.06, 0));
  const t = cyl(0.07, 0.07, 3.0, std(0xffffff, 0.4, 0, 0xe8fff0, 2), 0, -0.06, 0, 8); t.rotation.z = Math.PI / 2; g.add(t); g.userData.tube = t;
  return g;
}
export function makeStrangeDonut() {
  const g = new THREE.Group();
  const d = makeDonut(0x9a4aff); d.scale.setScalar(1.25); g.add(d);
  const halo = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.03, 8, 30), new THREE.MeshBasicMaterial({ color: 0xd08aff, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false }));
  halo.rotation.x = Math.PI / 2; g.add(halo); g.userData.halo = halo;
  const glow = new THREE.Mesh(new THREE.SphereGeometry(0.6, 14, 10), new THREE.MeshBasicMaterial({ color: 0xb060ff, transparent: true, opacity: 0.18, blending: THREE.AdditiveBlending, depthWrite: false }));
  g.add(glow);
  return g;
}
