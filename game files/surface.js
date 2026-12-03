import { THREE, G, SURFACE, SURFACE_MISSIONS, BOSSES, NPCS, ENEMIES, writeSave } from './data.js?v=19';
import { N, setN, CELL, canStand, roomAt, randomSpot, tileAt } from './world.js?v=19';
import { hurtPlayer } from './combat.js?v=19';
import { makeLabel, makeNPCModel } from './entities.js?v=19';
import { spawnEnemy, spawnBoss } from './ai.js?v=19';
import { sfx, music } from './audio.js?v=19';
import { toast, hint } from './ui.js?v=19';
import * as V from './vfx.js?v=19';

/* =========================================================
   THE SURFACE: Soggy Bottom Swamp + the town of Muddlebury
   ========================================================= */
const rand = (a, b) => a + Math.random() * (b - a);
const irand = (a, b) => Math.floor(rand(a, b + 1));
function tex(w, h, draw, rep) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; if (rep) t.repeat.set(rep, rep); t.anisotropy = 8; return t; }
function blots(x, w, h, n, rgb, a, r0, r1) { for (let i = 0; i < n; i++) { const cx = Math.random() * w, cy = Math.random() * h, r = r0 + Math.random() * (r1 - r0), g = x.createRadialGradient(cx, cy, 0, cx, cy, r); g.addColorStop(0, `rgba(${rgb},${Math.random() * a})`); g.addColorStop(1, `rgba(${rgb},0)`); x.fillStyle = g; x.fillRect(cx - r, cy - r, r * 2, r * 2); } }
const std = (c, r = 0.8, m = 0, e = 0, ei = 1) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, emissive: e, emissiveIntensity: ei });

const SN = 256, LO = 12, HI = 244;               // the surface map (much bigger than a sewer)
const YETI = { x: 188, y: 26, w: 28, h: 28 }, TITAN = { x: 36, y: 200, w: 28, h: 28 }, FUNGUS = { x: 200, y: 200, w: 28, h: 28 };
const CAMPS = { fran: [172, 122], shroomy: [170, 170], rusty: [104, 174] };
export function biomeOf(i, j) { return i < 150 ? (j < 150 ? 'swamp' : 'waste') : (j < 150 ? 'tundra' : 'forest'); }
export const BIOMES = {
  swamp: { name: 'Soggy Bottom Swamp', fog: 0x9ab090, near: 30, far: 140, map: ['#7a8a48', '#3f7458', '#2e4a26'] },
  tundra: { name: 'Frostbite Tundra', fog: 0xd4e4f0, near: 24, far: 120, map: ['#dfe8f0', '#9ac8e8', '#4a6a6a'] },
  waste: { name: 'The Toxic Wasteland', fog: 0xa8a870, near: 18, far: 110, map: ['#8a7a52', '#6adf2a', '#4a4030'] },
  forest: { name: 'Glowcap Forest', fog: 0x4a3a6a, near: 16, far: 100, map: ['#4a3a5a', '#a05ad8', '#c83a8a'] },
};
const TOWN = { x: 62, y: 110, w: 44, h: 32 };
const BOGL = { x: 28, y: 26, w: 26, h: 26 }, NEST = { x: 114, y: 26, w: 26, h: 26 };
const PLAZA = [84, 124];

