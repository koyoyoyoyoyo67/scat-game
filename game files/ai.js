import { THREE, G, ENEMIES, BOSSES, scaleFor } from './data.js?v=19';
import { moveCircle, randomSpot, lineClear } from './world.js?v=19';
import { makeEnemyModel, makeBossModel, addFlies, addAura } from './entities.js?v=19';
import { sfx } from './audio.js?v=19';

const rand = (a, b) => a + Math.random() * (b - a);
const A = () => G.api;
function angLerp(a, b, t) { let d = ((b - a + Math.PI * 3) % (Math.PI * 2)) - Math.PI; return a + d * Math.min(1, t); }

/* ---------------- realistic skin: bumpy, wrinkly, blotchy, glossy ---------------- */
let wrT = null, motT = null;
function cvs(draw, data) { const c = document.createElement('canvas'); c.width = c.height = 256; draw(c.getContext('2d'), 256); const t = new THREE.CanvasTexture(c); t.colorSpace = data ? THREE.NoColorSpace : THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 2); return t; }
function blots(x, s, n, rgb, aMax, r0, r1) { for (let i = 0; i < n; i++) { const cx = Math.random() * s, cy = Math.random() * s, r = r0 + Math.random() * (r1 - r0), g = x.createRadialGradient(cx, cy, 0, cx, cy, r); g.addColorStop(0, `rgba(${rgb},${Math.random() * aMax})`); g.addColorStop(1, `rgba(${rgb},0)`); x.fillStyle = g; x.fillRect(cx - r, cy - r, r * 2, r * 2); } }
function wrinkles() {
  return wrT || (wrT = cvs((x, s) => {
    x.fillStyle = '#808080'; x.fillRect(0, 0, s, s);
    blots(x, s, 90, '255,255,255', 0.5, 4, 18); blots(x, s, 60, '0,0,0', 0.5, 4, 16);
    x.strokeStyle = 'rgba(20,20,20,.55)'; x.lineCap = 'round';
    for (let i = 0; i < 40; i++) { x.lineWidth = 1 + Math.random() * 2.5; x.beginPath(); const px = Math.random() * s, py = Math.random() * s; x.moveTo(px, py); x.bezierCurveTo(px + rand(-30, 30), py + rand(-8, 8), px + rand(-30, 30), py + rand(-8, 8), px + rand(-50, 50), py + rand(-10, 10)); x.stroke(); }
    for (let i = 0; i < 1500; i++) { x.fillStyle = `rgba(${Math.random() < 0.5 ? '0,0,0' : '255,255,255'},${Math.random() * 0.4})`; x.fillRect(Math.random() * s, Math.random() * s, 2, 2); }
  }, true));
}
function mottle() {
  return motT || (motT = cvs((x, s) => {
    x.fillStyle = '#f2f0ea'; x.fillRect(0, 0, s, s);
    blots(x, s, 40, '120,110,90', 0.45, 8, 40); blots(x, s, 30, '255,255,240', 0.4, 6, 24);
    blots(x, s, 25, '90,120,40', 0.35, 4, 14);
    for (let i = 0; i < 120; i++) { x.fillStyle = `rgba(60,40,20,${Math.random() * 0.5})`; x.beginPath(); x.arc(Math.random() * s, Math.random() * s, 1 + Math.random() * 2.5, 0, 7); x.fill(); }
  }));
}
const skinCache = new Map();
function skinify(obj) {
  obj.traverse(m => {
    if (!m.isMesh || !m.material || !m.material.isMeshToonMaterial) return;
    const src = m.material, c = src.color.getHex(), eye = c === 0xffffff || c === 0x111111 || c === 0x1a0a04;
    const key = [c, src.emissive.getHex(), src.transparent, src.opacity].join();
    if (!skinCache.has(key)) skinCache.set(key, new THREE.MeshStandardMaterial({
      color: c, emissive: src.emissive, roughness: eye ? 0.12 : 0.42, metalness: 0.04,
      map: eye ? null : mottle(), bumpMap: eye ? null : wrinkles(), bumpScale: 4, transparent: src.transparent, opacity: src.opacity }));
    m.material = skinCache.get(key);
  });
}
const SHADOW_MAT = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.42, depthWrite: false });
const SHADOW_GEO = new THREE.CircleGeometry(1, 20).rotateX(-Math.PI / 2);
function addShadow(e, r) { const s = new THREE.Mesh(SHADOW_GEO, SHADOW_MAT); s.scale.setScalar(r); s.renderOrder = 1; e.obj.add(s); e.shadow = s; }

