import { THREE, G, LEVELS, ENEMIES, BOSSES, WEAPONS, WEAPON_ORDER, NPCS, ARMOUR_SLOTS, ARMOUR_TIERS, MATS, writeSave, maxHp, ammoCap, xpNeeded } from './data.js?v=19';
import { spawnEnemy, spawnBoss, damageEnemy } from './ai.js?v=19';
import { ABIL_ORDER, MAX_LVL, buildBar } from './abilities.js?v=19';
import { sfx } from './audio.js?v=19';
import { toast } from './ui.js?v=19';
import { openGate, breakSecret, openWasherDoor, revealSecret, roomAt, blocked, CELL } from './world.js?v=19';
import { clearBuffs } from './powers.js?v=19';

/* ================= SCATLINGS DEVELOPER TERMINAL ================= */
let el, logEl, input, statusEl, coordEl, isOpen = false;
const history = []; let hIdx = 0;

export function initConsole() {
  el = document.getElementById('devConsole'); logEl = document.getElementById('devLog'); input = document.getElementById('devInput');
  statusEl = document.getElementById('devStatus'); coordEl = document.getElementById('devCoords');
  document.getElementById('devClear').onclick = () => { logEl.innerHTML = ''; input.focus(); };
  document.getElementById('devClose').onclick = () => closeConsole();
  input.addEventListener('keydown', e => {
    e.stopPropagation(); // typing never moves you or fires weapons
    if (e.key === 'Enter') { const c = input.value.trim(); input.value = ''; if (c) { history.push(c); hIdx = history.length; run(c); } }
    else if (e.key === 'ArrowUp') { if (hIdx > 0) input.value = history[--hIdx]; e.preventDefault(); }
    else if (e.key === 'ArrowDown') { if (hIdx < history.length - 1) input.value = history[++hIdx]; else { hIdx = history.length; input.value = ''; } e.preventDefault(); }
    else if (e.key === 'Escape' || ((e.key === 'l' || e.key === 'L') && input.value === '')) { e.preventDefault(); closeConsole(); }
  });
  input.addEventListener('keyup', e => e.stopPropagation());
  el.addEventListener('mousedown', e => { e.stopPropagation(); if (e.target !== input) setTimeout(() => input.focus(), 0); });
}
export function consoleOpen() { return isOpen; }
export function toggleConsole() {
  if (!G.dev) return;
  if (isOpen) closeConsole(); else openConsole();
}
function openConsole() {
  isOpen = true; G.state = 'console'; G.mouse.down = false; G.keys = {};
  if (document.pointerLockElement) document.exitPointerLock();
  el.classList.remove('hidden');
  if (!logEl.children.length) { line('SCATLINGS DEVELOPER TERMINAL v1.0', 'head'); line('Type <b>help</b> for a list of commands. Press L (with an empty line) or Esc to close.', 'dim'); }
  setTimeout(() => input.focus(), 30);
  sfx('glitch');
}
export function closeConsole() {
  if (!isOpen) return;
  isOpen = false; el.classList.add('hidden'); input.blur(); G.keys = {}; G.jumpPressed = false;
  if (G.level && G.state === 'console') G.api.lock();
}
function line(html, cls = '') { const d = document.createElement('div'); d.className = 'dl ' + cls; d.innerHTML = html; logEl.appendChild(d); logEl.scrollTop = logEl.scrollHeight; }
const ok = m => { line('SUCCESS: ' + m, 'ok'); sfx('buy'); };
const err = m => { line('ERROR: ' + m, 'err'); sfx('nope'); };

