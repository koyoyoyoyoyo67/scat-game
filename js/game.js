import { THREE, G, WEAPONS, WEAPON_ORDER, LEVELS, NPCS, SECRETS, BOSSES, ARMOUR_TIERS, loadSave, writeSave, loadSettings, maxHp } from './data.js?v=19';
import { buildLevel, disposeLevel, moveCircle, tileAt, roomAt, randomSpot, openGate, revealSecret, updateWorld, CELL, WALL_H, blocked, lineClear, openWasherDoor, setN } from './world.js?v=19';
import { initPerf, updatePerf, setQuality, optimizeLevel } from './perf.js?v=19';
import { makePlayerModel, makeWeaponModel, animateWeapon, makeNPCModel, makeLabel, makeProp } from './entities.js?v=19';
import { spawnEnemy, spawnBoss, updateEnemies, updateSiege } from './ai.js?v=19';
import { attack, updateProjectiles, updateEProjectiles, updateHazards, updateFx, updatePickups, updateAllies, spawnFlush, registerAPI, dropPickup, giveXP, giveWeapon, burst, shake } from './combat.js?v=19';
import { initAudio, sfx, music } from './audio.js?v=19';
import { initUI, show, hideScreens, showHUD, updateHUD, setPrompt, hint, toast, hurtFlash, updatePops, clearPops, openDialog, showEnd } from './ui.js?v=19';
import { initMinimap, buildMinimap, updateMinimap, toggleBigMap } from './minimap.js?v=19';
import { initVFX, updateVFX, clearVFX } from './vfx.js?v=19';
import { eatDonut, updateBuffs, clearBuffs, camWobble, POWERS } from './powers.js?v=19';
import { initConsole, toggleConsole, updateConsole } from './console.js?v=19';
import { makeStrangeDonut } from './props.js?v=19';
import { buildSurface, updateSurface, townNPCs, surfaceBossDead } from './surface.js?v=19';
import { useAbility, updateAbilities, resetAbilities, buildBar } from './abilities.js?v=19';

/* ---------------- renderer ---------------- */
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.25;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
document.getElementById('view').appendChild(renderer.domElement);
G.renderer = renderer;
G.scene = new THREE.Scene();
G.camera = new THREE.PerspectiveCamera(66, innerWidth / innerHeight, 0.1, 200);
function applyQuality() { renderer.setPixelRatio(G.settings.quality === 'low' ? 1 : Math.min(1.5, devicePixelRatio)); renderer.setSize(innerWidth, innerHeight); setQuality(); }
addEventListener('resize', () => { G.camera.aspect = innerWidth / innerHeight; G.camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });

/* ---------------- input ---------------- */
const canvas = renderer.domElement;
function lock() {
  hideScreens(); G.wantLock = true;
  if (G.noLock) { if (G.level && G.state !== 'end') G.state = 'play'; return; }
  try { const p = canvas.requestPointerLock(); if (p && p.catch) p.catch(noLockFallback); } catch (e) { noLockFallback(); }
}
function noLockFallback() {
  G.noLock = true;
  if (G.level && G.state !== 'end') {
    G.state = 'play'; hideScreens();
    hint('Mouse lock is not available here, so just <b>move your mouse</b> to look around. Press <b>P</b> to pause.', 8);
  }
}
document.addEventListener('pointerlockchange', () => {
  G.locked = document.pointerLockElement === canvas;
  if (G.locked) { if (G.level && G.state !== 'end') { G.state = 'play'; hideScreens(); } }
  else if (G.state === 'play') { G.state = 'paused'; G.mouse.down = false; show('pauseMenu'); }
});
document.addEventListener('pointerlockerror', noLockFallback);
document.addEventListener('mousemove', e => {
  if (G.state !== 'play' || (!G.locked && !G.noLock)) return;
  G.yaw -= e.movementX * 0.0024 * G.settings.sens;
  G.pitch = Math.max(-1.3, Math.min(1.3, G.pitch + e.movementY * 0.002 * G.settings.sens));
});
canvas.addEventListener('mousedown', e => { if (e.button === 0) G.mouse.down = true; if (G.state === 'play' && !G.locked && !G.noLock) { try { const p = canvas.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch (e2) {} } });
addEventListener('mouseup', e => { if (e.button === 0) G.mouse.down = false; });
addEventListener('wheel', e => { if (G.state !== 'play') return; cycleWeapon(e.deltaY > 0 ? 1 : -1); });
addEventListener('keydown', e => {
  G.keys[e.code] = true;
  if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) G.jumpPressed = true; }
  if (e.code === 'KeyM' && G.state === 'play') toggleBigMap();
  if (G.state === 'dialog' && e.code === 'Escape') { exitDialog(); return; }
  if (e.code === 'KeyL' && G.dev && (G.state === 'play' || G.state === 'console')) { toggleConsole(); return; }
  if (G.state !== 'play') return;
  const n = +e.key; if (n >= 1 && n <= 6) equip(WEAPON_ORDER[n - 1]);
  if (e.code === 'KeyE') interact();
  if (!e.repeat && useAbility(e.code)) return;
  if (e.code === 'KeyK') devKey();
  if (e.code === 'KeyB' && G.dev && !e.repeat) toggleFly();
  if (e.code === 'Space' && G.dev && !e.repeat) { const now = performance.now(); if (now - (G.spaceTapT || 0) < 320) { G.spaceTapT = 0; toggleFly(); } else G.spaceTapT = now; } // double-tap Space to fly
  if (e.code === 'KeyQ') cycleWeapon(1);
  if (e.code === 'KeyP' || (e.code === 'Escape' && G.noLock)) { if (G.noLock) { G.state = 'paused'; G.mouse.down = false; show('pauseMenu'); } else document.exitPointerLock(); }
});
addEventListener('keyup', e => G.keys[e.code] = false);
addEventListener('blur', () => { G.keys = {}; G.mouse.down = false; });