/* ---------------- spawning ---------------- */
export function spawnEnemy(type, x, z, room, extra = {}) {
  if (G.noSpawn && !extra.force) return null;
  const d = ENEMIES[type], sc = scaleFor(G.levelIdx);
  const { obj, parts } = makeEnemyModel(type, d.col);
  skinify(obj);
  obj.position.set(x, -1.2, z); G.scene.add(obj);
  const e = Object.assign({
    type, def: d, obj, parts, x, z, y: 0, kx: 0, kz: 0, hp: d.hp * sc.hp, max: d.hp * sc.hp, r: d.r,
    spd: d.spd * 0.85 * (1 + 0.04 * G.levelIdx), dmg: d.dmg * sc.dmg, cd: rand(0.5, 1.5), stun: 0, poison: 0, poisonDps: 0, poisonAcc: 0,
    pop: 0, t: Math.random() * 10, room, armor: (d.armor || 0) * (1 + 0.3 * G.levelIdx), spawnT: 0.6, aggro: true, face: Math.random() * 6.28,
    state: extra.siege || !room || (room.type !== 'combat' && room.type !== 'swamp') ? 'chase' : 'patrol',
  }, extra);
  G.enemies.push(e);
  addShadow(e, d.r * 1.25);
  if (type === 'swarm') { e.flies = addFlies(obj, 16); e.life = e.life || 14; e.spawnT = 0.2; return e; }
  // variants: GIANT (tall, strong, lots of loot) or STINKY (fly swarm + green aura)
  const roll = Math.random();
  if (type !== 'tank' && roll < 0.13 + G.levelIdx * 0.02) {
    e.giant = true; e.obj.scale.set(1.8, 2.6, 1.8); e.r *= 1.8; e.hp *= 4; e.max = e.hp; e.dmg *= 1.8; e.spd *= 0.8; e.loot = 4;
    if (Math.random() < 0.5) { e.flies = addFlies(obj, 8); e.aura = addAura(obj, d.r); }
    setTimeout(() => !e.dead && A().popText(e.x, e.r * 3.2, e.z, 'GIANT!', '#ff8a3a'), 500);
  } else if (roll < 0.45) {
    e.stinky = true; e.flies = addFlies(obj, 6 + (Math.random() * 6 | 0)); e.aura = addAura(obj, d.r);
    e.hp *= 1.3; e.max = e.hp; e.loot = 1.6;
  } else if (Math.random() < 0.35) e.flies = addFlies(obj, 1 + (Math.random() * 2 | 0));
  return e;
}
export function spawnBoss(id, room) {
  const def = BOSSES[id];
  if (def.waves) { G.boss = { id, def, siege: true, wave: 0, phase: 0, room, hp: 1, max: 1, t: 0, next: 1.5 }; return G.boss; }
  const { obj, parts } = makeBossModel(id);
  skinify(obj);
  const b = { id, def, boss: true, obj, parts, x: room.wx, z: room.wz - 8, y: 0, kx: 0, kz: 0, hp: def.hp, max: def.hp, r: def.r,
    dmg: def.dmg, spd: def.spd, cd: 2, phase: 0, atk: null, atkT: 0, t: 0, touchCd: 0, face: 0, spawnT: 1.5, room, summonCd: 8, pud: 2, pop: 0, armor: 0, poison: 0, poisonAcc: 0, poisonDps: 0, stun: 0 };
  obj.position.set(b.x, -6, b.z); G.scene.add(obj);
  if (id === 'king') { b.aura = addAura(obj, 3.0); b.flies = addFlies(obj, 26); A().toast('THE SCAT LORD RISES!'); }
  G.enemies.push(b); G.boss = b; sfx('roar'); A().shake(0.6);
  addShadow(b, def.r * 1.3);
  return b;
}

/* ---------------- damage ---------------- */
export function damageEnemy(e, dmg, o = {}) {
  if (e.dead || e.spawnT > 0.2) return 0;
  let d = dmg, blocked = false;
  if (e.armor && !o.pierce) { d = Math.max(1, dmg - e.armor); blocked = d < dmg * 0.5; }
  e.hp -= d; e.pop = 0.14; A().hitFx(e, d, blocked);
  if (!e.boss) { alertEnemy(e); e.flinch = 0.22; }
  if (o.knock && !e.boss) { const k = o.knock / (e.type === 'tank' ? 3 : e.type === 'armour' ? 1.6 : 1); e.kx += (o.kx || 0) * k; e.kz += (o.kz || 0) * k; }
  if (o.stun && !e.boss) e.stun = Math.max(e.stun, o.stun);
  if (o.poison) { e.poison = 3; e.poisonDps = o.poison; }
  if (!o.quiet) A().popText(e.x, (e.boss ? 4.5 : e.r * 2.6) + 0.3, e.z, Math.round(d), blocked ? '#c8c8c8' : o.poisonTick ? '#9dff4a' : '#ffd23f');
  if (e.boss) {
    const f = e.hp / e.max;
    if (e.phase < 1 && f < 0.66) bossPhase(e, 1); else if (e.phase < 2 && f < 0.33) bossPhase(e, 2);
  }
  if (e.hp <= 0) killEnemy(e);
  return d;
}
export function killEnemy(e) {
  if (e.dead) return;
  if (e.type === 'spore' && !e.boss) { A().puddle(e.x, e.z, 2.2, 4, 10, 0xb05ad0); A().vfx.smoke(e.x, 0.6, e.z, 0xd08aff, 10, 2); A().vfx.rise(e.x, 0.3, e.z, 0xffaaff, 8); sfx('fart'); } // pops into a cloud of poison spores
  if (e.type === 'skeleton' && !e.revived) { // falls apart... then pulls itself back together
    e.revived = true; e.hp = e.max * 0.5; e.collapse = 3.2; e.fuse = undefined;
    sfx('crumble'); A().burst(e.x, 0.6, e.z, 0xe8dcc0, 10, 5);
    A().popText(e.x, 2.2, e.z, 'SMASH THE BONES!', '#e8dcc0');
    e.parts.body.rotation.x = -Math.PI / 2; e.parts.body.position.set(0, 0.25, -0.8);
    return;
  }
  e.dead = true;
  G.scene.remove(e.obj);
  A().deathFx(e);
  sfx('squish');
  if (e.type === 'exploder') explode(e.x, e.z, e.dmg, 3.3);
  if (e.boss) A().onBossDead(e); else A().onKill(e);
}
export function explode(x, z, dmg, rad) {
  A().explosionFx(x, z, rad); A().shake(0.35); sfx('boom');
  A().flashRing(x, z, rad, 0xff8a2a);
  const P = G.player; if (Math.hypot(P.x - x, P.z - z) < rad) A().hurtPlayer(dmg, x, z);
  for (const o of G.enemies) if (!o.dead && !o.boss && Math.hypot(o.x - x, o.z - z) < rad) {
    const d = Math.hypot(o.x - x, o.z - z) || 1; damageEnemy(o, 45, { pierce: true, knock: 10, kx: (o.x - x) / d, kz: (o.z - z) / d });
  }
}

