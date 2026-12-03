import { THREE, G } from './data.js?v=19';

/* =========================================================
   VFX: GPU particle systems, floor splats, light flashes
   ========================================================= */
const MAX = 2400;
const VERT = `
  attribute float size; attribute float alpha; attribute float hard; attribute vec3 pcolor;
  varying float vA; varying float vH; varying vec3 vC;
  uniform float scale;
  void main(){
    vA = alpha; vH = hard; vC = pcolor;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = size * scale / max(0.1, -mv.z);
    gl_Position = projectionMatrix * mv;
  }`;
const FRAG = `
  varying float vA; varying float vH; varying vec3 vC;
  void main(){
    vec2 p = gl_PointCoord - 0.5; float d = length(p);
    if (d > 0.5) discard;
    float soft = pow(1.0 - d * 2.0, 1.6);
    float blob = smoothstep(0.5, 0.36, d);
    float a = mix(soft, blob, vH) * vA;
    vec3 c = vC;
    if (vH > 0.5) c *= 1.0 - 0.35 * smoothstep(0.0, 0.5, length(p - vec2(-0.12, -0.12))) + 0.35 * smoothstep(0.16, 0.0, length(p - vec2(-0.12, -0.12)));
    gl_FragColor = vec4(c, a);
  }`;

function makeSystem(blending) {
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(MAX * 3), col = new Float32Array(MAX * 3), size = new Float32Array(MAX), alpha = new Float32Array(MAX), hard = new Float32Array(MAX);
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('pcolor', new THREE.BufferAttribute(col, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('size', new THREE.BufferAttribute(size, 1).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('alpha', new THREE.BufferAttribute(alpha, 1).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('hard', new THREE.BufferAttribute(hard, 1).setUsage(THREE.DynamicDrawUsage));
  const mat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { scale: { value: 300 } }, transparent: true, depthWrite: false, blending });
  const pts = new THREE.Points(geo, mat); pts.frustumCulled = false; pts.renderOrder = 5;
  return { pts, geo, pos, col, size, alpha, hard, list: [] };
}
let ADD = null, NORM = null;
const lights = [];
const decals = [];
let splatTex = [], scorchTex = null, arcMesh = null;

export function initVFX() {
  ADD = makeSystem(THREE.AdditiveBlending); NORM = makeSystem(THREE.NormalBlending);
  G.scene.add(ADD.pts, NORM.pts);
  for (let i = 0; i < 4; i++) { const l = new THREE.PointLight(0xffaa55, 0, 14, 1.8); l.userData = { t: 0, max: 1, base: 0 }; G.scene.add(l); lights.push(l); }
  for (let k = 0; k < 4; k++) splatTex.push(makeSplatTex(k));
  scorchTex = makeScorchTex();
  // swing arc lives in front of the camera
  arcMesh = new THREE.Mesh(new THREE.RingGeometry(0.75, 1.05, 32, 1, -0.2, 2.4),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  arcMesh.position.set(0.1, -0.1, -1.1); arcMesh.renderOrder = 20; G.camera.add(arcMesh);
  addEventListener('resize', fitScale); fitScale();
}
function fitScale() { const s = innerHeight / 2 / Math.tan(THREE.MathUtils.degToRad(68) / 2) * (G.renderer ? G.renderer.getPixelRatio() : 1); if (ADD) { ADD.pts.material.uniforms.scale.value = s; NORM.pts.material.uniforms.scale.value = s; } }

function canvas(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
function makeSplatTex() {
  return canvas(128, 128, (x, w, h) => {
    x.fillStyle = '#fff';
    const blob = (cx, cy, r) => { x.beginPath(); for (let a = 0; a <= 6.3; a += 0.3) { const rr = r * (0.75 + Math.random() * 0.4); x.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); } x.fill(); };
    blob(64, 64, 28 + Math.random() * 8);
    for (let i = 0; i < 14; i++) { const a = Math.random() * 6.28, d = 30 + Math.random() * 28, r = 3 + Math.random() * 8; blob(64 + Math.cos(a) * d, 64 + Math.sin(a) * d, r);
      x.lineWidth = r * 0.8; x.strokeStyle = '#fff'; x.beginPath(); x.moveTo(64 + Math.cos(a) * 20, 64 + Math.sin(a) * 20); x.lineTo(64 + Math.cos(a) * d, 64 + Math.sin(a) * d); x.stroke(); }
  });
}
function makeScorchTex() {
  return canvas(128, 128, (x, w, h) => { const g = x.createRadialGradient(64, 64, 4, 64, 64, 62); g.addColorStop(0, 'rgba(10,8,5,.95)'); g.addColorStop(0.55, 'rgba(20,14,8,.6)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, w, h); });
}

/* ---------- emit ---------- */
const tmpC = new THREE.Color();
function emit(sys, o) {
  if (sys.list.length >= MAX) sys.list.shift();
  tmpC.set(o.color);
  sys.list.push({ x: o.x, y: o.y, z: o.z, vx: o.vx || 0, vy: o.vy || 0, vz: o.vz || 0, r: tmpC.r, g: tmpC.g, b: tmpC.b,
    s: o.size, grow: o.grow || 0, t: o.life, max: o.life, a: o.alpha ?? 1, grav: o.grav || 0, drag: o.drag ?? 1, hard: o.hard || 0,
    fadeIn: o.fadeIn || 0, floor: o.floor !== false, bounce: o.bounce || 0, shrink: o.shrink || 0 });
}
const R = (a, b) => a + Math.random() * (b - a);
const low = () => G.settings.quality === 'low';
const n = k => low() ? Math.ceil(k * 0.5) : k;
function sphereVel(sp) { const a = Math.random() * 6.283, u = R(-1, 1), s = Math.sqrt(1 - u * u), v = sp * R(0.35, 1); return [Math.cos(a) * s * v, u * v, Math.sin(a) * s * v]; }

export function drip(x, y, z, color, glow) {
  emit(glow ? ADD : NORM, { x, y, z, vy: -0.4, color, size: glow ? 0.16 : 0.09, life: 1.5, grav: 14, hard: glow ? 0 : 1, alpha: glow ? 0.95 : 0.8 });
}
export function sparks(x, y, z, color, count = 10, speed = 8) {
  for (let i = 0; i < n(count); i++) { const [vx, vy, vz] = sphereVel(speed); emit(ADD, { x, y, z, vx, vy: vy + speed * 0.3, vz, color, size: R(0.08, 0.18), life: R(0.25, 0.55), grav: 16, drag: 0.92, bounce: 0.4, shrink: 1 }); }
  emit(ADD, { x, y, z, color, size: 1.0, life: 0.09, alpha: 0.9, grow: 6 });
}
export function goo(x, y, z, color, count = 12, speed = 6) {
  for (let i = 0; i < n(count); i++) { const [vx, vy, vz] = sphereVel(speed); emit(NORM, { x, y, z, vx, vy: Math.abs(vy) + speed * 0.4, vz, color, size: R(0.15, 0.42), life: R(0.5, 1.0), grav: 20, drag: 0.97, hard: 1, bounce: 0.15 }); }
}
export function smoke(x, y, z, color = 0x3a3830, count = 8, size = 1.6) {
  for (let i = 0; i < n(count); i++) emit(NORM, { x: x + R(-0.6, 0.6), y: y + R(0, 0.6), z: z + R(-0.6, 0.6), vx: R(-0.8, 0.8), vy: R(0.8, 2.2), vz: R(-0.8, 0.8), color, size: size * R(0.6, 1.2), grow: size * 1.4, life: R(1.0, 2.2), alpha: 0.55, drag: 0.96, fadeIn: 0.15, floor: false });
}
export function trail(x, y, z, color, size = 0.35, life = 0.3) { emit(ADD, { x, y, z, vx: R(-0.2, 0.2), vy: R(-0.2, 0.3), vz: R(-0.2, 0.2), color, size, life, alpha: 0.8, shrink: 1, floor: false }); }
export function rise(x, y, z, color, count = 10) {
  for (let i = 0; i < n(count); i++) emit(ADD, { x: x + R(-0.7, 0.7), y: y + R(-0.3, 0.6), z: z + R(-0.7, 0.7), vy: R(1.2, 2.6), color, size: R(0.12, 0.28), life: R(0.6, 1.1), alpha: 0.9, shrink: 1, floor: false });
}
export function twinkle(x, y, z, color = 0xffe27a, count = 8) {
  for (let i = 0; i < n(count); i++) { const [vx, vy, vz] = sphereVel(3.5); emit(ADD, { x, y, z, vx, vy, vz, color, size: R(0.1, 0.22), life: R(0.3, 0.6), drag: 0.9, shrink: 1, floor: false }); }
  emit(ADD, { x, y, z, color, size: 1.2, life: 0.15, alpha: 0.8, grow: 4 });
}
export function flash(x, y, z, color, power = 60, dur = 0.15, dist = 14) {
  const l = lights.reduce((a, b) => (a.userData.t < b.userData.t ? a : b));
  l.position.set(x, y, z); l.color.set(color); l.distance = dist; l.userData = { t: dur, max: dur, base: power }; l.intensity = power;
}
export function explosion(x, y, z, radius = 3, color = 0xff8a2a) {
  flash(x, y + 1, z, color, 220 * radius / 3, 0.35, radius * 6);
  emit(ADD, { x, y, z, color: 0xfff2c0, size: radius * 2.4, life: 0.12, grow: radius * 10 });
  for (let i = 0; i < n(26); i++) { const [vx, vy, vz] = sphereVel(radius * 3.2);
    emit(ADD, { x: x + vx * 0.05, y: y + 0.4, z: z + vz * 0.05, vx, vy: Math.abs(vy) * 0.8, vz, color: [0xffd04a, 0xff8a2a, 0xff5a1a, 0xfff0a0][i % 4], size: R(0.9, 1.8) * radius / 3, grow: radius * 0.8, life: R(0.3, 0.6), drag: 0.86, floor: false }); }
  for (let i = 0; i < n(26); i++) { const [vx, vy, vz] = sphereVel(radius * 6); emit(ADD, { x, y: y + 0.5, z, vx, vy: Math.abs(vy) + 3, vz, color: 0xffcf6a, size: R(0.08, 0.16), life: R(0.5, 1.0), grav: 18, drag: 0.95, bounce: 0.45, shrink: 1 }); }
  smoke(x, y + 0.6, z, 0x2e2a24, 14, radius * 0.9);
  decal(x, z, radius * 0.9, 0x000000, scorchTex, 0.85);
  shockRing(x, z, radius * 2.2, color);
}
export function shockRing(x, z, r, color) {
  const m = new THREE.Mesh(new THREE.RingGeometry(0.7, 1, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  m.position.set(x, 0.12, z); G.scene.add(m); rings.push({ m, t: 0.4, max: 0.4, r });
}
const rings = [];
export function splat(x, z, color, size = 1.2) { decal(x, z, size, color, splatTex[Math.random() * splatTex.length | 0], 0.92); }
function decal(x, z, size, color, tex, opacity) {
  if (!G.level) return;
  const mat = new THREE.MeshStandardMaterial({ map: tex, color, transparent: true, opacity, roughness: 0.25, metalness: 0.1, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size * 2, size * 2), mat);
  m.rotation.x = -Math.PI / 2; m.rotation.z = Math.random() * 6.28; m.position.set(x, 0.035 + decals.length * 0.0004, z); m.renderOrder = 2;
  G.scene.add(m); decals.push({ m, t: 25, op: opacity });
  if (decals.length > (low() ? 40 : 90)) { const d = decals.shift(); G.scene.remove(d.m); d.m.geometry.dispose(); d.m.material.dispose(); }
}
export function swingArc(color = 0xffffff, big = false) {
  arcMesh.material.color.set(color); arcMesh.material.opacity = big ? 0.85 : 0.55; arcMesh.scale.setScalar(big ? 1.5 : 1);
  arcMesh.rotation.set(0, 0, 0.9); arcMesh.userData.t = 0.16;
}
export function enemyHitFlash(e) {
  if (!e.flashMesh) {
    e.flashMesh = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 10), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }));
    const r = e.boss ? e.r * 1.1 : e.def.r; e.flashMesh.scale.set(r * 1.3, r * 1.6, r * 1.3); e.flashMesh.position.y = r * 1.3; e.obj.add(e.flashMesh);
  }
  e.flashMesh.visible = true; e.flashT = 0.07;
}

/* ambient sewer dust + toxic bubbles near the player */
let ambT = 0;
function ambient(dt) {
  const P = G.player; if (!P || !G.level) return;
  ambT -= dt; if (ambT > 0) return; ambT = low() ? 0.12 : 0.05;
  const tox = G.level.def.toxicWater;
  emit(ADD, { x: P.x + R(-9, 9), y: R(0.3, 3.8), z: P.z + R(-9, 9), vx: R(-0.15, 0.15), vy: R(-0.05, 0.12), vz: R(-0.15, 0.15), color: tox ? 0xb8ff6a : 0xe8dcb0, size: R(0.04, 0.09), life: R(3, 6), alpha: 0.6, fadeIn: 0.3, floor: false });
  if (G.api.inWater) for (let k = 0; k < 2; k++) {
    const x = P.x + R(-10, 10), z = P.z + R(-10, 10);
    if (G.api.inWater(x, z)) emit(NORM, { x, y: -0.1, z, vy: R(0.3, 0.7), color: tox ? 0x9dff4a : 0x8aa070, size: R(0.12, 0.25), life: R(0.5, 1), alpha: 0.7, hard: 1, floor: false });
  }
}

/* ---------- update ---------- */
function step(sys, dt) {
  const L = sys.list; let w = 0;
  for (let i = 0; i < L.length; i++) {
    const p = L[i]; p.t -= dt; if (p.t <= 0) continue;
    p.vy -= p.grav * dt; const d = Math.pow(p.drag, dt * 60); p.vx *= d; p.vy *= p.grav ? 1 : d; p.vz *= d;
    p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.s += p.grow * dt;
    if (p.floor && p.y < 0.05) { p.y = 0.05; if (p.bounce) { p.vy = -p.vy * p.bounce; p.vx *= 0.7; p.vz *= 0.7; } else { p.vy = 0; p.vx *= 0.6; p.vz *= 0.6; } }
    L[w++] = p;
  }
  L.length = w;
  for (let i = 0; i < w; i++) {
    const p = L[i], k = p.t / p.max, age = 1 - k;
    sys.pos[i * 3] = p.x; sys.pos[i * 3 + 1] = p.y; sys.pos[i * 3 + 2] = p.z;
    sys.col[i * 3] = p.r; sys.col[i * 3 + 1] = p.g; sys.col[i * 3 + 2] = p.b;
    sys.size[i] = Math.max(0, p.shrink ? p.s * (0.3 + 0.7 * k) : p.s);
    sys.alpha[i] = p.a * Math.min(1, k * 2.5) * (p.fadeIn ? Math.min(1, age / p.fadeIn) : 1);
    sys.hard[i] = p.hard;
  }
  sys.geo.setDrawRange(0, w);
  for (const a of ['position', 'pcolor', 'size', 'alpha', 'hard']) sys.geo.attributes[a].needsUpdate = true;
}
export function updateVFX(dt) {
  if (!ADD) return;
  if (G.state === 'play') ambient(dt);
  step(ADD, dt); step(NORM, dt);
  for (const l of lights) { const u = l.userData; if (u.t > 0) { u.t -= dt; l.intensity = u.base * Math.max(0, u.t / u.max); } else l.intensity = 0; }
  for (let i = rings.length - 1; i >= 0; i--) { const r = rings[i]; r.t -= dt; const k = 1 - r.t / r.max; r.m.scale.setScalar(0.3 + k * r.r); r.m.material.opacity = 0.9 * (1 - k);
    if (r.t <= 0) { G.scene.remove(r.m); r.m.geometry.dispose(); r.m.material.dispose(); rings.splice(i, 1); } }
  for (let i = decals.length - 1; i >= 0; i--) { const d = decals[i]; d.t -= dt; if (d.t < 4) d.m.material.opacity = d.op * Math.max(0, d.t / 4);
    if (d.t <= 0) { G.scene.remove(d.m); d.m.geometry.dispose(); d.m.material.dispose(); decals.splice(i, 1); } }
  if (arcMesh.userData.t > 0) { arcMesh.userData.t -= dt; const k = 1 - arcMesh.userData.t / 0.16; arcMesh.rotation.z = 0.9 - k * 2.2; arcMesh.material.opacity *= 0.82; }
  else arcMesh.material.opacity = 0;
  for (const e of G.enemies) if (e.flashMesh && e.flashMesh.visible) { e.flashT -= dt; if (e.flashT <= 0) e.flashMesh.visible = false; }
}
export function clearVFX() {
  if (!ADD) return;
  ADD.list.length = 0; NORM.list.length = 0;
  decals.forEach(d => { G.scene.remove(d.m); d.m.geometry.dispose(); d.m.material.dispose(); }); decals.length = 0;
  rings.forEach(r => G.scene.remove(r.m)); rings.length = 0;
  lights.forEach(l => { l.intensity = 0; l.userData.t = 0; });
}

/* ---------- HUD hit marker ---------- */
let hmT = null;
export function hitMarker(kill) {
  const el = document.getElementById('hitmark'); if (!el) return;
  el.className = kill ? 'on kill' : 'on'; clearTimeout(hmT); hmT = setTimeout(() => el.className = '', kill ? 220 : 110);
}
export function screenFlash(color = 'rgba(255,240,200,.5)', ms = 120) {
  const el = document.getElementById('screenFlash'); if (!el) return;
  el.style.transition = 'none'; el.style.background = color; el.style.opacity = 1;
  requestAnimationFrame(() => { el.style.transition = `opacity ${ms}ms`; el.style.opacity = 0; });
}

/* ================= WEAPON + ABILITY EFFECTS ================= */
// a cone of particles fired in a direction (muzzle blasts, sprays)
export function spray(x, y, z, dx, dz, color, count = 10, speed = 10, spread = 0.35, size = 0.15, life = 0.35, glow = true, grav = 4) {
  for (let i = 0; i < n(count); i++) { const a = Math.atan2(dx, dz) + R(-spread, spread), v = speed * R(0.5, 1.1);
    emit(glow ? ADD : NORM, { x, y, z, vx: Math.sin(a) * v, vy: R(-0.3, 0.6) * v * spread, vz: Math.cos(a) * v, color, size: size * R(0.6, 1.3), life: life * R(0.6, 1.2), drag: 0.9, grav, shrink: 1, floor: false, hard: glow ? 0 : 1 }); }
}
// an ejected shotgun shell that bounces on the floor
export function shell(x, y, z, side) {
  emit(NORM, { x, y, z, vx: side[0] * R(2, 3.5), vy: R(3, 4.5), vz: side[1] * R(2, 3.5), color: 0xc83a2a, size: 0.11, life: 1.6, grav: 22, bounce: 0.45, drag: 0.98, hard: 1 });
}
// a flat ring of particles flying outward (shockwaves, power-ups)
export function energyRing(x, y, z, color, speed = 8, count = 28, size = 0.2) {
  for (let i = 0; i < n(count); i++) { const a = i / n(count) * Math.PI * 2; emit(ADD, { x, y, z, vx: Math.cos(a) * speed, vy: 0, vz: Math.sin(a) * speed, color, size, life: 0.45, drag: 0.9, shrink: 1, floor: false }); }
}
// jagged lightning between two points
export function zap(x1, y1, z1, x2, y2, z2, color = 0xc08aff, segs = 9) {
  let px = x1, py = y1, pz = z1;
  for (let k = 1; k <= segs; k++) { const t = k / segs, j = k === segs ? 0 : 0.35;
    const nx = x1 + (x2 - x1) * t + R(-j, j), ny = y1 + (y2 - y1) * t + R(-j, j), nz = z1 + (z2 - z1) * t + R(-j, j);
    for (let s = 0; s < 4; s++) { const u = s / 4; emit(ADD, { x: px + (nx - px) * u, y: py + (ny - py) * u, z: pz + (nz - pz) * u, color, size: 0.14, life: 0.12, alpha: 1, floor: false }); }
    px = nx; py = ny; pz = nz; }
}
// a column of light shooting up (heals, level ups, shields)
export function pillar(x, z, color, h = 3, count = 26) {
  for (let i = 0; i < n(count); i++) { const a = Math.random() * 6.28, r = R(0.2, 0.9); emit(ADD, { x: x + Math.cos(a) * r, y: R(0, 0.5), z: z + Math.sin(a) * r, vy: R(2, 5) * h / 3, color, size: R(0.12, 0.3), life: R(0.5, 0.9), drag: 0.97, shrink: 1, floor: false }); }
}
// sparks spread along a melee swing in front of the player
export function arcSparks(px, py, pz, aim, color, reach = 2.4, count = 16) {
  for (let i = 0; i < n(count); i++) { const a = aim + R(-0.9, 0.9), r = reach * R(0.55, 1); const x = px + Math.sin(a) * r, z = pz + Math.cos(a) * r;
    emit(ADD, { x, y: py + R(0.8, 1.6), z, vx: Math.cos(a) * R(-3, 3), vy: R(-1, 2), vz: -Math.sin(a) * R(-3, 3), color, size: R(0.08, 0.2), life: R(0.2, 0.4), drag: 0.88, shrink: 1, floor: false }); }
}
// a swirling spiral (dash, magic)
export function spiral(x, y, z, color, turns = 2, count = 24, r = 0.9) {
  for (let i = 0; i < n(count); i++) { const t = i / n(count), a = t * turns * Math.PI * 2; emit(ADD, { x: x + Math.cos(a) * r, y: y + t * 2, z: z + Math.sin(a) * r, vx: -Math.sin(a) * 2, vy: 1, vz: Math.cos(a) * 2, color, size: 0.18, life: 0.4 + t * 0.4, drag: 0.92, shrink: 1, floor: false }); }
}
