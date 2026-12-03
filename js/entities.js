import { THREE } from './data.js?v=19';
import { mergeStatic } from './perf.js?v=19';

const SPH = new THREE.SphereGeometry(1, 18, 14);
const BOX = new THREE.BoxGeometry(1, 1, 1);
const CYL = new THREE.CylinderGeometry(1, 1, 1, 14);
const CONE = new THREE.ConeGeometry(1, 1, 14);
const TOR = new THREE.TorusGeometry(1, 0.28, 10, 20);
const matCache = new Map();
export function mat(c, o = {}) {
  const k = c + JSON.stringify(o);
  if (!matCache.has(k)) matCache.set(k, new THREE.MeshToonMaterial({ color: c, ...o }));
  return matCache.get(k);
}
function mesh(geo, c, s, p, o) {
  const m = new THREE.Mesh(geo, typeof c === 'object' ? c : mat(c, o));
  if (s) m.scale.set(...(Array.isArray(s) ? s : [s, s, s]));
  if (p) m.position.set(...p);
  return m;
}
const sph = (r, c, p, sc = [1, 1, 1], o) => mesh(SPH, c, [r * sc[0], r * sc[1], r * sc[2]], p, o);
const box = (s, c, p, o) => mesh(BOX, c, s, p, o);
const cyl = (r, h, c, p, o) => mesh(CYL, c, [r, h, r], p, o);
const cone = (r, h, c, p, o) => mesh(CONE, c, [r, h, r], p, o);

function eyes(g, y, z, gap, size, angry) {
  for (const s of [-1, 1]) {
    g.add(sph(size, 0xffffff, [s * gap, y, z]));
    g.add(sph(size * 0.5, 0x111111, [s * gap, y, z + size * 0.6]));
    if (angry) { const b = box([size * 1.6, size * 0.35, size * 0.4], 0x2a1a0a, [s * gap, y + size * 1.05, z + size * 0.3]); b.rotation.z = s * 0.4; g.add(b); }
  }
}
export function makeLabel(text, color = '#ffd23f') {
  const c = document.createElement('canvas'); c.width = 512; c.height = 96;
  const x = c.getContext('2d');
  x.font = '800 46px "Arial Rounded MT Bold","Trebuchet MS",sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.lineWidth = 10; x.strokeStyle = '#2a2218'; x.strokeText(text, 256, 50); x.fillStyle = color; x.fillText(text, 256, 50);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true }));
  s.scale.set(4, 0.75, 1); s.renderOrder = 10; return s;
}

/* ---------------- Scatlings (swirly sewer monsters) ---------------- */
function swirl(g, r, c, o) {
  const body = new THREE.Group();
  body.add(sph(r, c, [0, r * 0.9, 0], [1.05, 0.85, 1.05], o));
  body.add(sph(r * 0.72, c, [0, r * 1.65, 0], [1, 0.8, 1], o));
  body.add(sph(r * 0.45, c, [0, r * 2.15, 0], [1, 0.8, 1], o));
  const tip = cone(r * 0.25, r * 0.5, c, [0.05 * r, r * 2.55, 0], o); tip.rotation.z = -0.4; body.add(tip);
  g.add(body); return body;
}
export function makeEnemyModel(type, col) {
  const g = new THREE.Group(); const parts = {};
  if (type === 'baby') {
    const r = 0.45; parts.body = swirl(g, r, col);
    eyes(parts.body, r * 1.1, r * 0.85, r * 0.38, r * 0.3);
    parts.body.add(box([0.12, 0.12, 0.05], 0xffffff, [0, r * 0.55, r * 0.98]));
  } else if (type === 'frost') { // icy Scatling with frost spikes and a frozen glow
    const r = 0.55; parts.body = swirl(g, r, col); eyes(parts.body, r * 1.1, r * 0.85, r * 0.38, r * 0.3, true);
    const ice = new THREE.MeshStandardMaterial({ color: 0xdff4ff, emissive: 0x4ab8ff, emissiveIntensity: 0.6, roughness: 0.1, metalness: 0.2, transparent: true, opacity: 0.85 });
    for (let k = 0; k < 7; k++) { const a = k / 7 * Math.PI * 2, s = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.5, 5), ice); s.position.set(Math.cos(a) * r * 0.75, r * 1.4 + Math.sin(k * 3) * 0.1, Math.sin(a) * r * 0.75 - 0.05); s.rotation.set(Math.sin(a) * 0.6, 0, -Math.cos(a) * 0.6); parts.body.add(s); }
    parts.body.add(sph(r * 0.4, 0xffffff, [0, r * 2.1, 0], [1.4, 0.5, 1.4]));
  } else if (type === 'spore') { // purple Scatling wearing a big glowing toadstool cap
    const r = 0.5; parts.body = swirl(g, r, col); eyes(parts.body, r * 1.0, r * 0.85, r * 0.36, r * 0.28);
    const capM = new THREE.MeshStandardMaterial({ color: 0xd83a8a, emissive: 0x8a1a5a, emissiveIntensity: 0.5, roughness: 0.5 });
    const cap = new THREE.Mesh(new THREE.SphereGeometry(r * 1.3, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), capM); cap.position.y = r * 1.65; cap.scale.y = 0.7; parts.body.add(cap);
    for (let k = 0; k < 8; k++) { const a = k * 2.4, rr = (0.3 + (k % 3) * 0.25) * r; parts.body.add(sph(0.07, 0xfff0ff, [Math.cos(a) * rr, r * 1.65 + Math.sqrt(Math.max(0, 1.69 * r * r - rr * rr)) * 0.68, Math.sin(a) * rr], [1, 0.4, 1], { emissive: 0xffaaff })); }
  } else if (type === 'sludgy') { // dripping toxic blob with a barrel lid stuck on its head
    const r = 0.65; parts.body = swirl(g, r, col); eyes(parts.body, r * 1.0, r * 0.88, r * 0.36, r * 0.27, true);
    parts.body.add(cyl(r * 0.6, 0.1, 0x6a7a5a, [0.1, r * 1.85, 0], { emissive: 0x000000 })); parts.body.children[parts.body.children.length - 1].rotation.z = 0.3;
    for (let k = 0; k < 5; k++) { const a = k / 5 * 6.28; parts.body.add(sph(0.12, 0x9dff4a, [Math.cos(a) * r * 0.9, r * (0.4 + (k % 2) * 0.6), Math.sin(a) * r * 0.9], [0.7, 1.4, 0.7], { emissive: 0x3a9a10 })); }
  } else if (type === 'speed') {
    const r = 0.45; parts.body = swirl(g, r, col);
    eyes(parts.body, r * 1.1, r * 0.85, r * 0.36, r * 0.27, true);
    parts.body.add(box([r * 2.1, 0.12, r * 2.1], 0xe03a3a, [0, r * 1.45, 0]));
    for (const s of [-1, 1]) g.add(box([0.25, 0.18, 0.45], 0xff3a3a, [s * 0.22, 0.09, 0.05]));
  } else if (type === 'tank') {
    const r = 1.3; parts.body = swirl(g, r, col);
    eyes(parts.body, r * 1.15, r * 0.88, r * 0.32, r * 0.2, true);
    parts.body.add(box([r * 0.7, 0.15, 0.1], 0xffffff, [0, r * 0.6, r * 1.0]));
    for (const s of [-1, 1]) { const arm = sph(0.55, col, [s * r * 1.15, r * 0.8, 0.3]); g.add(arm); parts['fist' + s] = arm; }
  } else if (type === 'toxic') {
    const r = 0.65; parts.body = swirl(g, r, col, { emissive: 0x1f5a10 });
    eyes(parts.body, r * 1.15, r * 0.88, r * 0.35, r * 0.25);
    parts.body.add(sph(r * 0.28, 0x1a3a0a, [0, r * 0.6, r * 0.92], [1.2, 0.8, 0.6]));
    for (let k = 0; k < 4; k++) parts.body.add(sph(0.1, 0xa8ff5a, [Math.cos(k * 1.6) * r, r * (0.4 + k * 0.15), Math.sin(k * 1.6) * r], [1, 1.6, 1], { emissive: 0x4a8a10 }));
  } else if (type === 'exploder') {
    const r = 0.65; parts.body = swirl(g, r, col);
    eyes(parts.body, r * 1.1, r * 0.85, r * 0.36, r * 0.3, true);
    parts.body.add(cyl(0.05, 0.4, 0x333333, [0, r * 2.7, 0]));
    parts.spark = sph(0.14, 0xffee55, [0, r * 2.95, 0], [1, 1, 1], { emissive: 0xffaa00 }); parts.body.add(parts.spark);
  } else if (type === 'armour') {
    const r = 0.85; parts.body = swirl(g, r, 0x8a5a2a);
    eyes(parts.body, r * 1.1, r * 0.9, r * 0.33, r * 0.22, true);
    parts.body.add(cyl(r * 0.85, r * 0.6, col, [0, r * 2.05, 0]));
    parts.body.add(box([r * 2.0, r * 0.75, 0.2], col, [0, r * 0.7, r * 0.95]));
    for (const s of [-1, 1]) parts.body.add(sph(r * 0.35, 0x9aa3b0, [s * r * 1.0, r * 1.25, 0], [1, 0.7, 1]));
  } else if (type === 'skeleton') { // SCAT SKELETON: bones of a long-gone Scatling, glowing green eyes
    const bone = 0xe8dcc0, dk = 0xb8a888;
    parts.body = new THREE.Group(); g.add(parts.body);
    for (const s of [-1, 1]) { parts.body.add(cyl(0.06, 0.72, bone, [s * 0.18, 0.36, 0])); parts.body.add(sph(0.09, dk, [s * 0.18, 0.72, 0])); parts.body.add(box([0.14, 0.06, 0.24], bone, [s * 0.18, 0.03, 0.06])); }
    const pel = mesh(TOR, bone, [0.22, 0.22, 0.22], [0, 0.8, 0]); pel.rotation.x = Math.PI / 2; parts.body.add(pel);
    parts.body.add(cyl(0.05, 0.75, dk, [0, 1.15, 0]));
    for (let k = 0; k < 4; k++) { const rr = mesh(TOR, bone, [0.36 - k * 0.06, 0.36 - k * 0.06, 0.3], [0, 0.98 + k * 0.17, 0]); rr.rotation.x = Math.PI / 2; parts.body.add(rr); }
    parts.skull = new THREE.Group(); parts.skull.position.set(0, 1.78, 0); parts.body.add(parts.skull);
    parts.skull.add(sph(0.3, bone, [0, 0, 0], [1, 0.85, 1])); parts.skull.add(sph(0.2, bone, [0, 0.22, 0], [1, 0.8, 1]));
    const tip = cone(0.1, 0.24, bone, [0.04, 0.42, 0]); tip.rotation.z = -0.45; parts.skull.add(tip);
    for (const s of [-1, 1]) { parts.skull.add(sph(0.085, 0x111111, [s * 0.11, 0.02, 0.24])); parts.skull.add(sph(0.045, 0x9dff4a, [s * 0.11, 0.02, 0.29], [1, 1, 1], { emissive: 0x5aff00 })); }
    parts.skull.add(box([0.28, 0.07, 0.14], dk, [0, -0.2, 0.16]));
    for (let k = 0; k < 4; k++) parts.skull.add(box([0.04, 0.06, 0.03], 0xffffff, [-0.09 + k * 0.06, -0.15, 0.26]));
    for (const s of [-1, 1]) {
      const arm = new THREE.Group(); arm.position.set(s * 0.33, 1.38, 0); parts.body.add(arm); parts['arm' + s] = arm;
      arm.add(sph(0.08, dk, [0, 0, 0])); arm.add(cyl(0.045, 0.62, bone, [0, -0.31, 0])); arm.add(sph(0.075, bone, [0, -0.65, 0]));
    }
  } else if (type === 'swarm') { // a cloud of flies (flies are added when it spawns)
    parts.body = new THREE.Group(); g.add(parts.body);
    parts.body.add(sph(0.9, 0x1a1a10, [0, 1.5, 0], [1, 0.8, 1], { transparent: true, opacity: 0.15 }));
  }
  return { obj: g, parts };
}
export function addFlies(g, n) {
  const flies = [];
  for (let k = 0; k < n; k++) {
    const f = new THREE.Group();
    f.add(sph(0.07, 0x111111, [0, 0, 0]));
    for (const s of [-1, 1]) f.add(sph(0.06, 0xcfe8ff, [s * 0.07, 0.05, 0], [1, 0.3, 0.6], { transparent: true, opacity: 0.7 }));
    g.add(f); flies.push({ m: f, ph: Math.random() * 6.28, sp: 4 + Math.random() * 4, rad: 0.7 + Math.random() * 0.7, h: Math.random() });
  }
  return flies;
}
/* glowing green stink aura that trails behind */
const AURA_MAT = new THREE.MeshBasicMaterial({ color: 0x7dff3a, transparent: true, opacity: 0.28, blending: THREE.AdditiveBlending, depthWrite: false });
const AURA_MAT2 = new THREE.MeshBasicMaterial({ color: 0xb8ff6a, transparent: true, opacity: 0.18, blending: THREE.AdditiveBlending, depthWrite: false });
export function addAura(g, r) {
  const a = new THREE.Group();
  const big = new THREE.Mesh(SPH, AURA_MAT); big.scale.set(r * 1.6, r * 2.0, r * 1.2); big.position.set(0, r * 1.4, -r * 0.7); a.add(big);
  const trail = new THREE.Mesh(SPH, AURA_MAT2); trail.scale.set(r * 1.1, r * 1.5, r * 1.6); trail.position.set(0, r * 1.2, -r * 1.8); a.add(trail);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(r * 1.8, 24), AURA_MAT2); floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0.05, -r * 0.5); a.add(floor);
  g.add(a); return a;
}
export function makeToilet() {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.5, 0.35, 0.8, 16), 0xf8fbff, null, [0, 0.4, 0.15]));
  const seat = mesh(TOR, 0xf8fbff, [0.42, 0.42, 0.42], [0, 0.82, 0.15]); seat.rotation.x = Math.PI / 2; g.add(seat);
  g.add(mesh(new THREE.CircleGeometry(0.38, 16), 0x6ad6ff, null, [0, 0.78, 0.15], { emissive: 0x1a4a6a }).rotateX(-Math.PI / 2));
  g.add(box([0.9, 0.9, 0.35], 0xf8fbff, [0, 1.05, -0.4]));
  const lid = box([0.85, 0.08, 0.8], 0xeef4fa, [0, 1.25, -0.25]); lid.rotation.x = -1.3; g.add(lid);
  g.add(box([0.15, 0.06, 0.06], 0xc0c8d0, [0.3, 1.35, -0.2]));
  return g;
}
export function makeSink() {
  const g = new THREE.Group();
  g.add(cyl(0.12, 0.9, 0xf8fbff, [0, 0.45, 0]));
  g.add(mesh(new THREE.CylinderGeometry(0.55, 0.35, 0.3, 16), 0xf8fbff, null, [0, 1.0, 0]));
  g.add(mesh(new THREE.CircleGeometry(0.45, 16), 0x9ad6e8, null, [0, 1.16, 0]).rotateX(-Math.PI / 2));
  g.add(cyl(0.05, 0.4, 0xc0c8d0, [0, 1.3, -0.4]));
  g.add(box([1.2, 1.0, 0.06], 0xbfe8ff, [0, 2.2, -0.62], { emissive: 0x2a4a5a }));
  return g;
}
export function makeDonut(frost) {
  const g = new THREE.Group();
  const dough = mesh(TOR, 0xd9964a, [0.28, 0.28, 0.38]); dough.rotation.x = Math.PI / 2; g.add(dough);
  const icing = mesh(new THREE.TorusGeometry(1, 0.3, 10, 20, Math.PI * 2), frost || 0xff7ab8, [0.29, 0.29, 0.3], [0, 0.04, 0]); icing.rotation.x = Math.PI / 2; g.add(icing);
  const cols = [0xffffff, 0x3ad6ff, 0xffd23f, 0x7bd13a, 0xff3a6a];
  for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2 + Math.random() * 0.3, rr = 0.24 + Math.random() * 0.08;
    const s = box([0.08, 0.025, 0.025], cols[k % 5], [Math.cos(a) * rr, 0.13, Math.sin(a) * rr]); s.rotation.y = Math.random() * 3; g.add(s); }
  return g;
}