/* ---------------- regular Scatling AI ---------------- */
export function updateEnemies(dt) {
  const P = G.player;
  if (G.freeze) return; // developer console: freeze_enemies
  if (G.noise) { G.noise.t -= dt; if (G.noise.t <= 0) G.noise = null; }
  for (const e of G.enemies) {
    if (e.dead) continue;
    if (e.boss) { updateBoss(e, dt); continue; }
    e.t += dt; e.cd -= dt;
    if (e.spawnT > 0) { e.spawnT -= dt; e.obj.position.set(e.x, -1.2 * Math.max(0, e.spawnT / 0.6), e.z); continue; }
    if (e.collapse > 0) { // a pile of bones, rattling back together
      e.collapse -= dt; e.parts.body.rotation.z = Math.sin(e.t * 30) * 0.08 * (1 - e.collapse / 3.2);
      if (e.collapse <= 0) { e.parts.body.rotation.set(0, 0, 0); e.parts.body.position.set(0, 0, 0); sfx('roar'); A().popText(e.x, 2.4, e.z, 'REBUILT!', '#9dff4a'); }
      continue;
    }
    if (e.poison > 0) { e.poison -= dt; e.poisonAcc += e.poisonDps * dt; if (e.poisonAcc >= 3) { const a = e.poisonAcc; e.poisonAcc = 0; damageEnemy(e, a, { pierce: true, poisonTick: true }); if (e.dead) continue; } }
    const dx = P.x - e.x, dz = P.z - e.z, d = Math.hypot(dx, dz) || 1, ux = dx / d, uz = dz / d;
    let mx = 0, mz = 0, spd = e.spd;
    // awareness: patrolling Scatlings notice you if they see you, you get close, or they hear noise
    if (e.state !== 'chase' && !P.dead) {
      if ((d < 12 && lineClear(e.x, e.z, P.x, P.z)) || d < 4) alertEnemy(e);
      else if (G.noise && Math.hypot(G.noise.x - e.x, G.noise.z - e.z) < G.noise.r && e.state !== 'investigate') {
        e.state = 'investigate'; e.tx = G.noise.x + rand(-2, 2); e.tz = G.noise.z + rand(-2, 2); e.lookT = rand(2, 3.5);
        A().popText(e.x, e.r * 2.8 + 0.6, e.z, '?', '#ffd23f');
      }
    }
    if (e.state === 'chase' && !e.leap && (e.type === 'baby' || e.type === 'speed' || e.type === 'skeleton') && d > 3 && d < 6.5 && (e.leapCd = (e.leapCd ?? rand(1, 3)) - dt) <= 0 && lineClear(e.x, e.z, P.x, P.z)) {
      e.leap = 0.55; e.leapDir = [ux, uz]; e.leapCd = rand(3, 6); sfx('jump');
    }
    if (e.stun > 0) { e.stun -= dt; }
    else if (e.leap > 0) { // pouncing!
      e.leap -= dt; mx = e.leapDir[0]; mz = e.leapDir[1]; spd = 11;
      if (e.leap <= 0) { e.leap = 0; if (d < e.r + 1.4) A().hurtPlayer(e.dmg * 1.2, e.x, e.z); A().vfx.goo(e.x, 0.2, e.z, e.def.col, 6, 3); sfx('squish'); }
    }
    else if (e.state !== 'chase') { const w = wander(e, dt); mx = w[0]; mz = w[1]; spd = w[2]; }
    else if (!P.dead) switch (e.type) {
      case 'baby': case 'armour': case 'frost': case 'spore': mx = ux; mz = uz; melee(e, d, 0.9); break;
      case 'speed': { const w = Math.sin(e.t * 7) * 0.9; mx = ux - uz * w; mz = uz + ux * w; melee(e, d, 0.7); break; }
      case 'tank':
        if (e.wind > 0) { e.wind -= dt; spd = 0; if (e.wind <= 0) { A().flashRing(e.x, e.z, 3, 0xff6a2a); A().shake(0.25); sfx('bonk'); if (d < 3.2) A().hurtPlayer(e.dmg, e.x, e.z); e.cd = 1.6; } }
        else { mx = ux; mz = uz; if (d < 3 && e.cd <= 0) { e.wind = 0.65; A().telegraph(e.x, e.z, 3, 0.65, 0xff3a2a); } }
        break;
      case 'toxic': case 'sludgy': {
        const want = d > 10 ? 1 : d < 6 ? -1 : 0, st = Math.sin(e.t * 0.7 + e.r * 9) > 0 ? 1 : -1;
        mx = ux * want - uz * st * 0.5; mz = uz * want + ux * st * 0.5;
        if (e.cd <= 0 && d < 18 && lineClear(e.x, e.z, P.x, P.z)) {
          e.cd = rand(1.6, 2.4); sfx('spit');
          const T = Math.min(1.3, Math.max(0.5, d / 11)), g = 18, tx = P.x + P.vx * T * 0.5, tz = P.z + P.vz * T * 0.5;
          A().eproj({ kind: 'spit', x: e.x, y: 1.4, z: e.z, vx: (tx - e.x) / T, vz: (tz - e.z) / T, vy: (0.8 - 1.4 + 0.5 * g * T * T) / T, grav: g, dmg: e.dmg, r: 0.6,
            onLand: G.level.def.toxicWater || e.type === 'sludgy' ? (x, z) => A().puddle(x, z, 1.2, 3, 8) : null });
        }
        break;
      }
      case 'swarm': {
        const j = Math.sin(e.t * 9 + e.r) * 0.6; mx = ux + Math.cos(e.t * 5) * j; mz = uz + Math.sin(e.t * 7) * j;
        if (d < 1.4 && e.cd <= 0) { e.cd = 0.45; A().hurtPlayer(e.dmg, e.x, e.z, true); if (Math.random() < 0.35) sfx('buzz'); }
        e.life -= dt; if (e.life <= 0) { e.dead = true; G.scene.remove(e.obj); continue; }
        break;
      }
      case 'skeleton': {
        const ws = Math.sin(e.t * 9) * 0.6; mx = ux; mz = uz;
        e.parts['arm-1'].rotation.x = ws; e.parts.arm1.rotation.x = -ws; e.parts.skull.rotation.z = Math.sin(e.t * 5) * 0.12;
        melee(e, d, 0.9);
        e.boneCd = (e.boneCd ?? rand(1, 3)) - dt;
        if (e.boneCd <= 0 && d > 4 && d < 15 && lineClear(e.x, e.z, P.x, P.z)) {
          e.boneCd = rand(2.2, 3.4); e.parts.arm1.rotation.x = -2.5; sfx('swing');
          const T = Math.max(0.45, d / 14);
          A().eproj({ kind: 'bone', x: e.x, y: 1.6, z: e.z, vx: (P.x - e.x) / T, vz: (P.z - e.z) / T, vy: (1.0 - 1.6 + 0.5 * 10 * T * T) / T, grav: 10, dmg: e.dmg * 0.8, r: 0.5, spin: true });
        }
        break;
      }
      case 'exploder':
        if (e.fuse !== undefined) { e.fuse -= dt; spd = 0; e.parts.body.scale.setScalar(1 + (0.5 - e.fuse) * 0.8); if (e.fuse <= 0) { e.hp = 0; killEnemy(e); continue; } }
        else if (d < 14) { mx = ux; mz = uz; spd *= 1.25; if (d < 1.8) { e.fuse = 0.5; sfx('gobble'); } }
        break;
    }
    if (e.dead) continue;
    // separation
    for (const o of G.enemies) if (o !== e && !o.dead) {
      const sx = e.x - o.x, sz = e.z - o.z, sd = Math.hypot(sx, sz), m = e.r + o.r;
      if (sd > 0 && sd < m) { const k = (m - sd) / sd * (o.boss ? 1 : 0.5); mx += sx * k; mz += sz * k; }
    }
    const wet = A().inWater(e.x, e.z) ? 0.6 : 1;
    moveCircle(e, (mx * spd * wet + e.kx) * dt, (mz * spd * wet + e.kz) * dt, Math.min(e.r, 0.9));
    const damp = Math.pow(0.004, dt); e.kx *= damp; e.kz *= damp;
    // animate
    const mvLen = Math.hypot(mx, mz), chasing = e.state === 'chase';
    const faceTo = chasing ? Math.atan2(ux, uz) : mvLen > 0.05 ? Math.atan2(mx, mz) : e.face;
    e.face = angLerp(e.face, faceTo, dt * (chasing ? 8 : 4));
    e.obj.rotation.y = e.face;
    const moving = mvLen > 0.05 && spd > 0.1, runRate = chasing ? 1 : 0.55;
    let hop = !moving ? 0 : e.type === 'speed' ? Math.abs(Math.sin(e.t * 16 * runRate)) * 0.25 : Math.abs(Math.sin(e.t * 8 * runRate)) * 0.12 * runRate;
    if (e.leap > 0) hop += Math.sin((1 - e.leap / 0.55) * Math.PI) * 1.8;
    if (e.alertHop > 0) { e.alertHop -= dt; hop += Math.sin(e.alertHop / 0.3 * Math.PI) * 0.5; }
    e.obj.position.set(e.x, hop, e.z);
    if (e.shadow) { e.shadow.position.y = (-hop + 0.04) / e.obj.scale.y; const k = 1 / (1 + hop * 0.6); e.shadow.scale.setScalar(e.def.r * 1.25 * k); }
    if (e.pop > 0) e.pop -= dt;
    const sq = 1 + Math.sin(e.t * 9) * 0.07, pop = e.pop > 0 ? 1.18 : 1;
    if (e.fuse === undefined) e.parts.body.scale.set(pop / Math.sqrt(sq), pop * sq, pop / Math.sqrt(sq));
    if (e.stun > 0) e.parts.body.rotation.z = Math.sin(e.t * 20) * 0.2; else e.parts.body.rotation.z = 0;
    // body language: lean into a run, flinch when hit, idle fidgets while patrolling
    let rx = chasing && moving ? 0.14 : 0, ry = 0;
    if (e.flinch > 0) { e.flinch -= dt; rx = -0.55 * (e.flinch / 0.22); }
    else if (!chasing && !moving) {
      const t = e.t;
      if (e.idle === 'look') ry = Math.sin(t * 1.6) * 0.7;
      else if (e.idle === 'scratch') e.parts.body.rotation.z = Math.sin(t * 14) * 0.12;
      else if (e.idle === 'sniff') rx = 0.18 + Math.sin(t * 7) * 0.12;
      else if (e.idle === 'dance') { ry = (t * 5) % 6.283; e.obj.position.y = Math.abs(Math.sin(t * 10)) * 0.2; }
      else if (e.idle === 'sit') e.parts.body.scale.y *= 0.82;
    }
    if (e.collapse === undefined || e.collapse <= 0) { e.parts.body.rotation.x = rx; e.parts.body.rotation.y = ry; }
    if (e.flies) { const R = e.def.r; for (const f of e.flies) { const a = e.t * f.sp + f.ph; f.m.position.set(Math.cos(a) * R * f.rad * 1.8, R * (2.2 + f.h) + Math.sin(a * 2.3) * 0.2, Math.sin(a) * R * f.rad * 1.8); f.m.rotation.y = -a; } }
    if (e.aura) { const s = 1 + Math.sin(e.t * 5) * 0.1; e.aura.scale.set(s, s, s); }
    if (e.parts.spark) e.parts.spark.visible = Math.sin(e.t * (e.fuse !== undefined ? 50 : 14)) > 0;
    if (e.lunge > 0) { e.lunge -= dt; e.parts.body.position.z = Math.sin(e.lunge * 12) * 0.35; }
  }
}
function melee(e, d, cd) {
  if (d < e.r + 0.85 && e.cd <= 0) { e.cd = cd + 0.3; e.lunge = 0.26; A().hurtPlayer(e.dmg, e.x, e.z); sfx('gobble'); }
}
export function alertEnemy(e, spread = true) {
  if (e.state === 'chase' || e.dead || e.boss) return;
  e.state = 'chase'; e.alertHop = 0.3;
  A().popText(e.x, e.r * 2.8 + 0.6, e.z, '!', '#ff3a3a');
  if (Math.random() < 0.4) sfx('gobble');
  if (spread) for (const o of G.enemies) if (o !== e && !o.dead && !o.boss && o.state !== 'chase' && Math.hypot(o.x - e.x, o.z - e.z) < 10) alertEnemy(o, false);
}
/* patrol around where they spawned, stop to fidget, go and investigate noises */
function wander(e, dt) {
  if (e.state === 'investigate') {
    const dx = e.tx - e.x, dz = e.tz - e.z, dd = Math.hypot(dx, dz);
    if (dd > 1.2) return [dx / dd, dz / dd, e.spd * 0.8];
    e.idle = 'look'; e.lookT -= dt; if (e.lookT <= 0) { e.state = 'patrol'; e.home = { x: e.x, z: e.z }; e.wT = 0; e.wp = null; }
    return [0, 0, 0];
  }
  if (!e.home) e.home = { x: e.x, z: e.z };
  e.wT = (e.wT ?? rand(0, 2)) - dt;
  if (e.wT <= 0) {
    if (e.wp) { e.wp = null; e.wT = rand(1.5, 4); e.idle = ['look', 'scratch', 'sniff', 'dance', 'sit'][Math.random() * 5 | 0]; }
    else { const a = Math.random() * 6.283, r = rand(2, 6); e.wp = { x: e.home.x + Math.cos(a) * r, z: e.home.z + Math.sin(a) * r }; e.wT = rand(2, 4); e.idle = null; }
  }
  if (e.wp) { const dx = e.wp.x - e.x, dz = e.wp.z - e.z, dd = Math.hypot(dx, dz); if (dd < 0.5) { e.wT = 0; return [0, 0, 0]; } return [dx / dd, dz / dd, e.spd * 0.35]; }
  return [0, 0, 0];
}