export function buildSurface() {
  setN(SN);
  const grid = new Uint8Array(N * N);
  const set = (i, j, v) => { if (i >= 0 && j >= 0 && i < N && j < N) grid[j * N + i] = v; };
  const get = (i, j) => (i < 0 || j < 0 || i >= N || j >= N) ? 0 : grid[j * N + i];
  for (let j = LO; j < HI; j++) for (let i = LO; i < HI; i++) set(i, j, 1);
  const inR = (i, j, r, m = 0) => i >= r.x - m && i < r.x + r.w + m && j >= r.y - m && j < r.y + r.h + m;
  // dry paths from the town to each lair
  const path = [];
  const line = (a, b) => { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1])); for (let k = 0; k <= n; k++) path.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); };
  line([84, 112], [84, 80]); line([84, 80], [41, 50]); line([84, 80], [127, 50]); line([84, 80], [84, 40]); line([106, 124], [150, 110]); line([150, 110], [202, 54]); line([82, 142], [70, 175]); line([70, 175], [50, 214]); line([104, 140], [150, 160]); line([150, 160], [214, 214]); line([150, 110], [172, 122]); line([150, 160], [170, 170]); line([82, 160], [104, 174]);
  const onPath = (i, j, w = 3) => path.some(([x, y]) => Math.abs(x - i) < w && Math.abs(y - j) < w);
  // swamp water pools
  for (let k = 0; k < 46; k++) {
    const cx = rand(LO + 4, HI - 4), cy = rand(LO + 4, 104), r = rand(2.5, 7);
    for (let j = Math.floor(cy - r); j <= cy + r; j++) for (let i = Math.floor(cx - r); i <= cx + r; i++) {
      const n = (i - cx) ** 2 + (j - cy) ** 2 + Math.sin(i * 0.9 + j * 1.3) * 3;
      if (n < r * r && biomeOf(i, j) === 'swamp' && get(i, j) === 1 && !inR(i, j, TOWN, 3) && !onPath(i, j) && !inR(i, j, BOGL, -4) && !inR(i, j, NEST, -4)) set(i, j, 2);
    }
  }
  // trees (solid)
  const trees = [];
  for (let k = 0; k < 1700; k++) {
    const i = irand(LO + 1, HI - 2), j = irand(LO + 1, HI - 2);
    if (biomeOf(i, j) !== 'swamp' || get(i, j) !== 1 || inR(i, j, TOWN, 2) || onPath(i, j, 3.2) || inR(i, j, BOGL, -2) || inR(i, j, NEST, -2)) continue;
    set(i, j, 5); trees.push([i, j, Math.random() < 0.25]);
  }
  const bio = carveBiomes(grid, set, get, onPath, inR); // tundra, wasteland and mushroom forest
  // town houses (solid blocks)
  const houses = [];
  for (const [hx, hy, w, d, rot] of [[64, 112, 5, 5, 0], [72, 112, 5, 4, 0], [96, 112, 5, 5, 0], [101, 118, 4, 5, Math.PI / 2], [64, 131, 5, 5, Math.PI], [99, 131, 5, 5, Math.PI], [64, 121, 4, 5, -Math.PI / 2]]) {
    for (let j = hy; j < hy + d; j++) for (let i = hx; i < hx + w; i++) set(i, j, 5);
    houses.push({ hx, hy, w, d, rot });
  }
  set(76, 132, 5); set(77, 132, 5); // the well

  const rooms = [
    mkRoom(BOGL, 'arena', 'bog'), mkRoom(NEST, 'arena', 'mosquito'), mkRoom(YETI, 'arena', 'yeti'), mkRoom(TITAN, 'arena', 'titan'), mkRoom(FUNGUS, 'arena', 'fungus'), mkRoom(TOWN, 'town'),
    mkRoom({ x: LO + 1, y: LO + 1, w: HI - LO - 2, h: HI - LO - 2 }, 'swamp'),
  ];
  const group = new THREE.Group();

  /* ----- ground, water, sky ----- */
  const groundTex = tex(256, 256, (x, w, h) => { x.fillStyle = '#5a6a36'; x.fillRect(0, 0, w, h); blots(x, w, h, 40, '90,70,30', 0.6, 10, 40); blots(x, w, h, 40, '110,140,60', 0.5, 8, 30);
    for (let i = 0; i < 1600; i++) { x.fillStyle = `rgba(${Math.random() < 0.5 ? '40,60,20' : '150,170,80'},${Math.random() * 0.5})`; x.fillRect(Math.random() * w, Math.random() * h, 1, 3 + Math.random() * 4); } }, 90);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(N * CELL, N * CELL), new THREE.MeshStandardMaterial({ map: groundTex, roughness: 0.95 }));
  ground.rotation.x = -Math.PI / 2; ground.position.set(N * CELL / 2, 0, N * CELL / 2); group.add(ground);
  const townTex = tex(128, 128, (x, w, h) => { x.fillStyle = '#8a7a5a'; x.fillRect(0, 0, w, h); for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) { x.fillStyle = `rgb(${130 + Math.random() * 40 | 0},${115 + Math.random() * 30 | 0},${85 + Math.random() * 25 | 0})`; x.fillRect(c * 32 + 2, r * 32 + 2, 28, 28); } blots(x, w, h, 10, '60,50,30', 0.4, 8, 30); });
  townTex.repeat.set(TOWN.w / 2, TOWN.h / 2);
  const plaza = new THREE.Mesh(new THREE.PlaneGeometry(TOWN.w * CELL, TOWN.h * CELL), new THREE.MeshStandardMaterial({ map: townTex, roughness: 0.85 }));
  plaza.rotation.x = -Math.PI / 2; plaza.position.set((TOWN.x + TOWN.w / 2) * CELL, 0.02, (TOWN.y + TOWN.h / 2) * CELL); group.add(plaza);
  const pathMat = new THREE.MeshStandardMaterial({ color: 0x7a6a48, roughness: 0.95, transparent: true, opacity: 0.85, depthWrite: false });
  for (let k = 0; k < path.length; k += 2) { const [i, j] = path[k]; const m = new THREE.Mesh(new THREE.CircleGeometry(3.4, 12), pathMat); m.rotation.x = -Math.PI / 2; m.position.set(i * CELL, 0.015, j * CELL); group.add(m); }

  const waterTex = tex(256, 256, (x, w, h) => { x.fillStyle = '#3a5a2a'; x.fillRect(0, 0, w, h); blots(x, w, h, 30, '90,120,50', 0.6, 10, 40); blots(x, w, h, 20, '20,40,15', 0.6, 10, 40); });
  const waterNorm = rippleNormals();
  const waterMat = new THREE.MeshPhysicalMaterial({ color: 0x4a6a3a, map: waterTex, roughness: 0.06, metalness: 0.05, transparent: true, opacity: 0.86, emissive: 0x000000,
    normalMap: waterNorm, normalScale: new THREE.Vector2(0.55, 0.55), clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 1.4 });
  let nw = 0; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) if (grid[j * N + i] === 2) nw++;
  const water = new THREE.InstancedMesh(new THREE.PlaneGeometry(CELL, CELL).rotateX(-Math.PI / 2), waterMat, Math.max(1, nw));
  water.receiveShadow = true;
  const pads = new THREE.InstancedMesh(new THREE.CircleGeometry(0.45, 14, 0.3, 5.6).rotateX(-Math.PI / 2), std(0x4a8a2a, 0.45), Math.max(1, nw));
  const lilies = new THREE.InstancedMesh(new THREE.ConeGeometry(0.12, 0.16, 6).translate(0, 0.08, 0), std(0xffc0e0, 0.4, 0, 0x5a2a3a, 0.4), Math.max(1, nw));
  const reeds = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.025, 0.04, 1.8, 4).translate(0, 0.9, 0), std(0x6a7a3a, 0.9), Math.max(1, nw * 4));
  const tails = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.07, 0.28, 3, 6), std(0x5a3a1e, 0.95), Math.max(1, nw * 4));
  const mud = new THREE.InstancedMesh(new THREE.CircleGeometry(1.6, 14).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x3a3420, roughness: 1, transparent: true, opacity: 0.55, depthWrite: false }), Math.max(1, nw));
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), pos = new THREE.Vector3(), eu = new THREE.Euler();
  let wi = 0, pi = 0, ri = 0, li = 0, ui = 0, ti = 0;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    if (grid[j * N + i] !== 2 || biomeOf(i, j) !== 'swamp') continue;
    m4.makeTranslation(i * CELL + 1, 0.04, j * CELL + 1); water.setMatrixAt(wi++, m4);
    if (Math.random() < 0.25) { pos.set(i * CELL + rand(0.3, 1.7), 0.06, j * CELL + rand(0.3, 1.7)); q.setFromEuler(eu.set(0, Math.random() * 6, 0)); sc.setScalar(rand(0.7, 1.4)); m4.compose(pos, q, sc); pads.setMatrixAt(pi++, m4);
      if (Math.random() < 0.3) { pos.y = 0.07; sc.setScalar(1); m4.compose(pos, q, sc); lilies.setMatrixAt(li++, m4); } }
    const edge = get(i + 1, j) === 1 || get(i - 1, j) === 1 || get(i, j + 1) === 1 || get(i, j - 1) === 1;
    if (edge) {
      m4.makeTranslation(i * CELL + 1, 0.012, j * CELL + 1); mud.setMatrixAt(ui++, m4);
      for (let r = 0; r < 4; r++) { const hh = rand(0.6, 1.5); pos.set(i * CELL + rand(0, 2), 0, j * CELL + rand(0, 2)); q.setFromEuler(eu.set(rand(-0.25, 0.25), 0, rand(-0.25, 0.25))); sc.set(1, hh, 1); m4.compose(pos, q, sc); reeds.setMatrixAt(ri++, m4);
        if (Math.random() < 0.5) { const top = new THREE.Vector3(0, 1.8 * hh - 0.1, 0).applyQuaternion(q).add(pos); m4.compose(top, q, sc.set(1, 1, 1)); tails.setMatrixAt(ti++, m4); } }
    }
  }
  water.count = wi; pads.count = pi; reeds.count = ri; lilies.count = li; mud.count = ui; tails.count = ti; group.add(mud, water, pads, lilies, reeds, tails);

  // twisted swamp trees: bark, roots, clustered leafy canopies with colour variety, and hanging moss
  const bark = tex(128, 256, (x, w, h) => { x.fillStyle = '#4a3a26'; x.fillRect(0, 0, w, h); for (let k = 0; k < 70; k++) { x.strokeStyle = `rgba(${Math.random() < 0.5 ? '20,14,8' : '110,90,60'},${rand(0.2, 0.5)})`; x.lineWidth = rand(1, 4); x.beginPath(); const sx = Math.random() * w; x.moveTo(sx, 0); x.bezierCurveTo(sx + rand(-10, 10), h / 3, sx + rand(-10, 10), h * 2 / 3, sx + rand(-8, 8), h); x.stroke(); } blots(x, w, h, 12, '70,90,40', 0.4, 6, 20); });
  const leafTex = tex(128, 128, (x, w, h) => { x.fillStyle = '#5a7a3a'; x.fillRect(0, 0, w, h); for (let k = 0; k < 500; k++) { x.fillStyle = `rgba(${Math.random() < 0.5 ? '30,50,20' : '140,170,80'},${rand(0.25, 0.6)})`; x.beginPath(); x.ellipse(Math.random() * w, Math.random() * h, rand(2, 5), rand(1, 3), Math.random() * 3, 0, 7); x.fill(); } });
  const trunkMat = new THREE.MeshStandardMaterial({ map: bark, roughness: 0.95, bumpMap: bark, bumpScale: 3 });
  const leafMat = new THREE.MeshStandardMaterial({ map: leafTex, roughness: 0.85, bumpMap: leafTex, bumpScale: 2, flatShading: true });
  const trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.28, 0.5, 1, 9), trunkMat, trees.length);
  const roots = new THREE.InstancedMesh(new THREE.ConeGeometry(0.22, 1.4, 5).rotateZ(Math.PI / 2 + 0.6).translate(0.5, 0.25, 0), trunkMat, trees.length * 4);
  const branch = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.06, 0.14, 2.4, 6).translate(0, 1.2, 0), trunkMat, trees.length * 3);
  const canopy = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), leafMat, trees.length * 4);
  const moss = new THREE.InstancedMesh(new THREE.ConeGeometry(0.35, 1, 5).rotateX(Math.PI), std(0x7a8a5a, 0.95), trees.length * 6);
  const leafCol = new THREE.Color();
  trunk.castShadow = canopy.castShadow = branch.castShadow = true;
  let ci = 0, mi = 0, rti = 0, bi = 0;
  trees.forEach(([i, j, dead], k) => {
    const x = i * CELL + 1 + rand(-0.4, 0.4), z = j * CELL + 1 + rand(-0.4, 0.4), h = rand(5, 9), lean = rand(-0.12, 0.12), lean2 = rand(-0.12, 0.12);
    pos.set(x, h / 2, z); q.setFromEuler(eu.set(lean, Math.random() * 6, lean2)); sc.set(1, h, 1); m4.compose(pos, q, sc); trunk.setMatrixAt(k, m4);
    for (let r = 0; r < 4; r++) { pos.set(x, 0, z); q.setFromEuler(eu.set(0, r * 1.57 + rand(-0.4, 0.4), 0)); sc.setScalar(rand(0.8, 1.3)); m4.compose(pos, q, sc); roots.setMatrixAt(rti++, m4); }
    const nb = dead ? 3 : 2;
    for (let b = 0; b < nb; b++) { pos.set(x, h * rand(0.55, 0.85), z); q.setFromEuler(eu.set(rand(0.6, 1.1) * (Math.random() < 0.5 ? 1 : -1), Math.random() * 6, rand(-0.4, 0.4))); sc.setScalar(rand(0.7, 1.2)); m4.compose(pos, q, sc); branch.setMatrixAt(bi++, m4); }
    if (!dead) {
      const s = rand(2.0, 3.2), hue = rand(0.2, 0.3);
      for (let c = 0; c < 4; c++) { const a = c * 1.9 + rand(0, 1); pos.set(x + (c ? Math.cos(a) * s * 0.6 : 0), h + 0.4 + (c ? rand(-0.6, 0.3) : 0.4), z + (c ? Math.sin(a) * s * 0.6 : 0)); q.setFromEuler(eu.set(Math.random(), Math.random() * 6, Math.random())); const cs = s * (c ? rand(0.55, 0.8) : 1); sc.set(cs, cs * 0.7, cs); m4.compose(pos, q, sc); canopy.setMatrixAt(ci, m4);
        canopy.setColorAt(ci++, leafCol.setHSL(hue + rand(-0.03, 0.03), rand(0.3, 0.5), rand(0.42, 0.62))); }
      for (let m = 0; m < 6; m++) { const a = Math.random() * 6.28, rr = s * rand(0.4, 0.95); pos.set(x + Math.cos(a) * rr, h - rand(0.2, 0.8), z + Math.sin(a) * rr); q.setFromEuler(eu.set(0, Math.random() * 3, 0)); sc.set(rand(0.3, 0.6), rand(1.2, 3.0), rand(0.3, 0.6)); m4.compose(pos, q, sc); moss.setMatrixAt(mi++, m4); }
    }
  });
  canopy.count = ci; moss.count = mi; roots.count = rti; branch.count = bi; if (canopy.instanceColor) canopy.instanceColor.needsUpdate = true;
  group.add(trunk, roots, branch, canopy, moss);
  addGroundDetail(group, grid, get, path, onPath, inR);
  // a dense, layered pine forest around the edge of the map
  const edgeN = (HI - LO) * 4;
  const pineMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, flatShading: true });
  const pineA = new THREE.InstancedMesh(new THREE.ConeGeometry(2.8, 7, 8).translate(0, 3.5, 0), pineMat, edgeN * 3);
  const pineB = new THREE.InstancedMesh(new THREE.ConeGeometry(2.1, 5.5, 8).translate(0, 7.5, 0), pineMat, edgeN * 3);
  const pineC = new THREE.InstancedMesh(new THREE.ConeGeometry(1.3, 4, 8).translate(0, 11, 0), pineMat, edgeN * 3);
  const pineT = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.25, 0.35, 3).translate(0, 1.5, 0), trunkMat, edgeN * 3);
  pineA.castShadow = pineB.castShadow = true;
  let ei = 0;
  for (let t = 0; t < edgeN; t++) for (let row = 0; row < 3; row++) {
    const side = t % 4, k = Math.floor(t / 4), o = (LO - 1 - row * 2.4) * CELL, f = (HI + row * 2.4) * CELL;
    const a = (LO + k) * CELL + rand(-1, 1);
    const [x, z] = side === 0 ? [a, o] : side === 1 ? [a, f] : side === 2 ? [o, a] : [f, a];
    pos.set(x + rand(-1, 1), 0, z + rand(-1, 1)); q.setFromEuler(eu.set(0, Math.random() * 6, 0)); const s = rand(0.8, 1.35); sc.set(s, rand(0.85, 1.35), s); m4.compose(pos, q, sc);
    for (const p of [pineA, pineB, pineC, pineT]) p.setMatrixAt(ei, m4);
    leafCol.setHSL(rand(0.28, 0.36), rand(0.25, 0.45), rand(0.16, 0.26)); pineA.setColorAt(ei, leafCol); pineB.setColorAt(ei, leafCol); pineC.setColorAt(ei, leafCol); ei++;
  }
  for (const p of [pineA, pineB, pineC, pineT]) { p.count = ei; if (p.instanceColor) p.instanceColor.needsUpdate = true; group.add(p); }
  // misty mountains far away
  const mtMat = new THREE.MeshBasicMaterial({ color: 0x8aa0a0, fog: false });
  const mtMat2 = new THREE.MeshBasicMaterial({ color: 0x6a8484, fog: false });
  for (let k = 0; k < 26; k++) { const a = k / 26 * Math.PI * 2 + rand(-0.1, 0.1), r = rand(300, 340), hgt = rand(50, 110);
    const m = new THREE.Mesh(new THREE.ConeGeometry(rand(50, 90), hgt, 7), k % 2 ? mtMat : mtMat2); m.position.set(N + Math.cos(a) * r, hgt / 2 - 8, N + Math.sin(a) * r); m.rotation.y = Math.random() * 3; group.add(m);
    const snow = new THREE.Mesh(new THREE.ConeGeometry(rand(10, 16), hgt * 0.18, 7), new THREE.MeshBasicMaterial({ color: 0xe8f0f0, fog: false })); snow.position.set(m.position.x, hgt - 8 - hgt * 0.09, m.position.z); group.add(snow); }

  // the sky: gradient dome, glowing sun, drifting clouds
  const skyTex = tex(16, 256, (x, w, h) => { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#3a6a9a'); g.addColorStop(0.3, '#6a9ac0'); g.addColorStop(0.47, '#b8d4d0'); g.addColorStop(0.52, '#d8e0c0'); g.addColorStop(1, '#8aa080'); x.fillStyle = g; x.fillRect(0, 0, w, h); });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 20), new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false, depthWrite: false }));
  sky.position.set(N * CELL / 2, 0, N * CELL / 2); sky.renderOrder = -10; group.add(sky);
  const sunPos = new THREE.Vector3(N * CELL / 2 + 180, 160, N * CELL / 2 - 240);
  const sun = new THREE.Mesh(new THREE.SphereGeometry(12, 16, 12), new THREE.MeshBasicMaterial({ color: 0xfff6d8, fog: false })); sun.position.copy(sunPos); group.add(sun);
  const glowTex = tex(128, 128, (x, w, h) => { const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,245,210,1)'); g.addColorStop(0.25, 'rgba(255,230,170,.5)'); g.addColorStop(1, 'rgba(255,220,160,0)'); x.fillStyle = g; x.fillRect(0, 0, w, h); });
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); glow.position.copy(sunPos); glow.scale.setScalar(150); group.add(glow);
  const cloudTex = tex(256, 128, (x, w, h) => { for (let k = 0; k < 26; k++) { const cx = rand(50, 206), cy = rand(50, 90), r = rand(18, 42), g = x.createRadialGradient(cx, cy, 0, cx, cy, r); g.addColorStop(0, 'rgba(255,255,255,.9)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(cx - r, cy - r, r * 2, r * 2); } });
  const clouds = [];
  for (let k = 0; k < 16; k++) { const c = new THREE.Sprite(new THREE.SpriteMaterial({ map: cloudTex, transparent: true, opacity: rand(0.6, 0.95), depthWrite: false, fog: false }));
    c.position.set(N + rand(-260, 260), rand(110, 170), N + rand(-260, 260)); c.scale.set(rand(90, 160), rand(35, 55), 1); group.add(c); clouds.push(c); }
  group.add(new THREE.HemisphereLight(0xcfe0ff, 0x3a4a22, 1.1));
  const sunL = new THREE.DirectionalLight(0xfff0d0, 3.0); sunL.position.copy(sunPos); group.add(sunL); group.add(sunL.target);
  if (G.settings.quality !== 'low') {
    sunL.castShadow = true; sunL.shadow.mapSize.set(1024, 1024); const sc2 = sunL.shadow.camera; sc2.left = sc2.bottom = -45; sc2.right = sc2.top = 45; sc2.near = 10; sc2.far = 600;
    sunL.shadow.bias = -0.0006; sunL.shadow.normalBias = 0.04;
  }
  ground.receiveShadow = plaza.receiveShadow = true;
  // fireflies drifting over the water
  const ffN = 260, ffPos = new Float32Array(ffN * 3), ffSeed = [];
  for (let k = 0; k < ffN; k++) { const i = irand(LO, 148), j = irand(LO, 106); ffSeed.push([i * CELL, j * CELL, rand(0.4, 2.6), Math.random() * 6, rand(0.5, 1.5)]); }
  const ffGeo = new THREE.BufferGeometry(); ffGeo.setAttribute('position', new THREE.BufferAttribute(ffPos, 3));
  const dotTex = tex(32, 32, (x) => { const g = x.createRadialGradient(16, 16, 0, 16, 16, 16); g.addColorStop(0, 'rgba(255,255,200,1)'); g.addColorStop(0.3, 'rgba(220,255,120,.7)'); g.addColorStop(1, 'rgba(200,255,100,0)'); x.fillStyle = g; x.fillRect(0, 0, 32, 32); });
  const fireflies = new THREE.Points(ffGeo, new THREE.PointsMaterial({ map: dotTex, size: 0.5, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, color: 0xdfff8a }));
  fireflies.frustumCulled = false; group.add(fireflies);

  buildTown(group, houses);
  buildLairs(group);
  const bioFx = buildBiomes(group, grid, bio);

  const mistTex = tex(256, 256, (x, w, h) => blots(x, w, h, 40, '225,232,215', 0.4, 20, 70));
  const mist = new THREE.Mesh(new THREE.PlaneGeometry((HI - LO) * CELL, 90 * CELL), new THREE.MeshBasicMaterial({ map: mistTex, transparent: true, opacity: 0.35, depthWrite: false }));
  mist.rotation.x = -Math.PI / 2; mist.position.set(84 * CELL, 0.5, 64 * CELL); group.add(mist);

  G.scene.add(group);
  const fogCol = new THREE.Color(SURFACE.fog);
  G.scene.fog = new THREE.Fog(fogCol, 30, 140);
  G.scene.background = fogCol;
  // sky reflections + soft ambient light on every shiny surface (water, metal, armour)
  const pm = new THREE.PMREMGenerator(G.renderer), envScene = new THREE.Scene();
  envScene.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide })));
  const es = new THREE.Mesh(new THREE.SphereGeometry(4, 12, 8), new THREE.MeshBasicMaterial({ color: 0xfff0c0 })); es.position.set(22, 20, -30); envScene.add(es);
  const envRT = pm.fromScene(envScene, 0.02); pm.dispose();
  G.scene.environment = envRT.texture; G.scene.environmentIntensity = 0.55;
  G.camera.far = 900; G.camera.updateProjectionMatrix();

  const stairs = { type: 'stairsDown', x: PLAZA[0] * CELL, z: PLAZA[1] * CELL };
  const L = {
    idx: G.levelIdx, surface: true, def: SURFACE, grid, rooms, group, gateOpen: true, gateGroup: new THREE.Group(), gateCells: [], crackGroup: new THREE.Group(), crackCells: [],
    secretRoom: null, secretBroken: true, waterMat, bossRoom: rooms[0], start: rooms.find(r => r.type === 'town'), bossCleared: false, lamps: [], mistTex, drips: [], dripT: 0,
    inter: [stairs], anim: { washers: [], fridges: [], milk: [], flies: [], toilets: [], leaks: [], fridgeRoom: null },
    washerOpen: true, spawnT: 2, plaza: { x: PLAZA[0] * CELL, z: PLAZA[1] * CELL + 5 },
    biomeOf, biome: 'swamp', bio, bioFx, worldSize: SN * CELL, mapCol: (i, j, t) => { const m = BIOMES[biomeOf(i, j)].map; return t === 1 ? m[0] : t === 2 ? m[1] : t === 5 ? m[2] : null; },
    fx: { ffGeo, ffSeed, clouds, sunL, sunOff: sunPos.clone().sub(new THREE.Vector3(N, 0, N)).normalize().multiplyScalar(160), waterNorm, chimneys: chim }, envRT,
  };
  G.level = L;
  return L;
}
function mkRoom(r, type, boss) { return { ...r, type, boss, state: 'idle', cx: r.x + r.w / 2, cy: r.y + r.h / 2, wx: (r.x + r.w / 2) * CELL, wz: (r.y + r.h / 2) * CELL }; }
let chim = [];

/* a proper tiling normal map for rippling water (built from overlapping waves) */
function rippleNormals() {
  const S = 128, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d'), img = x.createImageData(S, S);
  const waves = []; for (let k = 0; k < 7; k++) waves.push([irand(1, 6) * (Math.random() < 0.5 ? 1 : -1), irand(1, 6), rand(0.4, 1), Math.random() * 6]);
  const hgt = (u, v) => { let s = 0; for (const [a, b, amp, ph] of waves) s += Math.sin((u * a + v * b) / S * Math.PI * 2 + ph) * amp; return s; };
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
    const dx = hgt(i + 1, j) - hgt(i - 1, j), dy = hgt(i, j + 1) - hgt(i, j - 1);
    const nx = -dx * 1.4, ny = -dy * 1.4, nz = 1, l = Math.hypot(nx, ny, nz), o = (j * S + i) * 4;
    img.data[o] = (nx / l * 0.5 + 0.5) * 255; img.data[o + 1] = (ny / l * 0.5 + 0.5) * 255; img.data[o + 2] = (nz / l * 0.5 + 0.5) * 255; img.data[o + 3] = 255;
  }
  x.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(0.35, 0.35); return t;
}