/* ---------------- Bosses ---------------- */
export function makeBossModel(id) {
  const g = new THREE.Group(); const p = {};
  if (id === 'troll') {
    p.body = new THREE.Group(); g.add(p.body);
    p.body.add(sph(2.0, 0x6aa84f, [0, 2.4, 0], [1, 1.15, 0.9]));
    p.body.add(sph(1.0, 0x7fbf5f, [0, 4.6, 0.3]));
    eyes(p.body, 4.8, 1.15, 0.38, 0.28, true);
    for (const s of [-1, 1]) { const h = cone(0.25, 0.9, 0xf4f1e6, [s * 0.65, 5.5, 0.2]); h.rotation.z = -s * 0.5; p.body.add(h); p.body.add(cone(0.12, 0.4, 0xffffff, [s * 0.35, 4.15, 1.15])); }
    for (const s of [-1, 1]) p.body.add(cyl(0.45, 1.6, 0x5a8a3f, [s * 0.9, 0.6, 0]));
    p.body.add(box([2.6, 0.9, 1.9], 0x7a4b2a, [0, 1.2, 0]));
    p.arm = new THREE.Group(); p.arm.position.set(2.0, 3.4, 0); p.body.add(p.arm);
    p.arm.add(cyl(0.35, 1.6, 0x6aa84f, [0, -0.6, 0]));
    const brush = new THREE.Group(); brush.position.set(0, -1.4, 0); brush.rotation.x = Math.PI / 2; p.arm.add(brush);
    brush.add(cyl(0.12, 4.2, 0x2a7ad6, [0, 2.0, 0]));
    brush.add(cyl(0.55, 1.2, 0xf4f1e6, [0, 4.4, 0]));
    p.arm2 = new THREE.Group(); p.arm2.position.set(-2.0, 3.4, 0); p.body.add(p.arm2); p.arm2.add(cyl(0.35, 1.6, 0x6aa84f, [0, -0.6, 0]));
  } else if (id === 'sludge') {
    p.body = new THREE.Group(); g.add(p.body);
    p.blob = sph(2.6, 0x5fcf3a, [0, 2.2, 0], [1, 0.9, 1], { emissive: 0x1a5a10, transparent: true, opacity: 0.9 }); p.body.add(p.blob);
    for (let k = 0; k < 7; k++) { const a = -0.9 + k * 0.3, y = 3.0 + Math.sin(k * 2.1) * 0.5; const e = new THREE.Group(); e.position.set(Math.sin(a) * 2.35, y, Math.cos(a) * 2.35); eyes(e, 0, 0, 0, 0.25 + (k % 3) * 0.08); p.body.add(e); }
    p.body.add(sph(0.8, 0x1a3a0a, [0, 1.6, 2.2], [1.4, 0.7, 0.5]));
    for (let k = 0; k < 6; k++) p.body.add(cone(0.3, 1.0, 0xffd23f, [Math.cos(k) * 1.1, 4.6, Math.sin(k) * 1.1], { emissive: 0x443300 }));
  } else if (id === 'flush') {
    p.body = new THREE.Group(); g.add(p.body);
    const bowl = mesh(new THREE.CylinderGeometry(1.8, 1.1, 1.8, 20), 0xf4f8fa, null, [0, 1.6, 0.5]); p.body.add(bowl);
    p.body.add(mesh(new THREE.CylinderGeometry(1.6, 1.6, 0.2, 20), 0x2a6aa0, null, [0, 2.45, 0.5]));
    const seat = mesh(TOR, 0xf4f8fa, [1.6, 1.6, 1.6], [0, 2.6, 0.5]); seat.rotation.x = Math.PI / 2; p.body.add(seat);
    p.body.add(box([3.2, 2.6, 1.3], 0xe8eef2, [0, 3.3, -1.3]));
    p.lid = new THREE.Group(); p.lid.position.set(0, 2.7, -0.9); p.body.add(p.lid);
    p.lid.add(box([3.0, 0.2, 3.0], 0xdfe8ee, [0, 0, 1.4])); p.lid.rotation.x = -1.2;
    p.eye = sph(0.45, 0xff3030, [0, 3.6, -0.6], [1, 1, 0.5], { emissive: 0xff0000 }); p.body.add(p.eye);
    p.body.add(cyl(1.3, 0.8, 0x666e78, [0, 0.4, 0]));
    for (const s of [-1, 1]) {
      const arm = new THREE.Group(); arm.position.set(s * 1.9, 2.6, 0); p.body.add(arm); p['arm' + s] = arm;
      const a1 = cyl(0.2, 2.0, 0x8a939e, [s * 0.8, 0, 0]); a1.rotation.z = Math.PI / 2; arm.add(a1);
      arm.add(cyl(0.12, 1.2, 0x6a4a2a, [s * 1.8, 0, 0.5]));
      const cup = mesh(new THREE.SphereGeometry(0.55, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), 0xd63030, null, [s * 1.8, 0, 1.2]); cup.rotation.x = -Math.PI / 2; arm.add(cup);
    }
  } else if (id === 'yeti') { // THE ABOMINABLE SNOWMOUND: huge furry snow blob with icicle horns and frozen poop chunks
    p.body = new THREE.Group(); g.add(p.body);
    const fur = 0xeef6ff, ice = { emissive: 0x3a9aff };
    p.body.add(sph(2.5, fur, [0, 2.5, 0], [1.1, 1.05, 0.95])); p.body.add(sph(1.5, fur, [0, 4.6, 0.3], [1.1, 1, 1]));
    for (let k = 0; k < 22; k++) { const a = Math.random() * 6.28, y = 1 + Math.random() * 4; p.body.add(sph(0.5 + Math.random() * 0.4, 0xffffff, [Math.cos(a) * 2.2, y, Math.sin(a) * 1.9], [1, 0.8, 1])); }
    p.body.add(sph(1.0, 0x6a8aa8, [0, 4.4, 1.35], [1.1, 0.8, 0.5]));
    for (const s of [-1, 1]) { p.body.add(sph(0.22, 0x8af0ff, [s * 0.4, 4.75, 1.75], [1, 1, 0.6], ice)); const h = cone(0.3, 1.6, 0xbfeaff, [s * 1.0, 6.0, 0.2], ice); h.rotation.z = -s * 0.5; p.body.add(h); }
    p.body.add(box([0.9, 0.18, 0.2], 0x1a2a3a, [0, 4.05, 1.8]));
    for (let k = 0; k < 5; k++) p.body.add(cone(0.08, 0.35, 0xffffff, [-0.36 + k * 0.18, 3.85, 1.85]));
    for (let k = 0; k < 6; k++) { const a = k / 6 * 6.28; p.body.add(sph(0.35, 0x7a5a3a, [Math.cos(a) * 2.5, 2 + (k % 2), Math.sin(a) * 2.2], [1, 0.8, 1], { emissive: 0x000000 })); p.body.add(sph(0.37, 0xbfeaff, [Math.cos(a) * 2.5, 2.1 + (k % 2), Math.sin(a) * 2.2], [1, 0.5, 1], { transparent: true, opacity: 0.5 })); }
    for (const s of [-1, 1]) p.body.add(sph(0.9, fur, [s * 1.2, 0.5, 0.3], [1, 0.6, 1.3]));
    p.arm = new THREE.Group(); p.arm.position.set(2.6, 3.8, 0.3); p.body.add(p.arm);
    p.arm.add(cyl(0.6, 2.4, fur, [0.3, -1.1, 0])); p.arm.add(sph(0.95, 0xffffff, [0.4, -2.5, 0])); p.arm.add(sph(0.6, 0xdff4ff, [0.4, -2.7, 0.6], [1, 1, 1], { transparent: true, opacity: 0.7, emissive: 0x3a9aff }));
    p.arm2 = new THREE.Group(); p.arm2.position.set(-2.6, 3.8, 0.3); p.body.add(p.arm2);
    p.arm2.add(cyl(0.6, 2.4, fur, [-0.3, -1.1, 0])); p.arm2.add(sph(0.95, 0xffffff, [-0.4, -2.5, 0]));
  } else if (id === 'fungus') { // KING FUNGUS: towering toadstool with a crown, glowing gills and root arms
    p.body = new THREE.Group(); g.add(p.body);
    p.body.add(cyl(1.4, 4.2, 0xf0e0c8, [0, 2.1, 0])); p.body.add(cyl(1.7, 0.4, 0xf8ecd8, [0, 3.2, 0]));
    const cap = new THREE.Mesh(new THREE.SphereGeometry(3.4, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xc83a5a, roughness: 0.45, emissive: 0x4a0a1a })); cap.position.y = 4.2; cap.scale.y = 0.62; p.body.add(cap);
    const gill = new THREE.Mesh(new THREE.CircleGeometry(3.3, 28), new THREE.MeshStandardMaterial({ color: 0xffd0f0, emissive: 0xff6ad0, emissiveIntensity: 1.2, side: THREE.DoubleSide })); gill.rotation.x = Math.PI / 2; gill.position.y = 4.18; p.body.add(gill);
    for (let k = 0; k < 16; k++) { const a = k * 2.4, r = 0.6 + (k % 5) * 0.55; p.body.add(sph(0.3 + (k % 3) * 0.1, 0xfff4f8, [Math.cos(a) * r, 4.2 + Math.sqrt(Math.max(0, 11.5 - r * r)) * 0.62, Math.sin(a) * r], [1, 0.45, 1])); }
    for (let k = 0; k < 6; k++) { const a = k / 6 * 6.28; p.body.add(cone(0.22, 0.6, 0xffd23f, [Math.cos(a) * 0.9, 6.55, Math.sin(a) * 0.9], { emissive: 0x8a6a00 })); }
    p.body.add(cyl(1.0, 0.35, 0xffd23f, [0, 6.25, 0], { emissive: 0x6a4a00 }));
    for (const s of [-1, 1]) { p.body.add(sph(0.36, 0xffffff, [s * 0.5, 2.7, 1.3])); p.body.add(sph(0.2, 0x3a0a2a, [s * 0.5, 2.7, 1.6], [1, 1, 1], { emissive: 0xff3aaa })); }
    p.body.add(box([1.0, 0.22, 0.2], 0x3a1a1a, [0, 1.9, 1.4]));
    for (let k = 0; k < 6; k++) { const a = k / 6 * 6.28, rt = cone(0.4, 1.8, 0xd8c8a8, [Math.cos(a) * 1.4, 0.3, Math.sin(a) * 1.4]); rt.rotation.set(Math.sin(a) * 1.9, 0, -Math.cos(a) * 1.9); p.body.add(rt); }
    p.arm = new THREE.Group(); p.arm.position.set(1.5, 2.6, 0.3); p.body.add(p.arm);
    p.arm.add(cyl(0.35, 2.4, 0xe0d0b0, [0.6, -0.9, 0])); p.arm.add(sph(0.8, 0x8a3ad0, [0.8, -2.2, 0], [1, 0.7, 1], { emissive: 0x4a0a8a }));
    p.arm2 = new THREE.Group(); p.arm2.position.set(-1.5, 2.6, 0.3); p.body.add(p.arm2);
    p.arm2.add(cyl(0.35, 2.4, 0xe0d0b0, [-0.6, -0.9, 0])); p.arm2.add(sph(0.8, 0x8a3ad0, [-0.8, -2.2, 0], [1, 0.7, 1], { emissive: 0x4a0a8a }));
  } else if (id === 'titan') { // THE TOXIC TITAN: walking sludge barrel robot with smokestacks and crane-claw arms
    p.body = new THREE.Group(); g.add(p.body);
    const rusty = 0x7a5a3a, steel = 0x6a7068, glowO = { emissive: 0x5aff2a };
    p.body.add(cyl(2.0, 4.0, 0xd8b02a, [0, 3.2, 0])); for (const y of [1.5, 3.2, 4.9]) p.body.add(cyl(2.08, 0.25, rusty, [0, y, 0]));
    p.body.add(box([1.6, 1.6, 0.15], 0x1a1a1a, [0, 3.4, 2.0])); p.body.add(sph(0.5, 0xffd23f, [0, 3.4, 2.05], [1, 1, 0.3], { emissive: 0x8a6a00 }));
    p.body.add(cyl(1.9, 0.3, 0x5aff2a, [0, 5.3, 0], glowO));
    for (let k = 0; k < 6; k++) { const a = k / 6 * 6.28; p.body.add(sph(0.3, 0x7bff3a, [Math.cos(a) * 1.7, 5.45, Math.sin(a) * 1.7], [1, 1.6, 1], glowO)); }
    for (const s of [-1, 1]) { p.body.add(cyl(0.35, 2.2, steel, [s * 1.0, 6.4, -0.8])); p.body.add(cyl(0.45, 0.25, 0x2a2a2a, [s * 1.0, 7.5, -0.8])); }
    for (const s of [-1, 1]) { p.body.add(sph(0.35, 0x9dff4a, [s * 0.75, 4.4, 2.0], [1, 0.6, 0.4], glowO)); }
    for (const s of [-1, 1]) { p.body.add(box([0.9, 1.4, 1.2], steel, [s * 1.1, 0.7, 0])); p.body.add(box([1.2, 0.3, 1.8], 0x2a2a2a, [s * 1.1, 0.15, 0.2])); }
    p.arm = new THREE.Group(); p.arm.position.set(2.3, 4.2, 0.3); p.body.add(p.arm);
    p.arm.add(cyl(0.3, 2.4, steel, [0.4, -1.0, 0])); p.arm.add(box([0.9, 0.5, 0.9], rusty, [0.5, -2.3, 0])); for (const s of [-1, 1]) p.arm.add(box([0.15, 0.9, 0.3], 0x3a3a3a, [0.5 + s * 0.35, -2.9, 0]));
    p.arm2 = new THREE.Group(); p.arm2.position.set(-2.3, 4.2, 0.3); p.body.add(p.arm2);
    p.arm2.add(cyl(0.3, 2.4, steel, [-0.4, -1.0, 0])); p.arm2.add(box([0.9, 0.5, 0.9], rusty, [-0.5, -2.3, 0])); for (const s of [-1, 1]) p.arm2.add(box([0.15, 0.9, 0.3], 0x3a3a3a, [-0.5 + s * 0.35, -2.9, 0]));
  } else if (id === 'bog') { // THE BOG BEAST: mossy mud giant with glowing eyes and dripping reeds
    p.body = new THREE.Group(); g.add(p.body);
    const mud = 0x4a3a22, moss = 0x4a6a2a;
    p.body.add(sph(2.4, mud, [0, 2.6, 0], [1.1, 1.0, 0.9]));
    p.body.add(sph(1.8, moss, [0, 3.6, -0.3], [1.25, 0.6, 1.1]));
    p.body.add(sph(1.1, mud, [0, 4.8, 0.5], [1, 0.9, 1]));
    for (const s of [-1, 1]) { p.body.add(sph(0.3, 0xffee55, [s * 0.42, 5.0, 1.45], [1, 0.7, 0.6], { emissive: 0xffaa00 })); p.body.add(box([0.6, 0.15, 0.2], 0x2a1a0a, [s * 0.42, 5.3, 1.4])); }
    p.body.add(sph(0.6, 0x1a0a04, [0, 4.4, 1.35], [1.4, 0.5, 0.4]));
    for (let k = 0; k < 14; k++) { const a = Math.random() * 6.28, r = 1.8 + Math.random() * 0.8; const reed = cone(0.08, 1.4 + Math.random(), 0x6a8a3a, [Math.cos(a) * r * 0.6, 4.2 + Math.random(), Math.sin(a) * r * 0.5]); reed.rotation.set(Math.random() - 0.5, 0, Math.random() - 0.5); p.body.add(reed); }
    for (let k = 0; k < 10; k++) { const a = Math.random() * 6.28; const d = cone(0.2, 0.9, moss, [Math.cos(a) * 2.3, 1.6 + Math.random() * 1.5, Math.sin(a) * 2.0]); d.rotation.x = Math.PI; p.body.add(d); }
    for (const s of [-1, 1]) p.body.add(cyl(0.7, 1.4, mud, [s * 1.1, 0.6, 0]));
    p.arm = new THREE.Group(); p.arm.position.set(2.5, 3.6, 0.3); p.body.add(p.arm);
    p.arm.add(cyl(0.5, 2.2, moss, [0.3, -1.0, 0])); p.arm.add(sph(0.85, mud, [0.4, -2.3, 0]));
    p.arm2 = new THREE.Group(); p.arm2.position.set(-2.5, 3.6, 0.3); p.body.add(p.arm2);
    p.arm2.add(cyl(0.5, 2.2, moss, [-0.3, -1.0, 0])); p.arm2.add(sph(0.85, mud, [-0.4, -2.3, 0]));
  } else if (id === 'mosquito') { // THE MOSQUITO QUEEN: giant hovering mosquito with a crown and a long nose
    p.body = new THREE.Group(); g.add(p.body);
    const shell = 0x3a2a2a, red = 0x8a2a3a;
    p.body.add(sph(1.5, red, [0, 0, -1.8], [0.9, 0.8, 1.6], { emissive: 0x3a0a10 }));
    for (let k = 0; k < 4; k++) p.body.add(mesh(TOR, 0x2a1a1a, [1.25 - k * 0.12, 1.1 - k * 0.1, 0.4], [0, 0, -1.2 - k * 0.6]));
    p.body.add(sph(1.0, shell, [0, 0.2, 0.2], [1, 0.9, 1.1]));
    p.body.add(sph(0.75, shell, [0, 0.5, 1.4]));
    for (const s of [-1, 1]) p.body.add(sph(0.45, 0xff3a3a, [s * 0.45, 0.7, 1.75], [1, 1, 1], { emissive: 0xaa0000 }));
    const nose = cone(0.08, 2.6, 0x1a1010, [0, 0.2, 3.0]); nose.rotation.x = Math.PI / 2; p.body.add(nose);
    const crown = new THREE.Group(); crown.position.set(0, 1.25, 1.4); p.body.add(crown);
    crown.add(cyl(0.42, 0.25, 0xffd23f, [0, 0, 0], { emissive: 0x553300 }));
    for (let k = 0; k < 5; k++) crown.add(cone(0.09, 0.3, 0xffd23f, [Math.cos(k * 1.26) * 0.38, 0.25, Math.sin(k * 1.26) * 0.38], { emissive: 0x553300 }));
    p.wings = [];
    for (const s of [-1, 1]) { const w = new THREE.Group(); w.position.set(s * 0.6, 0.8, 0); p.body.add(w);
      w.add(mesh(SPH, new THREE.MeshToonMaterial({ color: 0xcfe8ff, transparent: true, opacity: 0.45, side: THREE.DoubleSide }), [2.4, 0.05, 0.8], [s * 2.2, 0, 0])); p.wings.push(w); }
    for (let k = 0; k < 6; k++) { const s = k % 2 ? 1 : -1, leg = cyl(0.05, 2.4, 0x1a1010, [s * 0.8, -1.2, 0.6 - (k >> 1) * 0.6]); leg.rotation.z = s * 0.6; p.body.add(leg); }
  } else if (id === 'king') { // THE SCAT LORD: a huge, lumpy, smelly blob
    p.body = new THREE.Group(); g.add(p.body);
    const brown = 0x6a4422, dark = 0x4a2e16;
    const lumps = [[0, 2.6, 0, 3.0, 0.8], [1.7, 1.5, 0.6, 1.6, 1], [-1.8, 1.4, 0.4, 1.7, 1], [0.9, 3.9, -0.3, 1.5, 1], [-1.0, 3.7, 0.2, 1.4, 1],
      [0, 0.9, 1.6, 1.4, 0.8], [1.4, 2.8, -1.5, 1.5, 1], [-1.3, 2.6, -1.6, 1.5, 1], [0.2, 4.6, -0.6, 1.0, 1]];
    lumps.forEach(([x, y, z, r, sy], k) => p.body.add(sph(r, k % 2 ? dark : brown, [x, y, z], [1, sy, 1])));
    p.body.add(sph(3.08, 0x9a6a3a, [0, 2.6, 0], [1.02, 0.82, 1.02], { transparent: true, opacity: 0.22 })); // slimy gloss
    eyes(p.body, 3.6, 2.6, 0.9, 0.55, true);
    p.mouth = sph(1.1, 0x1a0a04, [0, 2.0, 2.55], [1.4, 0.6, 0.5]); p.body.add(p.mouth);
    for (let k = 0; k < 6; k++) { const t = cone(0.14, 0.4, 0xe8dca8, [-0.9 + k * 0.36, 2.3, 2.95]); t.rotation.x = Math.PI; t.rotation.z = (Math.random() - 0.5) * 0.5; p.body.add(t); }
    for (let k = 0; k < 12; k++) { const a = Math.random() * Math.PI * 2, rr = 2.2 + Math.random() * 0.8;
      const d = cone(0.18 + Math.random() * 0.15, 0.8 + Math.random() * 0.8, k % 3 ? brown : 0x7dbf3a, [Math.cos(a) * rr, 0.9 + Math.random() * 1.8, Math.sin(a) * rr]); d.rotation.x = Math.PI; p.body.add(d); }
    const crown = new THREE.Group(); crown.position.set(0.5, 5.4, -0.3); crown.rotation.z = 0.35; p.body.add(crown);
    crown.add(cyl(0.6, 0.4, 0xffd23f, [0, 0, 0], { emissive: 0x553300 }));
    for (let k = 0; k < 5; k++) crown.add(cone(0.13, 0.4, 0xffd23f, [Math.cos(k * 1.26) * 0.55, 0.38, Math.sin(k * 1.26) * 0.55], { emissive: 0x553300 }));
    p.arm = new THREE.Group(); p.arm.position.set(2.6, 3.0, 0); p.body.add(p.arm);
    p.arm.add(sph(0.8, brown, [0.8, 0, 0], [1.4, 0.8, 0.8])); p.arm.add(sph(0.7, dark, [1.8, 0.2, 0]));
    p.stink = [];
    for (let k = 0; k < 6; k++) { const s = mesh(new THREE.TorusGeometry(0.5, 0.07, 6, 16, Math.PI), 0x9dff4a, null, [(Math.random() - 0.5) * 3, 5.5, (Math.random() - 0.5) * 2], { transparent: true, opacity: 0.6, emissive: 0x3a8a10 });
      s.userData.ph = Math.random(); p.body.add(s); p.stink.push(s); }
  }
  return { obj: g, parts: p };
}