/* ---------------- Bosses ---------------- */
function bossPhase(b, p) {
  b.phase = p; A().toast(b.def.phases[p]); sfx('roar'); A().shake(0.5);
  b.atk = null; b.cd = 1;
  if (b.id === 'sludge') { // split off minions
    for (let k = 0; k < 3 + p * 2; k++) { const a = k / (3 + p * 2) * Math.PI * 2; spawnEnemy(k % 2 ? 'toxic' : 'baby', b.x + Math.cos(a) * 4, b.z + Math.sin(a) * 4, b.room); }
  }
  if (b.id === 'king' || b.id === 'troll' || b.id === 'bog' || b.id === 'mosquito' || b.id === 'yeti' || b.id === 'fungus' || b.id === 'titan') summon(b);
}
function summon(b) {
  if (b.id === 'king' || b.id === 'mosquito') { // the Scat Lord calls his flies
    const swarms = G.enemies.filter(e => !e.dead && e.type === 'swarm').length;
    for (let k = 0; k < Math.min(2 + b.phase, 7 - swarms); k++) { const a = Math.random() * Math.PI * 2; spawnEnemy('swarm', b.x + Math.cos(a) * 4, b.z + Math.sin(a) * 4, b.room); }
    for (let k = 0; k < 1 + b.phase; k++) { const s = randomSpot(b.room, 3); spawnEnemy(['speed', 'exploder', 'armour', 'toxic'][Math.random() * 4 | 0], s.x, s.z, b.room); }
    sfx('buzz'); A().toast('FLIES! SWAT THEM!'); return;
  }
  const pool = b.id === 'troll' ? (b.phase >= 2 ? ['speed', 'baby'] : ['baby']) : b.id === 'yeti' ? ['frost', 'frost', 'speed'] : b.id === 'fungus' ? ['spore', 'spore', 'baby'] : b.id === 'titan' ? ['sludgy', 'exploder', 'armour'] : ['speed', 'exploder', 'armour', 'toxic'];
  const n = (b.id === 'troll' ? 3 : 3) + b.phase;
  for (let k = 0; k < n; k++) { const s = randomSpot(b.room, 3); spawnEnemy(pool[k % pool.length], s.x, s.z, b.room); }
  sfx('roar');
}
function startAtk(b, name) { b.atk = name; b.atkT = 0; b.step = 0; }
function endAtk(b, cd) { b.atk = null; b.cd = cd * (b.phase === 2 ? 0.65 : 1); b.y = 0; }
function shockwave(b, speed = 11, max = 18) { A().ring(b.x, b.z, { speed, max, dmg: b.dmg * 0.8, color: 0xffb23f }); A().shake(0.5); sfx('boom'); }
function radial(b, n, speed, kind, off = 0, y = 1.5) {
  for (let i = 0; i < n; i++) { const a = off + i / n * Math.PI * 2; A().eproj({ kind, x: b.x, y, z: b.z, vx: Math.cos(a) * speed, vz: Math.sin(a) * speed, vy: 0, dmg: b.dmg * 0.6, r: 0.6 }); }
}
function aimed(b, n, spread, speed, kind) {
  const P = G.player, base = Math.atan2(P.z - b.z, P.x - b.x);
  for (let i = 0; i < n; i++) { const a = base + (i - (n - 1) / 2) * spread; A().eproj({ kind, x: b.x, y: 1.6, z: b.z, vx: Math.cos(a) * speed, vz: Math.sin(a) * speed, vy: 0, dmg: b.dmg * 0.55, r: 0.6 }); }
}
function chooseAttack(b, d) {
  const ph = b.phase, opts = [];
  if (b.id === 'troll') { if (d < 7) opts.push('sweep', 'sweep'); opts.push('slam'); if (ph >= 2) opts.push('charge', 'charge'); else if (d > 9) opts.push('charge'); }
  if (b.id === 'sludge') { opts.push('lob', 'lob'); if (d > 6) opts.push('charge'); }
  if (b.id === 'flush') { opts.push('cannon', 'missiles'); if (d < 7) opts.push('stomp', 'stomp'); if (ph >= 2) opts.push('vortex'); }
  if (b.id === 'king') { opts.push('throw', 'throw', 'flies'); if (ph >= 1) opts.push('barrage', 'barrage', 'slam'); if (ph >= 2) opts.push('stink', 'stink', 'flies'); }
  if (b.id === 'yeti') { opts.push('throw', 'slam', 'charge'); if (d < 7) opts.push('sweep'); if (ph >= 1) opts.push('barrage', 'slam'); if (ph >= 2) opts.push('charge', 'decree', 'barrage'); }
  if (b.id === 'fungus') { opts.push('spread', 'lob', 'stink'); if (d < 7) opts.push('sweep'); if (ph >= 1) opts.push('decree', 'stink'); if (ph >= 2) opts.push('barrage', 'decree', 'spread'); }
  if (b.id === 'titan') { opts.push('throw', 'barrage', 'slam'); if (d < 7) opts.push('sweep'); if (ph >= 1) opts.push('lob', 'charge'); if (ph >= 2) opts.push('stink', 'barrage', 'throw'); }
  if (b.id === 'bog') { opts.push('slam', 'lob', 'charge'); if (d < 7) opts.push('sweep'); if (ph >= 1) opts.push('slam', 'lob'); if (ph >= 2) opts.push('charge', 'stink'); }
  if (b.id === 'mosquito') { opts.push('charge', 'spread', 'flies'); if (ph >= 1) opts.push('lob', 'decree'); if (ph >= 2) opts.push('charge', 'spread', 'decree'); }
  startAtk(b, opts[Math.random() * opts.length | 0]);
}