function equip(w) {
  const P = G.player; if (!P || !G.save.weapons.includes(w) || P.weapon === w) { if (P && !G.save.weapons.includes(w)) toast("You don't have that one yet!"); return; }
  P.weapon = w; equipModel(); sfx('swing');
}
function cycleWeapon(d) {
  const own = WEAPON_ORDER.filter(w => G.save.weapons.includes(w)); const i = own.indexOf(G.player.weapon);
  equip(own[(i + d + own.length) % own.length]);
}
function equipModel() {
  const P = G.player; P.parts.holder.clear();
  const m = makeWeaponModel(P.weapon); P.parts.holder.add(m); P.parts.holder.rotation.x = Math.PI / 2;
  // first-person weapon in your hands
  G.viewmodel.clear();
  const v = makeWeaponModel(P.weapon); v.rotation.y = Math.PI; v.scale.setScalar(0.75); G.vmWeapon = v;
  const hand = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 10), new THREE.MeshToonMaterial({ color: 0x2a2218 }));
  hand.position.set(0, -0.05, 0.05);
  const at = G.save.armour && G.save.armour.body ? ARMOUR_TIERS[G.save.armour.body - 1] : null;
  const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.13, 0.6, 12), at ? new THREE.MeshStandardMaterial({ color: at.col, metalness: at.met, roughness: 0.35 }) : new THREE.MeshToonMaterial({ color: 0xffd23f }));
  sleeve.rotation.x = Math.PI / 2; sleeve.position.set(0, -0.05, 0.38);
  G.viewmodel.add(v, hand, sleeve);
  const fc = { shotgun: 0xffd27a, plunger: 0xffffff, toxic: 0x9dff4a, destroyer: 0xff6aff }[P.weapon] || 0xffd27a;
  G.muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), new THREE.MeshBasicMaterial({ color: fc, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
  G.muzzle.position.set(0, 0.03, -v.userData.tip * 0.75); G.muzzle.visible = false; G.viewmodel.add(G.muzzle);
  G.viewmodel.position.set(0.38, -0.36, -0.55);
}
function toggleDev() {
  const s = G.save;
  G.dev = !G.dev;
  if (G.dev) { G.devCoinsReal = s.coins; s.coins = 999999; G.god = true; G.player.hp = maxHp(); toast('DEV MODE ON'); hint('<b>DEV MODE</b><br>Infinite health, infinite coins and infinite ammo. Press <b>B</b> (or double-tap <b>Space</b>) to fly. Press <b>L</b> to open the developer console. Press <b>K</b> twice to turn Developer Mode off.', 6); }
  else { s.coins = G.devCoinsReal || 0; G.god = false; G.devDmg = 1; G.aimbot = false; G.freeze = false; G.noSpawn = false; G.fly = false; G.noclip = false; G.timeScale = 1; G.lowGrav = false; G.esp = G.tracers = G.espItems = false; G.devFov = 0; toast('DEV MODE OFF'); }
  sfx('level'); writeSave();
}

function toggleFly(on = !G.fly) {
  G.fly = on; const P = G.player; if (P) { P.vy = 0; if (!on) P.roll = 0; }
  if (P && !on && blocked(P.x, P.z)) { // landed on a tree or roof: hop to the nearest open ground
    for (let r = 1; r < 40; r++) { let done = false; for (let a = 0; a < 16; a++) { const x = P.x + Math.cos(a / 16 * 6.283) * r, z = P.z + Math.sin(a / 16 * 6.283) * r; if (!blocked(x, z) && !blocked(x + 0.5, z + 0.5) && !blocked(x - 0.5, z - 0.5)) { P.x = x; P.z = z; done = true; break; } } if (done) break; }
  }
  toast(on ? '🪽 FLY MODE ON' : 'FLY MODE OFF'); sfx(on ? 'power' : 'swing');
  if (on) hint('<b>FLY MODE</b><br><b>Space</b> fly up · <b>C</b> fly down · <b>Shift</b> fly faster · <b>B</b> or double-tap <b>Space</b> to land.', 6);
}
G.api.toggleFly = toggleFly;
G.api.travel = up => { if (up && !G.level.surface) { goSurface(); return true; } if (!up && G.level.surface) { goSewer(); return true; } return false; };

/* ---------------- level flow ---------------- */
function cleanup() {
  for (const list of [G.enemies, G.projectiles, G.eprojs, G.pickups, G.fx, G.hazards]) { list.forEach(o => { G.scene.remove(o.obj || o.mesh); if (o.edge) G.scene.remove(o.edge); }); list.length = 0; }
  G.npcs.forEach(n => G.scene.remove(n.obj)); G.npcs = [];
  G.allies.forEach(a => G.scene.remove(a.obj)); G.allies = [];
  if (G.player) G.scene.remove(G.player.obj);
  if (G.starLabel) { G.scene.remove(G.starLabel); G.starLabel = null; }
  G.player = null; G.boss = null; resetAbilities();
  disposeLevel();
  if (G.stash) { G.level = G.stash.level; G.stash.enemies.concat(G.stash.npcs).forEach(o => G.scene.remove(o.obj)); G.stash.pickups.forEach(p => G.scene.remove(p.mesh)); disposeLevel(); G.stash = null; }
  setN(168);
  clearPops(); clearVFX(); setPrompt(null); toggleBigMap(false);
}
function startLevel(idx) {
  try { startLevelInner(idx); }
  catch (e) {
    console.error(e);
    try { cleanup(); } catch (e2) {}
    showHUD(false); G.state = 'menu'; show('levelSelect');
    alert('Oops, that sewer failed to load: ' + e.message + '\nPlease try again, and tell Dia this message if it keeps happening.');
  }
}
function startLevelInner(idx) {
  initAudio(); cleanup(); clearBuffs();
  G.levelIdx = idx; G.time = 0; G.shake = 0;
  const L = buildLevel(idx), s = G.save;
  buildMinimap();
  const { obj, parts } = makePlayerModel(); G.scene.add(obj);
  G.player = { obj, parts, x: L.start.wx, z: L.start.wz, y: 0, vy: 0, kx: 0, kz: 0, vx: 0, vz: 0, hp: maxHp(), weapon: s.weapons.includes(s.lastWeapon) ? s.lastWeapon : 'pipe',
    aim: 0, cd: 0, swing: 0, recoil: 0, inv: 1, roll: 0, rollCd: 0, dead: false, walk: 0, hurtT: 0 };
  G.yaw = 0; G.pitch = 0; G.startCoins = s.coins;
  // face the first corridor
  const r1 = L.rooms[1]; G.yaw = Math.atan2(r1.wx - L.start.wx, r1.wz - L.start.wz);
  equipModel();
  // NPCs have moved out around the sewer (the big room now holds the staircase to the surface)
  const npcRoom = L.rooms.find(r => r.type === 'npc');
  const bath = L.rooms.find(r => r.type === 'bathroom');
  const spotFor = (id, i) => {
    const R0 = npcRoom;
    if (id === 'carl') return [(R0.x + 3) * CELL, R0.wz - 3, Math.PI / 2];                 // his shop stall on the west wall
    if (id === 'plunger') return [(R0.x + R0.w - 3) * CELL, R0.wz + 3, -Math.PI / 2];       // the upgrade bench on the east wall
    if (id === 'steve') return [L.start.wx + 4, L.start.wz + 3];                            // waiting right where you start
    if (id === 'rat' && bath) { const s = randomSpot(bath, 2.2); return [s.x, s.z]; }      // hiding by the toilets
    if (id === 'flush' && L.laundryRoom) { const s = randomSpot(L.laundryRoom, 2.5); return [s.x, s.z]; } // patrolling the laundry
    const a = i * 1.7 + 0.4; return [R0.wx + Math.cos(a) * 7, R0.wz + Math.sin(a) * 7];
  };
  LEVELS[idx].npcs.forEach((id, i) => {
    const [x, z, rot] = spotFor(id, i);
    const o = makeNPCModel(id); const lab = makeLabel(NPCS[id].name, NPCS[id].col); lab.position.y = id === 'rat' ? 2.4 : 3; o.add(lab);
    o.position.set(x, 0, z); if (rot !== undefined) o.rotation.y = rot; G.scene.add(o); G.npcs.push({ id, obj: o, x, z, t: Math.random() * 5 });
    if (id === 'carl' || id === 'plunger') addStall(L, x, z, rot, id === 'carl' ? 0xc83a3a : 0x3a7ac8);
  });
  addStaircase(L, npcRoom);
  // secret chest
  const sr = L.secretRoom, chest = makeProp('chest'); chest.position.set(sr.wx, 0, sr.wz); G.scene.add(chest);
  const looted = !!s.secrets[idx]; if (looted) chest.userData.lid.rotation.x = -1.8;
  G.pickups.push({ kind: 'chest', mesh: chest, x: sr.wx, z: sr.wz, opened: looted });
  // donuts in the bathroom
  L.rooms.filter(r => r.type === 'bathroom').forEach(r => { for (let k = 0; k < 6; k++) { const sp = randomSpot(r, 2.5); const d = dropPickup('donut', sp.x, sp.z); d.vx = d.vz = 0; d.vy = 0; } });
  // donuts scattered in the fridge room (and a few hidden in the laundry)
  [[L.fridgeRoom, 6], [L.laundryRoom, 3], [L.hiddenRoom, 2]].forEach(([r, n]) => { if (r) for (let k = 0; k < n; k++) { const sp = randomSpot(r, 1.5); const d = dropPickup('donut', sp.x, sp.z); d.vx = d.vz = 0; d.vy = 0; } });
  // hidden maintenance room treasure (rare weapon + secret mission)
  if (L.hiddenRoom) {
    const hr = L.hiddenRoom, hc = makeProp('chest'); hc.position.set(hr.wx, 0, hr.wz); hc.rotation.y = Math.PI / 4; G.scene.add(hc);
    const done = !!(s.hiddenLoot && s.hiddenLoot[idx]); if (done) hc.userData.lid.rotation.x = -1.8;
    G.pickups.push({ kind: 'chest', mesh: hc, x: hr.wx, z: hr.wz, opened: done, hidden: true });
  }
  // nervous NPCs hiding from the Scatlings
  const hide = (id, r, spot) => {
    if (!r) return; const x = spot ? spot[0] * CELL + 1 : randomSpot(r, 2).x, z = spot ? spot[1] * CELL + 1 : randomSpot(r, 2).z;
    const o = makeNPCModel(id); const lab = makeLabel(NPCS[id].name, NPCS[id].col); lab.position.y = 2.6; o.add(lab);
    o.position.set(x, 0, z); G.scene.add(o); G.npcs.push({ id, obj: o, x, z, t: Math.random() * 5, hiding: true });
  };
  hide('norman', L.fridgeRoom, L.fridgeRoom && L.fridgeRoom.normanSpot);
  hide('sheila', L.laundryRoom);
  // Scatlings patrolling the new areas (they investigate noise and chase you when they spot you)
  [[L.laundryRoom, 3], [L.fridgeRoom, 4]].forEach(([r, n]) => {
    if (!r) return;
    for (let k = 0; k < n + Math.floor(idx / 2); k++) { const sp = randomSpot(r, 2); spawnEnemy(pickType(LEVELS[idx].pool), sp.x, sp.z, r, { state: 'patrol', spawnT: 0.01 }); }
  });
  G.objective = 'Explore the sewer and clear the Scatling rooms';
  showHUD(true); music('level');
  G.state = 'paused'; show('clickToPlay');
  if (LEVELS[idx].tutorial && !s.beaten[0]) setTimeout(() => hint('<b>Welcome to the sewers!</b><br>WASD to move, mouse to look, <b>click</b> to bonk with your Rusty Pipe. <b>Shift</b> sprints, <b>C</b> rolls out of danger, <b>Space</b> jumps over shockwaves.', 9), 600);
  else setTimeout(() => hint(`<b>${LEVELS[idx].name}</b><br>Clear every Scatling room to open the boss gate. The big room has a <b>staircase up to the surface</b>.`, 6), 600);
}

/* ---------------- the staircase up to the surface ---------------- */
function addStall(L, x, z, rot, col) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rot; L.group.add(g);
  const wood = new THREE.MeshStandardMaterial({ color: 0x6a4a2a, roughness: 0.85 });
  const counter = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.0, 0.9), wood); counter.position.set(0, 0.5, 1.2); g.add(counter);
  for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 3), wood); p.position.set(s * 1.6, 1.5, 1.5); g.add(p); }
  const roof = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.08, 1.8), new THREE.MeshStandardMaterial({ color: col, roughness: 0.7 })); roof.position.set(0, 3.0, 1.0); roof.rotation.x = -0.25; g.add(roof);
  const l = new THREE.PointLight(0xffd090, 18, 8, 1.6); l.position.set(0, 2.6, 1.4); g.add(l);
}
function addStaircase(L, r) {
  const ci = Math.floor(r.cx), cj = Math.floor(r.cy);
  for (let j = cj - 1; j <= cj; j++) for (let i = ci - 1; i <= ci; i++) L.grid[j * 168 + i] = 5;
  const x = ci * CELL, z = cj * CELL, g = new THREE.Group(); g.position.set(x, 0, z); L.group.add(g);
  const stone = new THREE.MeshStandardMaterial({ color: 0x8a8478, roughness: 0.9 }), rail = new THREE.MeshStandardMaterial({ color: 0x8a6a3a, roughness: 0.5, metalness: 0.6 });
  const col = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, WALL_H, 12), rail); col.position.y = WALL_H / 2; g.add(col);
  const n = 18;
  for (let k = 0; k < n; k++) { // a spiral staircase winding up into the ceiling
    const a = k / n * Math.PI * 2.4, h = 0.2 + k * (WALL_H - 0.2) / n;
    const st = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.18, 0.7), stone); st.position.set(Math.cos(a) * 1.15, h, Math.sin(a) * 1.15); st.rotation.y = -a; g.add(st);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.9), rail); post.position.set(Math.cos(a) * 1.95, h + 0.45, Math.sin(a) * 1.95); g.add(post);
  }
  // daylight pouring down through a hole in the ceiling
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 2.6, WALL_H, 20, 1, true), new THREE.MeshBasicMaterial({ color: 0xfff2c0, transparent: true, opacity: 0.13, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  shaft.position.y = WALL_H / 2; g.add(shaft);
  const hole = new THREE.Mesh(new THREE.CircleGeometry(2.1, 20), new THREE.MeshBasicMaterial({ color: 0xcfe8ff })); hole.rotation.x = Math.PI / 2; hole.position.y = WALL_H - 0.02; g.add(hole);
  const sun = new THREE.PointLight(0xfff0c0, 60, 14, 1.4); sun.position.y = WALL_H - 0.6; g.add(sun);
  const lab = makeLabel('⬆ TO THE SURFACE ⬆', '#ffe9a0'); lab.position.y = WALL_H - 1.0; lab.scale.set(6, 1.1, 1); g.add(lab);
  L.inter.push({ type: 'stairsUp', x, z, shaft });
}
/* loading screen shown while a big area is built, so the game never freezes */
const wait = ms => new Promise(r => setTimeout(r, ms));
function loadScreen(title, sub) {
  let el = document.getElementById('loadScreen');
  if (!el) { el = document.createElement('div'); el.id = 'loadScreen'; document.body.appendChild(el); }
  el.innerHTML = `<div class="lsT">${title}</div><div class="lsS">${sub}</div><div class="lsB"><i></i></div>`; el.style.display = 'flex';
}
async function warmUp() { // prepare every material in the background, then draw one frame
  try { if (renderer.compileAsync) await renderer.compileAsync(G.scene, G.camera); else renderer.compile(G.scene, G.camera); } catch (e) { console.warn(e); }
  updateCamera(0.016); renderer.shadowMap.needsUpdate = true; renderer.render(G.scene, G.camera); await wait(30);
}
function doneLoading() {
  const el = document.getElementById('loadScreen'); if (el) el.style.display = 'none';
  G.loading = false; G.keys = {}; clock.getDelta();
  if (!G.locked && !G.noLock) { G.state = 'paused'; show('pauseMenu'); } else G.state = 'play';
}
/* the sewer is kept (stashed) while you are up top, so all your progress is still there when you come back down */
async function goSurface() {
  if (G.loading) return;
  if (G.boss && !G.boss.dead) { toast("You can't leave during a boss fight!"); return; }
  const P = G.player, L = G.level;
  G.loading = true; G.state = 'loading'; G.keys = {}; G.mouse.down = false;
  loadScreen('☀️ CLIMBING UP TO THE SURFACE', 'Building the swamp, the town and the wilds...'); await wait(60);
  try {
  for (const list of [G.projectiles, G.eprojs, G.hazards, G.fx]) { list.forEach(o => { G.scene.remove(o.obj || o.mesh); if (o.edge) G.scene.remove(o.edge); }); list.length = 0; }
  G.stash = { level: L, enemies: G.enemies, pickups: G.pickups, npcs: G.npcs, boss: G.boss, x: P.x, z: P.z + 3.5, yaw: G.yaw, fog: G.scene.fog, bg: G.scene.background, obj: G.objective };
  G.scene.remove(L.group); G.enemies.forEach(e => G.scene.remove(e.obj)); G.pickups.forEach(p => G.scene.remove(p.mesh)); G.npcs.forEach(n => G.scene.remove(n.obj));
  if (G.starLabel) G.starLabel.visible = false;
  G.enemies = []; G.pickups = []; G.npcs = []; G.boss = null;
  clearVFX(); clearPops(); toggleBigMap(false);
  const S = buildSurface(); buildMinimap(); townNPCs();
  loadScreen('☀️ CLIMBING UP TO THE SURFACE', 'Getting the graphics ready...'); await wait(30);
  P.x = S.plaza.x; P.z = S.plaza.z; P.vx = P.vz = P.kx = P.kz = 0; P.y = 0; P.vy = 0; P.inv = 1.5; G.yaw = Math.PI;
  G.allies.forEach(a => { a.x = P.x - 1.5; a.z = P.z; });
  if (G.level.surface) { optimizeLevel(S); await warmUp(); }
  sfx('flush'); sfx('level'); hint('☀️ <b>THE SURFACE!</b><br>Welcome to <b>Muddlebury</b>. Talk to <b>Mayor Muckworth</b> for missions and <b>Mystic Mabel</b> to buy abilities. Head out to the swamp, the frozen tundra, the toxic wasteland and the glowing mushroom forest. Five big bosses lurk out there.', 9);
  G.api.vfx.screenFlash('rgba(255,250,220,.8)', 900);
  } catch (e) { console.error(e); hint('⚠️ The surface hit an error: <b>' + e.message + '</b><br>Tell Dia this message!', 15); }
  doneLoading();
}
async function goSewer() {
  if (G.loading) return;
  const st = G.stash; if (!st) return;
  if (G.boss && !G.boss.dead) { toast("You can't leave during a boss fight!"); return; }
  G.loading = true; G.state = 'loading'; G.keys = {}; G.mouse.down = false;
  loadScreen('🪜 HEADING BACK DOWN', 'Into the sewers...'); await wait(60);
  try {
  for (const list of [G.enemies, G.projectiles, G.eprojs, G.pickups, G.fx, G.hazards]) { list.forEach(o => { G.scene.remove(o.obj || o.mesh); if (o.edge) G.scene.remove(o.edge); }); list.length = 0; }
  G.npcs.forEach(n => G.scene.remove(n.obj));
  disposeLevel(); setN(168); clearVFX(); clearPops(); toggleBigMap(false);
  G.level = st.level; G.scene.add(st.level.group); G.scene.fog = st.fog; G.scene.background = st.bg;
  G.enemies = st.enemies; G.pickups = st.pickups; G.npcs = st.npcs; G.boss = st.boss; G.objective = st.obj;
  G.enemies.forEach(e => G.scene.add(e.obj)); G.pickups.forEach(p => G.scene.add(p.mesh)); G.npcs.forEach(n => G.scene.add(n.obj));
  const P = G.player; P.x = st.x; P.z = st.z; P.vx = P.vz = P.kx = P.kz = 0; P.y = 0; P.vy = 0; P.inv = 1; G.yaw = 0;
  G.allies.forEach(a => { a.x = P.x - 1.5; a.z = P.z; });
  G.stash = null; buildMinimap(); music('level');
  await warmUp();
  sfx('flush'); toast('BACK IN THE SEWERS');
  } catch (e) { console.error(e); hint('⚠️ Going down hit an error: <b>' + e.message + '</b>', 15); }
  doneLoading();
}
function quitToMenu() {
  if (G.player) G.save.lastWeapon = G.player.weapon;
  writeSave(); cleanup(); music('off');
  G.state = 'menu'; showHUD(false);
  if (document.pointerLockElement) document.exitPointerLock();
  show('menu');
}
function endLevel() {
  const s = G.save, idx = G.levelIdx; s.lastWeapon = G.player.weapon; writeSave();
  G.state = 'end'; if (document.pointerLockElement) document.exitPointerLock();
  sfx('flush');
  if (idx === LEVELS.length - 1) { s.won = true; writeSave(); showEnd('victory'); }
  else showEnd('done', { boss: BOSSES[LEVELS[idx].boss].name, coins: s.coins - G.startCoins });
}
function playerDied() {
  G.save.lastWeapon = G.player.weapon; writeSave();
  G.player.obj.rotation.x = -Math.PI / 2; G.player.obj.position.y = 0.4;
  setTimeout(() => { if (!G.player || !G.player.dead) return; G.state = 'end'; if (document.pointerLockElement) document.exitPointerLock(); showEnd('death'); }, 1600);
}
function enterDialog() { G.state = 'dialog'; G.mouse.down = false; G.keys = {}; if (document.pointerLockElement) document.exitPointerLock(); }
function exitDialog() { writeSave(); lock(); }

/* ---------------- interaction ---------------- */
function nearestInteract() {
  const P = G.player; let best = null, bd = 3.2;
  for (const n of G.npcs) { const d = Math.hypot(n.x - P.x, n.z - P.z); if (d < bd) { bd = d; best = { type: 'npc', n, text: `<kbd>E</kbd>Talk to ${NPCS[n.id].name}` }; } }
  for (const p of G.pickups) {
    if (p.kind === 'chest' && !p.opened) { const d = Math.hypot(p.x - P.x, p.z - P.z); if (d < 2.8) best = { type: 'chest', p, text: '<kbd>E</kbd>Open the treasure chest' }; }
    if (p.kind === 'exit') { const d = Math.hypot(p.x - P.x, p.z - P.z); if (d < 2.8) best = { type: 'exit', p, text: '<kbd>E</kbd>Climb the ladder' }; }
  }
  const TXT = { strange: '<kbd>E</kbd>Eat the strange donut? 🍩', fridge: '<kbd>E</kbd>Open the fridge 🥛', vending: '<kbd>E</kbd>Thump the vending machine', washerDoor: '<kbd>E</kbd>Shove the washing machines aside', stairsUp: '<kbd>E</kbd>Climb the stairs up to the SURFACE ☀️', stairsDown: '<kbd>E</kbd>Go back down to the sewers' };
  let id = 99;
  for (const o of (G.level.inter || [])) {
    if (o.eaten || o.opened || o.done || (o.type === 'vending' && o.uses <= 0)) continue;
    const d = Math.hypot(o.x - P.x, o.z - P.z), lim = o.type === 'strange' ? 3.3 : o.type === 'washerDoor' ? 4 : o.type.startsWith('stairs') ? 3.8 : 2.6;
    if (d < lim && d < id) { id = d; best = { type: 'inter', o, text: TXT[o.type] }; }
  }
  return best;
}
function interact() {
  const it = nearestInteract(); if (!it) return;
  if (it.type === 'npc') openDialog(it.n.id);
  else if (it.type === 'chest') openChest(it.p);
  else if (it.type === 'exit') endLevel();
  else if (it.type === 'inter') useInteractable(it.o);
}
const R = (a, b) => a + Math.random() * (b - a);
function useInteractable(o) {
  const s = G.save, P = G.player, idx = G.levelIdx, V = G.api.vfx;
  if (o.type === 'stairsUp') return goSurface();
  if (o.type === 'stairsDown') return goSewer();
  if (o.type === 'strange') { o.eaten = true; G.scene.remove(o.mesh); o.mesh.parent && o.mesh.parent.remove(o.mesh); eatDonut(o.x, o.z); return; }
  if (o.type === 'washerDoor') {
    openWasherDoor(o); sfx('thump'); sfx('crumble'); shake(0.35); toast('SECRET MAINTENANCE ROOM!');
    hint('You shoved the washing machines aside and found a <b>hidden maintenance room</b>!', 5);
    return;
  }
  if (o.type === 'vending') {
    o.uses--; sfx('clunk'); shake(0.15);
    const roll = Math.random();
    if (o.uses < 0 || roll < 0.45) { toast(['OUT OF ORDER', 'IT ATE YOUR COIN', 'BZZZT... NOTHING', 'IT JUST HUMS AT YOU'][Math.random() * 4 | 0]); return; }
    sfx('vend');
    const fx = o.x, fz = o.z;
    if (roll < 0.65) { dropPickup('donut', fx, fz); toast('A donut fell out!'); }
    else if (roll < 0.85) { for (let k = 0; k < 5; k++) dropPickup('coin', fx, fz, { value: 3 + idx * 2 }); toast('Coins came pouring out!'); }
    else { P.hp = Math.min(maxHp(), P.hp + 15); toast('🥤 SEWER SODA! +15 health'); V.rise(P.x, 0.6, P.z, 0x3ad6ff, 10); }
    if (o.uses <= 0) setTimeout(() => toast('The vending machine is completely empty now.'), 1200);
    return;
  }
  if (o.type === 'fridge') {
    o.opened = true; o.f.target = 1; o.f.idle = false; sfx('creak');
    V.smoke(o.f.x + Math.sin(o.f.rot) * 1.1, 1.6, o.f.z + Math.cos(o.f.rot) * 1.1, 0xe8f4ff, 8, 0.8);
    const rare = Math.random() < (o.loot ? 0.35 : 0.07), roll = Math.random();
    const fx = o.x, fz = o.z;
    if (rare) {
      const pool = ['shotgun', 'plunger', 'toxic', 'sword'].filter(w => !s.weapons.includes(w));
      if (pool.length) { const w = pool[Math.random() * pool.length | 0]; dropPickup('weapon', fx, fz, { weapon: w }); toast('🌟 RARE FIND IN THE FRIDGE!'); }
      else { for (let k = 0; k < 12; k++) dropPickup('coin', fx, fz, { value: Math.round(25 * (1 + idx * 0.5)) }); toast('🌟 A FRIDGE FULL OF COINS!'); }
      sfx('level'); V.twinkle(fx, 1.5, fz, 0xffd23f, 30); return;
    }
    if (roll < 0.35) { const n = 4 + (o.loot ? 4 : 0); for (let k = 0; k < n; k++) dropPickup('coin', fx, fz, { value: Math.round(R(4, 10) * (1 + idx * 0.5)) }); toast('Frozen coins!'); }
    else if (roll < 0.55) { dropPickup('ammo', fx, fz); dropPickup('ammo', fx, fz); toast('Chilled ammo!'); }
    else if (roll < 0.7) { dropPickup('donut', fx, fz); toast('A cold donut!'); }
    else if (roll < 0.88) { // fresh milk: a power-up with no sickness!
      const keys = Object.keys(POWERS), p = keys[Math.random() * keys.length | 0];
      G.buff.power = p; G.buff.pMax = G.buff.pT = R(15, 22); sfx('power');
      toast(`🥛 GLOWING MILK: ${POWERS[p].name.toUpperCase()}!`); V.screenFlash('rgba(240,248,255,.5)', 500);
    } else { toast('Just some very old cheese. Phew, that STINKS.'); V.smoke(fx, 1.2, fz, 0x9adf4a, 10, 1.2); sfx('fart'); }
    return;
  }
}
/* Scatlings hiding in washing machines jump out at you */
G.api.washerAmbush = w => {
  const t = ['baby', 'speed', 'toxic', 'skeleton', 'exploder'][Math.random() * 5 | 0];
  const x = w.x + Math.sin(w.rot) * 1.6, z = w.z + Math.cos(w.rot) * 1.6;
  const e = spawnEnemy(t, x, z, null, { spawnT: 0.05 });
  sfx('thump'); sfx('roar'); shake(0.2);
  if (e) { e.kx = Math.sin(w.rot) * 10; e.kz = Math.cos(w.rot) * 10; G.api.vfx.goo(x, 1, z, 0xd8d8d0, 12, 6); toast('SOMETHING JUMPED OUT OF THE WASHER!'); }
};
function onMilk(P) {
  const A = G.level && G.level.anim; if (!A || P.y > 0.1) return false;
  for (const m of A.milk) if ((m.x - P.x) ** 2 + (m.z - P.z) ** 2 < m.r * m.r) { if (!G.milkHint) { G.milkHint = true; toast('Whoa! Slippery glowing milk!'); } return true; }
  return false;
}
function aimAssist(P, dt) {
  let best = null, bs = 0.55;
  const ex = Math.sin(G.yaw), ez = Math.cos(G.yaw);
  for (const e of G.enemies) {
    if (e.dead || e.spawnT > 0.2) continue;
    const dx = e.x - P.x, dz = e.z - P.z, d = Math.hypot(dx, dz); if (d > 30 || d < 0.5) continue;
    let da = Math.atan2(dx, dz) - G.yaw; da = Math.atan2(Math.sin(da), Math.cos(da));
    const sc = Math.abs(da) + d * 0.004;
    if (sc < bs && lineClear(P.x, P.z, e.x, e.z)) { bs = sc; best = { e, da, d }; }
  }
  if (!best) return;
  const k = Math.min(1, dt * (G.mouse.down ? 14 : 5));
  G.yaw += best.da * k;
  const ty = (best.e.boss ? 2.5 : best.e.r * 1.4), want = Math.atan2((P.y + 1.65) - ty, best.d);
  G.pitch += (want - G.pitch) * k * 0.6;
}
let devTapT = 0;
function devKey() {
  const now = performance.now();
  if (now - devTapT < 1500) { devTapT = 0; toggleDev(); }
  else { devTapT = now; toast(G.dev ? 'Press K again to turn Developer Mode OFF' : 'Press K again to enter Developer Mode'); }
}
function openHiddenChest(p) {
  const s = G.save, idx = G.levelIdx;
  p.opened = true; p.mesh.userData.lid.rotation.x = -1.8; sfx('level'); burst(p.x, 1, p.z, 0xffd23f, 30, 8);
  s.hiddenLoot = s.hiddenLoot || {}; s.hiddenLoot[idx] = true;
  const pool = ['shotgun', 'plunger', 'toxic', 'sword', ...(idx >= 3 ? ['destroyer'] : [])].filter(w => !s.weapons.includes(w));
  if (pool.length) giveWeapon(pool[Math.random() * pool.length | 0]);
  for (let k = 0; k < 12; k++) dropPickup('coin', p.x, p.z + 1, { value: Math.round(15 * (1 + idx)) });
  s.secretMissions = s.secretMissions || {};
  if (!s.secretMissions[idx]) s.secretMissions[idx] = { state: 'active', count: 0 };
  toast('🔧 MAINTENANCE STASH!');
  hint('🧺 <b>SECRET MISSION: Laundry Day</b><br>A note in the chest says: "Wash away 8 <b>Stinky Scatlings</b> (the ones with flies and a green glow). Reward: lots of coins."', 9);
  giveXP(60 + idx * 30); writeSave();
}
function openChest(p) {
  if (p.hidden) return openHiddenChest(p);
  const s = G.save, idx = G.levelIdx, R = SECRETS[idx];
  p.opened = true; p.mesh.userData.lid.rotation.x = -1.8; sfx('level'); burst(p.x, 1, p.z, 0xffd23f, 30, 8);
  s.secrets[idx] = true;
  for (let k = 0; k < 10; k++) dropPickup('coin', p.x, p.z + 1, { value: Math.round(R.coins / 10) });
  if (idx === 0) dropPickup('tp', p.x + 1, p.z + 1);
  if (R.weapon && !s.weapons.includes(R.weapon)) giveWeapon(R.weapon);
  if (R.upg) s.upg[R.upg]++;
  giveXP(40 + idx * 30);
  toast('SECRET TREASURE!'); hint(R.text, 7);
  writeSave();
}
function revealSecretFx() {
  revealSecret();
  if (!G.starLabel && !G.level.secretBroken) {
    const [i, j] = G.level.crackCells[1] || G.level.crackCells[0];
    G.starLabel = makeLabel('★ SECRET ★', '#ffe14a'); G.starLabel.position.set(i * CELL + 1, 4, j * CELL + 1); G.starLabel.scale.set(5, 0.95, 1); G.scene.add(G.starLabel);
  }
}

/* ---------------- player ---------------- */
function updatePlayer(dt) {
  const P = G.player, k = G.keys;
  P.cd -= dt; P.inv -= dt; P.rollCd -= dt; P.hurtT -= dt; P.recoil = Math.max(0, P.recoil - dt);
  if (P.dead) return;
  const fx = Math.sin(G.yaw), fz = Math.cos(G.yaw), rx = -Math.cos(G.yaw), rz = Math.sin(G.yaw);
  let mx = 0, mz = 0;
  if (k.KeyW || k.ArrowUp) { mx += fx; mz += fz; } if (k.KeyS || k.ArrowDown) { mx -= fx; mz -= fz; }
  if (k.KeyD || k.ArrowRight) { mx += rx; mz += rz; } if (k.KeyA || k.ArrowLeft) { mx -= rx; mz -= rz; }
  const l = Math.hypot(mx, mz); if (l > 0) { mx /= l; mz /= l; }
  const t = tileAt(P.x, P.z), wet = t === 2 && P.y < 0.2;
  const sprinting = (k.ShiftLeft || k.ShiftRight) && l > 0 && (P.y === 0 || G.fly);
  const target = G.fly ? 7.0 * (sprinting ? 4.5 : 1.8) * G.mods.speed : 7.0 * (sprinting ? 1.55 : 1) * (wet ? 0.6 : 1) * G.mods.speed * (G.chillT > 0 ? 0.55 : 1); // Shift makes flying REALLY fast
  if (!G.fly && (k.KeyC || k.ControlLeft || k.AltLeft) && P.rollCd <= 0 && P.roll <= 0) {
    P.roll = 0.34; P.rollCd = 0.75; P.inv = Math.max(P.inv, 0.38); P.rollDir = l > 0 ? [mx, mz] : [fx, fz]; sfx('roll');
  }
  if (G.dashT > 0) { P.vx = G.dashDir[0] * 30; P.vz = G.dashDir[1] * 30; }
  else if (P.roll > 0) { P.roll -= dt; P.vx = P.rollDir[0] * 17; P.vz = P.rollDir[1] * 17; }
  else { // smooth acceleration, less control in the air
    const accel = G.fly ? 9 : P.y > 0 ? 6 : l > 0 ? 14 : 18, a = 1 - Math.exp(-accel * G.mods.accel * (onMilk(P) ? 0.15 : 1) * dt);
    P.vx += (mx * target - P.vx) * a; P.vz += (mz * target - P.vz) * a;
  }
  // jumping: a little forgiveness at ledges, buffered presses, hold for a higher jump
  P.coyote = P.y <= 0 ? 0.12 : (P.coyote || 0) - dt;
  if (G.jumpPressed) { P.jumpBuf = 0.15; G.jumpPressed = false; } else P.jumpBuf = (P.jumpBuf || 0) - dt;
  if (!G.fly && P.jumpBuf > 0 && P.coyote > 0 && P.roll <= 0) { P.vy = 8.8 * G.mods.jump; P.coyote = 0; P.jumpBuf = 0; sfx('jump'); }
  const wasAir = P.y > 0;
  if (G.fly) { // dev fly mode: Space up, Ctrl down, no gravity
    const up = (k.Space ? 1 : 0) - (k.KeyC ? 1 : 0), top = G.level.surface ? 60 : WALL_H - 1.9;
    P.vy += (up * 9 * ((k.ShiftLeft || k.ShiftRight) ? 2.8 : 1) - P.vy) * Math.min(1, dt * 8); P.y = Math.max(0, Math.min(top, P.y + P.vy * dt)); if (P.y === 0 && P.vy < 0) P.vy = 0;
  } else { P.vy -= (P.vy > 0 && k.Space ? 19 : 30) * (G.lowGrav ? 0.3 : 1) * dt; P.y = Math.max(0, P.y + P.vy * dt); }
  if (P.y === 0) { if (wasAir) { G.landDip = Math.min(0.25, Math.abs(P.vy) * 0.025); sfx('step'); } P.vy = 0; }
  if (G.fly && G.level.surface && P.y > 9) { P.x = Math.max(4, Math.min(G.level.worldSize - 4, P.x + (P.vx + P.kx) * dt)); P.z = Math.max(4, Math.min(G.level.worldSize - 4, P.z + (P.vz + P.kz) * dt)); } // soar over the treetops
  else if (G.noclip) { P.x = Math.max(2, Math.min((G.level.worldSize || 336) - 2, P.x + (P.vx + P.kx) * dt)); P.z = Math.max(2, Math.min((G.level.worldSize || 336) - 2, P.z + (P.vz + P.kz) * dt)); } // walk through walls
  else moveCircle(P, (P.vx + P.kx) * dt, (P.vz + P.kz) * dt, 0.45);
  const damp = Math.pow(0.002, dt); P.kx *= damp; P.kz *= damp;
  const speedNow = Math.hypot(P.vx, P.vz);
  P.stepT = (P.stepT || 0) - dt * speedNow;
  if (P.y === 0 && speedNow > 1.5 && P.stepT <= 0) { P.stepT = 2.6; sfx(wet ? 'splash' : 'step'); if (sprinting) G.noise = { x: P.x, z: P.z, r: 8, t: 0.3 }; }
  const fov = (G.devFov || 68) + (sprinting ? (G.fly ? 18 : 6) : 0) + (G.dashT > 0 ? 22 : 0); G.camera.fov += (fov - G.camera.fov) * Math.min(1, dt * 8); G.camera.updateProjectionMatrix();
  if (wet && G.level.def.toxicWater) { P.acid = (P.acid || 0) + dt * 6 * (1 + G.levelIdx * 0.2); if (P.acid > 3) { G.api.hurtPlayer(P.acid, P.x, P.z, true); P.acid = 0; if (!P.wetHint) { P.wetHint = true; hint('Ouch! That green water is <b>toxic</b>. Stay out of it, or jump over it.'); } } }
  P.aim = G.yaw;
  if (G.aimbot) aimAssist(P, dt);
  if (G.mouse.down && P.cd <= 0 && P.roll <= 0) attack(P);
  // animation
  const o = P.obj, pp = P.parts, W = WEAPONS[P.weapon];
  o.position.set(P.x, P.y, P.z); o.rotation.y = P.aim;
  if (P.roll > 0) { pp.body.rotation.x = (0.35 - P.roll) / 0.35 * Math.PI * 2; pp.body.position.y = -0.4; }
  else { pp.body.rotation.x = 0; pp.body.position.y = 0; }
  if (l > 0 && P.y === 0) P.walk += dt * 12; else P.walk *= 0.9;
  const sw = Math.sin(P.walk) * 0.7;
  pp['leg-1'].rotation.x = sw; pp.leg1.rotation.x = -sw; pp['arm-1'].rotation.x = -sw * 0.6;
  if (P.swing > 0) P.swing -= dt;
  if (W.kind === 'melee') pp.arm1.rotation.x = P.swing > 0 ? -2.8 + (0.25 - P.swing) / 0.25 * 3.0 : -0.5 + sw * 0.3;
  else pp.arm1.rotation.x = -Math.PI / 2 + P.recoil * 2;
  o.visible = false; // first person: your body is hidden, you see your weapon instead
  const vm = G.viewmodel, bob = Math.sin(P.walk) * 0.03, bob2 = Math.abs(Math.cos(P.walk)) * 0.03;
  G.wHeat = Math.max(0, (G.wHeat || 0) - dt * 1.5); animateWeapon(G.vmWeapon, G.time, G.wHeat);
  vm.position.set(0.38 + bob, -0.36 - bob2 + (P.roll > 0 ? -0.3 : 0), -0.55 + P.recoil * 1.2);
  if (W.kind === 'melee') { const s = P.swing > 0 ? Math.sin((0.25 - P.swing) / 0.25 * Math.PI) : 0; vm.rotation.set(0.2 - s * 1.4, s * 0.7, -s * 0.6); }
  else vm.rotation.set(P.recoil * 2.5, 0, 0);
  if (G.muzzle) { G.muzzleT = (G.muzzleT || 0) - dt; G.muzzle.visible = G.muzzleT > 0 && W.kind === 'gun'; G.muzzle.scale.setScalar(0.8 + Math.random() * 0.9); }
}

/* ---------------- rooms ---------------- */
function pickType(pool) { let tot = 0; for (const k in pool) tot += pool[k]; let r = Math.random() * tot; for (const k in pool) { if ((r -= pool[k]) < 0) return k; } return 'baby'; }
function updateRooms(dt) {
  const L = G.level, P = G.player, def = L.def;
  const r = roomAt(P.x, P.z);
  if (r && r.state === 'idle') {
    if (r.type === 'combat') {
      r.state = 'active';
      const n = Math.round(def.perRoom[0] + Math.random() * (def.perRoom[1] - def.perRoom[0]));
      for (let k = 0; k < n; k++) {
        let s; for (let a = 0; a < 12; a++) { s = randomSpot(r, 1.5); if (Math.hypot(s.x - P.x, s.z - P.z) > 6) break; }
        setTimeout(() => { if (G.level === L && G.state !== 'end') spawnEnemy(pickType(def.pool), s.x, s.z, r); }, k * 160);
      }
      r.pending = n; setTimeout(() => r.pending = 0, n * 160 + 50);
      sfx('gobble'); toast('SCATLINGS!');
    } else if (r.type === 'boss') {
      if (!L.bossCleared) {
        r.state = 'active'; L.gateOpen = false; L.gateGroup.position.y = 0;
        spawnBoss(def.boss, r); music('boss');
        G.objective = BOSSES[def.boss].waves ? 'Survive the Scatling Siege!' : `Defeat ${BOSSES[def.boss].name}!`;
        hint(BOSSES[def.boss].waves ? 'The Scatlings have you surrounded! Survive all three waves.' : 'BOSS FIGHT! Watch the red circles on the floor, roll through attacks, and jump over shockwaves.', 6);
      }
    } else {
      r.state = 'cleared';
      if (r.type === 'bathroom') {
        toast('BATHROOM BREAK!'); hint('🍩 <b>Donuts!</b> Grab them to heal. But watch out... something is gurgling in the toilets.', 6);
        r.toilets.forEach(([i, j], k) => { if (Math.random() < 0.6) setTimeout(() => { if (G.level !== L || G.state === 'end') return; sfx('flush'); spawnEnemy(Math.random() < 0.7 ? 'baby' : 'speed', i * CELL + 1, j * CELL + 2.8, null); }, 1200 + k * 600); });
      }
      if (r.type === 'npc' && def.tutorial && !G.save.beaten[0]) hint('Friendly folks! Walk up to them and press <b>E</b> to talk. Carl sells weapons, Steve has missions, the Old Rat knows secrets.', 8);
      if (r.type === 'secret') { toast('SECRET ROOM!'); const ms = G.save.missions[G.levelIdx]; if (ms && ms.state === 'active' && G.levelIdx === 2) { ms.count = 1; toast('MISSION COMPLETE!'); } }
    }
  }
  // check active combat rooms
  const combats = L.rooms.filter(x => x.type === 'combat');
  for (const c of combats) if (c.state === 'active' && !c.pending && !G.enemies.some(e => !e.dead && e.room === c)) {
    c.state = 'cleared'; toast('ROOM CLEARED!'); sfx('level');
    const left = combats.filter(x => x.state !== 'cleared').length;
    if (left === 0 && !L.gateOpen && !L.bossCleared) { openGate(); toast('THE BOSS GATE IS OPEN!'); hint('The orange gate has opened. The boss is waiting...'); }
  }
  if (L.bossCleared && !L.gateOpen) openGate();
  if (!G.boss && !L.bossCleared) {
    const cleared = combats.filter(x => x.state === 'cleared').length;
    G.objective = cleared < combats.length ? `Clear the Scatling rooms: ${cleared} / ${combats.length}` : 'The boss gate is open! Find the boss room.';
  }
  if (G.boss && G.boss.siege && !G.boss.dead) updateSiege(G.boss, dt);
}
function updateNPCs(dt) {
  const P = G.player;
  for (const n of G.npcs) {
    n.t += dt; const d = Math.hypot(P.x - n.x, P.z - n.z);
    if (d < 8) n.obj.rotation.y = Math.atan2(P.x - n.x, P.z - n.z);
    n.obj.position.y = Math.abs(Math.sin(n.t * 2)) * 0.08;
    if (n.id === 'carl') n.obj.rotation.z = Math.sin(n.t * 5) * 0.06;
    if (n.hiding) { n.obj.rotation.z = Math.sin(n.t * 40) * 0.025; n.obj.position.y = 0; }
  }
}

/* ---------------- camera ---------------- */
const look = new THREE.Vector3();
function updateCamera(dt) {
  const P = G.player; if (!P) return;
  const fx = Math.sin(G.yaw), fz = Math.cos(G.yaw), cp = Math.cos(G.pitch), sp = Math.sin(G.pitch);
  const moving = P.walk > 0.01 && P.y === 0;
  let eye = P.dead ? 0.35 : P.y + (G.eyeH = (G.eyeH || 1.65) + (G.mods.eye - (G.eyeH || 1.65)) * Math.min(1, dt * 4)) - (P.roll > 0 ? 0.7 : 0) + (moving ? Math.abs(Math.sin(P.walk)) * 0.07 : 0) - (G.landDip || 0);
  G.landDip = Math.max(0, (G.landDip || 0) - dt * 1.2);
  G.camera.position.set(P.x, eye, P.z);
  if (G.shake > 0) { const s = G.shake * 0.35; G.camera.position.x += (Math.random() - 0.5) * s; G.camera.position.y += (Math.random() - 0.5) * s; G.shake = Math.max(0, G.shake - dt * 2); }
  look.set(G.camera.position.x + fx * cp, G.camera.position.y - sp, G.camera.position.z + fz * cp);
  const wob = camWobble(G.time); look.x += Math.sin(G.yaw + 1.57) * wob.yaw * 3; look.y += wob.pitch * 3;
  G.camera.lookAt(look); if (wob.roll) G.camera.rotateZ(wob.roll);
  if (P.dead) G.camera.rotateZ(0.5);
  G.viewmodel.visible = !P.dead;
}

/* ---------------- loop ---------------- */
const clock = new THREE.Clock();
function reportError(e) { // keep the game running and show what broke (once)
  if (G.errShown === e.message) return; G.errShown = e.message; console.error(e);
  hint('⚠️ Something broke: <b>' + e.message + '</b><br>The game kept running. Tell Dia this message!', 12);
}
function loop() {
  requestAnimationFrame(loop);
  if (G.state === 'loading') return;
  const dt = Math.min(0.05, clock.getDelta()) * (G.timeScale || 1);
  const hideCur = G.state === 'play' && !!G.level;
  if (hideCur !== G.curHidden) { G.curHidden = hideCur; document.documentElement.classList.toggle('playing', hideCur); const c = hideCur ? 'none' : ''; document.documentElement.style.cursor = c; document.body.style.cursor = c; canvas.style.cursor = c; document.getElementById('hud').style.cursor = c; }
  if (G.state === 'play' && G.level) {
    try {
    G.time += dt;
    updatePlayer(dt); updateEnemies(dt); updateProjectiles(dt); updateEProjectiles(dt); updateHazards(dt);
    updatePickups(dt); updateAllies(dt); updateBuffs(dt); updateAbilities(dt); if (G.level) { if (G.level.surface) updateSurface(dt); else updateRooms(dt); } updateNPCs(dt); updateWorld(dt);
    const it = G.player && !G.player.dead ? nearestInteract() : null; setPrompt(it ? it.text : null);
    if (G.starLabel) G.starLabel.visible = !G.level.secretBroken;
    } catch (e) { reportError(e); }
  }
  if (G.level) {
    if (G.dev && G.save) G.save.coins = 999999;
    devBadge.classList.toggle('hidden', !G.dev); devBadge.textContent = '🛠️ DEV MODE · ∞ health · ∞ coins · ∞ ammo' + (G.fly ? ' · 🪽 FLYING' : ' · B = fly');
    updateFx(dt); updateVFX(dt);
    const P = G.player; hurtFlash(P.hurtT > 0 ? P.hurtT * 1.6 : P.hp < maxHp() * 0.25 ? 0.35 + Math.sin(G.time * 6) * 0.15 : 0);
    updateCamera(dt); updatePops(dt); updateHUD(dt); updateMinimap(); updateConsole();
    try { updatePerf(dt, dt / (G.timeScale || 1)); } catch (e) { reportError(e); }
    renderer.render(G.scene, G.camera);
  }
}

/* ---------------- boot ---------------- */
loadSave(); loadSettings(); applyQuality();
G.scene.add(G.camera); G.viewmodel = new THREE.Group(); G.camera.add(G.viewmodel); initPerf(renderer);
const devBadge = document.getElementById('devBadge');
registerAPI();
Object.assign(G.api, {
  startLevel, quitToMenu, lock, applyQuality, enterDialog, exitDialog, playerDied, equipModel,
  revealSecret: revealSecretFx,
  secretHint: () => 'Look for the glowing gold star. I can see it through the walls, and now so can you. Whack the cracked bricks underneath it!',
  hasFlush: () => G.allies.length > 0,
  onSurfaceBossDead: surfaceBossDead,
  recruitFlush: () => { spawnFlush(); toast('CAPTAIN FLUSH JOINS YOU!'); },
});
initUI(); initMinimap(); initVFX(); initConsole(); buildBar();
show('menu');
loop();