/* ---------------- Player ---------------- */
export function makePlayerModel() {
  const g = new THREE.Group(), p = {};
  const suit = 0xffd23f, dark = 0x2a2218;
  p.body = new THREE.Group(); g.add(p.body);
  p.body.add(mesh(new THREE.CapsuleGeometry(0.42, 0.6, 6, 12), suit, null, [0, 1.15, 0]));
  p.body.add(sph(0.36, suit, [0, 1.95, 0]));
  p.body.add(sph(0.27, 0x3a6ab0, [0, 1.97, 0.15], [1.1, 0.8, 0.9], { emissive: 0x0a2050 }));
  p.body.add(cyl(0.2, 0.7, 0x5fb32a, [0, 1.25, -0.42]));
  p.body.add(box([0.9, 0.1, 0.5], dark, [0, 0.82, 0]));
  for (const s of [-1, 1]) {
    const leg = new THREE.Group(); leg.position.set(s * 0.2, 0.75, 0); g.add(leg); p['leg' + s] = leg;
    leg.add(cyl(0.15, 0.6, suit, [0, -0.3, 0])); leg.add(box([0.26, 0.18, 0.4], dark, [0, -0.62, 0.06]));
    const arm = new THREE.Group(); arm.position.set(s * 0.55, 1.45, 0); p.body.add(arm); p['arm' + s] = arm;
    arm.add(cyl(0.12, 0.6, suit, [0, -0.3, 0])); arm.add(sph(0.14, 0x2a2218, [0, -0.62, 0]));
  }
  p.holder = new THREE.Group(); p.holder.position.set(0, -0.62, 0.05); p.arm1.add(p.holder);
  return { obj: g, parts: p };
}
const metalCache = new Map();
function metal(c, rough = 0.4, met = 0.8, em = 0, emI = 1) {
  const k = [c, rough, met, em, emI].join();
  if (!metalCache.has(k)) metalCache.set(k, new THREE.MeshStandardMaterial({ color: c, roughness: rough, metalness: met, emissive: em, emissiveIntensity: emI }));
  return metalCache.get(k);
}
// part helpers that point along +z (the weapon's forward)
const zc = (r1, r2, len, m, z, x = 0, y = 0, seg = 16) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, len, seg), m); o.rotation.x = Math.PI / 2; o.position.set(x, y, z); return o; };
const bx = (w, h, d, m, x, y, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); return o; };
const ring = (r, t, m, z, x = 0, y = 0) => { const o = new THREE.Mesh(new THREE.TorusGeometry(r, t, 8, 20), m); o.position.set(x, y, z); return o; };