/* grass tufts, wild flowers, mossy rocks, fallen logs and glowing mushrooms */
function addGroundDetail(group, grid, get, path, onPath, inR) {
  const grassTex = tex(64, 64, (x, w, h) => { x.clearRect(0, 0, w, h); for (let k = 0; k < 22; k++) { const bx = rand(4, 60), lean = rand(-10, 10), hh = rand(30, 62); const g = x.createLinearGradient(0, h, 0, h - hh); g.addColorStop(0, '#2a4a1a'); g.addColorStop(1, Math.random() < 0.5 ? '#8ab04a' : '#a8c060');
    x.strokeStyle = g; x.lineWidth = rand(2, 3.5); x.beginPath(); x.moveTo(bx, h); x.quadraticCurveTo(bx + lean * 0.3, h - hh * 0.6, bx + lean, h - hh); x.stroke(); } });
  grassTex.wrapS = grassTex.wrapT = THREE.ClampToEdgeWrapping;
  const gm = new THREE.MeshStandardMaterial({ map: grassTex, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.9 });
  const gGeo = new THREE.PlaneGeometry(1.3, 0.9).translate(0, 0.45, 0);
  const NG = G.settings.quality === 'low' ? 2000 : G.settings.quality === 'medium' ? 4500 : 7000;
  const gA = new THREE.InstancedMesh(gGeo, gm, NG), gB = new THREE.InstancedMesh(gGeo, gm, NG);
  const fl = new THREE.InstancedMesh(new THREE.SphereGeometry(0.08, 6, 5), new THREE.MeshStandardMaterial({ roughness: 0.6 }), 1600);
  const stem = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.012, 0.012, 0.45).translate(0, 0.22, 0), std(0x4a7a2a), 1600);
  const rockMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, flatShading: true });
  const rocks = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), rockMat, 260);
  const rockMoss = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 5, 0, Math.PI * 2, 0, Math.PI * 0.35), std(0x5a8a3a, 0.95), 260);
  const shrooms = new THREE.InstancedMesh(new THREE.SphereGeometry(0.22, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), std(0xff6a3a, 0.5, 0, 0xff3a1a, 0.35), 360);
  const sstem = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.05, 0.07, 0.25).translate(0, 0.12, 0), std(0xf0e8d0), 360);
  const glowSh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.14, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x6affd8, emissive: 0x2affc0, emissiveIntensity: 1.5 }), 200);
  rocks.castShadow = true; rocks.receiveShadow = true;
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), pos = new THREE.Vector3(), eu = new THREE.Euler(), col = new THREE.Color();
  const ok = (i, j) => get(i, j) === 1 && !inR(i, j, TOWN, 0);
  let n = 0, f = 0, r = 0, s = 0, gs = 0;
  for (let k = 0; k < NG * 3 && n < NG; k++) {
    const i = irand(LO, HI - 1), j = irand(LO, HI - 1); if (!ok(i, j) || onPath(i, j, 2.2)) continue;
    pos.set(i * CELL + rand(0, 2), 0, j * CELL + rand(0, 2)); const a = Math.random() * 3; const hs = rand(0.6, 1.5); sc.set(hs, hs * rand(0.7, 1.3), hs);
    q.setFromEuler(eu.set(0, a, 0)); m4.compose(pos, q, sc); gA.setMatrixAt(n, m4); q.setFromEuler(eu.set(0, a + Math.PI / 2, 0)); m4.compose(pos, q, sc); gB.setMatrixAt(n, m4);
    const bm = biomeOf(i, j); if (bm === 'tundra') continue;
    gA.setColorAt(n, bm === 'waste' ? col.setHSL(rand(0.1, 0.14), rand(0.3, 0.45), rand(0.4, 0.55)) : bm === 'forest' ? col.setHSL(rand(0.72, 0.85), rand(0.35, 0.55), rand(0.45, 0.65)) : col.setHSL(rand(0.2, 0.28), rand(0.35, 0.55), rand(0.55, 0.8))); gB.setColorAt(n, col); n++;
  }
  for (let k = 0; k < 5000 && f < 1600; k++) {
    const i = irand(LO, HI - 1), j = irand(LO, HI - 1); if (!ok(i, j) || biomeOf(i, j) === 'tundra' || biomeOf(i, j) === 'waste') continue;
    const cx = i * CELL + rand(0, 2), cz = j * CELL + rand(0, 2), hue = [0.95, 0.13, 0.75, 0.6, 0][irand(0, 4)];
    for (let p = 0; p < 4 && f < 1600; p++) { const x = cx + rand(-0.6, 0.6), z = cz + rand(-0.6, 0.6), hh = rand(0.6, 1.2);
      pos.set(x, 0, z); q.identity(); sc.set(1, hh, 1); m4.compose(pos, q, sc); stem.setMatrixAt(f, m4);
      pos.set(x, 0.45 * hh, z); sc.setScalar(rand(0.8, 1.3)); m4.compose(pos, q, sc); fl.setMatrixAt(f, m4); fl.setColorAt(f, col.setHSL(hue, 0.85, hue === 0 ? 0.95 : 0.62)); f++; }
    k += 20;
  }
  for (let k = 0; k < 3000 && r < 260; k++) {
    const i = irand(LO, HI - 1), j = irand(LO, HI - 1); if (get(i, j) === 5 || inR(i, j, TOWN, 1) || onPath(i, j, 3)) continue;
    const sz = rand(0.3, 1.1); pos.set(i * CELL + rand(0, 2), sz * 0.3, j * CELL + rand(0, 2)); q.setFromEuler(eu.set(Math.random() * 3, Math.random() * 3, Math.random() * 3)); sc.set(sz * rand(1, 1.6), sz * rand(0.5, 0.9), sz * rand(1, 1.5)); m4.compose(pos, q, sc); rocks.setMatrixAt(r, m4);
    rocks.setColorAt(r, col.setHSL(rand(0.1, 0.2), rand(0.05, 0.15), rand(0.45, 0.65)));
    pos.y += sz * 0.25; q.identity(); sc.set(sz * 1.2, sz * 0.7, sz * 1.15); m4.compose(pos, q, sc); rockMoss.setMatrixAt(r, m4); r++;
  }
  for (let k = 0; k < 4000 && s < 360; k++) {
    const i = irand(LO, HI - 1), j = irand(LO, HI - 1); if (get(i, j) !== 5 && !(get(i + 1, j) === 5)) continue; // around tree trunks
    for (let p = 0; p < irand(2, 5) && s < 360; p++) { const hs = rand(0.6, 1.6); pos.set(i * CELL + 1 + rand(-1.4, 1.4), 0, j * CELL + 1 + rand(-1.4, 1.4)); q.identity(); sc.setScalar(hs); m4.compose(pos, q, sc); sstem.setMatrixAt(s, m4); pos.y = 0.24 * hs; m4.compose(pos, q, sc); shrooms.setMatrixAt(s, m4);
      if (gs < 200 && Math.random() < 0.4) { m4.compose(pos.set(pos.x + 0.4, 0.05, pos.z + 0.3), q, sc); glowSh.setMatrixAt(gs++, m4); } s++; }
  }
  gA.count = gB.count = n; fl.count = stem.count = f; rocks.count = rockMoss.count = r; shrooms.count = sstem.count = s; glowSh.count = gs;
  for (const m of [gA, gB, fl, rocks]) if (m.instanceColor) m.instanceColor.needsUpdate = true;
  group.add(gA, gB, fl, stem, rocks, rockMoss, shrooms, sstem, glowSh);
  // fallen mossy logs
  const logMat = new THREE.MeshStandardMaterial({ color: 0x5a4430, roughness: 0.95 });
  for (let k = 0, c = 0; k < 400 && c < 24; k++) {
    const i = irand(LO + 2, HI - 3), j = irand(LO + 2, 104); if (!ok(i, j) || onPath(i, j, 3.5) || biomeOf(i, j) !== 'swamp') continue;
    const lg = new THREE.Group(); lg.position.set(i * CELL + 1, 0.32, j * CELL + 1); lg.rotation.y = Math.random() * 3; group.add(lg);
    const L = rand(2.5, 4.5), log = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, L, 10), logMat); log.rotation.z = Math.PI / 2; log.castShadow = true; lg.add(log);
    for (const s2 of [-1, 1]) { const ring = new THREE.Mesh(new THREE.CircleGeometry(0.33, 10), std(0xb89a6a, 0.9)); ring.position.x = s2 * L / 2 + s2 * 0.005; ring.rotation.y = s2 * Math.PI / 2; lg.add(ring); }
    const mo = new THREE.Mesh(new THREE.SphereGeometry(0.36, 10, 5, 0, Math.PI * 2, 0, Math.PI * 0.4), std(0x5a8a3a, 0.95)); mo.scale.set(L * 0.4, 0.8, 1); mo.position.y = 0.05; lg.add(mo);
    c++;
  }
}

