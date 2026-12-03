import { THREE, G } from './data.js?v=19';

/* ================= PERFORMANCE =================
   1. Light pool: every lamp/lantern/fire in a level is swapped for a small fixed set of
      real lights that jump to whichever lamps are closest to you. (Lots of real lights
      is the #1 thing that makes three.js slow, and changing the count causes stutters.)
   2. Chunking: huge instanced meshes (grass, trees, rocks...) are split into map tiles
      so only the tiles near you get drawn.
   3. Auto resolution: if the frame rate drops, the render resolution lowers a bit (and
      goes back up when things are smooth). */
const POOL = 6; // fixed number of lights (changing it would make every material rebuild)
let pool = [], renderer = null, lightT = 0, chunkT = 0, pr = 1, prMax = 1, slow = 0, fast = 0, avg = 1 / 60, shadowFrame = 0;
const v = new THREE.Vector3();

export function initPerf(r) {
  renderer = r;
  for (let k = 0; k < POOL; k++) { const l = new THREE.PointLight(0xffffff, 0, 10, 1.5); l.position.set(0, -50, 0); G.scene.add(l); pool.push(l); }
  setQuality();
  renderer.shadowMap.autoUpdate = false;
}
export function setQuality() {
  if (!renderer) return;
  const q = G.settings.quality, dpr = devicePixelRatio || 1;
  prMax = q === 'low' ? Math.min(1, dpr) : q === 'medium' ? Math.min(1.25, dpr) : Math.min(1.5, dpr);
  pr = prMax; renderer.setPixelRatio(pr); renderer.setSize(innerWidth, innerHeight);
}

export function optimizeLevel(L) {
  if (L.optimized) return; L.lightList = []; L.chunks = [];
  L.optimized = true;
  try { if (L.surface) L.mergedSaved = mergeStatic(L.group, 48); } catch (e) { console.error('merge failed', e); }
  L.group.updateMatrixWorld(true);
  // swap every point light for a lightweight "virtual light"
  const found = []; L.group.traverse(o => { if (o.isPointLight) found.push(o); });
  L.lightList = found.map(l => { const p = new THREE.Vector3(); l.getWorldPosition(p); l.parent.remove(l); return { l, p }; });
  // split big instanced meshes into tiles
  const size = L.surface ? 64 : 40, list = [];
  L.group.traverse(o => { if (o.isInstancedMesh && o.count > 30) list.push(o); });
  L.chunks = [];
  const m4 = new THREE.Matrix4(), p = new THREE.Vector3(), c = new THREE.Color();
  for (const im of list) {
    im.updateMatrix();
    const buckets = new Map();
    for (let k = 0; k < im.count; k++) { im.getMatrixAt(k, m4); p.setFromMatrixPosition(m4); const key = Math.floor(p.x / size) + ',' + Math.floor(p.z / size); let b = buckets.get(key); if (!b) buckets.set(key, b = []); b.push(k); }
    if (buckets.size < 2) { im.computeBoundingSphere(); L.chunks.push(im); continue; }
    for (const idx of buckets.values()) {
      const ch = new THREE.InstancedMesh(im.geometry, im.material, idx.length);
      idx.forEach((k, n) => { im.getMatrixAt(k, m4); ch.setMatrixAt(n, m4); if (im.instanceColor) { im.getColorAt(k, c); ch.setColorAt(n, c); } });
      if (ch.instanceColor) ch.instanceColor.needsUpdate = true;
      ch.castShadow = im.castShadow; ch.receiveShadow = im.receiveShadow; ch.renderOrder = im.renderOrder;
      ch.position.copy(im.position); ch.rotation.copy(im.rotation); ch.scale.copy(im.scale);
      ch.computeBoundingSphere(); im.parent.add(ch); L.chunks.push(ch);
    }
    im.parent.remove(im);
  }
  for (const ch of L.chunks) { ch.updateMatrixWorld(true); const s = ch.boundingSphere; ch.userData.c = s ? s.center.clone().applyMatrix4(ch.matrixWorld) : new THREE.Vector3(); ch.userData.r = s ? s.radius : 0; }
  lightT = chunkT = 0;
}