const goRoom = (type, label) => {
  const r = G.level && G.level.rooms.find(x => x.type === type);
  if (!r || !G.player) return err(`no ${label} in this sewer`);
  G.player.x = r.wx; G.player.z = r.wz; G.player.y = 0; G.player.kx = G.player.kz = 0;
  ok(`TELEPORTED TO THE ${label.toUpperCase()}`);
};
const CMDS = {
  help: ['List every command', () => { line('Available commands:', 'head'); Object.entries(CMDS).forEach(([k, v]) => line(`&nbsp;&nbsp;<b>${k}</b> <span class="dim">· ${v[0]}</span>`)); }],
  clear: ['Clear the console', () => { logEl.innerHTML = ''; }],
  stop_enemies: ['Stop new enemies spawning', () => { G.noSpawn = true; ok('ENEMY SPAWNING DISABLED'); }],
  start_enemies: ['Let enemies spawn again', () => { G.noSpawn = false; ok('ENEMY SPAWNING ENABLED'); }],
  kill_all: ['Remove every spawned enemy', () => {
    let n = 0;
    for (const e of G.enemies) if (!e.dead && !e.boss) { e.dead = true; G.scene.remove(e.obj); G.api.burst(e.x, 1, e.z, e.def.col, 8, 5); n++; }
    ok(`${n} ENEMIES REMOVED${G.boss && !G.boss.dead && !G.boss.siege ? ' (the boss is too stubborn, fight it yourself!)' : ''}`);
  }],
  freeze_enemies: ['Freeze enemy movement', () => { G.freeze = true; ok('ENEMIES FROZEN'); }],
  unfreeze_enemies: ['Let enemies move again', () => { G.freeze = false; ok('ENEMIES UNFROZEN'); }],
  aimbot_on: ['Aim assist on', () => { G.aimbot = true; ok('AIM ASSIST ENABLED'); }],
  aimbot_off: ['Aim assist off', () => { G.aimbot = false; ok('AIM ASSIST DISABLED'); }],
  damage_boost: ['Triple your damage', () => { G.devDmg = 3; ok('PLAYER DAMAGE INCREASED (x3)'); }],
  damage_normal: ['Normal damage', () => { G.devDmg = 1; ok('PLAYER DAMAGE RESET'); }],
  god_mode: ['Invincible', () => { G.god = true; ok('GOD MODE ENABLED'); }],
  god_mode_off: ['Not invincible', () => { G.god = false; ok('GOD MODE DISABLED'); }],
  give_coins: ['+1000 coins', () => { G.save.coins += 1000; if (G.dev) G.devCoinsReal = (G.devCoinsReal || 0) + 1000; writeSave(); ok('1000 COINS ADDED'); }],
  give_health: ['Full health', () => { if (!G.player) return err('no player'); G.player.hp = maxHp(); ok('HEALTH RESTORED'); }],
  fly: ['Fly around (Space up, C down)', () => { G.api.toggleFly(true); ok('FLY MODE ENABLED'); }],
  fly_off: ['Stop flying', () => { G.api.toggleFly(false); ok('FLY MODE DISABLED'); }],
  speed_boost: ['Go fast for 30 seconds', () => { G.devSpeedT = 30; ok('SPEED BOOST FOR 30 SECONDS'); }],
  reset_player: ['Reset player stats', () => { G.devDmg = 1; G.devSpeedT = 0; G.god = false; G.aimbot = false; clearBuffs(); if (G.player) G.player.hp = maxHp(); ok('PLAYER STATS RESET TO NORMAL'); }],
  show_coordinates: ['Toggle coordinates on screen', () => { G.showCoords = !G.showCoords; const P = G.player; ok(`COORDINATES ${G.showCoords ? 'SHOWN' : 'HIDDEN'}${P ? ` · X ${P.x.toFixed(1)} Y ${P.y.toFixed(1)} Z ${P.z.toFixed(1)}` : ''}`); }],
  teleport_laundry: ['Go to the Laundry Room', () => goRoom('laundry', 'laundry room')],
  teleport_fridge: ['Go to the Milk Fridge Room', () => goRoom('fridge', 'milk fridge room')],
  /* ---- vision ---- */
  esp: ['See every enemy through walls (boxes, health, distance)', () => { G.esp = !G.esp; ok(`ESP ${G.esp ? 'ENABLED' : 'DISABLED'}`); }],
  tracers: ['Draw lines from you to every enemy', () => { G.tracers = !G.tracers; ok(`TRACERS ${G.tracers ? 'ENABLED' : 'DISABLED'}`); }],
  esp_items: ['See chests, donuts, weapons, materials and NPCs through walls', () => { G.espItems = !G.espItems; ok(`ITEM ESP ${G.espItems ? 'ENABLED' : 'DISABLED'}`); }],
  esp_all: ['ESP + tracers + item ESP on', () => { G.esp = G.tracers = G.espItems = true; ok('FULL ESP ENABLED'); }],
  esp_off: ['Turn all ESP and tracers off', () => { G.esp = G.tracers = G.espItems = false; ok('ALL ESP DISABLED'); }],
  fov: ['Set field of view, e.g. fov 100 (default 68)', a => { const v = +a[0]; if (!(v >= 40 && v <= 130)) return err('use a number from 40 to 130, e.g. fov 100'); G.devFov = v; ok(`FIELD OF VIEW SET TO ${v}`); }],
  /* ---- movement ---- */
  noclip: ['Walk through walls (toggle)', () => { G.noclip = !G.noclip; if (!G.noclip) unstick(); ok(`NOCLIP ${G.noclip ? 'ENABLED' : 'DISABLED'}`); }],
  low_gravity: ['Moon jumps (toggle)', () => { G.lowGrav = !G.lowGrav; ok(`LOW GRAVITY ${G.lowGrav ? 'ENABLED' : 'DISABLED'}`); }],
  slow_mo: ['Slow motion, e.g. slow_mo 0.3', a => { const v = a[0] ? +a[0] : 0.35; if (!(v > 0.05 && v <= 1)) return err('use a number from 0.1 to 1'); G.timeScale = v; ok(`TIME SPEED x${v}`); }],
  fast_mo: ['Fast forward, e.g. fast_mo 2', a => { const v = a[0] ? +a[0] : 2; if (!(v >= 1 && v <= 4)) return err('use a number from 1 to 4'); G.timeScale = v; ok(`TIME SPEED x${v}`); }],
  normal_time: ['Normal game speed', () => { G.timeScale = 1; ok('TIME SPEED NORMAL'); }],
  teleport_boss: ['Go to the boss room or a swamp lair', () => { const r = G.level.rooms.find(x => x.type === 'boss' || x.type === 'arena'); if (!r) return err('no boss room here'); G.player.x = r.wx; G.player.z = r.wz + 6; ok('TELEPORTED TO THE BOSS'); }],
  teleport_start: ['Go back to the start', () => { const r = G.level.start; G.player.x = r.wx; G.player.z = r.wz; ok('TELEPORTED TO THE START'); }],
  teleport_surface: ['Go up to the swamp', () => { if (!G.api.travel(true)) return err('you are already on the surface'); closeConsole(); }],
  teleport_sewer: ['Go back down to the sewer', () => { if (!G.api.travel(false)) return err('you are already in the sewer'); closeConsole(); }],
  teleport_npc: ['Go to an NPC, e.g. teleport_npc carl', a => { const n = G.npcs.find(x => !a[0] || x.id === a[0].toLowerCase()); if (!n) return err(`npc not here. Here: ${G.npcs.map(x => x.id).join(', ')}`); G.player.x = n.x + 1.6; G.player.z = n.z + 1.6; ok(`TELEPORTED TO ${NPCS[n.id].name.toUpperCase()}`); }],
  /* ---- combat ---- */
  one_hit: ['Every hit kills (toggle)', () => { G.devDmg = G.devDmg >= 999 ? 1 : 999; ok(`ONE HIT KILLS ${G.devDmg >= 999 ? 'ENABLED' : 'DISABLED'}`); }],
  kill_boss: ['Instantly defeat the boss', () => { const b = G.boss; if (!b || b.dead || b.siege) return err('no boss to defeat'); damageEnemy(b, b.hp + 1, { pierce: true }); ok('BOSS DEFEATED'); }],
  spawn: ['Spawn enemies, e.g. spawn tank 5 (type list_enemies)', a => {
    const t = (a[0] || 'baby').toLowerCase(), n = Math.min(30, Math.max(1, +a[1] || 1)); if (!ENEMIES[t]) return err(`unknown enemy "${t}" · type list_enemies`);
    const P = G.player; let made = 0;
    for (let k = 0; k < n; k++) { const ang = G.yaw + (k - n / 2) * 0.3, d = 6 + Math.random() * 3; const e = spawnEnemy(t, P.x + Math.sin(ang) * d, P.z + Math.cos(ang) * d, null, { force: true }); if (e) made++; }
    ok(`SPAWNED ${made} ${ENEMIES[t].name.toUpperCase()}${made > 1 ? 'S' : ''}`);
  }],
  spawn_boss: ['Spawn a boss, e.g. spawn_boss bog (type list_bosses)', a => {
    const id = (a[0] || '').toLowerCase(); if (!BOSSES[id] || BOSSES[id].waves) return err(`unknown boss · type list_bosses`);
    if (G.boss && !G.boss.dead) return err('a boss is already fighting you');
    const P = G.player, i = P.x / CELL, j = P.z / CELL;
    spawnBoss(id, { x: i - 12, y: j - 12, w: 24, h: 24, cx: i, cy: j, wx: P.x + Math.sin(G.yaw) * 14, wz: P.z + Math.cos(G.yaw) * 14 + 8, type: 'arena', boss: id, devSpawn: true });
    ok(`${BOSSES[id].name.toUpperCase()} SUMMONED!`);
  }],
  list_enemies: ['Show enemy names for spawn', () => line(Object.entries(ENEMIES).map(([k, v]) => `<b>${k}</b> <span class="dim">(${v.name})</span>`).join(' · '))],
  list_bosses: ['Show boss names for spawn_boss', () => line(Object.entries(BOSSES).filter(([, v]) => !v.waves).map(([k, v]) => `<b>${k}</b> <span class="dim">(${v.name})</span>`).join(' · '))],
  /* ---- stuff ---- */
  give_weapons: ['Every weapon + full ammo', () => { const s = G.save; WEAPON_ORDER.forEach(w => { if (!s.weapons.includes(w)) s.weapons.push(w); if (WEAPONS[w].kind === 'gun') s.ammo[w] = ammoCap(w); }); writeSave(); ok('ALL WEAPONS GIVEN · press 1 to 6'); }],
  give_armour: ['Full Golden Throne armour', () => { const s = G.save; s.armour = {}; for (const k in ARMOUR_SLOTS) s.armour[k] = ARMOUR_TIERS.length; writeSave(); G.api.equipModel(); ok('FULL GOLDEN THRONE ARMOUR EQUIPPED'); }],
  remove_armour: ['Take all armour off', () => { G.save.armour = { head: 0, body: 0, legs: 0 }; writeSave(); G.api.equipModel(); ok('ARMOUR REMOVED'); }],
  give_mats: ['+25 of every crafting material', a => { const n = +a[0] || 25, s = G.save; s.mats = s.mats || {}; for (const m in MATS) s.mats[m] = (s.mats[m] || 0) + n; writeSave(); ok(`+${n} OF EVERY MATERIAL`); }],
  max_abilities: ['Every ability at 5 stars', () => { const s = G.save; s.abilities = s.abilities || {}; ABIL_ORDER.forEach(k => s.abilities[k] = MAX_LVL); writeSave(); buildBar(); ok('ALL ABILITIES MAXED · F G V X R'); }],
  give_xp: ['Give XP, e.g. give_xp 500', a => { const n = +a[0] || 500; G.api.giveXP(n); ok(`+${n} XP`); }],
  level_up: ['Gain levels, e.g. level_up 5', a => { const n = Math.min(50, +a[0] || 1); for (let k = 0; k < n; k++) G.api.giveXP(Math.max(1, xpNeeded(G.save.lvl) - G.save.xp)); ok(`+${n} LEVEL${n > 1 ? 'S' : ''} · now Lv ${G.save.lvl}`); }],
  heal_full: ['Full health + clear sickness', () => { G.player.hp = maxHp(); clearBuffs(); ok('FULLY HEALED'); }],
  unlock_all: ['Unlock every sewer and door', () => {
    G.save.unlocked = LEVELS.length; writeSave();
    if (G.level) {
      openGate(); breakSecret(); revealSecret();
      const d = G.level.inter && G.level.inter.find(x => x.type === 'washerDoor'); if (d) openWasherDoor(d);
    }
    ok('ALL SEWERS, GATES, SECRET WALLS AND HIDDEN ROOMS UNLOCKED');
  }],
};
function run(cmd) {
  line('&gt; ' + cmd.replace(/</g, '&lt;'), 'cmd');
  const parts = cmd.trim().split(/\s+/), name = parts[0].toLowerCase(), args = parts.slice(1);
  const c = CMDS[name];
  if (!c) { const near = Object.keys(CMDS).filter(k => k.includes(name.slice(0, 3))).slice(0, 4); return err(`UNKNOWN COMMAND "${name.replace(/</g, '&lt;')}" · type help${near.length ? ' · did you mean: ' + near.join(', ') : ''}`); }
  if (!G.level && !['help', 'clear', 'give_coins', 'unlock_all', 'list_enemies', 'list_bosses'].includes(name)) return err('START A SEWER FIRST');
  try { c[1](args); } catch (e) { err('that command broke: ' + e.message); }
}
/* after noclip, pop out of any wall you ended up inside */
function unstick() {
  const P = G.player; if (!P || !blocked(P.x, P.z)) return;
  for (let r = 1; r < 60; r++) for (let a = 0; a < 16; a++) { const x = P.x + Math.cos(a / 16 * 6.283) * r, z = P.z + Math.sin(a / 16 * 6.283) * r; if (!blocked(x, z) && !blocked(x + 0.5, z + 0.5) && !blocked(x - 0.5, z - 0.5)) { P.x = x; P.z = z; return; } }
}
export function updateConsole() {
  const coords = document.getElementById('coordHud');
  const P = G.player;
  if (coords) { coords.classList.toggle('hidden', !(G.showCoords && P && G.level)); if (P && G.showCoords) coords.textContent = `X ${P.x.toFixed(1)}  Y ${P.y.toFixed(1)}  Z ${P.z.toFixed(1)}`; }
  drawESP();
  if (!isOpen) return;
  const en = G.freeze ? 'FROZEN' : G.noSpawn ? 'STOPPED' : 'SPAWNING';
  const room = P && G.level ? roomAt(P.x, P.z) : null;
  statusEl.innerHTML = `DEV MODE: <b>ON</b> · PLAYER: <b>${P ? (P.dead ? 'DOWN' : 'ACTIVE') : 'NONE'}</b> · ENEMIES: <b>${en}</b> · GOD: <b>${G.god ? 'ON' : 'OFF'}</b> · AIMBOT: <b>${G.aimbot ? 'ON' : 'OFF'}</b> · DMG: <b>x${G.devDmg || 1}</b> · ESP: <b>${G.esp ? "ON" : "OFF"}</b> · TRACERS: <b>${G.tracers ? "ON" : "OFF"}</b> · NOCLIP: <b>${G.noclip ? "ON" : "OFF"}</b>`;
  coordEl.textContent = P ? `POS  X ${P.x.toFixed(1)}  Y ${P.y.toFixed(1)}  Z ${P.z.toFixed(1)}  ·  ROOM ${room ? room.type.toUpperCase() : 'TUNNEL'}` : 'POS  --';
}