/* ----- Muddlebury ----- */
function woodTex(col) { return tex(128, 128, (x, w, h) => { x.fillStyle = col; x.fillRect(0, 0, w, h); for (let k = 0; k < 8; k++) { x.fillStyle = `rgba(0,0,0,${0.1 + Math.random() * 0.15})`; x.fillRect(0, k * 16, w, 2); } blots(x, w, h, 10, '40,30,20', 0.4, 6, 24); }); }
function buildTown(group, houses) {
  const wallCols = ['#b8a080', '#c8b898', '#a89070', '#d0c0a0'], roofCols = [0x8a3a2a, 0x5a4a3a, 0x3a5a4a, 0x7a5a2a];
  const winMat = std(0xffd890, 0.4, 0, 0xffb040, 1.2), doorMat = std(0x5a3a22, 0.8);
  chim = [];
  const shingle = (col) => tex(128, 128, (x, w, h) => { x.fillStyle = col; x.fillRect(0, 0, w, h); for (let r = 0; r < 8; r++) for (let c = 0; c < 9; c++) { const ox = (r % 2) * 8; x.fillStyle = `rgba(0,0,0,${rand(0.05, 0.3)})`; x.beginPath(); x.ellipse(c * 16 + ox, r * 16 + 14, 8, 6, 0, 0, Math.PI); x.fill(); x.fillStyle = 'rgba(0,0,0,.35)'; x.fillRect(0, r * 16 + 15, w, 1.5); } blots(x, w, h, 6, '60,90,40', 0.3, 8, 20); });
  const roofHex = ['#8a3a2a', '#5a4a3a', '#3a5a4a', '#7a5a2a'];
  const stoneM = new THREE.MeshStandardMaterial({ map: tex(128, 64, (x, w, h) => { x.fillStyle = '#6a665e'; x.fillRect(0, 0, w, h); for (let r = 0; r < 4; r++) for (let c = 0; c < 6; c++) { x.fillStyle = `rgb(${110 + rand(-25, 25) | 0},${106 + rand(-25, 25) | 0},${98 + rand(-25, 25) | 0})`; x.fillRect(c * 22 + (r % 2) * 11 + 1, r * 16 + 1, 20, 14); } }), roughness: 0.95 });
  const beamM = std(0x3a2a1a, 0.85), frameM = std(0xeae0c8, 0.7), shutterCols = [0x3a6a4a, 0x2a4a7a, 0x8a3a2a, 0x5a3a6a];
  const prism = (hw, hh, len) => { const s = new THREE.Shape(); s.moveTo(-hw, 0); s.lineTo(hw, 0); s.lineTo(0, hh); s.closePath(); return new THREE.ExtrudeGeometry(s, { depth: len, bevelEnabled: false }).rotateY(Math.PI / 2).translate(-len / 2, 0, 0); };
  houses.forEach((h, k) => {
    const W = h.w * CELL, D = h.d * CELL, H = rand(4.2, 5.6), RH = rand(2.6, 3.4), cx = (h.hx + h.w / 2) * CELL, cz = (h.hy + h.d / 2) * CELL;
    const g = new THREE.Group(); g.position.set(cx, 0, cz); group.add(g);
    const wm = new THREE.MeshStandardMaterial({ map: woodTex(wallCols[k % 4]), roughness: 0.9 });
    const add = (m, x, y, z) => { m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
    add(new THREE.Mesh(new THREE.BoxGeometry(W - 0.1, 0.8, D - 0.1), stoneM), 0, 0.4, 0);
    add(new THREE.Mesh(new THREE.BoxGeometry(W - 0.4, H - 0.8, D - 0.4), wm), 0, 0.8 + (H - 0.8) / 2, 0);
    add(new THREE.Mesh(prism(D / 2 - 0.2, RH, W - 0.4), wm), 0, H, 0);
    const rm = new THREE.MeshStandardMaterial({ map: shingle(roofHex[k % 4]), roughness: 0.85, side: THREE.DoubleSide });
    const slope = Math.hypot(D / 2 + 0.5, RH), ang = Math.atan2(RH, D / 2 + 0.5);
    for (const s of [-1, 1]) { const p = add(new THREE.Mesh(new THREE.BoxGeometry(W + 0.8, 0.14, slope + 0.2), rm), 0, H + RH / 2 - 0.05, s * (D / 4 + 0.25)); p.rotation.x = s * ang; p.material.map.repeat.set(W / 3, slope / 3); }
    add(new THREE.Mesh(new THREE.BoxGeometry(W + 0.9, 0.22, 0.22), beamM), 0, H + RH + 0.02, 0);
    // timber frame
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(new THREE.Mesh(new THREE.BoxGeometry(0.24, H - 0.8, 0.24), beamM), sx * (W / 2 - 0.25), 0.8 + (H - 0.8) / 2, sz * (D / 2 - 0.25));
    for (const sz of [-1, 1]) add(new THREE.Mesh(new THREE.BoxGeometry(W - 0.3, 0.2, 0.22), beamM), 0, H - 0.1, sz * (D / 2 - 0.22));
    for (const sz of [-1, 1]) add(new THREE.Mesh(new THREE.BoxGeometry(W - 0.3, 0.16, 0.22), beamM), 0, 2.2, sz * (D / 2 - 0.22));
    // chimney that puffs smoke
    const chx = W * 0.28 * (k % 2 ? 1 : -1);
    add(new THREE.Mesh(new THREE.BoxGeometry(0.9, RH + 1.4, 0.9), stoneM), chx, H + (RH + 1.4) / 2 - 0.2, -D * 0.12);
    add(new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.2, 1.05), std(0x4a4640)), chx, H + RH + 1.25, -D * 0.12);
    chim.push([cx + chx, H + RH + 1.4, cz - D * 0.12]);
    // front: door with frame + step + lantern, shuttered windows with flower boxes
    const front = new THREE.Group(); front.rotation.y = h.rot; g.add(front);
    const fz = (h.rot === Math.PI / 2 || h.rot === -Math.PI / 2 ? W : D) / 2 - 0.15;
    const fa = (m, x, y, z) => { m.position.set(x, y, z); m.castShadow = true; front.add(m); return m; };
    fa(new THREE.Mesh(new THREE.BoxGeometry(1.3, 2.3, 0.12), doorMat), 0, 1.95, fz);
    fa(new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.18, 0.2), frameM), 0, 3.15, fz + 0.02);
    for (const s of [-1, 1]) fa(new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.4, 0.2), frameM), s * 0.73, 1.95, fz + 0.02);
    fa(new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), std(0xc8a84a, 0.3, 0.9)), 0.42, 1.9, fz + 0.1);
    fa(new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.25, 0.8), stoneM), 0, 0.12, fz + 0.45);
    const lant = fa(new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.32, 0.22), std(0xffe0a0, 0.4, 0, 0xffa040, 2)), 1.05, 2.9, fz + 0.2);
    if (k % 2 === 0) { const pl = new THREE.PointLight(0xffb060, 10, 7, 1.8); pl.position.copy(lant.position); front.add(pl); }
    for (const s of [-1, 1]) {
      const wx = s * Math.min(2.3, W / 2 - 1.1);
      fa(new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.0, 0.08), winMat), wx, 3.0, fz);
      fa(new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.1, 0.16), frameM), wx, 3.55, fz + 0.03); fa(new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.0, 0.14), frameM), wx, 3.0, fz + 0.04);
      fa(new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.07, 0.12), frameM), wx, 3.0, fz + 0.04);
      for (const t of [-1, 1]) { const sh = fa(new THREE.Mesh(new THREE.BoxGeometry(0.48, 1.1, 0.06), std(shutterCols[k % 4], 0.8)), wx + t * 0.78, 3.0, fz + 0.06); sh.rotation.y = t * 0.25; }
      fa(new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.28, 0.32), std(0x6a4a2a)), wx, 2.38, fz + 0.18);
      for (let f = 0; f < 5; f++) fa(new THREE.Mesh(new THREE.SphereGeometry(0.1, 6, 5), std([0xff5a7a, 0xffd23f, 0xffffff, 0xc06aff][(f + k) % 4], 0.6)), wx - 0.45 + f * 0.22, 2.6, fz + 0.2);
    }
  });
  // market stalls with striped canopies
  const stripe = tex(64, 64, (x, w, h) => { for (let k = 0; k < 8; k++) { x.fillStyle = k % 2 ? '#f4f0e0' : '#c83a3a'; x.fillRect(k * 8, 0, 8, h); } });
  const stripe2 = tex(64, 64, (x, w, h) => { for (let k = 0; k < 8; k++) { x.fillStyle = k % 2 ? '#f4f0e0' : '#6a3ab0'; x.fillRect(k * 8, 0, 8, h); } });
  for (const [x, z, t] of [[78, 118, stripe2], [90, 118, stripe], [92, 130, stripe]]) {
    const g = new THREE.Group(); g.position.set(x * CELL, 0, z * CELL); group.add(g);
    const table = new THREE.Mesh(new THREE.BoxGeometry(3.6, 1.0, 1.4), std(0x7a5a3a)); table.position.y = 0.5; g.add(table);
    for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 3), std(0x5a4a3a)); p.position.set(s * 1.7, 1.5, -0.6); g.add(p); }
    const can = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.1, 2.4), new THREE.MeshStandardMaterial({ map: t, roughness: 0.8 })); can.position.set(0, 3.0, 0); can.rotation.x = 0.25; g.add(can);
    for (let k = 0; k < 4; k++) { const it = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), std([0xffd23f, 0x9dff4a, 0xff7ab8, 0x6ad6ff][k], 0.4, 0, [0xffd23f, 0x9dff4a, 0xff7ab8, 0x6ad6ff][k], 0.3)); it.position.set(-1.2 + k * 0.8, 1.2, 0); g.add(it); }
  }
  // lamp posts with warm lights
  for (const [x, z] of [[74, 116], [94, 116], [74, 136], [94, 136]]) {
    const g = new THREE.Group(); g.position.set(x * CELL, 0, z * CELL); group.add(g);
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 4.4), std(0x2a2a2a, 0.5, 0.6)); p.position.y = 2.2; g.add(p);
    const l = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 10), new THREE.MeshBasicMaterial({ color: 0xffe0a0 })); l.position.y = 4.6; g.add(l);
    const pl = new THREE.PointLight(0xffc070, 60, 18, 1.5); pl.position.y = 4.5; g.add(pl);
  }
  // the well
  const well = new THREE.Group(); well.position.set(77 * CELL, 0, 132 * CELL + 1); group.add(well);
  well.add(Object.assign(new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.5, 1.2, 16, 1, true), std(0x8a8a80, 0.95)), {}).translateY(0.6));
  well.add(new THREE.Mesh(new THREE.CircleGeometry(1.3, 16), std(0x1a3a4a, 0.1, 0.4)).rotateX(-Math.PI / 2).translateZ(0.8));
  for (const s of [-1, 1]) well.add(new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.6, 0.18), std(0x5a3a22)).translateX(s * 1.3).translateY(1.9));
  well.add(new THREE.Mesh(new THREE.ConeGeometry(2, 1.2, 4), std(0x7a3a2a)).rotateY(Math.PI / 4).translateY(3.6));
  // fences around the town (gap facing the swamp path)
  const fence = std(0x7a5a3a, 0.9);
  for (let i = TOWN.x; i < TOWN.x + TOWN.w; i += 2) if (Math.abs(i - 84) > 4) { const f = new THREE.Mesh(new THREE.BoxGeometry(CELL * 2, 1.1, 0.15), fence); f.position.set(i * CELL + 2, 0.7, TOWN.y * CELL - 1); group.add(f); }
  // stairs back down to the sewers
  const st = new THREE.Group(); st.position.set(PLAZA[0] * CELL, 0, PLAZA[1] * CELL); group.add(st);
  st.add(new THREE.Mesh(new THREE.BoxGeometry(5, 0.4, 5), std(0x6a6a60, 0.9)).translateY(0.2));
  st.add(new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.45, 3.6), std(0x0a0806, 1)).translateY(0.22));
  for (let k = 0; k < 5; k++) st.add(new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.3, 0.6), std(0x8a8a80, 0.9)).translateY(0.3 - k * 0.35).translateZ(-1.3 + k * 0.6));
  for (const s of [-1, 1]) st.add(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.2), std(0x999999, 0.4, 0.8)).translateX(s * 1.9).translateY(0.9));
  const glow = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 3, 16, 1, true), new THREE.MeshBasicMaterial({ color: 0x9dff4a, transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  glow.position.y = 1.5; st.add(glow);
  const sl = makeLabel('⬇ BACK TO THE SEWERS', '#9dff4a'); sl.position.y = 3.6; sl.scale.set(6, 1.1, 1); st.add(sl);
  const town = makeLabel('🏘️ MUDDLEBURY', '#ffd23f'); town.position.set(84 * CELL, 7, (TOWN.y + 2) * CELL); town.scale.set(8, 1.5, 1); group.add(town);
  const sign1 = makeLabel('⬉ BOG BEAST LAIR', '#b8e070'); sign1.position.set(70 * CELL, 4, 72 * CELL); sign1.scale.set(6, 1.1, 1); group.add(sign1);
  const sign2 = makeLabel('MOSQUITO QUEEN NEST ⬈', '#ff8a9a'); sign2.position.set(98 * CELL, 4, 72 * CELL); sign2.scale.set(7, 1.1, 1); group.add(sign2);
}
function buildLairs(group) {
  const stone = std(0x6a6a5a, 0.95);
  for (const [r, col, label] of [[BOGL, '#b8e070', '☠ BOG BEAST LAIR'], [NEST, '#ff8a9a', '☠ MOSQUITO QUEEN NEST']]) {
    const cx = (r.x + r.w / 2) * CELL, cz = (r.y + r.h / 2) * CELL, rad = r.w * CELL * 0.48;
    for (let k = 0; k < 16; k++) { if (k === 4) continue; const a = k / 16 * Math.PI * 2, h = rand(2.5, 4.5);
      const s = new THREE.Mesh(new THREE.BoxGeometry(1.4, h, 0.9), stone); s.position.set(cx + Math.cos(a) * rad, h / 2, cz + Math.sin(a) * rad); s.rotation.y = -a + rand(-0.2, 0.2); s.rotation.z = rand(-0.1, 0.1); group.add(s); }
    const lab = makeLabel(label, col); lab.position.set(cx, 7, cz); lab.scale.set(7, 1.3, 1); group.add(lab);
    for (let k = 0; k < 12; k++) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.8), std(0xe8dcc0)); b.position.set(cx + rand(-10, 10), 0.08, cz + rand(-10, 10)); b.rotation.set(Math.PI / 2, 0, Math.random() * 3); group.add(b); }
  }
}