/* ================= WEAPONS (redesigned) =================
   Every weapon points along +z with the grip at the origin.
   userData.spin = parts that spin, userData.glow = materials that pulse, userData.tip = muzzle z */
let rustTex = null;
function rust() {
  if (rustTex) return rustTex;
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  x.fillStyle = '#7a7e84'; x.fillRect(0, 0, 128, 128);
  for (let k = 0; k < 60; k++) { const r = 4 + Math.random() * 16, cx = Math.random() * 128, cy = Math.random() * 128, g = x.createRadialGradient(cx, cy, 0, cx, cy, r);
    g.addColorStop(0, `rgba(${140 + Math.random() * 40 | 0},${60 + Math.random() * 30 | 0},20,.85)`); g.addColorStop(1, 'rgba(120,60,20,0)'); x.fillStyle = g; x.fillRect(cx - r, cy - r, r * 2, r * 2); }
  for (let k = 0; k < 900; k++) { x.fillStyle = `rgba(${Math.random() < 0.5 ? '0,0,0' : '255,255,255'},${Math.random() * 0.15})`; x.fillRect(Math.random() * 128, Math.random() * 128, 1, 1); }
  rustTex = new THREE.CanvasTexture(c); rustTex.colorSpace = THREE.SRGBColorSpace; rustTex.wrapS = rustTex.wrapT = THREE.RepeatWrapping; return rustTex;
}
let woodWT = null;
function woodW() {
  if (woodWT) return woodWT;
  const c = document.createElement('canvas'); c.width = 64; c.height = 256; const x = c.getContext('2d');
  x.fillStyle = '#6a3e1e'; x.fillRect(0, 0, 64, 256);
  for (let k = 0; k < 40; k++) { x.strokeStyle = `rgba(${Math.random() < 0.5 ? '30,15,5' : '150,90,45'},${0.2 + Math.random() * 0.4})`; x.lineWidth = 1 + Math.random() * 2; x.beginPath(); const sx = Math.random() * 64; x.moveTo(sx, 0); x.bezierCurveTo(sx + 8, 80, sx - 8, 170, sx + 4, 256); x.stroke(); }
  woodWT = new THREE.CanvasTexture(c); woodWT.colorSpace = THREE.SRGBColorSpace; return woodWT;
}
const glowM = (c, i = 2) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: i, roughness: 0.3 });
export function makeWeaponModel(id) {
  const g = new THREE.Group(), U = g.userData; U.spin = []; U.glow = []; U.tip = 1.3;
  const steel = metal(0x8a9098, 0.3, 0.9), dark = metal(0x2a2d32, 0.45, 0.8), brass = metal(0xc8a040, 0.25, 1), black = metal(0x141518, 0.6, 0.3);
  const grip = new THREE.MeshStandardMaterial({ color: 0x1e1a16, roughness: 0.9 });
  const add = (...o) => { o.forEach(m => { m.castShadow = true; g.add(m); }); };
  const wrap = (z0, n, r, m) => { for (let k = 0; k < n; k++) add(ring(r, 0.012, m, z0 + k * 0.035)); };
  if (id === 'pipe') { // Rusty Pipe: taped grip, rusty iron pipe, elbow joint with a spinning valve wheel
    const rm = new THREE.MeshStandardMaterial({ map: rust(), color: 0xffffff, roughness: 0.85, metalness: 0.6, bumpMap: rust(), bumpScale: 2 });
    add(zc(0.05, 0.05, 0.3, grip, 0.02)); wrap(-0.1, 8, 0.055, new THREE.MeshStandardMaterial({ color: 0x3a3a3a, roughness: 0.95 }));
    add(zc(0.055, 0.055, 1.0, rm, 0.65));
    add(zc(0.075, 0.075, 0.08, rm, 0.2), zc(0.075, 0.075, 0.08, rm, 1.12));
    for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; add(new THREE.Mesh(new THREE.SphereGeometry(0.014, 6, 4), steel).translateX(Math.cos(a) * 0.078).translateY(Math.sin(a) * 0.078).translateZ(1.12)); }
    const elbow = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.06, 10, 14, Math.PI / 2), rm); elbow.position.set(0, 0.12, 1.16); elbow.rotation.y = -Math.PI / 2; add(elbow);
    add(zc(0.065, 0.065, 0.08, rm, 1.28, 0, 0.12).rotateX(Math.PI / 2));
    const wheel = new THREE.Group(); wheel.position.set(0, 0.0, 0.7); wheel.rotation.x = 0; g.add(wheel);
    const wr = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.015, 8, 20), metal(0xc83a2a, 0.5, 0.5)); wr.rotation.x = Math.PI / 2; wr.position.y = 0.11; wheel.add(wr);
    for (let k = 0; k < 4; k++) { const sp = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.012, 0.012), metal(0xc83a2a, 0.5, 0.5)); sp.rotation.y = k * Math.PI / 4; sp.position.y = 0.11; wheel.add(sp); }
    wheel.add(new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.11), steel).translateY(0.055));
    U.spin.push([wheel, 'y', 1.2]);
    const drip = glowM(0x7bd13a, 0.6); add(new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), drip).translateY(0.2).translateZ(1.3)); U.glow.push([drip, 0.4, 1]);
    U.tip = 1.3;
  } else if (id === 'shotgun') { // Sewer Shotgun: double-barrel, carved wooden stock, brass bands, shells on the side
    const wood = new THREE.MeshStandardMaterial({ map: woodW(), roughness: 0.55, metalness: 0.05 });
    const stock = bx(0.1, 0.16, 0.45, wood, 0, -0.04, -0.3); stock.rotation.x = 0.15; add(stock);
    add(bx(0.105, 0.05, 0.2, black, 0, -0.06, -0.5));
    add(zc(0.045, 0.05, 0.2, grip, 0, 0, -0.06).rotateX(-0.9));
    add(bx(0.13, 0.13, 0.32, dark, 0, 0.02, 0.15));
    add(bx(0.135, 0.02, 0.3, brass, 0, 0.09, 0.15));
    for (const s of [-1, 1]) { add(zc(0.035, 0.035, 0.95, steel, 0.78, s * 0.036, 0.05)); add(zc(0.042, 0.042, 0.05, dark, 1.25, s * 0.036, 0.05)); }
    add(bx(0.02, 0.03, 0.85, dark, 0, 0.09, 0.75));
    for (const z of [0.45, 0.85]) add(zc(0.085, 0.085, 0.04, brass, z, 0, 0.05));
    const fore = bx(0.12, 0.08, 0.32, wood, 0, -0.03, 0.55); add(fore);
    for (let k = 0; k < 4; k++) { add(zc(0.022, 0.022, 0.09, metal(0xc83a2a, 0.5, 0.2), 0.12 + k * 0.06, 0.08, -0.02).rotateX(Math.PI / 2)); add(zc(0.023, 0.023, 0.02, brass, 0.12 + k * 0.06, 0.08, -0.07).rotateX(Math.PI / 2)); }
    add(bx(0.03, 0.06, 0.1, black, 0, -0.07, 0.05));
    const tg = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.01, 6, 12, Math.PI), dark); tg.rotation.y = Math.PI / 2; tg.position.set(0, -0.08, 0.05); add(tg);
    U.tip = 1.28;
  } else if (id === 'plunger') { // Plunger Launcher: pressure tank, gauge, pump, and a plunger loaded in the barrel
    add(zc(0.045, 0.05, 0.2, grip, 0, 0, -0.04).rotateX(-0.9));
    add(bx(0.12, 0.14, 0.45, metal(0x3a6a9a, 0.35, 0.6), 0, 0.03, 0.1));
    add(zc(0.075, 0.075, 0.5, metal(0xe8e8e0, 0.3, 0.4), 0.15, 0, 0.17));
    for (const z of [-0.08, 0.38]) add(zc(0.08, 0.08, 0.03, brass, z, 0, 0.17));
    const gauge = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.02, 16), brass); gauge.position.set(0.075, 0.17, 0.1); gauge.rotation.z = Math.PI / 2; add(gauge);
    const face = new THREE.Mesh(new THREE.CircleGeometry(0.04, 16), new THREE.MeshBasicMaterial({ color: 0xf8f4e8 })); face.position.set(0.087, 0.17, 0.1); face.rotation.y = Math.PI / 2; g.add(face);
    const needle = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.035, 0.004), new THREE.MeshBasicMaterial({ color: 0xd63030 })); needle.position.set(0.09, 0.17, 0.1); g.add(needle); U.spin.push([needle, 'x', 3, 'wobble']);
    add(zc(0.06, 0.06, 0.65, steel, 0.65, 0, 0.0)); add(zc(0.07, 0.07, 0.06, dark, 0.98, 0, 0));
    add(zc(0.05, 0.045, 0.2, metal(0x3a3a3a, 0.6, 0.3), 0.5, 0, -0.08));
    const stick = zc(0.022, 0.022, 0.5, new THREE.MeshStandardMaterial({ map: woodW(), roughness: 0.6 }), 1.05); add(stick);
    const cup = new THREE.Mesh(new THREE.SphereGeometry(0.11, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xc81e1e, roughness: 0.35, side: THREE.DoubleSide }));
    cup.rotation.x = -Math.PI / 2; cup.position.z = 1.42; cup.scale.set(1, 0.7, 1); add(cup);
    add(ring(0.105, 0.012, new THREE.MeshStandardMaterial({ color: 0x8a1010, roughness: 0.4 }), 1.42));
    U.tip = 1.4;
  } else if (id === 'toxic') { // Toxic Blaster: glowing slime tank, copper coils, vented barrel with a hazard stripe
    add(zc(0.045, 0.05, 0.2, grip, 0, 0, -0.04).rotateX(-0.9));
    add(bx(0.14, 0.14, 0.5, metal(0x2a3a2a, 0.4, 0.7), 0, 0.02, 0.15));
    const tankG = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.36, 16, 1, true), new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.25, roughness: 0.05, transmission: 0.5 }));
    tankG.rotation.x = Math.PI / 2; tankG.position.set(0, 0.16, 0.1); g.add(tankG);
    const slime = glowM(0x7bff3a, 1.8); const liq = zc(0.06, 0.06, 0.34, slime, 0.1, 0, 0.16); g.add(liq); U.glow.push([slime, 1.2, 2.6]);
    for (const z of [-0.08, 0.28]) add(zc(0.08, 0.08, 0.04, dark, z, 0, 0.16));
    const bub = new THREE.Group(); bub.position.set(0, 0.16, 0.1); g.add(bub);
    for (let k = 0; k < 5; k++) bub.add(new THREE.Mesh(new THREE.SphereGeometry(0.012, 6, 4), glowM(0xdfff9a, 2)).translateX((k % 2 - 0.5) * 0.06).translateZ(-0.14 + k * 0.07));
    U.spin.push([bub, 'z', 2.5]);
    const copper = metal(0xc87a3a, 0.3, 1);
    for (let k = 0; k < 7; k++) add(ring(0.065, 0.012, copper, 0.5 + k * 0.05));
    add(zc(0.045, 0.045, 0.55, dark, 0.65)); add(zc(0.075, 0.06, 0.12, dark, 0.98));
    const st = new THREE.MeshStandardMaterial({ map: (() => { const c = document.createElement('canvas'); c.width = 64; c.height = 16; const x = c.getContext('2d'); for (let k = 0; k < 8; k++) { x.fillStyle = k % 2 ? '#111' : '#ffd23f'; x.beginPath(); x.moveTo(k * 8, 0); x.lineTo(k * 8 + 8, 0); x.lineTo(k * 8, 16); x.lineTo(k * 8 - 8, 16); x.fill(); } return new THREE.CanvasTexture(c); })(), roughness: 0.6 });
    add(zc(0.078, 0.078, 0.04, st, 1.06));
    const ringG = glowM(0x9dff4a, 2.5); add(ring(0.05, 0.01, ringG, 1.065)); U.glow.push([ringG, 1.5, 3.5]);
    U.tip = 1.08;
  } else if (id === 'sword') { // Golden Toilet Sword: gold crossguard shaped like a toilet seat, glowing runes, gem pommel
    const gold = metal(0xffc83a, 0.18, 1), blade = new THREE.MeshStandardMaterial({ color: 0xe8f0ff, metalness: 1, roughness: 0.12, envMapIntensity: 1.5 });
    add(zc(0.045, 0.04, 0.26, new THREE.MeshStandardMaterial({ color: 0x5a1a2a, roughness: 0.8 }), 0.0)); wrap(-0.11, 7, 0.048, gold);
    const gem = glowM(0x3ad6ff, 1.6); add(new THREE.Mesh(new THREE.OctahedronGeometry(0.06), gem).translateZ(-0.16)); U.glow.push([gem, 1, 2.4]);
    const seat = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.035, 10, 24), gold); seat.scale.set(1.3, 1, 1); seat.position.z = 0.16; add(seat);
    add(bx(0.38, 0.05, 0.05, gold, 0, 0, 0.16));
    const bs = new THREE.Shape(); bs.moveTo(-0.055, 0); bs.lineTo(0.055, 0); bs.lineTo(0.05, 0.95); bs.lineTo(0, 1.12); bs.lineTo(-0.05, 0.95); bs.closePath();
    const bg = new THREE.ExtrudeGeometry(bs, { depth: 0.02, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.01, bevelSegments: 1 }); bg.translate(0, 0, -0.01); bg.rotateX(Math.PI / 2);
    const bm = new THREE.Mesh(bg, blade); bm.position.z = 0.19; add(bm);
    const rune = glowM(0xffd23f, 2); for (let k = 0; k < 4; k++) add(bx(0.018, 0.035, 0.07, rune, 0, 0, 0.35 + k * 0.17)); U.glow.push([rune, 0.8, 3]);
    add(bx(0.008, 0.026, 0.85, metal(0xb8c0d0, 0.2, 1), 0, 0.0, 0.62));
    U.tip = 1.3;
  } else if (id === 'destroyer') { // Scatling Destroyer: plasma cannon with a spinning energy core and three glowing prongs
    add(zc(0.045, 0.05, 0.2, grip, 0, 0, -0.04).rotateX(-0.9));
    add(bx(0.16, 0.18, 0.55, metal(0x2a1a3a, 0.35, 0.8), 0, 0.02, 0.15));
    add(bx(0.17, 0.03, 0.5, metal(0xc0c4d0, 0.2, 1), 0, 0.12, 0.15));
    for (const s of [-1, 1]) add(bx(0.03, 0.12, 0.3, metal(0x5a3a7a, 0.3, 0.9), s * 0.095, 0.02, 0.2));
    const core = new THREE.Group(); core.position.set(0, 0.03, 0.5); g.add(core);
    const plasma = glowM(0xff6aff, 2.4); core.add(new THREE.Mesh(new THREE.IcosahedronGeometry(0.07, 1), plasma)); U.glow.push([plasma, 1.6, 3.6]);
    for (let k = 0; k < 3; k++) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.008, 6, 24), glowM(0xc08aff, 2)); r.rotation.set(k * 1.05, k * 0.7, 0); core.add(r); }
    U.spin.push([core, 'z', 4], [core, 'x', 2.2]);
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.22, 16, 1, true), new THREE.MeshPhysicalMaterial({ color: 0xc8a0ff, transparent: true, opacity: 0.2, roughness: 0.05, side: THREE.DoubleSide })).rotateX(Math.PI / 2).translateY(0.5).translateZ(-0.03));
    add(zc(0.06, 0.08, 0.35, dark, 0.8, 0, 0.03));
    const prongM = glowM(0xff6aff, 1.4); U.glow.push([prongM, 0.8, 2.6]);
    for (let k = 0; k < 3; k++) { const a = k / 3 * Math.PI * 2 + Math.PI / 2, p = bx(0.03, 0.03, 0.32, dark, Math.cos(a) * 0.09, 0.03 + Math.sin(a) * 0.09, 1.08); p.rotation.set(-Math.sin(a) * 0.15, Math.cos(a) * 0.15, 0); add(p);
      add(new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 6), prongM).translateX(Math.cos(a) * 0.075).translateY(0.03 + Math.sin(a) * 0.075).translateZ(1.24)); }
    U.tip = 1.25;
  } else add(zc(0.05, 0.05, 1, steel, 0.5));
  return g;
}
/* spin + pulse the moving parts on a weapon (called every frame for the one in your hands) */
export function animateWeapon(w, t, heat = 0) {
  if (!w || !w.userData.spin) return;
  for (const [o, ax, sp, mode] of w.userData.spin) { if (mode === 'wobble') o.rotation.x = Math.sin(t * sp) * 0.6 + heat; else o.rotation[ax] += sp * (1 + heat * 4) * 0.016; }
  for (const [m, lo, hi] of w.userData.glow) m.emissiveIntensity = lo + (hi - lo) * (0.5 + 0.5 * Math.sin(t * 4)) + heat * 3;
}