export function updatePerf(dt, rawDt) {
  const L = G.level, P = G.player;
  // shadows only need redrawing every other frame
  if (renderer) renderer.shadowMap.needsUpdate = (++shadowFrame % 2 === 0);
  if (L && P) {
    if (!L.optimized) optimizeLevel(L);
    const want = L.surface ? 4 : POOL; // the sun lights the surface, so it uses fewer lamp lights
    // keep the pool lights on the nearest lamps (and copy their flicker)
    lightT -= rawDt;
    if (lightT <= 0) {
      lightT = 0.12;
      const near = L.lightList.map(o => [o, (o.p.x - P.x) ** 2 + (o.p.z - P.z) ** 2]).filter(([o, d]) => d < (o.l.distance + 26) ** 2).sort((a, b) => a[1] - b[1]);
      for (let k = 0; k < POOL; k++) { const l = pool[k], n = k < want ? near[k] : null; if (n) { l.userData.src = n[0]; l.position.copy(n[0].p); } else { l.userData.src = null; l.intensity = 0; } }
    }
    for (const l of pool) { const s = l.userData.src; if (s) { l.color.copy(s.l.color); l.intensity = s.l.intensity; l.distance = s.l.distance; l.decay = s.l.decay; } }
    // hide map tiles that are far away
    chunkT -= rawDt;
    if (chunkT <= 0) {
      chunkT = 0.2;
      const far = (L.surface ? 175 : 80);
      for (const ch of L.chunks) { const c = ch.userData.c; ch.visible = Math.hypot(c.x - P.x, c.z - P.z) - ch.userData.r < far; }
    }
  } else for (const l of pool) l.intensity = 0;
  // automatic resolution: lower it when the frame rate drops, raise it when smooth
  if (!renderer || G.state !== 'play') return;
  avg += (rawDt - avg) * 0.05;
  if (avg > 1 / 45) { slow += rawDt; fast = 0; } else if (avg < 1 / 57) { fast += rawDt; slow = 0; } else { slow = fast = 0; }
  if (slow > 1.5 && pr > 0.6) { pr = Math.max(0.6, pr - 0.15); renderer.setPixelRatio(pr); renderer.setSize(innerWidth, innerHeight); slow = 0; }
  if (fast > 5 && pr < prMax) { pr = Math.min(prMax, pr + 0.1); renderer.setPixelRatio(pr); renderer.setSize(innerWidth, innerHeight); fast = 0; }
}

/* Weld every mesh that never moves into one mesh per material (per map tile).
   Thousands of small parts (house beams, path stones, snowmen, NPC body parts) become
   a few dozen draws, which is what was making the surface slow. Skips anything inside
   a group marked userData.dyn (things that animate) and meshes that have children. */
export function mergeStatic(root, tile = 0) {
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert(), m = new THREE.Matrix4(), wp = new THREE.Vector3(), groups = new Map();
  const visit = (o, dyn) => {
    if (o.userData && o.userData.dyn) dyn = true;
    for (const c of o.children.slice()) visit(c, dyn);
    if (dyn || !o.isMesh || o.isInstancedMesh || o.children.length || Array.isArray(o.material) || !o.geometry || !o.geometry.attributes.position || o.userData.cham) return;
    o.getWorldPosition(wp);
    const key = o.material.uuid + '|' + o.castShadow + o.receiveShadow + '|' + o.renderOrder + '|' + o.frustumCulled + (tile ? '|' + Math.floor(wp.x / tile) + ',' + Math.floor(wp.z / tile) : '');
    let g = groups.get(key); if (!g) groups.set(key, g = []); g.push(o);
  };
  visit(root, false);
  let saved = 0;
  for (const list of groups.values()) {
    if (list.length < 2) continue;
    let n = 0; const parts = list.map(o => { const g = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()); m.multiplyMatrices(inv, o.matrixWorld); g.applyMatrix4(m); if (!g.attributes.normal) g.computeVertexNormals(); n += g.attributes.position.count; return g; });
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2); let off = 0;
    for (const g of parts) { const c = g.attributes.position.count; pos.set(g.attributes.position.array, off * 3); nor.set(g.attributes.normal.array, off * 3); if (g.attributes.uv) uv.set(g.attributes.uv.array, off * 2); off += c; g.dispose(); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geo.computeBoundingSphere();
    const a = list[0], mesh = new THREE.Mesh(geo, a.material); mesh.castShadow = a.castShadow; mesh.receiveShadow = a.receiveShadow; mesh.renderOrder = a.renderOrder; mesh.frustumCulled = a.frustumCulled;
    root.add(mesh); list.forEach(o => o.parent.remove(o)); saved += list.length - 1;
  }
  return saved;
}