/* ----- NPCs in Muddlebury ----- */
export function townNPCs() {
  const spots = { mayor: [84, 116], mabel: [78, 119.5], gus: [92, 131.5], bertha: [72, 127.5], fran: [CAMPS.fran[0], CAMPS.fran[1] + 3.5], shroomy: [CAMPS.shroomy[0] + 3.5, CAMPS.shroomy[1] + 3], rusty: [CAMPS.rusty[0], CAMPS.rusty[1] + 3.5] };
  buildForge(G.level.group, 69.6 * CELL, 128.2 * CELL);

  for (const id of ['mayor', 'mabel', 'gus', 'bertha', 'fran', 'shroomy', 'rusty']) {
    const [i, j] = spots[id], x = i * CELL, z = j * CELL;
    const o = makeNPCModel(id); const lab = makeLabel(NPCS[id].name, NPCS[id].col); lab.position.y = 3.2; o.add(lab);
    o.position.set(x, 0, z); G.scene.add(o); G.npcs.push({ id, obj: o, x, z, t: Math.random() * 5 });
  }
}

/* ----- per-frame: swamp spawning, boss lairs, objective ----- */
export function updateSurface(dt) {
  const L = G.level, P = G.player, s = G.save; if (!L || !P) return;
  s.surface = s.surface || { m: 0, state: 'none', count: 0, bosses: {} };
  animateSurface(L, P, dt);
  const swamp = L.rooms.find(q => q.type === 'swamp');
  L.spawnT -= dt;
  const alive = G.enemies.filter(e => !e.dead && !e.boss).length;
  if (L.spawnT <= 0 && !G.noSpawn) {
    L.spawnT = rand(2.2, 4);
    if (alive < 10 + G.levelIdx) {
      for (let k = 0; k < 14; k++) { // spawn in a ring around you, using the enemies of whichever biome that spot is in
        const a = Math.random() * Math.PI * 2, d = rand(24, 55), x = P.x + Math.sin(a) * d, z = P.z + Math.cos(a) * d;
        if (x < LO * CELL + 4 || z < LO * CELL + 4 || x > HI * CELL - 4 || z > HI * CELL - 4) continue;
        const rr = roomAt(x, z); if (rr && rr.type !== 'swamp') continue;
        if (canStand(x, z, 1)) { pickSpawn({ x, z }); break; }
      }
    }
  }
  for (const e of G.enemies) if (!e.dead && !e.boss && Math.hypot(e.x - P.x, e.z - P.z) > 110) { e.dead = true; G.scene.remove(e.obj); }
  // boss lairs
  const r = roomAt(P.x, P.z);
  if (r && r.type === 'arena' && !s.surface.bosses[r.boss] && (!G.boss || G.boss.dead)) {
    spawnBoss(r.boss, r); music('boss'); toast(`${BOSSES[r.boss].name.toUpperCase()}!`);
    hint(BOSS_HINT[r.boss] || '', 6);
  }
  if (r && r.type === 'town' && !L.townHint) { L.townHint = true; toast('🏘️ WELCOME TO MUDDLEBURY'); }
  const m = SURFACE_MISSIONS[s.surface.m];
  G.objective = G.boss && !G.boss.dead ? `Defeat ${G.boss.def.name}!`
    : m && s.surface.state === 'active' ? `Mayor's mission: ${m.text}` : `Exploring ${BIOMES[L.biome].name} · ${Object.keys(s.surface.bosses).length} / 5 surface bosses beaten`;
}
function pickSpawn(sp) {
  const b = biomeOf(Math.floor(sp.x / CELL), Math.floor(sp.z / CELL)), pool = POOLS[b] || SURFACE.pool; let tot = 0; for (const k in pool) tot += pool[k];
  let x = Math.random() * tot, t = 'baby'; for (const k in pool) { if ((x -= pool[k]) < 0) { t = k; break; } }
  spawnEnemy(t, sp.x, sp.z, G.level.rooms.find(q => q.type === 'swamp'), { surface: true });
}
export function surfaceBossDead(b) {
  const s = G.save; s.surface = s.surface || { m: 0, state: 'none', count: 0, bosses: {} };
  s.surface.bosses[b.id] = true;
  toast(`${b.def.name.toUpperCase()} DEFEATED!`); sfx('level'); music('level'); G.shake = 0.8;
  V.screenFlash('rgba(255,250,220,.7)', 700);
  for (let k = 0; k < 6; k++) setTimeout(() => { if (!G.level || !G.level.surface) return; V.explosion(b.x + rand(-6, 6), 1, b.z + rand(-6, 6), 2.8, [0x9dff4a, 0xffd23f, 0xff5a3a][k % 3]); sfx('boom'); }, k * 180);
  for (let k = 0; k < 16; k++) G.api.dropPickup('coin', b.x, b.z, { value: Math.round(b.def.coins / 16) });
  G.api.dropPickup('tp', b.x - 2, b.z); G.api.giveXP(b.def.xp);
  hint(`You beat <b>${b.def.name}</b>! Go and tell <b>Mayor Muckworth</b> in Muddlebury.`, 6);
  writeSave();
}

/* living swamp: fireflies, clouds, rippling water, chimney smoke, sun shadows that follow you */
function animateSurface(L, P, dt) {
  const F = L.fx; if (!F) return; const t = G.time;
  const a = F.ffGeo.attributes.position.array;
  F.ffSeed.forEach(([x, z, y, ph, sp], k) => { a[k * 3] = x + Math.sin(t * 0.4 * sp + ph) * 3; a[k * 3 + 1] = y + Math.sin(t * 1.3 * sp + ph * 2) * 0.5; a[k * 3 + 2] = z + Math.cos(t * 0.33 * sp + ph) * 3; });
  F.ffGeo.attributes.position.needsUpdate = true;
  for (const c of F.clouds) { c.position.x += dt * 2.5; if (c.position.x > N + 300) c.position.x = N - 300; }
  F.waterNorm.offset.x += dt * 0.02; F.waterNorm.offset.y += dt * 0.013;
  F.smokeT = (F.smokeT || 0) - dt;
  if (F.smokeT <= 0) { F.smokeT = 0.35; for (const [x, y, z] of F.chimneys) if (Math.hypot(x - P.x, z - P.z) < 70) V.smoke(x + rand(-0.2, 0.2), y, z + rand(-0.2, 0.2), 0xd8d8d0, 1, 1.4); }
  F.sunL.position.set(P.x + F.sunOff.x, F.sunOff.y, P.z + F.sunOff.z); F.sunL.target.position.set(P.x, 0, P.z);
  animateBiomes(L, P, dt);
}

/* Bertha's forge: stone furnace with glowing coals, an anvil and racks of armour */
function buildForge(group, x, z) {
  const g = new THREE.Group(); g.position.set(x, 0, z); group.add(g);
  const stone = std(0x6a665e, 0.95), iron = std(0x3a3d42, 0.45, 0.85);
  const furn = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.0, 1.6), stone); furn.position.set(-1.2, 1.0, 0); furn.castShadow = true; g.add(furn);
  const mouth = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.7, 0.1), new THREE.MeshStandardMaterial({ color: 0xff7a1a, emissive: 0xff5a00, emissiveIntensity: 2.5 })); mouth.position.set(-1.2, 0.8, 0.81); g.add(mouth);
  const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.45, 2.6, 10), stone); stack.position.set(-1.2, 3.3, -0.2); g.add(stack);
  const fire = new THREE.PointLight(0xff7a2a, 30, 10, 1.6); fire.position.set(-1.2, 1.0, 1.4); g.add(fire); chim.push([x - 1.2, 4.7, z - 0.2]);
  const anv = new THREE.Group(); anv.position.set(0.9, 0, 0.4); g.add(anv);
  anv.add(Object.assign(new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.45, 0.6, 10), std(0x5a3a22)), { castShadow: true }).translateY(0.3));
  anv.add(Object.assign(new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.3, 0.3), iron), { castShadow: true }).translateY(0.75));
  anv.add(Object.assign(new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.25, 0.45), iron), { castShadow: true }).translateY(1.0));
  anv.add(new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.5, 8).rotateZ(-Math.PI / 2), iron).translateX(0.7).translateY(1.0));
  const glowBar = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.06, 0.1), new THREE.MeshStandardMaterial({ color: 0xffa040, emissive: 0xff6a10, emissiveIntensity: 2 })); glowBar.position.set(0.9, 1.16, 0.4); g.add(glowBar);
  // armour stand showing off the Golden Throne set
  const st = new THREE.Group(); st.position.set(2.6, 0, -0.6); g.add(st);
  const gold = new THREE.MeshStandardMaterial({ color: 0xffc83a, metalness: 1, roughness: 0.25 });
  st.add(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.8), std(0x5a3a22)).translateY(0.9));
  st.add(new THREE.Mesh(new THREE.CapsuleGeometry(0.34, 0.4, 4, 12), gold).translateY(1.45));
  st.add(new THREE.Mesh(new THREE.SphereGeometry(0.3, 14, 10, 0, Math.PI * 2, 0, Math.PI / 1.7), gold).translateY(2.05));
  const sign = makeLabel('⚒️ FORGE · ARMOUR', '#ff9a4a'); sign.position.set(0, 3.4, 0.6); sign.scale.set(5.5, 1, 1); g.add(sign);
}

/* =====================================================================
   NEW BIOMES: Frostbite Tundra (NE), Toxic Wasteland (SW), Glowcap Forest (SE)
   ===================================================================== */
const POOLS = {
  tundra: { frost: 5, speed: 2, skeleton: 2, baby: 2, tank: 1 },
  waste: { sludgy: 5, exploder: 3, toxic: 2, armour: 2, tank: 1 },
  forest: { spore: 5, baby: 2, speed: 2, skeleton: 1 },
};
const BOSS_HINT = {
  bog: 'The <b>Bog Beast</b> rises from the mud! Jump over its shockwaves.',
  mosquito: 'The <b>Mosquito Queen</b> descends! She dive-bombs, so keep moving.',
  yeti: 'The <b>Abominable Snowmound</b> wakes up! Dodge its giant snowballs.',
  fungus: '<b>King Fungus</b> rises! Stay out of the poison spore clouds.',
  titan: 'The <b>Toxic Titan</b> stomps out of the junkyard! Watch for flying barrels.',
};
const REG = { tundra: [150, LO, HI, 150], waste: [LO, 150, 150, HI], forest: [150, 150, HI, HI] }; // x0, y0, x1, y1