/* ---------------- NPCs ---------------- */
function human(o) {
  const g = new THREE.Group();
  const CAP = new THREE.CapsuleGeometry(1, 1, 6, 14);
  const cap = (r, h, c, p) => mesh(CAP, c, [r, h / 2, r], p);
  // legs, knees and shoes
  for (const s of [-1, 1]) {
    g.add(cap(0.13, 0.5, o.pants, [s * 0.17, 0.62, 0]));
    g.add(cap(0.12, 0.42, o.pants, [s * 0.17, 0.3, 0.01]));
    g.add(sph(0.15, o.shoes || 0x2a2018, [s * 0.17, 0.08, 0.07], [0.9, 0.55, 1.45]));
  }
  // hips + belt, torso with shoulders and a collar
  g.add(sph(0.31, o.pants, [0, 0.95, 0], [1.08, 0.6, 0.85]));
  g.add(cyl(0.33, 0.09, o.belt || 0x3a2a1a, [0, 1.0, 0]));
  g.add(box([0.12, 0.08, 0.04], 0xc8a84a, [0, 1.0, 0.33], { emissive: 0x2a2000 }));
  g.add(mesh(new THREE.CapsuleGeometry(0.34, 0.42, 6, 14), o.shirt, [1.05, 1, 0.78], [0, 1.38, 0]));
  for (const s of [-1, 1]) g.add(sph(0.16, o.shirt, [s * 0.4, 1.66, 0]));
  g.add(cyl(0.17, 0.08, o.collar || o.shirt, [0, 1.79, 0]));
  // arms with elbows and hands
  for (const s of [-1, 1]) {
    const up = cap(0.1, 0.34, o.shirt, [s * 0.47, 1.47, 0]); up.rotation.z = s * 0.18; g.add(up);
    const lo = cap(0.085, 0.32, o.sleeve || o.skin, [s * 0.53, 1.12, 0.05]); lo.rotation.z = s * 0.08; lo.rotation.x = -0.15; g.add(lo);
    g.add(sph(0.1, o.skin, [s * 0.55, 0.9, 0.08], [0.85, 1.1, 0.75]));
  }
  // neck and head with ears, nose, mouth, brows and hair
  g.add(cyl(0.1, 0.16, o.skin, [0, 1.86, 0]));
  g.add(sph(0.3, o.skin, [0, 2.0, 0], [0.95, 1.08, 0.98]));
  g.add(sph(0.2, o.skin, [0, 1.88, 0.08], [1.05, 0.7, 0.9])); // jaw
  for (const s of [-1, 1]) g.add(sph(0.07, o.skin, [s * 0.29, 2.0, -0.01], [0.5, 1, 0.8]));
  g.add(sph(0.06, o.skin, [0, 1.97, 0.3], [0.9, 1, 1.3]));
  g.add(box([0.13, 0.025, 0.03], 0x6a2a2a, [0, 1.86, 0.27]));
  for (const s of [-1, 1]) g.add(sph(0.065, 0xffffff, [s * 0.11, 2.06, 0.25], [1, 1, 0.6]));
  for (const s of [-1, 1]) g.add(sph(0.038, o.iris || 0x3a6a8a, [s * 0.11, 2.06, 0.29]));
  for (const s of [-1, 1]) g.add(sph(0.019, 0x050505, [s * 0.11, 2.06, 0.315]));
  for (const s of [-1, 1]) g.add(sph(0.01, 0xffffff, [s * 0.1, 2.075, 0.33], [1, 1, 1], { emissive: 0xffffff }));
  for (const s of [-1, 1]) { const b = box([0.11, 0.025, 0.03], o.hair || 0x3a2a1a, [s * 0.11, 2.15, 0.27]); b.rotation.z = -s * 0.12; g.add(b); }
  if (o.hair !== null) g.add(mesh(new THREE.SphereGeometry(0.315, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), o.hair || 0x3a2a1a, [1, 1, 1], [0, 2.03, -0.02]));
  return g;
}
/* cloth + skin materials for townsfolk (much more realistic than flat cartoon shading) */
let fabricTex = null;
function fabric() {
  if (fabricTex) return fabricTex;
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  x.fillStyle = '#808080'; x.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 128; i += 2) { x.fillStyle = `rgba(255,255,255,${0.06 + Math.random() * 0.05})`; x.fillRect(i, 0, 1, 128); x.fillStyle = `rgba(0,0,0,${0.06 + Math.random() * 0.05})`; x.fillRect(0, i, 128, 1); }
  for (let k = 0; k < 400; k++) { x.fillStyle = `rgba(${Math.random() < 0.5 ? '0,0,0' : '255,255,255'},.08)`; x.fillRect(Math.random() * 128, Math.random() * 128, 2, 2); }
  fabricTex = new THREE.CanvasTexture(c); fabricTex.wrapS = fabricTex.wrapT = THREE.RepeatWrapping; fabricTex.repeat.set(3, 3); return fabricTex;
}
const realCache = new Map();
export function realify(g) {
  g.traverse(m => {
    if (!m.isMesh || !m.material || !m.material.isMeshToonMaterial) return;
    const s = m.material, c = s.color.getHex(), hsl = {}; s.color.getHSL(hsl);
    const eye = c === 0xffffff || c === 0x050505 || c === 0x111111;
    const skin = hsl.h > 0.03 && hsl.h < 0.12 && hsl.s > 0.3 && hsl.l > 0.55;
    const metal = c === 0xc8a84a || c === 0xffd23f || c === 0x999999;
    const key = [c, s.emissive.getHex(), s.transparent, s.opacity, s.side].join();
    if (!realCache.has(key)) realCache.set(key, new THREE.MeshStandardMaterial({
      color: c, emissive: s.emissive, emissiveIntensity: 1, transparent: s.transparent, opacity: s.opacity, side: s.side,
      roughness: eye ? 0.08 : skin ? 0.55 : metal ? 0.3 : 0.85, metalness: metal ? 0.85 : 0,
      bumpMap: eye || skin || metal ? null : fabric(), bumpScale: 1.5 }));
    m.material = realCache.get(key);
    m.castShadow = true;
  });
  return g;
}
export function makeNPCModel(id) { const g = realify(makeNPCBase(id)); mergeStatic(g); return g; }
function makeNPCBase(id) {
  let g;
  if (id === 'rat') {
    g = new THREE.Group();
    g.add(sph(0.6, 0x9a928a, [0, 0.7, 0], [1, 1.1, 1.3]));
    g.add(sph(0.38, 0x9a928a, [0, 1.35, 0.55]));
    g.add(sph(0.08, 0xff8fa8, [0, 1.3, 0.95]));
    eyes(g, 1.45, 0.82, 0.14, 0.08);
    for (const s of [-1, 1]) g.add(sph(0.2, 0xffb0c0, [s * 0.3, 1.7, 0.45], [1, 1, 0.3]));
    const tail = cyl(0.04, 1.4, 0xffb0c0, [0, 0.5, -1.2]); tail.rotation.x = 1.2; g.add(tail);
    const cane = cyl(0.04, 1.3, 0x6a4a2a, [0.6, 0.65, 0.3]); g.add(cane);
    g.add(box([0.9, 0.08, 0.3], 0xeeeeee, [0, 1.7, 0.75])); // reading glasses bar
  } else if (id === 'carl') {
    g = human({ skin: 0xf0c8a0, shirt: 0x9a5ad0, pants: 0x3a3a5a });
    for (let k = 0; k < 7; k++) { const c = cone(0.1, 0.45, 0xff7a2a, [Math.cos(k) * 0.22, 2.35, Math.sin(k) * 0.22]); c.rotation.z = Math.cos(k) * 0.8; c.rotation.x = Math.sin(k) * 0.8; g.add(c); }
    g.add(box([0.6, 0.12, 0.1], 0x2ad6ff, [0, 2.12, 0.3], { emissive: 0x0a4a5a }));
  } else if (id === 'plunger') {
    g = human({ skin: 0xf4d0b0, shirt: 0xf4f8fa, pants: 0x4a6a8a });
    g.add(cyl(0.05, 0.6, 0x8a5a2a, [0, 2.6, 0]));
    const cup = mesh(new THREE.SphereGeometry(0.3, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), 0xd63030, null, [0, 2.2, 0]); g.add(cup);
    g.add(box([0.55, 0.1, 0.05], 0x222222, [0, 2.08, 0.3]));
  } else if (id === 'mayor') { // top hat, sash and a big moustache
    g = human({ skin: 0xf0c8a0, shirt: 0x2a2a3a, pants: 0x2a2a3a });
    g.add(cyl(0.34, 0.08, 0x111111, [0, 2.28, 0])); g.add(cyl(0.24, 0.55, 0x111111, [0, 2.58, 0])); g.add(cyl(0.245, 0.1, 0xd63030, [0, 2.4, 0]));
    const sash = box([0.12, 0.9, 0.82], 0xffd23f, [0, 1.3, 0]); sash.rotation.z = 0.7; g.add(sash);
    for (const s of [-1, 1]) { const m = box([0.22, 0.07, 0.06], 0x6a4a2a, [s * 0.11, 1.9, 0.33]); m.rotation.z = s * 0.3; g.add(m); }
  } else if (id === 'mabel') { // pointy witch hat, cloak and a glowing orb
    g = human({ skin: 0xd8e8c0, shirt: 0x5a2a8a, pants: 0x3a1a5a });
    g.add(cyl(0.5, 0.05, 0x3a1a5a, [0, 2.25, 0])); g.add(cone(0.3, 0.9, 0x3a1a5a, [0, 2.7, 0])).children;
    for (let k = 0; k < 4; k++) g.add(sph(0.05, 0xffd23f, [Math.cos(k * 1.6) * 0.32, 2.4 + k * 0.1, Math.sin(k * 1.6) * 0.32], [1, 1, 1], { emissive: 0xaa8800 }));
    g.add(sph(0.2, 0xc08aff, [0.55, 1.2, 0.35], [1, 1, 1], { emissive: 0x8a3aff, transparent: true, opacity: 0.85 }));
    const cloak = mesh(new THREE.PlaneGeometry(1.0, 1.6), new THREE.MeshToonMaterial({ color: 0x3a1a5a, side: THREE.DoubleSide }), null, [0, 1.15, -0.4]); g.add(cloak);
  } else if (id === 'fran') { // puffy parka, woolly hat with a bobble, long scarf, snow goggles
    g = human({ skin: 0xf0c8a8, shirt: 0x3a8ad8, pants: 0x2a3a5a, hair: 0xe8d070, iris: 0x3a6a8a, sleeve: 0x3a8ad8, shoes: 0x5a3a22 });
    g.add(mesh(new THREE.CapsuleGeometry(0.42, 0.45, 6, 14), 0x4a9ae8, [1.05, 1, 0.85], [0, 1.38, 0]));
    g.add(cyl(0.22, 0.14, 0xd83a3a, [0, 1.82, 0])); g.add(box([0.12, 0.6, 0.05], 0xd83a3a, [0.12, 1.5, 0.36]));
    g.add(mesh(new THREE.SphereGeometry(0.33, 16, 10, 0, Math.PI * 2, 0, Math.PI / 1.9), 0xd83a3a, [1, 1, 1], [0, 2.06, 0])); g.add(sph(0.11, 0xffffff, [0, 2.4, 0]));
    g.add(cyl(0.32, 0.08, 0xffffff, [0, 2.07, 0]));
    for (const s of [-1, 1]) g.add(sph(0.08, 0x3ad6ff, [s * 0.11, 2.07, 0.27], [1, 0.8, 0.5], { emissive: 0x1a6a8a }));
  } else if (id === 'shroomy') { // tiny bent hermit with a giant spotted mushroom hat and a walking stick
    g = human({ skin: 0xd8b8a0, shirt: 0x6a4a8a, pants: 0x4a3a2a, hair: 0xe8e8e8, iris: 0x8a3aaa, sleeve: 0x6a4a8a });
    g.scale.set(0.85, 0.85, 0.85);
    const hat = new THREE.Mesh(new THREE.SphereGeometry(0.62, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), mat(0xc83a8a, { emissive: 0x4a0a2a })); hat.position.y = 2.15; hat.scale.y = 0.65; g.add(hat);
    for (let k = 0; k < 7; k++) { const a = k * 2.2, r = 0.15 + (k % 3) * 0.14; g.add(sph(0.06, 0xffffff, [Math.cos(a) * r, 2.15 + Math.sqrt(0.38 - r * r) * 0.65, Math.sin(a) * r], [1, 0.4, 1])); }
    g.add(sph(0.2, 0xe8e8e8, [0, 1.82, 0.22], [1.2, 1.4, 0.6]));
    const st = cyl(0.03, 1.8, 0x6a4a2a, [0.6, 0.9, 0.2]); st.rotation.z = -0.1; g.add(st); g.add(sph(0.12, 0x6aff9a, [0.62, 1.82, 0.2], [1, 1, 1], { emissive: 0x2aff6a }));
  } else if (id === 'rusty') { // junk dealer: welding mask pushed up, overalls, oil stains, a big wrench
    g = human({ skin: 0xc89070, shirt: 0x8a6a3a, pants: 0x4a5a6a, hair: 0x2a2018, iris: 0x5a3a1a, sleeve: 0xc89070 });
    g.add(box([0.6, 0.7, 0.08], 0x4a5a6a, [0, 1.3, 0.3])); for (const s of [-1, 1]) g.add(box([0.08, 0.6, 0.05], 0x4a5a6a, [s * 0.2, 1.75, 0.27]));
    g.add(sph(0.08, 0x1a1a1a, [0.15, 1.2, 0.35], [1.5, 1, 0.3])); g.add(sph(0.06, 0x1a1a1a, [-0.12, 1.0, 0.35], [1.2, 1, 0.3]));
    const mask = box([0.5, 0.35, 0.1], 0x3a3a3a, [0, 2.32, 0.12]); mask.rotation.x = -0.7; g.add(mask); g.add(box([0.32, 0.1, 0.03], 0x2aff6a, [0, 2.36, 0.18], { emissive: 0x0a6a2a }));
    const wr = new THREE.Group(); wr.position.set(0.6, 0.95, 0.15); wr.rotation.z = -0.25; g.add(wr); wr.add(cyl(0.04, 0.9, 0x8a9098, [0, 0.35, 0])); wr.add(box([0.25, 0.12, 0.08], 0x8a9098, [0, 0.82, 0]));
  } else if (id === 'bertha') { // blacksmith: leather apron, bandana, big hammer
    g = human({ skin: 0xd8a07a, shirt: 0x8a3a2a, pants: 0x3a2a22, hair: 0xc8502a, iris: 0x3a8a4a, sleeve: 0xd8a07a });
    g.add(box([0.62, 0.95, 0.06], 0x5a3a22, [0, 1.2, 0.3])); g.add(box([0.62, 0.05, 0.08], 0x3a2a1a, [0, 1.62, 0.31]));
    g.add(cyl(0.31, 0.12, 0xd63030, [0, 2.17, 0])); g.add(box([0.1, 0.25, 0.04], 0xd63030, [0.05, 2.0, -0.3]));
    const hm = new THREE.Group(); hm.position.set(0.6, 0.95, 0.15); hm.rotation.x = -0.3; g.add(hm);
    hm.add(cyl(0.035, 0.9, 0x6a4a2a, [0, 0.35, 0])); hm.add(box([0.32, 0.18, 0.18], 0x555a60, [0, 0.8, 0]));
  } else if (id === 'gus') { // bucket hat, waders and a fishing rod
    g = human({ skin: 0xe0b08a, shirt: 0x6a8a5a, pants: 0x3a5a3a });
    g.add(cyl(0.42, 0.05, 0x8a7a4a, [0, 2.22, 0])); g.add(cyl(0.3, 0.25, 0x8a7a4a, [0, 2.35, 0]));
    g.add(box([0.4, 0.15, 0.05], 0xdddddd, [0, 1.85, 0.32]));
    const rod = cyl(0.03, 2.8, 0x6a4a2a, [0.55, 1.9, 0.4]); rod.rotation.x = 0.6; g.add(rod);
  } else if (id === 'norman' || id === 'sheila') { // hiding NPCs, crouched and trembling
    g = human(id === 'norman' ? { skin: 0xe8c0a0, shirt: 0x4a8a5a, pants: 0x3a3a4a } : { skin: 0xf0c8b0, shirt: 0xe07aa8, pants: 0x5a4a8a });
    g.scale.set(1, 0.78, 1);
    if (id === 'norman') g.add(box([0.72, 0.1, 0.1], 0x222222, [0, 2.08, 0.3]));
    else for (let k = 0; k < 5; k++) g.add(sph(0.16, 0x8a4a2a, [Math.cos(k) * 0.25, 2.25, Math.sin(k) * 0.25 - 0.05]));
  } else if (id === 'steve') {
    g = human({ skin: 0xe8b890, shirt: 0x3a6ad0, pants: 0x3a6ad0 });
    g.add(sph(0.36, 0xffd23f, [0, 2.2, 0], [1, 0.55, 1])); g.add(cyl(0.45, 0.05, 0xffd23f, [0, 2.12, 0.05]));
    g.add(box([0.35, 0.08, 0.08], 0x5a3a1a, [0, 1.9, 0.32]));
  } else {
    g = human({ skin: 0xf0c8a0, shirt: 0x2a5ad6, pants: 0x2a5ad6 });
    const cape = mesh(new THREE.PlaneGeometry(1.0, 1.5), new THREE.MeshToonMaterial({ color: 0xd63030, side: THREE.DoubleSide }), null, [0, 1.15, -0.42]); cape.rotation.x = 0.12; g.add(cape);
    g.add(mesh(TOR, 0xffffff, [0.18, 0.18, 0.18], [0, 1.4, 0.4]));
    g.add(box([0.66, 0.12, 0.1], 0xd63030, [0, 2.1, 0.28]));
  }
  return g;
}