/* ================= ESP + TRACERS (drawn on a see-through layer over the game) ================= */
let esp, ectx, espOn = false;
const pv = new THREE.Vector3();
function proj(x, y, z) { pv.set(x, y, z).project(G.camera); return { x: (pv.x * 0.5 + 0.5) * innerWidth, y: (-pv.y * 0.5 + 0.5) * innerHeight, behind: pv.z > 1 }; }
function drawESP() {
  const want = !!(G.level && G.player && (G.esp || G.tracers || G.espItems) && (G.state === 'play' || G.state === 'console'));
  if (!esp) { esp = document.createElement('canvas'); esp.id = 'espLayer'; esp.style.cssText = 'position:fixed;left:0;top:0;width:100vw;height:100vh;pointer-events:none;z-index:3'; document.body.appendChild(esp); ectx = esp.getContext('2d'); }
  esp.style.display = want ? '' : 'none';
  chams(G.esp && want);
  if (!want) { if (espOn) { ectx.clearRect(0, 0, esp.width, esp.height); espOn = false; } return; }
  G.camera.updateMatrixWorld(); // use this frame's camera so boxes sit exactly on the enemies
  espOn = true;
  const dpr = Math.min(2, devicePixelRatio || 1);
  if (esp.width !== innerWidth * dpr) { esp.width = innerWidth * dpr; esp.height = innerHeight * dpr; }
  const c = ectx; c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, innerWidth, innerHeight);
  const P = G.player, ox = innerWidth / 2, oy = innerHeight;
  c.font = '700 11px ui-monospace,Menlo,monospace'; c.textAlign = 'center';
  // items and friendly people
  if (G.espItems) {
    const mark = (x, y, z, label, col) => { const p = proj(x, y, z); if (p.behind) return; const d = Math.hypot(x - P.x, z - P.z);
      c.fillStyle = col; c.beginPath(); c.arc(p.x, p.y, 4, 0, 7); c.fill(); c.strokeStyle = '#000'; c.lineWidth = 1; c.stroke();
      c.fillStyle = col; c.fillText(`${label} [${d | 0}m]`, p.x, p.y - 8); };
    for (const p of G.pickups) {
      if (p.kind === 'chest' && !p.opened) mark(p.x, 1, p.z, '💰 CHEST', '#ffd23f');
      else if (p.kind === 'weapon') mark(p.x, 1, p.z, '⚔️ ' + WEAPONS[p.weapon].name, '#ff9a3a');
      else if (p.kind === 'donut') mark(p.x, 0.6, p.z, '🍩', '#ff7ab8');
      else if (p.kind === 'mat') mark(p.x, 0.6, p.z, MATS[p.mat].icon, '#dfe8ff');
      else if (p.kind === 'exit') mark(p.x, 1, p.z, '🪜 EXIT', '#7bff5a');
    }
    for (const n of G.npcs) mark(n.x, 2.6, n.z, NPCS[n.id].name, '#ffe27a');
    for (const o of (G.level.inter || [])) {
      if (o.type === 'strange' && !o.eaten) mark(o.x, 1, o.z, '🍩 STRANGE DONUT', '#c08aff');
      if (o.type === 'stairsUp' || o.type === 'stairsDown') mark(o.x, 2, o.z, o.type === 'stairsUp' ? '☀️ STAIRS UP' : '🪜 STAIRS DOWN', '#9dff4a');
    }
  }
  for (const e of G.enemies) {
    if (e.dead || e.siege) continue;
    const d = Math.hypot(e.x - P.x, e.z - P.z); if (d > 140) continue;
    const h = e.boss ? 5 + (e.hover || 0) : e.r * (e.giant ? 3.4 : 2.4), base = (e.y || 0);
    const top = proj(e.x, base + h, e.z), bot = proj(e.x, base, e.z);
    const col = e.boss ? '#ff3aff' : e.giant ? '#ff8a3a' : e.stinky || e.aura ? '#9dff4a' : '#ff4a4a';
    if (G.tracers) {
      const tp = bot.behind ? { x: innerWidth - bot.x, y: innerHeight } : bot; // enemies behind you: line points to the bottom edge
      c.strokeStyle = col; c.globalAlpha = Math.max(0.25, 1 - d / 120); c.lineWidth = e.boss ? 2.5 : 1.3;
      c.beginPath(); c.moveTo(ox, oy); c.lineTo(tp.x, tp.y); c.stroke(); c.globalAlpha = 1;
    }
    if (!G.esp || top.behind || bot.behind) continue;
    const bh = Math.max(8, bot.y - top.y), bw = Math.max(6, bh * (e.boss ? 0.8 : 0.65)), x = bot.x - bw / 2, y = top.y;
    c.strokeStyle = '#000'; c.lineWidth = 3; c.strokeRect(x, y, bw, bh);
    c.strokeStyle = col; c.lineWidth = 1.5; c.strokeRect(x, y, bw, bh);
    const f = Math.max(0, e.hp / e.max); // health bar on the left
    c.fillStyle = '#000'; c.fillRect(x - 6, y - 1, 4, bh + 2);
    c.fillStyle = f > 0.5 ? '#5aff6a' : f > 0.25 ? '#ffd23f' : '#ff4a4a'; c.fillRect(x - 5, y + bh * (1 - f), 2, bh * f);
    const nm = e.boss ? e.def.name : (e.giant ? 'GIANT ' : e.stinky ? 'STINKY ' : '') + e.def.name;
    c.fillStyle = '#000'; c.fillText(nm, bot.x + 1, y - 5); c.fillStyle = col; c.fillText(nm, bot.x, y - 6);
    c.fillStyle = '#dfe8d0'; c.fillText(`${Math.ceil(e.hp)} HP · ${d | 0}m${e.state === 'chase' ? ' · ⚠' : ''}`, bot.x, bot.y + 12);
  }
}