function carveBiomes(grid, set, get, onPath, inR) {
  const bio = { pines: [], crystals: [], snowmen: [], ice: [], barrels: [], heaps: [], pipes: [], dead: [], shrooms: [], bouncy: [], signs: [] };
  const arenas = [YETI, TITAN, FUNGUS, BOGL, NEST];
  const near = (i, j, [ci, cj], r) => (i - ci) ** 2 + (j - cj) ** 2 < r * r;
  const keep = (i, j) => Object.values(CAMPS).some(c => near(i, j, c, 7)) || arenas.some(a => inR(i, j, a, 1)) || onPath(i, j, 3) || inR(i, j, TOWN, 3);
  const pick = (b, tries, fn) => { const [x0, y0, x1, y1] = REG[b]; for (let k = 0; k < tries; k++) { const i = irand(x0 + 1, x1 - 2), j = irand(y0 + 1, y1 - 2); if (get(i, j) === 1 && !keep(i, j)) fn(i, j); } };
  // tundra: slippery frozen lakes, snowy pines, ice crystals, snowmen
  for (let k = 0; k < 8; k++) { const i = irand(160, 236), j = irand(66, 140), r = rand(4, 9); if (!keep(i, j)) bio.ice.push({ x: i * CELL, z: j * CELL, r: r * CELL }); }
  const onIce = (i, j) => bio.ice.some(c => (i * CELL - c.x) ** 2 + (j * CELL - c.z) ** 2 < (c.r + 2) ** 2);
  pick('tundra', 900, (i, j) => { if (!onIce(i, j) && Math.random() < 0.6) { set(i, j, 5); bio.pines.push([i, j]); } });
  pick('tundra', 160, (i, j) => { if (!onIce(i, j)) { set(i, j, 5); bio.crystals.push([i, j]); } });
  pick('tundra', 30, (i, j) => { if (!onIce(i, j) && bio.snowmen.length < 14) { set(i, j, 5); bio.snowmen.push([i, j]); } });
  // wasteland: bubbling sludge pools, toxic barrels, scrap heaps, leaking pipes, dead trees
  for (let k = 0; k < 30; k++) { const cx = rand(18, 145), cy = rand(156, 238), r = rand(2, 5);
    for (let j = Math.floor(cy - r); j <= cy + r; j++) for (let i = Math.floor(cx - r); i <= cx + r; i++) if ((i - cx) ** 2 + (j - cy) ** 2 + Math.sin(i + j) * 2 < r * r && get(i, j) === 1 && biomeOf(i, j) === 'waste' && !keep(i, j)) set(i, j, 2); }
  pick('waste', 260, (i, j) => { if (Math.random() < 0.45) { set(i, j, 5); bio.barrels.push([i, j]); } });
  pick('waste', 60, (i, j) => { if (get(i + 1, j) === 1 && get(i, j + 1) === 1 && get(i + 1, j + 1) === 1) { set(i, j, 5); set(i + 1, j, 5); set(i, j + 1, 5); set(i + 1, j + 1, 5); bio.heaps.push([i + 0.5, j + 0.5]); } });
  pick('waste', 50, (i, j) => { set(i, j, 5); bio.pipes.push([i, j]); });
  pick('waste', 120, (i, j) => { if (Math.random() < 0.5) { set(i, j, 5); bio.dead.push([i, j]); } });
  // glowcap forest: giant glowing mushrooms, bouncy mushrooms, purple glow ponds
  for (let k = 0; k < 14; k++) { const cx = rand(156, 238), cy = rand(156, 238), r = rand(1.5, 3.2);
    for (let j = Math.floor(cy - r); j <= cy + r; j++) for (let i = Math.floor(cx - r); i <= cx + r; i++) if ((i - cx) ** 2 + (j - cy) ** 2 < r * r && get(i, j) === 1 && !keep(i, j)) set(i, j, 2); }
  pick('forest', 1200, (i, j) => { if (Math.random() < 0.5) { set(i, j, 5); bio.shrooms.push([i, j, rand(0.7, 1.6)]); } });
  pick('forest', 120, (i, j) => { if (bio.bouncy.length < 20 && !bio.bouncy.some(b => Math.hypot(b.x / CELL - i, b.z / CELL - j) < 10)) bio.bouncy.push({ x: i * CELL + 1, z: j * CELL + 1, sq: 0 }); });
  // camp buildings (solid)
  const [fi, fj] = CAMPS.fran; for (let j = fj - 1; j <= fj + 1; j++) for (let i = fi - 1; i <= fi + 1; i++) set(i, j, 5);
  const [si, sj] = CAMPS.shroomy; for (let j = sj - 1; j <= sj + 1; j++) for (let i = si - 1; i <= si + 1; i++) set(i, j, 5);
  const [ri, rj] = CAMPS.rusty; for (let j = rj - 1; j <= rj; j++) for (let i = ri - 2; i <= ri + 2; i++) set(i, j, 5);
  return bio;
}

function featherTex(base, draw) { // ground texture + soft-edged alpha so biomes blend into each other
  const t = tex(256, 256, draw, 1); t.repeat.set(26, 26);
  const a = tex(128, 128, (x, w, h) => { const g = x.createLinearGradient(0, 0, w, 0); x.fillStyle = '#000'; x.fillRect(0, 0, w, h);
    for (let k = 0; k < 12; k++) { const p = k / 12 * 10; x.fillStyle = `rgba(255,255,255,${1 / 12})`; x.fillRect(p, p, w - p * 2, h - p * 2); } });
  a.wrapS = a.wrapT = THREE.ClampToEdgeWrapping;
  return new THREE.MeshStandardMaterial({ map: t, alphaMap: a, transparent: true, depthWrite: false, roughness: base, polygonOffset: true, polygonOffsetFactor: -2 });
}
function inst(geo, mat, list, place, shadow = true) {
  const m = new THREE.InstancedMesh(geo, mat, Math.max(1, list.length)), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(), e = new THREE.Euler();
  list.forEach((it, k) => { const r = place(it, k, p, s, e); q.setFromEuler(e); m4.compose(p, q, s); m.setMatrixAt(k, m4); if (r) m.setColorAt(k, r); });
  m.count = list.length; m.castShadow = shadow; m.receiveShadow = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; return m;
}