/* ---------------- Props / pickups / projectiles ---------------- */
export function makeProp(kind) {
  const g = new THREE.Group();
  if (kind === 'coin') { const c = cyl(0.28, 0.08, 0xffd23f, [0, 0, 0], { emissive: 0x664400 }); c.rotation.x = Math.PI / 2; g.add(c); }
  else if (kind === 'tp') { g.add(cyl(0.3, 0.45, 0xffffff)); g.add(cyl(0.1, 0.46, 0x9a7a5a)); }
  else if (kind === 'donut') { g.add(makeDonut([0xff7ab8, 0x7a4b2a, 0xfff4e0, 0x9a6aff, 0x7bd13a][Math.random() * 5 | 0])); g.scale.setScalar(1.4); }
  else if (kind === 'ammo') { g.add(box([0.6, 0.4, 0.45], 0x3a7a3a)); g.add(box([0.62, 0.12, 0.47], 0xffd23f)); }
  else if (kind === 'mat_scrap') { for (let k = 0; k < 3; k++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.06, 0.22), new THREE.MeshStandardMaterial({ color: 0x9aa0a8, metalness: 0.9, roughness: 0.35 })); b.rotation.set(Math.random(), Math.random() * 3, Math.random()); b.position.y = k * 0.05; g.add(b); } g.add(cyl(0.07, 0.25, 0x707680)); }
  else if (kind === 'mat_goo') { g.add(new THREE.Mesh(new THREE.SphereGeometry(0.25, 14, 10), new THREE.MeshStandardMaterial({ color: 0x7bff3a, emissive: 0x2a8a0a, roughness: 0.1, transparent: true, opacity: 0.8 }))); }
  else if (kind === 'mat_bone') { const b = cyl(0.05, 0.6, 0xe8dcc0); b.rotation.z = Math.PI / 2; g.add(b); for (const s of [-1, 1]) for (const t of [-1, 1]) g.add(sph(0.08, 0xe8dcc0, [s * 0.3, t * 0.05, 0])); }
  else if (kind === 'mat_moss') { for (let k = 0; k < 5; k++) g.add(sph(0.14, [0x4a8a2a, 0x6aaa3a, 0x3a6a2a][k % 3], [Math.cos(k) * 0.12, 0.05, Math.sin(k) * 0.12], [1, 0.6, 1])); }
  else if (kind === 'chest') {
    g.add(box([1.4, 0.8, 0.9], 0x8a5a2a, [0, 0.4, 0])); g.add(box([1.45, 0.1, 0.95], 0xffd23f, [0, 0.55, 0], { emissive: 0x443300 }));
    const lid = new THREE.Group(); lid.position.set(0, 0.8, -0.45); g.add(lid); lid.add(box([1.4, 0.3, 0.9], 0x9a6a3a, [0, 0.15, 0.45])); g.userData.lid = lid;
  } else if (kind === 'exit') {
    g.add(cyl(1.4, 0.1, 0x333333, [0, 0.02, 0]));
    const ring = mesh(TOR, 0x7bd13a, [1.4, 1.4, 1.4], [0, 0.1, 0], { emissive: 0x3a8a10 }); ring.rotation.x = Math.PI / 2; g.add(ring); g.userData.ring = ring;
    for (const s of [-1, 1]) g.add(cyl(0.06, 4.5, 0x999999, [s * 0.4, 2.2, 0]));
    for (let k = 0; k < 8; k++) { const r = cyl(0.04, 0.8, 0x999999, [0, 0.4 + k * 0.5, 0]); r.rotation.z = Math.PI / 2; g.add(r); }
  }
  return g;
}
export function makeProjectile(kind) {
  switch (kind) {
    case 'pellet': return sph(0.1, 0xffe07a, null, [1, 1, 1], { emissive: 0xaa8800 });
    case 'plunger': { const g = new THREE.Group(); const s = cyl(0.05, 0.7, 0x8a5a2a, [0, 0, -0.2]); s.rotation.x = Math.PI / 2; g.add(s);
      const c = mesh(new THREE.SphereGeometry(0.22, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), 0xd63030, null, [0, 0, 0.2]); c.rotation.x = Math.PI / 2; g.add(c); return g; }
    case 'toxic': return sph(0.16, 0x9dff4a, null, [1, 1, 1], { emissive: 0x4aaa10 });
    case 'destroyer': return sph(0.22, 0xff6aff, null, [1, 1, 1], { emissive: 0xaa00aa });
    case 'wave': { const m = mesh(new THREE.TorusGeometry(1.2, 0.12, 6, 16, Math.PI), 0xffd23f, null, null, { emissive: 0xaa7700 }); m.rotation.x = Math.PI / 2; const g = new THREE.Group(); g.add(m); m.rotation.z = Math.PI; return g; }
    case 'spit': return sph(0.25, 0x7bd13a, null, [1, 1, 1], { emissive: 0x2a6a10 });
    case 'sludge': return sph(0.6, 0x5fcf3a, null, [1, 1, 1], { emissive: 0x1a5a10 });
    case 'royal': return sph(0.35, 0xffd23f, null, [1, 1, 1], { emissive: 0x885500 });
    case 'missile': return makeProjectile('plunger');
    case 'scat': { const g = new THREE.Group(); g.add(sph(0.45, 0x5a3a1a)); g.add(sph(0.32, 0x6a4422, [0.3, 0.2, 0.1])); g.add(sph(0.26, 0x4a2e16, [-0.25, 0.15, -0.2])); g.add(sph(0.12, 0x7dbf3a, [0, 0.42, 0])); return g; }
    case 'bone': { const g = new THREE.Group(); const c = cyl(0.06, 0.7, 0xe8dcc0); c.rotation.z = Math.PI / 2; g.add(c);
      for (const s of [-1, 1]) for (const t of [-1, 1]) g.add(sph(0.08, 0xe8dcc0, [s * 0.36, t * 0.06, 0])); return g; }
    case 'water': return sph(0.3, 0x6ad6ff, null, [1, 1, 1], { emissive: 0x1a5a8a });
  }
}
export function makeRing(color) {
  const m = new THREE.Mesh(new THREE.RingGeometry(0.85, 1, 40), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.8, side: THREE.DoubleSide }));
  m.rotation.x = -Math.PI / 2; return m;
}
export function makeDisc(color) {
  const m = new THREE.Mesh(new THREE.CircleGeometry(1, 32), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.35, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; return m;
}