/* glowing see-through-walls outlines on every enemy (the 3D part of the ESP) */
const CHAM = { n: new THREE.MeshBasicMaterial({ color: 0xff3a3a, transparent: true, opacity: 0.42, depthTest: false, depthWrite: false }),
  boss: new THREE.MeshBasicMaterial({ color: 0xff3aff, transparent: true, opacity: 0.42, depthTest: false, depthWrite: false }),
  giant: new THREE.MeshBasicMaterial({ color: 0xff8a3a, transparent: true, opacity: 0.42, depthTest: false, depthWrite: false }),
  stinky: new THREE.MeshBasicMaterial({ color: 0x9dff4a, transparent: true, opacity: 0.42, depthTest: false, depthWrite: false }) };
let chamsOn = false;
function chams(on) {
  if (!on && !chamsOn) return;
  chamsOn = on;
  for (const e of G.enemies) {
    if (e.dead || e.siege || !e.obj) continue;
    if (on && !e.cham) {
      const m = e.boss ? CHAM.boss : e.giant ? CHAM.giant : e.stinky || e.aura ? CHAM.stinky : CHAM.n, list = [];
      e.obj.traverse(o => { if (o.isMesh && o.material && !o.material.transparent && !o.userData.cham && o !== e.shadow) list.push(o); });
      e.cham = list.map(o => { const c = new THREE.Mesh(o.geometry, m); c.userData.cham = true; c.renderOrder = 999; o.add(c); return c; });
    }
    if (e.cham) e.cham.forEach(c => c.visible = on);
  }
}