function updateBoss(b, dt) {
  const P = G.player; b.t += dt;
  if (b.spawnT > 0) { b.spawnT -= dt; b.obj.position.set(b.x, -6 * Math.max(0, b.spawnT / 1.5), b.z); return; }
  if (b.poison > 0) { b.poison -= dt; b.poisonAcc += b.poisonDps * dt; if (b.poisonAcc >= 4) { const a = b.poisonAcc; b.poisonAcc = 0; damageEnemy(b, a, { pierce: true, poisonTick: true }); if (b.dead) return; } }
  const dx = P.x - b.x, dz = P.z - b.z, d = Math.hypot(dx, dz) || 1, ux = dx / d, uz = dz / d;
  let mx = 0, mz = 0, spd = b.spd * (b.phase === 2 ? 1.3 : 1), turn = 4;
  b.summonCd -= dt;
  if ((b.id === 'troll' && b.phase >= 1 || b.id === 'king' && b.phase >= 1 || b.id === 'bog' && b.phase >= 1 || (b.id === 'mosquito' || b.id === 'yeti' || b.id === 'fungus' || b.id === 'titan') && b.phase >= 1) && b.summonCd <= 0 && G.enemies.filter(e => !e.dead && !e.boss).length < 6) { b.summonCd = b.id === 'king' ? 11 : 13; summon(b); }
  if (b.id === 'sludge' && b.phase >= 2) { b.pud -= dt; if (b.pud <= 0) { b.pud = 1.3; const x = P.x + rand(-3, 3), z = P.z + rand(-3, 3); A().telegraph(x, z, 2, 0.8, 0x7bd13a, () => A().puddle(x, z, 2, 5, 14)); } }

  if (!b.atk) { b.cd -= dt; if (d > 4) { mx = ux; mz = uz; } if (b.cd <= 0 && !P.dead) chooseAttack(b, d); }
  else {
    b.atkT += dt; const t = b.atkT, p = b.parts;
    switch (b.atk) {
      case 'sweep':
        spd = 0; if (b.step === 0) { b.step = 1; A().telegraph(b.x, b.z, 6.5, 0.75, 0xff3a2a); }
        if (t < 0.75) p.arm.rotation.z = -t * 2.4;
        else if (b.step === 1) { b.step = 2; sfx('swing'); A().shake(0.3); if (d < 6.8) A().hurtPlayer(b.dmg, b.x, b.z); }
        if (t >= 0.75) p.arm.rotation.z = -1.8 + (t - 0.75) * 9;
        if (t > 1.2) { p.arm.rotation.z = 0; endAtk(b, 1.2); }
        break;
      case 'slam': {
        spd = 0; const reps = b.phase >= 1 ? 2 : 1, per = 1.1, k = Math.floor(t / per), lt = t - k * per;
        b.y = lt < 0.5 ? Math.sin(lt / 0.5 * Math.PI / 2) * 3.5 : 0;
        if (lt >= 0.5 && b.step <= k) { b.step = k + 1; shockwave(b); }
        if (t > reps * per) endAtk(b, 1.4);
        break;
      }
      case 'charge':
        if (t < 0.7) { spd = 0; if (b.step === 0) { b.step = 1; b.cdir = [ux, uz]; A().telegraph(b.x + ux * 6, b.z + uz * 6, 3, 0.7, 0xff3a2a); sfx('roar'); } turn = 0; b.cdir = [ux, uz]; }
        else if (t < 1.6) { mx = b.cdir[0]; mz = b.cdir[1]; spd = 19; turn = 0; if (d < b.r + 1 && !b.hitC) { b.hitC = true; A().hurtPlayer(b.dmg, b.x, b.z); } }
        else { b.hitC = false; endAtk(b, 1.4); }
        break;
      case 'lob':
        spd = 0.5;
        if (t > 0.45 && b.step === 0) {
          b.step = 1; sfx('spit');
          const n = 3 + b.phase * 2;
          for (let i = 0; i < n; i++) {
            const tx = P.x + (i ? rand(-5, 5) : 0), tz = P.z + (i ? rand(-5, 5) : 0), T = 1.1, g = 18;
            A().eproj({ kind: 'sludge', x: b.x, y: 3.5, z: b.z, vx: (tx - b.x) / T, vz: (tz - b.z) / T, vy: (0.5 - 3.5 + 0.5 * g * T * T) / T, grav: g, dmg: b.dmg * 0.7, r: 1,
              onLand: (x, z) => A().puddle(x, z, 2.2, 6, 14) });
          }
        }
        if (t > 1.2) endAtk(b, 1.6);
        break;
      case 'cannon':
        spd = 0.6; if (b.step === 0) { b.step = 1; b.base = Math.atan2(dz, dx); b.fire = 0; sfx('flush'); }
        b.fire -= dt;
        if (b.fire <= 0 && t > 0.4) { b.fire = 0.06; const a = b.base + Math.sin((t - 0.4) * 2.4) * 0.8;
          A().eproj({ kind: 'water', x: b.x + Math.cos(a) * 2, y: 2.4, z: b.z + Math.sin(a) * 2, vx: Math.cos(a) * 22, vz: Math.sin(a) * 22, vy: 0, dmg: 6, r: 0.6, life: 1.4 }); }
        turn = 0; b.face = angLerp(b.face, Math.PI / 2 - (b.base + Math.sin((t - 0.4) * 2.4) * 0.8), dt * 10);
        if (t > 3) endAtk(b, 1.3);
        break;
      case 'missiles':
        spd = 0.5;
        if (t > 0.3 && b.step === 0) { b.step = 1; sfx('plunger'); const n = 4 + b.phase * 2;
          for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; A().eproj({ kind: 'missile', x: b.x, y: 4, z: b.z, vx: Math.cos(a) * 7, vz: Math.sin(a) * 7, vy: 3, grav: 6, floor: 1.2, home: 2.6, spd: 9, dmg: b.dmg * 0.6, r: 0.7, life: 5 }); } }
        if (t > 1) endAtk(b, 1.5);
        break;
      case 'stomp':
        spd = 0; if (b.step === 0) { b.step = 1; A().telegraph(b.x, b.z, 5, 0.7, 0xff3a2a); }
        b.y = t < 0.7 ? Math.sin(t / 0.7 * Math.PI) * 1.5 : 0;
        if (t > 0.7 && b.step === 1) { b.step = 2; A().shake(0.4); sfx('boom'); if (d < 5.2) A().hurtPlayer(b.dmg, b.x, b.z); A().ring(b.x, b.z, { speed: 9, max: 10, dmg: b.dmg * 0.5, color: 0x6ad6ff }); }
        if (t > 1.2) endAtk(b, 1);
        break;
      case 'vortex':
        spd = 0; if (b.step === 0) { b.step = 1; sfx('flush'); A().toast('FLUSH VORTEX! Run!'); b.fire = 0; }
        A().pull(b.x, b.z, 5.5 * dt);
        b.fire -= dt; if (b.fire <= 0) { b.fire = 0.45; radial(b, 12, 9, 'water', t * 2, 1.2); }
        if (d < b.r + 1.2 && b.touchCd <= 0) { b.touchCd = 0.6; A().hurtPlayer(b.dmg * 0.5, b.x, b.z); }
        b.obj.rotation.y += dt * 8; turn = 0;
        if (t > 3.6) endAtk(b, 1.6);
        break;
      case 'decree':
        spd = 0; { const n = 14 + b.phase * 5, times = [0.3, 0.85, 1.4];
          if (b.step < 3 && t > times[b.step]) { radial(b, n, 10, 'royal', b.step * 0.2); b.step++; sfx('spit'); } }
        if (t > 1.8) endAtk(b, 1.3);
        break;
      case 'spread':
        spd = 1; { const times = [0.3, 0.7, 1.1]; if (b.step < 3 && t > times[b.step]) { aimed(b, 5 + b.phase, 0.18, 14, 'royal'); b.step++; sfx('spit'); } }
        if (t > 1.4) endAtk(b, 1.1);
        break;
      case 'throw': { // winds up and hurls big lumps of scat
        spd = 0.4; const n = b.phase >= 1 ? 3 : 1;
        p.arm.rotation.z = t < 0.55 ? t * 2.5 : Math.max(-1.2, 1.4 - (t - 0.55) * 14);
        if (t > 0.55 && b.step === 0) { b.step = 1; sfx('splat');
          for (let i = 0; i < n; i++) { const lead = i ? 0 : 0.6; lob(b, P.x + P.vx * lead + (i ? rand(-4, 4) : 0), P.z + P.vz * lead + (i ? rand(-4, 4) : 0), 1.0, b.dmg * 0.9); } }
        if (t > 1.1) { p.arm.rotation.z = 0; endAtk(b, 1.2); }
        break;
      }
      case 'barrage': { // rapid-fire scat volley
        spd = 0.6; const n = 6 + b.phase * 2;
        if (b.step < n && t > 0.3 + b.step * 0.16) { b.step++; p.arm.rotation.z = (b.step % 2) ? 1 : -0.6; sfx('spit');
          lob(b, P.x + rand(-2.5, 2.5) + P.vx * 0.4, P.z + rand(-2.5, 2.5) + P.vz * 0.4, 0.8, b.dmg * 0.5, true); }
        if (t > 0.5 + n * 0.16) { p.arm.rotation.z = 0; endAtk(b, 1.3); }
        break;
      }
      case 'flies':
        spd = 0; if (b.step === 0 && t > 0.4) { b.step = 1; summon(b); }
        b.body = 1 + Math.sin(t * 20) * 0.05;
        if (t > 1.2) endAtk(b, 1.4);
        break;
      case 'stink': // THE GREAT STINK: green stink waves to jump over + stinky puddles
        spd = 0;
        if (b.step < 3 && t > 0.3 + b.step * 0.75) { b.step++; A().ring(b.x, b.z, { speed: 8, max: 22, dmg: b.dmg * 0.7, color: 0x9dff4a }); sfx('fart'); A().shake(0.3);
          for (let k = 0; k < 3; k++) { const s = randomSpot(b.room, 2); A().telegraph(s.x, s.z, 2, 0.8, 0x7dbf3a, () => A().puddle(s.x, s.z, 2, 5, 12, 0x5a3a1a)); } }
        if (t > 2.6) endAtk(b, 1.5);
        break;
      case 'teleport':
        spd = 0;
        if (t < 0.5) b.y = -t * 10;
        else if (b.step === 0) { b.step = 1; let s; for (let k = 0; k < 10; k++) { s = randomSpot(b.room, 4); if (Math.hypot(s.x - P.x, s.z - P.z) > 9) break; } b.x = s.x; b.z = s.z; }
        else if (t < 1) b.y = -5 + (t - 0.5) * 10;
        else { b.y = 0; startAtk(b, b.phase >= 1 ? 'slam' : 'decree'); }
        break;
    }
  }
  b.touchCd -= dt;
  if (d < b.r + 0.6 && b.touchCd <= 0 && (b.y < 1 || b.id === 'mosquito')) { b.touchCd = 1; A().hurtPlayer(b.dmg * 0.6, b.x, b.z); }
  moveCircle(b, mx * spd * dt, mz * spd * dt, 1.8);
  if (turn) b.face = angLerp(b.face, Math.atan2(ux, uz), dt * turn);
  b.obj.rotation.y = b.face;
  if (b.id === 'mosquito') { b.hover = (b.hover ?? 3.2) + ((b.atk === 'charge' && b.atkT > 0.7 ? 1.0 : 3.2 + Math.sin(b.t * 2) * 0.6) - (b.hover ?? 3.2)) * Math.min(1, dt * 4); }
  b.obj.position.set(b.x, b.y + (b.hover || 0), b.z);
  // idle animations
  const p = b.parts, w = Math.sin(b.t * 4);
  if (b.pop > 0) b.pop -= dt;
  const s = b.pop > 0 ? 1.05 : 1;
  if (b.id === 'sludge') { const k = 0.65 + 0.35 * b.hp / b.max; p.body.scale.set(k * (1 + w * 0.05) * s, k * (1 - w * 0.05) * s, k * s); }
  else p.body.scale.set(s, s * (1 + w * 0.02), s);
  if (b.id === 'troll' && b.atk !== 'sweep') { p.arm.rotation.z = w * 0.1; p.arm2.rotation.z = -w * 0.1; }
  if ((b.id === 'yeti' || b.id === 'fungus' || b.id === 'titan') && b.atk !== 'sweep' && b.atk !== 'throw' && b.atk !== 'barrage') { p.arm.rotation.z = w * 0.15; p.arm2.rotation.z = -w * 0.15; p.body.rotation.z = Math.sin(b.t * 1.1) * 0.04; }
  if (b.id === 'bog' && b.atk !== 'sweep') { p.arm.rotation.z = w * 0.15; p.arm2.rotation.z = -w * 0.15; p.body.rotation.z = Math.sin(b.t * 1.3) * 0.05; }
  if (b.id === 'mosquito') { p.wings.forEach((wg, i) => wg.rotation.z = Math.sin(b.t * 60) * 0.5 * (i ? 1 : -1)); p.body.rotation.x = b.atk === 'charge' && b.atkT > 0.7 ? 0.5 : Math.sin(b.t * 2) * 0.08; if (Math.random() < dt * 3) sfx('buzz'); }
  if (b.id === 'flush') { p.lid.rotation.x = -1.2 - (b.atk === 'vortex' || b.atk === 'cannon' ? 0.5 + Math.sin(b.t * 20) * 0.2 : Math.abs(w) * 0.2); p.arm1.rotation.x = w * 0.3; p['arm-1'].rotation.x = -w * 0.3; }
  if (b.id === 'king') {
    p.body.scale.set(s * (1 + w * 0.04), s * (1 - w * 0.04), s * (1 + w * 0.04)); // wobbly blob
    p.stink.forEach(m => { m.userData.ph = (m.userData.ph + dt * 0.4) % 1; m.position.y = 5 + m.userData.ph * 3; m.material.opacity = 0.6 * (1 - m.userData.ph); m.rotation.y += dt; });
    if (b.flies) b.flies.forEach(f => { const a = b.t * f.sp * 0.6 + f.ph; f.m.position.set(Math.cos(a) * (2.6 + f.rad * 2), 3.5 + f.h * 3 + Math.sin(a * 2.3) * 0.4, Math.sin(a) * (2.6 + f.rad * 2)); f.m.rotation.y = -a; });
    if (b.aura) { const k = 1 + Math.sin(b.t * 3) * 0.08; b.aura.scale.set(k, k, k); }
    if (Math.random() < dt * 0.5) sfx('buzz');
  }
}
function lob(b, tx, tz, T, dmg, small) {
  const g = 18, y0 = 4.5;
  A().eproj({ kind: 'scat', x: b.x, y: y0, z: b.z, vx: (tx - b.x) / T, vz: (tz - b.z) / T, vy: (0.5 - y0 + 0.5 * g * T * T) / T, grav: g, dmg, r: small ? 0.7 : 1.0,
    onLand: (x, z) => { A().burst(x, 0.5, z, 0x5a3a1a, small ? 6 : 14, 6); sfx('splat'); if (!small || Math.random() < 0.3) A().puddle(x, z, small ? 1.3 : 2.2, 6, 12, 0x5a3a1a); } });
}