function buildBiomes(group, grid, bio) {
  const W = (i) => i * CELL + 1, col = new THREE.Color();
  // ---------- ground for each biome ----------
  const grounds = {
    tundra: featherTex(0.6, (x, w, h) => { x.fillStyle = '#e8f0f6'; x.fillRect(0, 0, w, h); blots(x, w, h, 40, '180,205,230', 0.5, 10, 40); for (let k = 0; k < 300; k++) { x.fillStyle = 'rgba(255,255,255,.9)'; x.fillRect(Math.random() * w, Math.random() * h, 1.5, 1.5); } }),
    waste: featherTex(0.95, (x, w, h) => { x.fillStyle = '#7a6a48'; x.fillRect(0, 0, w, h); blots(x, w, h, 30, '60,50,30', 0.6, 10, 40); blots(x, w, h, 14, '120,200,40', 0.35, 6, 22);
      x.strokeStyle = 'rgba(30,22,10,.6)'; for (let k = 0; k < 30; k++) { x.lineWidth = rand(0.8, 2); x.beginPath(); let px = Math.random() * w, py = Math.random() * h; x.moveTo(px, py); for (let s = 0; s < 5; s++) { px += rand(-25, 25); py += rand(-25, 25); x.lineTo(px, py); } x.stroke(); } }),
    forest: featherTex(0.8, (x, w, h) => { x.fillStyle = '#3a3050'; x.fillRect(0, 0, w, h); blots(x, w, h, 40, '80,50,110', 0.6, 10, 40); blots(x, w, h, 30, '40,90,80', 0.4, 8, 30); for (let k = 0; k < 120; k++) { x.fillStyle = `rgba(${Math.random() < 0.5 ? '200,120,255' : '120,255,220'},.7)`; x.fillRect(Math.random() * w, Math.random() * h, 2, 2); } }),
  };
  grounds.forest.emissive = new THREE.Color(0x2a1040); grounds.forest.emissiveMap = grounds.forest.map;
  for (const b in grounds) { const [x0, y0, x1, y1] = REG[b], pad = 12;
    const m = new THREE.Mesh(new THREE.PlaneGeometry((x1 - x0 + pad * 2) * CELL, (y1 - y0 + pad * 2) * CELL), grounds[b]); m.rotation.x = -Math.PI / 2;
    m.position.set((x0 + x1) / 2 * CELL, 0.012, (y0 + y1) / 2 * CELL); m.receiveShadow = true; m.renderOrder = -1; group.add(m); }
  // biome water: frozen ice, toxic sludge, glowing purple ponds
  const sludgeMat = new THREE.MeshStandardMaterial({ color: 0x5aff2a, emissive: 0x3ac80a, emissiveIntensity: 0.9, roughness: 0.25, metalness: 0.1, transparent: true, opacity: 0.92, normalMap: rippleNormals(), normalScale: new THREE.Vector2(0.8, 0.8) });
  const pondMat = new THREE.MeshStandardMaterial({ color: 0xb05aff, emissive: 0x6a2ab0, emissiveIntensity: 1, roughness: 0.1, transparent: true, opacity: 0.85, normalMap: rippleNormals(), normalScale: new THREE.Vector2(0.4, 0.4) });
  const wt = { waste: [], forest: [] };
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) if (grid[j * N + i] === 2) { const b = biomeOf(i, j); if (wt[b]) wt[b].push([i, j]); }
  const tile = new THREE.PlaneGeometry(CELL, CELL).rotateX(-Math.PI / 2);
  group.add(inst(tile, sludgeMat, wt.waste, ([i, j], k, p, s, e) => { p.set(W(i), 0.06, W(j)); s.set(1, 1, 1); e.set(0, 0, 0); }, false));
  group.add(inst(tile, pondMat, wt.forest, ([i, j], k, p, s, e) => { p.set(W(i), 0.06, W(j)); s.set(1, 1, 1); e.set(0, 0, 0); }, false));
  const bubbles = wt.waste.filter(() => Math.random() < 0.2).map(([i, j]) => [W(i), W(j)]);
  const iceMat = new THREE.MeshPhysicalMaterial({ color: 0xcfeaff, roughness: 0.04, metalness: 0.1, clearcoat: 1, transparent: true, opacity: 0.82, envMapIntensity: 2 });
  for (const c of bio.ice) { const m = new THREE.Mesh(new THREE.CircleGeometry(c.r, 32).rotateX(-Math.PI / 2), iceMat); m.position.set(c.x, 0.03, c.z); m.receiveShadow = true; group.add(m);
    for (let k = 0; k < 5; k++) { const cr = new THREE.Mesh(new THREE.PlaneGeometry(rand(1, 3), 0.06).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.6 })); cr.position.set(c.x + rand(-c.r, c.r) * 0.6, 0.04, c.z + rand(-c.r, c.r) * 0.6); cr.rotation.y = Math.random() * 3; group.add(cr); }
    if (Math.random() < 0.6) { const fp = new THREE.Group(); fp.position.set(c.x + rand(-2, 2), 0, c.z + rand(-2, 2)); group.add(fp); // a frozen poop trapped under the ice
      for (let k = 0; k < 3; k++) fp.add(Object.assign(new THREE.Mesh(new THREE.SphereGeometry(0.4 - k * 0.1, 10, 8), std(0x6a4a2a, 0.6)), {}).translateY(-0.2 + k * 0.25)); fp.scale.set(1, 0.4, 1); } }
  // ---------- TUNDRA ----------
  const snowPine = std(0x2a4a3a, 0.9), snowCap = std(0xffffff, 0.7);
  for (const [ty, r, h] of [[2.2, 2.4, 4.5], [4.6, 1.8, 3.6], [6.6, 1.1, 2.6]]) {
    group.add(inst(new THREE.ConeGeometry(r, h, 8), snowPine, bio.pines, ([i, j], k, p, s, e) => { const sc = 0.8 + (k * 37 % 10) / 20; p.set(W(i), ty * sc, W(j)); s.set(sc, sc, sc); e.set(0, k, 0); }));
    group.add(inst(new THREE.ConeGeometry(r * 0.78, h * 0.45, 8), snowCap, bio.pines, ([i, j], k, p, s, e) => { const sc = 0.8 + (k * 37 % 10) / 20; p.set(W(i), (ty + h * 0.3) * sc, W(j)); s.set(sc, sc, sc); e.set(0, k, 0); }));
  }
  group.add(inst(new THREE.CylinderGeometry(0.25, 0.35, 1.6), std(0x4a3626), bio.pines, ([i, j], k, p, s, e) => { p.set(W(i), 0.8, W(j)); s.set(1, 1, 1); e.set(0, 0, 0); }));
  const crystalMat = new THREE.MeshStandardMaterial({ color: 0xbfeaff, emissive: 0x3aa6ff, emissiveIntensity: 0.9, roughness: 0.05, metalness: 0.3, transparent: true, opacity: 0.85, flatShading: true });
  const crystalList = []; bio.crystals.forEach(([i, j]) => { for (let k = 0; k < 4; k++) crystalList.push([W(i) + rand(-0.7, 0.7), W(j) + rand(-0.7, 0.7), rand(0.6, 2.2)]); });
  group.add(inst(new THREE.OctahedronGeometry(0.5, 0), crystalMat, crystalList, ([x, z, h], k, p, s, e) => { p.set(x, h * 0.45, z); s.set(0.5, h, 0.5); e.set(rand(-0.3, 0.3), Math.random() * 3, rand(-0.3, 0.3)); }));
  for (const [i, j] of bio.snowmen) { const g = new THREE.Group(); g.position.set(W(i), 0, W(j)); g.rotation.y = Math.random() * 6; group.add(g);
    [[0.75, 0.7], [0.55, 1.75], [0.4, 2.55]].forEach(([r, y]) => { const b = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), snowCap); b.position.y = y; b.castShadow = true; g.add(b); });
    g.add(new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.4, 8).rotateX(Math.PI / 2), std(0xff8a2a)).translateY(2.55).translateZ(0.5));
    for (const s of [-1, 1]) g.add(new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 4), std(0x111111)).translateX(s * 0.14).translateY(2.68).translateZ(0.35));
    g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.32, 0.4, 12), std(0x1a1a1a)).translateY(3.0));
    for (const s of [-1, 1]) { const a = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 1.1), std(0x4a3626)); a.position.set(s * 0.8, 1.9, 0); a.rotation.z = s * 1.0; g.add(a); } }
  // Frosty Fran's igloo camp + campfire
  const [fi, fj] = CAMPS.fran, ig = new THREE.Group(); ig.position.set(fi * CELL + 1, 0, fj * CELL + 1); group.add(ig);
  const iceBlock = new THREE.MeshStandardMaterial({ color: 0xf4faff, roughness: 0.4, map: tex(64, 64, (x, w, h) => { x.fillStyle = '#f4faff'; x.fillRect(0, 0, w, h); x.strokeStyle = 'rgba(120,160,200,.6)'; x.lineWidth = 2; for (let r = 0; r < 4; r++) { x.beginPath(); x.moveTo(0, r * 16); x.lineTo(w, r * 16); x.stroke(); for (let c = 0; c < 3; c++) { x.beginPath(); x.moveTo(c * 22 + (r % 2) * 11, r * 16); x.lineTo(c * 22 + (r % 2) * 11, r * 16 + 16); x.stroke(); } } }, 3) });
  ig.add(Object.assign(new THREE.Mesh(new THREE.SphereGeometry(2.6, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), iceBlock), { castShadow: true }));
  ig.add(new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 1.8, 16, 1, false, 0, Math.PI), iceBlock).rotateZ(Math.PI / 2).rotateX(0).translateY(-0.1).translateZ(2.4));
  ig.add(new THREE.Mesh(new THREE.CircleGeometry(0.75, 16), std(0x101820, 1)).translateZ(3.32).translateY(0.75));
  const fire = new THREE.Group(); fire.position.set(fi * CELL + 4.5, 0, fj * CELL + 6); group.add(fire); fire.userData.dyn = true;
  for (let k = 0; k < 5; k++) fire.add(new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 1.2), std(0x5a3a22)).rotateZ(Math.PI / 2).rotateY(k * 1.2).translateY(0.12));
  const flameMat = new THREE.MeshBasicMaterial({ color: 0xffa030, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false });
  const flames = [0, 1, 2].map(k => { const f = new THREE.Mesh(new THREE.ConeGeometry(0.35 - k * 0.08, 1.0 - k * 0.2, 8), flameMat); f.position.set(rand(-0.15, 0.15), 0.6, rand(-0.15, 0.15)); fire.add(f); return f; });
  const fireL = new THREE.PointLight(0xff8a3a, 40, 16, 1.6); fireL.position.y = 1.2; fire.add(fireL);
  // the Snowmound's ice cave: a ring of giant icicles
  ringOf(group, YETI, 14, (g) => { const s = new THREE.Mesh(new THREE.ConeGeometry(rand(0.6, 1.1), rand(3, 6), 6), crystalMat); s.position.y = s.geometry.parameters.height / 2; g.add(s); });
  // ---------- WASTELAND ----------
  const hazard = tex(64, 64, (x, w, h) => { x.fillStyle = '#d8b02a'; x.fillRect(0, 0, w, h); x.fillStyle = '#1a1a1a'; for (let k = -2; k < 6; k++) { x.beginPath(); x.moveTo(k * 16, h); x.lineTo(k * 16 + 8, h); x.lineTo(k * 16 + 24, 0); x.lineTo(k * 16 + 16, 0); x.fill(); } x.fillStyle = 'rgba(120,70,30,.5)'; blots(x, w, h, 8, '110,60,20', 0.7, 4, 14); });
  const barrelMat = new THREE.MeshStandardMaterial({ map: hazard, roughness: 0.55, metalness: 0.5 });
  const bList = []; bio.barrels.forEach(([i, j]) => { const n = irand(1, 3); for (let k = 0; k < n; k++) bList.push([W(i) + rand(-0.5, 0.5), W(j) + rand(-0.5, 0.5), Math.random() < 0.2]); });
  group.add(inst(new THREE.CylinderGeometry(0.45, 0.45, 1.25, 14), barrelMat, bList, ([x, z, fall], k, p, s, e) => { if (fall) { p.set(x, 0.45, z); e.set(0, Math.random() * 3, Math.PI / 2); } else { p.set(x, 0.62, z); e.set(0, Math.random() * 3, 0); } s.set(1, 1, 1); }));
  group.add(inst(new THREE.CylinderGeometry(0.4, 0.4, 0.04, 14), new THREE.MeshStandardMaterial({ color: 0x7bff3a, emissive: 0x3ac80a, emissiveIntensity: 1.2 }), bList.filter(b => !b[2]), ([x, z], k, p, s, e) => { p.set(x, 1.26, z); s.set(1, 1, 1); e.set(0, 0, 0); }, false));
  const scrap = new THREE.MeshStandardMaterial({ color: 0x8a6a4a, roughness: 0.7, metalness: 0.7, flatShading: true });
  const heapList = []; bio.heaps.forEach(([i, j]) => { for (let k = 0; k < 7; k++) heapList.push([W(i) + rand(-1.4, 1.4), W(j) + rand(-1.4, 1.4), rand(0.5, 1.4)]); });
  group.add(inst(new THREE.DodecahedronGeometry(1, 0), scrap, heapList, ([x, z, r], k, p, s, e) => { p.set(x, r * 0.4, z); s.set(r, r * rand(0.4, 0.9), r * rand(0.8, 1.3)); e.set(Math.random() * 3, Math.random() * 3, 0); return col.setHSL(rand(0.03, 0.1), rand(0.2, 0.5), rand(0.25, 0.5)); }));
  const pipeM = new THREE.MeshStandardMaterial({ map: (() => { const t = tex(64, 64, (x, w, h) => { x.fillStyle = '#6a6a62'; x.fillRect(0, 0, w, h); blots(x, w, h, 14, '140,70,25', 0.8, 4, 16); }); return t; })(), roughness: 0.7, metalness: 0.7 });
  group.add(inst(new THREE.CylinderGeometry(0.4, 0.4, 3, 12), pipeM, bio.pipes, ([i, j], k, p, s, e) => { p.set(W(i), 1.3, W(j)); s.set(1, rand(0.6, 1.4), 1); e.set(rand(-0.2, 0.2), 0, rand(-0.2, 0.2)); }));
  group.add(inst(new THREE.TorusGeometry(0.48, 0.1, 6, 16).rotateX(Math.PI / 2), pipeM, bio.pipes, ([i, j], k, p, s, e) => { p.set(W(i), 2.2, W(j)); s.set(1, 1, 1); e.set(0, 0, 0); }));
  const leaks = bio.pipes.filter(() => Math.random() < 0.5).map(([i, j]) => [W(i), W(j), Math.random()]);
  const deadM = std(0x5a5048, 0.95);
  group.add(inst(new THREE.CylinderGeometry(0.15, 0.35, 5, 6).translate(0, 2.5, 0), deadM, bio.dead, ([i, j], k, p, s, e) => { p.set(W(i), 0, W(j)); s.set(1, rand(0.7, 1.3), 1); e.set(rand(-0.2, 0.2), 0, rand(-0.2, 0.2)); }));
  const branches = []; bio.dead.forEach(([i, j]) => { for (let k = 0; k < 3; k++) branches.push([W(i), W(j)]); });
  group.add(inst(new THREE.CylinderGeometry(0.04, 0.1, 1.8, 5).translate(0, 0.9, 0), deadM, branches, ([x, z], k, p, s, e) => { p.set(x, rand(2.5, 4.2), z); s.set(1, 1, 1); e.set(rand(0.7, 1.3) * (k % 2 ? 1 : -1), Math.random() * 6, 0); }));
  // Rusty's junk shack
  const [ri, rj] = CAMPS.rusty, sh = new THREE.Group(); sh.position.set(ri * CELL + 1, 0, rj * CELL); group.add(sh);
  const corr = new THREE.MeshStandardMaterial({ map: tex(64, 64, (x, w, h) => { for (let k = 0; k < 16; k++) { x.fillStyle = k % 2 ? '#8a8a80' : '#6a6a62'; x.fillRect(k * 4, 0, 4, h); } blots(x, w, h, 10, '140,70,25', 0.8, 4, 16); }, 2), roughness: 0.6, metalness: 0.6 });
  sh.add(Object.assign(new THREE.Mesh(new THREE.BoxGeometry(9.5, 3.4, 3.6), corr), { castShadow: true }).translateY(1.7));
  const roof = new THREE.Mesh(new THREE.BoxGeometry(10.4, 0.15, 4.6), corr); roof.position.set(0, 3.55, 0.4); roof.rotation.x = 0.12; sh.add(roof);
  sh.add(new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.4, 0.1), std(0x3a2a1a)).translateY(1.2).translateZ(1.82));
  sh.add(new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.8, 0.08), std(0xffd890, 0.4, 0, 0xffa040, 1.2)).translateX(-2.8).translateY(2).translateZ(1.82));
  const tl = new THREE.PointLight(0xffa050, 20, 12, 1.6); tl.position.set(0, 3, 3); sh.add(tl);
  const sg = makeLabel('🔩 RUSTY’S JUNK · WE BUY MATERIALS', '#d8a04a'); sg.position.set(0, 4.6, 1.8); sg.scale.set(8, 1.1, 1); sh.add(sg);
  // the Titan's junkyard: a ring of crushed cars
  ringOf(group, TITAN, 12, (g) => { const c = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.3, 1.7), new THREE.MeshStandardMaterial({ color: new THREE.Color().setHSL(Math.random(), 0.45, 0.4), roughness: 0.6, metalness: 0.6 })); c.position.y = 0.65; c.rotation.z = rand(-0.2, 0.2); c.castShadow = true; g.add(c);
    if (Math.random() < 0.5) { const c2 = c.clone(); c2.position.y = 1.9; c2.rotation.y = 0.4; g.add(c2); } });
  // ---------- GLOWCAP FOREST ----------
  const stemM = new THREE.MeshStandardMaterial({ color: 0xe8dcc8, roughness: 0.8, emissive: 0x1a1020 });
  const capM = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5, emissive: 0x401850, emissiveIntensity: 1 });
  const capHues = [0.83, 0.92, 0.55, 0.0, 0.75];
  group.add(inst(new THREE.CylinderGeometry(0.35, 0.55, 1, 10).translate(0, 0.5, 0), stemM, bio.shrooms, ([i, j, sc], k, p, s, e) => { p.set(W(i), 0, W(j)); s.set(sc, sc * 4.5, sc); e.set(0, 0, 0); }));
  const capList = bio.shrooms.map(([i, j, sc], k) => [W(i), W(j), sc, capHues[k % capHues.length]]);
  // cap heights must match stems, so rebuild heights deterministically
  const capMesh = inst(new THREE.SphereGeometry(1, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), capM, capList, ([x, z, sc, hue], k, p, s, e) => { const h = sc * 4.5; p.set(x, h, z); s.set(sc * 2.4, sc * 1.4, sc * 2.4); e.set(0, k, 0); return col.setHSL(hue, 0.7, 0.55); });
  group.add(capMesh);
  group.add(inst(new THREE.CircleGeometry(1, 18).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xfff0ff, side: THREE.DoubleSide }), capList, ([x, z, sc], k, p, s, e) => { p.set(x, sc * 4.5 + 0.01, z); s.set(sc * 2.35, 1, sc * 2.35); e.set(0, 0, 0); }, false));
  const dotList = []; capList.forEach(([x, z, sc]) => { for (let k = 0; k < 5; k++) { const a = Math.random() * 6.28, r = rand(0.2, 0.8) * sc * 2.2; dotList.push([x + Math.cos(a) * r, sc * 4.5 + Math.sqrt(Math.max(0, 1 - (r / (sc * 2.4)) ** 2)) * sc * 1.4, z + Math.sin(a) * r, sc]); } });
  const dotMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffd0ff, emissiveIntensity: 1.6 });
  group.add(inst(new THREE.SphereGeometry(0.18, 8, 6), dotMat, dotList, ([x, y, z, sc], k, p, s, e) => { p.set(x, y, z); s.set(sc, sc * 0.5, sc); e.set(0, 0, 0); }, false));
  // bouncy mushrooms (jump pads)
  const bounceM = new THREE.MeshStandardMaterial({ color: 0x3affd8, emissive: 0x0a8a7a, emissiveIntensity: 1.3, roughness: 0.3 });
  for (const b of bio.bouncy) { const g = new THREE.Group(); g.position.set(b.x, 0, b.z); group.add(g); g.userData.dyn = true;
    g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.45, 0.8, 10).translate(0, 0.4, 0), stemM));
    const cap = new THREE.Mesh(new THREE.SphereGeometry(1.3, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), bounceM); cap.position.y = 0.75; cap.scale.y = 0.5; g.add(cap);
    for (let k = 0; k < 6; k++) { const a = k / 6 * 6.28; cap.add(new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 6), dotMat).translateX(Math.cos(a) * 0.8).translateZ(Math.sin(a) * 0.8).translateY(0.85)); }
    b.cap = cap; }
  // Old Shroomy's mushroom house
  const [si, sj] = CAMPS.shroomy, hh = new THREE.Group(); hh.position.set(si * CELL + 1, 0, sj * CELL + 1); group.add(hh);
  hh.add(Object.assign(new THREE.Mesh(new THREE.CylinderGeometry(2.0, 2.4, 4, 16), stemM), { castShadow: true }).translateY(2));
  const hcap = new THREE.Mesh(new THREE.SphereGeometry(3.6, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xc83a8a, emissive: 0x5a1040, roughness: 0.5 })); hcap.position.y = 3.8; hcap.scale.y = 0.7; hcap.castShadow = true; hh.add(hcap);
  for (let k = 0; k < 9; k++) { const a = k * 2.3, r = 0.8 + (k % 3) * 0.9; hh.add(new THREE.Mesh(new THREE.SphereGeometry(0.35, 10, 6), dotMat).translateX(Math.cos(a) * r).translateZ(Math.sin(a) * r).translateY(3.8 + Math.sqrt(Math.max(0, 12.9 - r * r)) * 0.68)); }
  const hdoor = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 0.1, 16, 1, false, 0, Math.PI), std(0x5a3a22)); hdoor.rotation.x = Math.PI / 2; hdoor.rotation.y = 0; hdoor.position.set(0, 0, 2.35); hdoor.rotation.z = Math.PI / 2; hh.add(hdoor);
  hh.add(new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.6, 0.1), std(0x5a3a22)).translateY(0.8).translateZ(2.36));
  for (const s of [-1, 1]) hh.add(new THREE.Mesh(new THREE.CircleGeometry(0.4, 16), std(0xffd890, 0.4, 0, 0xffa040, 1.5)).translateX(s * 1.3).translateY(2.4).translateZ(2.32 - Math.abs(s) * 0.15));
  const hl = new THREE.PointLight(0xff8aff, 25, 14, 1.6); hl.position.set(0, 2.5, 3.5); hh.add(hl);
  // King Fungus's grove: a ring of tall glowing toadstools
  ringOf(group, FUNGUS, 14, (g, k) => { const sc = rand(1.0, 1.6); g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.3 * sc, 0.45 * sc, 5 * sc, 10).translate(0, 2.5 * sc, 0), stemM));
    const c = new THREE.Mesh(new THREE.SphereGeometry(1.7 * sc, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: new THREE.Color().setHSL(capHues[k % 5], 0.7, 0.55), emissive: new THREE.Color().setHSL(capHues[k % 5], 0.8, 0.25), roughness: 0.5 })); c.position.y = 5 * sc; c.scale.y = 0.6; g.add(c); });
  for (const [x, z] of [[205, 215], [180, 190], [220, 175], [170, 225]]) { const l = new THREE.PointLight([0xff6aff, 0x3affd8, 0xb05aff, 0xff8a3a][(x + z) % 4], 30, 22, 1.4); l.position.set(x * CELL, 4, z * CELL); group.add(l); }
  // signs where each biome begins
  for (const [i, j, t, c] of [[150, 108, '❄️ FROSTBITE TUNDRA', '#bfeaff'], [76, 156, '☢️ THE TOXIC WASTELAND', '#9dff4a'], [152, 162, '🍄 GLOWCAP FOREST', '#ff9aff']]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 3.4), std(0x5a3a22)); post.position.set(i * CELL, 1.7, j * CELL); group.add(post);
    const l = makeLabel(t, c); l.position.set(i * CELL, 4.0, j * CELL); l.scale.set(7, 1.2, 1); group.add(l); }
  // ambient particles that change with the biome (snow, spores, toxic ash)
  const AN = 900, aPos = new Float32Array(AN * 3), aGeo = new THREE.BufferGeometry(); aGeo.setAttribute('position', new THREE.BufferAttribute(aPos, 3));
  const dotT = tex(32, 32, (x) => { const g = x.createRadialGradient(16, 16, 0, 16, 16, 16); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.4, 'rgba(255,255,255,.6)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 32, 32); });
  const aMat = new THREE.PointsMaterial({ map: dotT, size: 0.22, transparent: true, depthWrite: false, opacity: 0, color: 0xffffff });
  const amb = new THREE.Points(aGeo, aMat); amb.frustumCulled = false; group.add(amb);
  const aSeed = []; for (let k = 0; k < AN; k++) aSeed.push([rand(-30, 30), rand(0, 18), rand(-30, 30), Math.random() * 6]);
  return { amb, aGeo, aMat, aSeed, sludgeMat, pondMat, capM, dotMat, flames, fireL, bubbles, leaks, bouncy: bio.bouncy, sludgeT: 0 };
}
function ringOf(group, R, n, make) {
  const cx = (R.x + R.w / 2) * CELL, cz = (R.y + R.h / 2) * CELL, rad = R.w * CELL * 0.48;
  for (let k = 0; k < n; k++) { if (k === 3) continue; const a = k / n * Math.PI * 2, g = new THREE.Group(); g.position.set(cx + Math.cos(a) * rad, 0, cz + Math.sin(a) * rad); g.rotation.y = -a; group.add(g); make(g, k); }
  const lab = makeLabel({ yeti: '☠ SNOWMOUND ICE CAVE', titan: '☠ TOXIC TITAN JUNKYARD', fungus: '☠ KING FUNGUS GROVE' }[R === YETI ? 'yeti' : R === TITAN ? 'titan' : 'fungus'], '#ff8a6a');
  lab.position.set(cx, 8, cz); lab.scale.set(8, 1.4, 1); group.add(lab);
}

/* per-frame biome life: fog changes as you walk between biomes, weather, hazards, jump pads */
const fogTarget = new THREE.Color();
function animateBiomes(L, P, dt) {
  const F = L.bioFx; if (!F) return; const t = G.time;
  if (!L.iceIn) { L.iceIn = true; G.milkHint = true; for (const c of L.bio.ice) L.anim.milk.push({ x: c.x, z: c.z, r: c.r }); }
  const b = biomeOf(Math.floor(P.x / CELL), Math.floor(P.z / CELL)), B = BIOMES[b];
  if (b !== L.biome) { L.biome = b; L.biomeName = 'The Surface: ' + B.name; toast(`${{ swamp: '🌿', tundra: '❄️', waste: '☢️', forest: '🍄' }[b]} ${B.name.toUpperCase()}`); sfx('power');
    if (!L.seen) L.seen = {}; if (!L.seen[b] && b !== 'swamp') { L.seen[b] = 1; hint({ tundra: '<b>Frostbite Tundra</b><br>The frozen lakes are slippery and <b>Frostbite Scatlings</b> chill you to slow you down. Frosty Fran camps by the igloo.', waste: '<b>The Toxic Wasteland</b><br>Green sludge burns, so don\'t stand in it! <b>Sludge Crawlers</b> spit goo. Rusty the Scrapper buys your materials.', forest: '<b>Glowcap Forest</b><br>Jump on the glowing blue mushrooms to <b>bounce</b> sky high. <b>Sporelings</b> burst into poison when they pop.' }[b], 8); } }
  // smoothly blend the fog colour and distance
  const fg = G.scene.fog; if (fg) { fogTarget.set(B.fog); fg.color.lerp(fogTarget, Math.min(1, dt * 1.2)); fg.near += (B.near - fg.near) * dt; fg.far += (B.far - fg.far) * dt; }
  // ambient weather around you
  const a = F.aGeo.attributes.position.array, show = b !== 'swamp';
  F.aMat.opacity += ((show ? 0.9 : 0) - F.aMat.opacity) * Math.min(1, dt * 2);
  if (F.aMat.opacity > 0.02) {
    F.aMat.color.set(b === 'tundra' ? 0xffffff : b === 'waste' ? 0xc8ff6a : 0xff9aff); F.aMat.size = b === 'tundra' ? 0.28 : 0.2;
    const vy = b === 'tundra' ? -3 : b === 'waste' ? -0.6 : 0.5;
    F.aSeed.forEach((s, k) => { s[1] += vy * dt; if (s[1] < 0) s[1] += 18; if (s[1] > 18) s[1] -= 18;
      a[k * 3] = P.x + s[0] + Math.sin(t * 0.7 + s[3]) * (b === 'tundra' ? 0.8 : 1.6); a[k * 3 + 1] = s[1]; a[k * 3 + 2] = P.z + s[2] + Math.cos(t * 0.5 + s[3]) * 0.8; });
    F.aGeo.attributes.position.needsUpdate = true;
  }
  // glowing materials pulse
  F.sludgeMat.emissiveIntensity = 0.8 + Math.sin(t * 2.5) * 0.3; F.sludgeMat.normalMap.offset.x += dt * 0.04;
  F.pondMat.emissiveIntensity = 0.9 + Math.sin(t * 1.7) * 0.35; F.pondMat.normalMap.offset.y += dt * 0.03;
  F.capM.emissiveIntensity = 0.8 + Math.sin(t * 1.3) * 0.3; F.dotMat.emissiveIntensity = 1.4 + Math.sin(t * 3) * 0.5;
  F.flames.forEach((f, k) => { f.scale.y = 1 + Math.sin(t * 12 + k * 2) * 0.25; f.rotation.y += dt * 3; }); F.fireL.intensity = 36 + Math.sin(t * 17) * 8;
  // bubbles popping in the sludge, pipes leaking
  F.bubT = (F.bubT || 0) - dt;
  if (F.bubT <= 0) { F.bubT = 0.12; for (let k = 0; k < 3; k++) { const bb = F.bubbles[Math.random() * F.bubbles.length | 0]; if (bb && Math.hypot(bb[0] - P.x, bb[1] - P.z) < 45) V.rise(bb[0] + rand(-0.8, 0.8), 0.1, bb[1] + rand(-0.8, 0.8), 0x9dff4a, 1); }
    for (const [x, z] of F.leaks) if (Math.hypot(x - P.x, z - P.z) < 30 && Math.random() < 0.3) V.drip(x + 0.4, 2.2, z, 0x7bff3a, true); }
  // toxic sludge burns
  const tl = tileAt(P.x, P.z);
  if (b === 'waste' && tl === 2 && P.y < 0.2 && !P.dead) { F.sludgeT -= dt; if (F.sludgeT <= 0) { F.sludgeT = 0.5; hurtPlayer(5, P.x, P.z); V.goo(P.x, 0.2, P.z, 0x7bff3a, 6, 3); if (!L.sludgeTip) { L.sludgeTip = true; toast('☢️ OUCH! TOXIC SLUDGE BURNS!'); } } }
  // frostbite chill
  G.chillT = Math.max(0, (G.chillT || 0) - dt);
  for (const e of G.enemies) if (!e.dead && (e.type === 'frost' || e.id === 'yeti') && Math.hypot(e.x - P.x, e.z - P.z) < (e.boss ? 9 : 4.5)) { if (G.chillT <= 0.05 && !L.chillTip) { L.chillTip = true; toast('🥶 BRRR! YOU ARE CHILLED (SLOWED)'); } G.chillT = 0.4; }
  if (G.chillT > 0 && Math.random() < 0.5) V.trail(P.x + rand(-0.8, 0.8), P.y + rand(0.3, 1.8), P.z + rand(-0.8, 0.8), 0xbfeaff, 0.25, 0.5);
  // bouncy mushrooms
  for (const m of F.bouncy) {
    m.sq = Math.max(0, m.sq - dt * 3); m.cap.scale.set(1 + m.sq * 0.3, 0.5 - m.sq * 0.25, 1 + m.sq * 0.3);
    if (Math.hypot(m.x - P.x, m.z - P.z) < 1.5 && P.y < 1.0 && P.vy <= 0.5) { P.vy = 19; P.y = Math.max(P.y, 0.9); m.sq = 1; sfx('jump'); V.energyRing(m.x, 0.9, m.z, 0x3affd8, 6, 22); V.rise(m.x, 0.9, m.z, 0x9affea, 8); }
  }
}