/* ---------------- The Scatling Siege (city boss arena) ---------------- */
const SIEGE = [
  ['baby', 'baby', 'baby', 'speed', 'speed', 'toxic', 'toxic', 'speed'],
  ['speed', 'speed', 'toxic', 'toxic', 'exploder', 'exploder', 'tank', 'baby', 'baby', 'armour'],
  ['tank', 'tank', 'armour', 'armour', 'armour', 'exploder', 'exploder', 'toxic', 'toxic', 'speed', 'speed', 'speed'],
];
export function updateSiege(b, dt) {
  b.t += dt;
  const alive = G.enemies.filter(e => !e.dead && e.siege);
  if (b.wave > 0) { b.hp = alive.length + (b.pending || 0); }
  if (alive.length === 0 && !b.pending) {
    if (b.wave >= SIEGE.length) { b.dead = true; A().onBossDead(b); return; }
    b.next -= dt;
    if (b.next <= 0) {
      const list = SIEGE[b.wave]; b.phase = b.wave; b.wave++; b.max = list.length; b.hp = list.length; b.next = 2.5;
      A().toast(b.def.phases[b.phase]); sfx('roar');
      b.pending = list.length;
      list.forEach((t, i) => setTimeout(() => { b.pending--; if (G.state === 'end' || !G.level || G.boss !== b) return; const s = randomSpot(b.room, 2.5); spawnEnemy(t, s.x, s.z, b.room, { siege: true }); }, i * 250));
      b.hp = list.length;
    }
  }
}
