import { THREE, G, WEAPONS, WEAPON_ORDER, LEVELS, MISSIONS, BOSSES, SURFACE_MISSIONS, MATS, armourReduce, writeSave, xpNeeded, maxHp, dmgMult, ammoCap } from './data.js?v=19';
import { blocked, tileAt, moveCircle, breakSecret, roomAt } from './world.js?v=19';
import { damageEnemy } from './ai.js?v=19';
import { makeProjectile, makeProp, makeRing, makeDisc, makeWeaponModel, makeNPCModel, makeLabel } from './entities.js?v=19';
import { sfx, music } from './audio.js?v=19';
import { popText, toast, hurtFlash, showEnd, hint } from './ui.js?v=19';
import * as V from './vfx.js?v=19';

const TRAIL = { toxic: [0x9dff4a, 0.45], destroyer: [0xff6aff, 0.6], wave: [0xffd23f, 0.9], pellet: [0xffe07a, 0.14], plunger: [0xffffff, 0.12], water: [0x6ad6ff, 0.3],
  spit: [0x7bd13a, 0.4], sludge: [0x5fcf3a, 0.7], royal: [0xffd23f, 0.45], missile: [0xff8a5a, 0.35], scat: [0x8a5a2a, 0.5], bone: [0xe8dcc0, 0.15] };
function trailFor(p) { const t = TRAIL[p.kind]; if (t && Math.random() < (G.settings.quality === 'low' ? 0.4 : 1)) V.trail(p.x, p.y, p.z, t[0], t[1], p.kind === 'pellet' ? 0.12 : 0.3); }
export function hitFx(e, d, blocked) {
  V.enemyHitFlash(e); V.hitMarker(false);
  const y = e.boss ? 2.5 : e.def.r * 1.5 * (e.giant ? 2.2 : 1);
  if (blocked) V.sparks(e.x, y, e.z, 0xdfe6f0, 8, 7);
  else if (e.type === 'skeleton') V.sparks(e.x, y, e.z, 0xe8dcc0, 5, 5);
  else V.goo(e.x, y, e.z, e.boss ? e.def.col : e.def.col, Math.min(10, 3 + d / 8), 4);
}
export function deathFx(e) {
  V.hitMarker(true);
  const col = e.boss ? e.def.col : e.def.col, big = e.boss ? 3 : e.giant ? 2 : 1;
  if (e.type === 'swarm') { V.sparks(e.x, 1.4, e.z, 0x222222, 14, 5); return; }
  if (e.type === 'skeleton') { V.goo(e.x, 1, e.z, 0xe8dcc0, 16, 6); V.smoke(e.x, 0.5, e.z, 0xbfb6a0, 5, 1); return; }
  V.goo(e.x, 1.1 * big, e.z, col, 18 * big, 6 + big * 2);
  V.goo(e.x, 1.1 * big, e.z, 0x7bd13a, 4 * big, 5);
  V.splat(e.x, e.z, col, (e.def.r || 1.5) * 1.6 * big);
  if (e.stinky || e.aura) V.smoke(e.x, 0.6, e.z, 0x8adf4a, 6, 1.4);
}

const rand = (a, b) => a + Math.random() * (b - a);

/* ---------------- player attacks ---------------- */
export function attack(P) {
  const W = WEAPONS[P.weapon], s = G.save;
  const dirx = Math.sin(P.aim), dirz = Math.cos(P.aim), mult = dmgMult();
  P.cd = W.rate; P.swing = 0.25; P.recoil = 0.15;
  if (W.kind === 'melee') {
    sfx('swing'); P.combo = (P.combo || 0) + 1; G.noise = { x: P.x, z: P.z, r: 9, t: 0.4 };
    V.swingArc(P.weapon === 'sword' ? 0xffd23f : 0xdfe6f0, P.combo % 3 === 0);
    const big = P.combo % 3 === 0, sw = P.weapon === 'sword';
    V.arcSparks(P.x, P.y, P.z, P.aim, sw ? 0xffd23f : 0xffb060, W.range, sw ? 22 : 10);
    if (!sw) V.spray(P.x + dirx, P.y + 1.2, P.z + dirz, dirx, dirz, 0x8a5a32, 5, 4, 0.8, 0.1, 0.5, false, 12); // rust flakes
    if (sw && big) { V.energyRing(P.x, P.y + 1.2, P.z, 0xffd23f, 11, 34, 0.24); V.flash(P.x + dirx * 1.5, P.y + 1.4, P.z + dirz * 1.5, 0xffd23f, 50, 0.15, 10); G.wHeat = 1.2; }
    let hit = false;
    for (const e of G.enemies) {
      if (e.dead) continue;
      const dx = e.x - P.x, dz = e.z - P.z, d = Math.hypot(dx, dz);
      if (d > W.range + e.r) continue;
      let da = Math.atan2(dx, dz) - P.aim; da = Math.atan2(Math.sin(da), Math.cos(da));
      if (Math.abs(da) > W.arc / 2 && d > e.r + 0.6) continue;
      damageEnemy(e, W.dmg * mult * (P.combo % 3 === 0 ? 1.4 : 1), { knock: W.knock, kx: dx / (d || 1), kz: dz / (d || 1), pierce: P.weapon === 'sword' });
      V.sparks(e.x, 1.2, e.z, sw ? 0xffe27a : 0xffb060, sw ? 14 : 10, 7);
      if (sw) V.twinkle(e.x, 1.4, e.z, 0xfff0a0, 8);
      if (big) V.shockRing(e.x, e.z, sw ? 2.6 : 1.8, sw ? 0xffd23f : 0xffb060);
      hit = true;
    }
    if (hit) { sfx('bonk'); shake(0.12); }
    for (let k = 1; k <= Math.ceil(W.range); k++) if (tileAt(P.x + dirx * k, P.z + dirz * k) === 3) { secretBreak(); break; }
    if (W.wave && P.combo % 3 === 0) shoot('wave', P, P.aim, 22, W.dmg * mult * 0.6, { life: 0.8, pierce: true, knock: 6, r: 1.3 });
  } else {
    if (G.dev || G.mods.infAmmo) s.ammo[P.weapon] = Math.max(s.ammo[P.weapon] || 0, 1);
    if ((s.ammo[P.weapon] || 0) <= 0) {
      P.cd = 0.4; sfx('nope');
      if (G.time - (P.lastNoAmmo || -9) > 3) { P.lastNoAmmo = G.time; toast('Out of ammo!'); hint('Buy ammo from <b>Crazy Carl</b>, grab green ammo boxes, or press <b>1</b> for your trusty pipe.'); }
      return;
    }
    if (!G.dev && !G.mods.infAmmo) s.ammo[P.weapon]--;
    const kind = { shotgun: 'pellet', plunger: 'plunger', toxic: 'toxic', destroyer: 'destroyer' }[P.weapon];
    for (let i = 0; i < W.pellets; i++) {
      const a = P.aim + (Math.random() - 0.5) * W.spread * 2 * (W.pellets > 1 ? 1 : 0.5);
      shoot(kind, P, a, W.speed * rand(0.9, 1.1), W.dmg * mult, { life: W.life, knock: W.knock, stun: W.stun, poison: W.poison, explode: W.explode });
    }
    sfx(P.weapon); G.muzzleT = 0.05; G.noise = { x: P.x, z: P.z, r: 26, t: 0.6 }; if (P.weapon === 'shotgun') shake(0.15);
    const mc = { shotgun: 0xffc46a, plunger: 0xffffff, toxic: 0x9dff4a, destroyer: 0xff6aff }[P.weapon];
    V.flash(P.x + dirx * 1.2, P.y + 1.5, P.z + dirz * 1.2, mc, P.weapon === 'shotgun' ? 70 : 30, 0.06, 10);
    if (P.weapon === 'shotgun') V.smoke(P.x + dirx * 1.6, P.y + 1.3, P.z + dirz * 1.6, 0x8a8478, 3, 0.5);
    // muzzle effects for each gun
    const mx = P.x + dirx * 1.3, my = P.y + 1.45, mz = P.z + dirz * 1.3, rx = Math.cos(P.aim), rz = -Math.sin(P.aim);
    G.wHeat = Math.min(1.5, (G.wHeat || 0) + 0.3);
    if (P.weapon === 'shotgun') { V.spray(mx, my, mz, dirx, dirz, 0xffc46a, 22, 18, 0.32, 0.2, 0.16); V.spray(mx, my, mz, dirx, dirz, 0xfff0c0, 8, 26, 0.12, 0.12, 0.1); V.shell(P.x + rx * 0.4, P.y + 1.3, P.z + rz * 0.4, [rx, rz]); }
    else if (P.weapon === 'plunger') { V.spray(mx, my, mz, dirx, dirz, 0xf0f4ff, 10, 6, 0.6, 0.35, 0.4, false, 0); V.energyRing(mx, my, mz, 0xffffff, 4, 14, 0.12); }
    else if (P.weapon === 'toxic') { V.spray(mx, my, mz, dirx, dirz, 0x9dff4a, 5, 9, 0.25, 0.14, 0.35, true, 14); if (Math.random() < 0.3) V.drip(mx, my - 0.1, mz, 0x7bff3a, true); }
    else if (P.weapon === 'destroyer') { V.spray(mx, my, mz, dirx, dirz, 0xff6aff, 10, 14, 0.25, 0.16, 0.2); if (Math.random() < 0.5) V.zap(mx, my, mz, mx + dirx * 2.5 + (Math.random() - 0.5) * 1.5, my + (Math.random() - 0.5), mz + dirz * 2.5 + (Math.random() - 0.5) * 1.5, 0xc08aff, 6); }
  }
}
function shoot(kind, P, a, speed, dmg, o) {
  const mesh = makeProjectile(kind);
  const x = P.x + Math.sin(a) * 0.8, z = P.z + Math.cos(a) * 0.8, y = P.y + 1.25;
  mesh.position.set(x, y, z); mesh.rotation.y = a; G.scene.add(mesh);
  G.projectiles.push({ kind, mesh, x, y, z, vx: Math.sin(a) * speed, vz: Math.cos(a) * speed, dmg, hits: new Set(), r: o.r || 0.3, ...o });
}
function secretBreak() {
  if (breakSecret()) { sfx('crumble'); shake(0.4); toast('SECRET PASSAGE!'); const L = G.level; const [i, j] = L.crackCells[0]; burst(i * 2 + 1, 2, j * 2 + 1, 0xb8a98a, 30, 8); }
}

export function updateProjectiles(dt) {
  for (let i = G.projectiles.length - 1; i >= 0; i--) {
    const p = G.projectiles[i]; let dead = false;
    p.x += p.vx * dt; p.z += p.vz * dt; p.life -= dt;
    p.mesh.position.set(p.x, p.y, p.z); trailFor(p);
    if (p.kind === 'wave') p.mesh.scale.setScalar(1 + (0.8 - p.life));
    if (p.kind === 'destroyer' || p.kind === 'toxic') p.mesh.rotation.x += dt * 10;
    const t = tileAt(p.x, p.z);
    if (blocked(p.x, p.z)) { if (t === 3) secretBreak(); dead = true; }
    if (!dead) for (const e of G.enemies) {
      if (e.dead || p.hits.has(e) || e.spawnT > 0.2) continue;
      if (Math.hypot(e.x - p.x, e.z - p.z) < e.r + p.r) {
        const sp = Math.hypot(p.vx, p.vz) || 1;
        damageEnemy(e, p.dmg, { knock: p.knock, kx: p.vx / sp, kz: p.vz / sp, stun: p.stun, poison: p.poison, pierce: p.pierce });
        if (p.kind === 'plunger') sfx('thwop');
        if (p.pierce) p.hits.add(e); else { dead = true; break; }
      }
    }
    if (p.life <= 0) dead = true;
    if (dead) {
      if (p.explode) { blast(p.x, p.z, p.explode, p.dmg * 0.7); V.energyRing(p.x, 0.8, p.z, 0xff6aff, 12, 30);
        let z = 0; for (const e of G.enemies) if (!e.dead && z < 3 && Math.hypot(e.x - p.x, e.z - p.z) < p.explode * 2.2) { V.zap(p.x, 1, p.z, e.x, 1.2, e.z, 0xc08aff); z++; } }
      else if (p.kind !== 'wave') burst(p.x, p.y, p.z, p.kind === 'toxic' ? 0x9dff4a : p.kind === 'plunger' ? 0xd63030 : p.kind === 'water' ? 0x6ad6ff : 0xffe07a, 4, 3);
      if (p.kind === 'pellet') V.smoke(p.x, p.y, p.z, 0x8a8478, 1, 0.35);
      if (p.kind === 'plunger') { V.shockRing(p.x, p.z, 1.6, 0xffffff); V.spray(p.x, p.y, p.z, -p.vx, -p.vz, 0xffffff, 8, 5, 1.2, 0.2, 0.3); }
      if (p.kind === 'toxic') { V.goo(p.x, p.y, p.z, 0x7bff3a, 5, 4); if (Math.random() < 0.35) V.splat(p.x, p.z, 0x6adf2a, 0.6); }
      G.scene.remove(p.mesh); G.projectiles.splice(i, 1);
    }
  }
}
function blast(x, z, r, dmg) {
  V.explosion(x, 0.6, z, r * 0.8, 0xff6aff); sfx('boom');
  for (const e of G.enemies) if (!e.dead && Math.hypot(e.x - x, e.z - z) < r + e.r) damageEnemy(e, dmg, { pierce: true, knock: 3, kx: 0, kz: 0, quiet: false });
}

/* ---------------- enemy projectiles & hazards ---------------- */
export function eproj(o) {
  const mesh = makeProjectile(o.kind); mesh.position.set(o.x, o.y, o.z); G.scene.add(mesh);
  G.eprojs.push({ life: 6, grav: 0, ...o, mesh });
}
export function updateEProjectiles(dt) {
  const P = G.player;
  for (let i = G.eprojs.length - 1; i >= 0; i--) {
    const p = G.eprojs[i]; let dead = false;
    if (p.home && !P.dead) {
      const dx = P.x - p.x, dz = P.z - p.z, d = Math.hypot(dx, dz) || 1;
      p.vx += (dx / d * p.spd - p.vx) * p.home * dt; p.vz += (dz / d * p.spd - p.vz) * p.home * dt;
      p.mesh.rotation.y = Math.atan2(p.vx, p.vz);
    }
    p.vy -= p.grav * dt;
    p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.life -= dt;
    if (p.floor && p.y < p.floor) { p.y = p.floor; p.vy = 0; }
    p.mesh.position.set(p.x, p.y, p.z); trailFor(p);
    if (p.spin) { p.mesh.rotation.y = Math.atan2(p.vx, p.vz); p.mesh.rotation.x += dt * 14; }
    if (p.y <= 0.1) { dead = true; if (p.onLand) p.onLand(p.x, p.z); }
    else if (blocked(p.x, p.z) || p.life <= 0) dead = true;
    else if (!P.dead && Math.hypot(P.x - p.x, P.z - p.z) < p.r + 0.45 && Math.abs(p.y - (P.y + 1)) < 1.4) {
      hurtPlayer(p.dmg, p.x, p.z); dead = true;
      if (p.onLand) p.onLand(p.x, p.z);
    }
    if (dead) { burst(p.x, Math.max(0.3, p.y), p.z, p.kind === 'royal' ? 0xffd23f : p.kind === 'scat' ? 0x5a3a1a : p.kind === 'water' ? 0x6ad6ff : 0x7bd13a, 5, 3); G.scene.remove(p.mesh); G.eprojs.splice(i, 1); }
  }
}
export function ring(x, z, o) {
  const mesh = makeRing(o.color || 0xffb23f); mesh.position.set(x, 0.15, z); G.scene.add(mesh);
  G.hazards.push({ type: 'ring', x, z, r: 0.5, mesh, hit: false, ...o });
}
export function puddle(x, z, r, dur, dps, color) {
  if (blocked(x, z)) return;
  const mesh = makeDisc(color || 0x8aff3a); mesh.material.opacity = 0.6; mesh.position.set(x, 0.06, z); mesh.scale.setScalar(r); G.scene.add(mesh);
  G.hazards.push({ type: 'puddle', x, z, r, t: dur, max: dur, dps, mesh, acc: 0 });
}
export function telegraph(x, z, r, dur, color, cb) {
  const mesh = makeDisc(color); mesh.position.set(x, 0.08, z); mesh.scale.setScalar(0.01); G.scene.add(mesh);
  const edge = makeRing(color); edge.position.set(x, 0.09, z); edge.scale.setScalar(r); G.scene.add(edge);
  G.hazards.push({ type: 'tele', x, z, r, t: dur, max: dur, mesh, edge, cb });
}
export function flashRing(x, z, r, color) {
  const mesh = makeRing(color); mesh.position.set(x, 0.2, z); G.scene.add(mesh);
  G.hazards.push({ type: 'flash', x, z, r, t: 0.35, max: 0.35, mesh });
}
export function updateHazards(dt) {
  const P = G.player;
  for (let i = G.hazards.length - 1; i >= 0; i--) {
    const h = G.hazards[i]; let dead = false;
    if (h.type === 'ring') {
      h.r += h.speed * dt; h.mesh.scale.setScalar(h.r); h.mesh.material.opacity = 0.9 * (1 - h.r / h.max);
      const d = Math.hypot(P.x - h.x, P.z - h.z);
      if (!h.hit && Math.abs(d - h.r) < 0.8 && P.y < 0.6) { h.hit = true; hurtPlayer(h.dmg, h.x, h.z); }
      if (h.r > h.max) dead = true;
    } else if (h.type === 'puddle') {
      h.t -= dt; h.mesh.material.opacity = 0.6 * Math.min(1, h.t);
      if (Math.hypot(P.x - h.x, P.z - h.z) < h.r && P.y < 0.3) { h.acc += h.dps * dt; if (h.acc > 4) { hurtPlayer(h.acc, h.x, h.z, true); h.acc = 0; } }
      if (h.t <= 0) dead = true;
    } else if (h.type === 'tele') {
      h.t -= dt; h.mesh.scale.setScalar(h.r * (1 - h.t / h.max));
      if (h.t <= 0) { dead = true; if (h.cb) h.cb(); G.scene.remove(h.edge); }
    } else if (h.type === 'flash') {
      h.t -= dt; const k = 1 - h.t / h.max; h.mesh.scale.setScalar(h.r * (0.3 + k)); h.mesh.material.opacity = 1 - k;
      if (h.t <= 0) dead = true;
    }
    if (dead) { G.scene.remove(h.mesh); h.mesh.geometry.dispose(); h.mesh.material.dispose(); G.hazards.splice(i, 1); }
  }
}

/* ---------------- particles ---------------- */
const PGEO = new THREE.SphereGeometry(1, 6, 5);
const pmats = new Map();
const pmat = c => { if (!pmats.has(c)) pmats.set(c, new THREE.MeshBasicMaterial({ color: c })); return pmats.get(c); };
export function burst(x, y, z, color, n, speed) {
  V.sparks(x, y, z, color, Math.ceil(n * 0.5), speed * 1.1);
  V.goo(x, y, z, color, Math.ceil(n * 0.6), speed * 0.8);
}
function burstOld(x, y, z, color, n, speed) {
  if (G.settings.quality === 'low') n = Math.ceil(n / 2);
  for (let k = 0; k < n; k++) {
    if (G.fx.length > 320) { const o = G.fx.shift(); G.scene.remove(o.mesh); }
    const m = new THREE.Mesh(PGEO, pmat(color)); const s = rand(0.06, 0.18); m.scale.setScalar(s);
    m.position.set(x, y, z); G.scene.add(m);
    const a = Math.random() * Math.PI * 2, v = speed * rand(0.3, 1);
    G.fx.push({ mesh: m, vx: Math.cos(a) * v, vy: rand(1, speed), vz: Math.sin(a) * v, t: rand(0.4, 0.9) });
  }
}
export function updateFx(dt) {
  for (let i = G.fx.length - 1; i >= 0; i--) {
    const f = G.fx[i]; f.t -= dt; f.vy -= 18 * dt;
    const p = f.mesh.position; p.x += f.vx * dt; p.y += f.vy * dt; p.z += f.vz * dt;
    if (p.y < 0.05) { p.y = 0.05; f.vy *= -0.3; f.vx *= 0.6; f.vz *= 0.6; }
    if (f.t <= 0) { G.scene.remove(f.mesh); G.fx.splice(i, 1); }
  }
}
export function shake(a) { G.shake = Math.max(G.shake || 0, a); }

/* ---------------- player damage, xp, loot ---------------- */
export function hurtPlayer(dmg, sx, sz, quiet) {
  const P = G.player;
  if (P.dead || P.inv > 0 || G.state !== 'play') return;
  if (G.shieldT > 0) { popText(P.x, 2.4, P.z, 'SHIELDED', '#6ad6ff'); V.shockRing(P.x, P.z, 2.2, 0x6ad6ff); sfx('clunk'); P.inv = 0.25; return; }
  if (G.mods.invincible) { if (G.dev) P.hp = maxHp(); popText(P.x, 2.4, P.z, G.god ? 'GOD' : 'BLOCKED', '#c9b4ff'); return; }
  const ar = armourReduce(); dmg = Math.max(1, Math.round(dmg * (1 - ar))); if (ar > 0 && !quiet) V.sparks(P.x, 1.4, P.z, 0xdfe8ff, 5);
  P.hp -= dmg; if (!quiet) { P.inv = 0.45; const dx = P.x - sx, dz = P.z - sz, d = Math.hypot(dx, dz) || 1; P.kx += dx / d * 9; P.kz += dz / d * 9; shake(0.25); }
  P.hurtT = 0.4; sfx('hurt');
  if (!quiet) V.screenFlash('rgba(255,40,40,.28)', 250);
  popText(P.x, 2.4, P.z, '-' + dmg, '#ff5a5a');
  if (P.hp <= 0) { P.hp = 0; P.dead = true; sfx('fart'); G.api.playerDied(); }
}
export function giveXP(n) {
  const s = G.save; s.xp += n;
  while (s.xp >= xpNeeded(s.lvl)) { s.xp -= xpNeeded(s.lvl); s.lvl++; toast(`LEVEL UP! Lv ${s.lvl}`); sfx('level'); if (G.player) G.player.hp = maxHp(); }
}
export function giveWeapon(w) {
  const s = G.save;
  if (!s.weapons.includes(w)) s.weapons.push(w);
  if (WEAPONS[w].kind === 'gun') s.ammo[w] = Math.max(s.ammo[w] || 0, Math.round(ammoCap(w) * 0.6));
  toast(`NEW WEAPON: ${WEAPONS[w].name}!`); sfx('level');
  hint(`<b>${WEAPONS[w].icon} ${WEAPONS[w].name}</b><br>${WEAPONS[w].desc}<br>Press <b>${WEAPON_ORDER.indexOf(w) + 1}</b> to equip.`, 7);
  G.player.weapon = w; G.api.equipModel();
  writeSave();
}
export function dropPickup(kind, x, z, o = {}) {
  const mesh = kind === 'weapon' ? makeWeaponModel(o.weapon) : makeProp(kind === 'mat' ? 'mat_' + o.mat : kind);
  if (kind === 'weapon') mesh.scale.setScalar(1.6);
  mesh.position.set(x, 0.6, z); G.scene.add(mesh);
  const a = Math.random() * Math.PI * 2, v = kind === 'coin' ? rand(1, 4) : 1.5;
  const p = { kind, mesh, x, z, y: 0.6, vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: kind === 'coin' ? rand(3, 6) : 4, t: 0, ...o };
  G.pickups.push(p); return p;
}
export function updatePickups(dt) {
  const P = G.player, s = G.save;
  for (let i = G.pickups.length - 1; i >= 0; i--) {
    const p = G.pickups[i]; p.t += dt;
    if (p.kind === 'chest' || p.kind === 'exit') { if (p.kind === 'exit') p.mesh.userData.ring.rotation.z += dt * 2; continue; }
    p.vy -= 18 * dt; p.y += p.vy * dt; if (p.y < 0.5) { p.y = 0.5; p.vy = 0; p.vx *= 0.8; p.vz *= 0.8; }
    moveCircle(p, p.vx * dt, p.vz * dt, 0.2);
    const dx = P.x - p.x, dz = P.z - p.z, d = Math.hypot(dx, dz);
    if ((p.kind === 'coin' || p.kind === 'mat') && d < 4.5 && p.t > 0.4) { p.x += dx / d * dt * 14; p.z += dz / d * dt * 14; }
    p.mesh.position.set(p.x, p.y + Math.sin(p.t * 3) * 0.12, p.z); p.mesh.rotation.y += dt * 3;
    if (d < 1.1 && p.t > 0.3) {
      let take = true;
      if (p.kind === 'coin') { s.coins += p.value; sfx('coin'); V.twinkle(p.x, p.y + 0.3, p.z, 0xffe27a, 6); }
      else if (p.kind === 'donut') { P.hp = Math.min(maxHp(), P.hp + 20); s.coins += 5; sfx('heal'); popText(P.x, 2.4, P.z, '+20 YUM!', '#ff7ab8'); V.rise(P.x, 0.6, P.z, 0xff7ab8, 14); V.screenFlash('rgba(255,140,200,.25)', 300); }
      else if (p.kind === 'tp') { if (P.hp >= maxHp()) take = false; else { P.hp = Math.min(maxHp(), P.hp + 25); sfx('heal'); popText(P.x, 2.4, P.z, '+25', '#7bd13a'); V.rise(P.x, 0.6, P.z, 0x7bff5a, 14); V.screenFlash('rgba(120,255,120,.22)', 300); } }
      else if (p.kind === 'ammo') {
        const guns = s.weapons.filter(w => WEAPONS[w].kind === 'gun' && (s.ammo[w] || 0) < ammoCap(w));
        if (!guns.length) take = false;
        else { const w = guns.includes(P.weapon) ? P.weapon : guns[0]; s.ammo[w] = Math.min(ammoCap(w), (s.ammo[w] || 0) + WEAPONS[w].pack); sfx('buy'); popText(P.x, 2.4, P.z, `+${WEAPONS[w].pack} ${WEAPONS[w].name.split(' ').pop()} ammo`, '#ffd23f'); }
      }
      else if (p.kind === 'mat') { s.mats = s.mats || {}; s.mats[p.mat] = (s.mats[p.mat] || 0) + 1; sfx('clunk'); popText(P.x, 2.4, P.z, `+1 ${MATS[p.mat].icon} ${MATS[p.mat].name}`, '#dfe8ff'); V.twinkle(p.x, p.y + 0.3, p.z, 0xdfe8ff, 6); }
      else if (p.kind === 'weapon') { giveWeapon(p.weapon); V.twinkle(p.x, 1, p.z, 0xffd23f, 30); V.screenFlash('rgba(255,220,120,.35)', 400); }
      if (take) { G.scene.remove(p.mesh); G.pickups.splice(i, 1); }
    }
  }
}
export function onKill(e) {
  const s = G.save, idx = G.levelIdx;
  const loot = e.loot || 1;
  giveXP(Math.round(e.def.xp * loot));
  const [a, b] = e.def.coins, n = Math.round(rand(a, b) * loot), drops = Math.min(n, 6 + (e.giant ? 6 : 0));
  for (let k = 0; k < drops; k++) dropPickup('coin', e.x, e.z, { value: Math.ceil(n / drops * (1 + idx * 0.4) * G.mods.gold) });
  if (G.mods.gold > 1) V.twinkle(e.x, 1, e.z, 0xffd700, 10);
  if (e.giant) { dropPickup('tp', e.x, e.z); dropPickup('donut', e.x, e.z); if (s.weapons.some(w => WEAPONS[w].kind === 'gun')) dropPickup('ammo', e.x, e.z); popText(e.x, 3, e.z, 'BIG LOOT!', '#ffd23f'); }
  if (Math.random() < 0.1) dropPickup('tp', e.x, e.z);
  // crafting materials for armour
  const surf = G.level && G.level.surface;
  if (Math.random() < (e.giant ? 1 : 0.3)) dropPickup('mat', e.x, e.z, { mat: 'scrap' });
  if (e.type === 'skeleton' && Math.random() < 0.55) dropPickup('mat', e.x, e.z, { mat: 'bone' });
  if ((e.type === 'toxic' || e.stinky || e.aura) && Math.random() < 0.5) dropPickup('mat', e.x, e.z, { mat: 'goo' });
  if ((e.type === 'tank' || e.type === 'armour') && Math.random() < 0.7) dropPickup('mat', e.x, e.z, { mat: 'scrap' });
  if (surf && Math.random() < 0.4) dropPickup('mat', e.x, e.z, { mat: 'moss' });
  if (Math.random() < 0.05 * loot) dropPickup('donut', e.x, e.z);
  if (Math.random() < 0.12 && s.weapons.some(w => WEAPONS[w].kind === 'gun')) dropPickup('ammo', e.x, e.z);
  const sm = s.secretMissions && s.secretMissions[idx];
  if (sm && sm.state === 'active' && (e.stinky || e.aura)) { sm.count++; if (sm.count >= 8) { sm.state = 'done'; s.coins += 250 * (1 + idx); giveXP(200); toast('🧺 SECRET MISSION COMPLETE!'); hint('Laundry Day complete! You got <b>' + 250 * (1 + idx) + ' coins</b>.', 6); sfx('level'); writeSave(); } }
  if (G.level && G.level.surface) { const su = s.surface, sm2 = su && SURFACE_MISSIONS[su.m]; if (sm2 && su.state === 'active' && sm2.kind === 'kill') { su.count++; if (su.count === sm2.need) { toast('MAYOR MISSION COMPLETE!'); hint('Go back to <b>Mayor Muckworth</b> in Muddlebury for your reward.'); sfx('level'); } } return; }
  const ms = s.missions[idx], m = MISSIONS[idx];
  if (ms && ms.state === 'active' && m.kind === 'kill' && m.target === e.type) {
    ms.count++; if (ms.count === m.need) { toast('MISSION COMPLETE!'); hint('Go back to <b>Sewer Steve</b> for your reward.'); sfx('level'); }
  }
}
export function onBossDead(b) {
  if (G.level && G.level.surface && !(b.room && b.room.devSpawn)) { G.eprojs.forEach(p => G.scene.remove(p.mesh)); G.eprojs.length = 0; G.api.onSurfaceBossDead(b); return; }
  if (b.room && b.room.devSpawn) { toast(`${b.def.name.toUpperCase()} DEFEATED!`); sfx('level'); music('level'); V.explosion(b.x, 1, b.z, 4, 0xffd23f); for (let k = 0; k < 10; k++) dropPickup('coin', b.x, b.z, { value: Math.round(b.def.coins / 10) }); giveXP(b.def.xp); writeSave(); return; } // summoned from the dev console
  const s = G.save, idx = G.levelIdx, def = b.def;
  toast(def.waves ? 'THE SIEGE IS BROKEN!' : `${def.name.toUpperCase()} DEFEATED!`); sfx('level'); shake(0.8); music('level');
  const room = G.level.bossRoom, cx = b.x || room.wx, cz = b.z || room.wz;
  V.screenFlash('rgba(255,250,220,.7)', 700);
  for (let k = 0; k < 7; k++) setTimeout(() => { if (!G.level) return; V.explosion(cx + (Math.random() - 0.5) * 7, 0.8 + Math.random() * 2, cz + (Math.random() - 0.5) * 7, 2.5 + Math.random() * 1.5, [0xff8a2a, 0x9dff4a, 0xffd23f][k % 3]); sfx('boom'); shake(0.4); }, k * 180);
  if (!def.waves) V.splat(cx, cz, def.col, 6);
  for (let k = 0; k < 14; k++) dropPickup('coin', cx, cz, { value: Math.round(def.coins / 14) });
  giveXP(def.xp);
  if (def.drop && !s.weapons.includes(def.drop)) dropPickup('weapon', cx + 2, cz, { weapon: def.drop });
  dropPickup('tp', cx - 2, cz);
  s.beaten[idx] = true; s.unlocked = Math.max(s.unlocked, Math.min(LEVELS.length, idx + 2));
  G.level.bossCleared = true; G.level.bossRoom.state = 'cleared';
  const ex = dropPickup('exit', room.wx, room.wz + 6); ex.y = 0; ex.mesh.position.set(room.wx, 0, room.wz + 6);
  G.objective = idx === LEVELS.length - 1 ? 'Climb the ladder to finish your adventure!' : 'Boss beaten! Climb the ladder to the next sewer.';
  G.enemies.forEach(e => { if (!e.dead && !e.boss) { e.dead = true; G.scene.remove(e.obj); burst(e.x, 1, e.z, e.def.col, 8, 6); } });
  G.eprojs.forEach(p => G.scene.remove(p.mesh)); G.eprojs.length = 0;
  writeSave();
}

/* ---------------- Captain Flush ally ---------------- */
export function spawnFlush() {
  const P = G.player, obj = makeNPCModel('flush'); const lab = makeLabel('Captain Flush', '#6fa8ff'); lab.position.y = 3; obj.add(lab);
  obj.position.set(P.x - 1.5, 0, P.z - 1.5); G.scene.add(obj);
  G.allies.push({ obj, x: P.x - 1.5, z: P.z - 1.5, cd: 1, t: 0, quip: 6 });
}
export function updateAllies(dt) {
  const P = G.player;
  for (const a of G.allies) {
    a.t += dt; a.cd -= dt; a.quip -= dt;
    const tx = P.x - Math.sin(P.aim) * 2 + Math.cos(P.aim) * 1.8, tz = P.z - Math.cos(P.aim) * 2 - Math.sin(P.aim) * 1.8;
    const dx = tx - a.x, dz = tz - a.z, d = Math.hypot(dx, dz);
    if (d > 25) { a.x = P.x; a.z = P.z; }
    else if (d > 0.5) moveCircle(a, dx / d * Math.min(d * 3, 8) * dt, dz / d * Math.min(d * 3, 8) * dt, 0.4);
    let near = null, nd = 16;
    for (const e of G.enemies) if (!e.dead && e.spawnT <= 0) { const ed = Math.hypot(e.x - a.x, e.z - a.z); if (ed < nd) { nd = ed; near = e; } }
    let face = Math.atan2(P.x - a.x, P.z - a.z);
    if (near) {
      face = Math.atan2(near.x - a.x, near.z - a.z);
      if (a.cd <= 0) { a.cd = 0.45; shoot('water', { x: a.x, z: a.z, y: 0 }, face, 28, 12 * (1 + G.levelIdx * 0.35), { life: 0.8, knock: 2 }); sfx('toxic'); }
      if (a.quip <= 0) { a.quip = rand(8, 14); popText(a.x, 3.2, a.z, ['For the sewers!', 'Flush justice!', 'Take THAT, stinky!', 'Behind you, citizen!'][Math.random() * 4 | 0], '#6fa8ff'); }
    }
    a.obj.rotation.y = face; a.obj.position.set(a.x, Math.abs(Math.sin(a.t * 8)) * (d > 0.6 ? 0.15 : 0), a.z);
  }
}

export function registerAPI() {
  Object.assign(G.api, { hurtPlayer, eproj, ring, puddle, telegraph, flashRing, burst, shake, onKill, onBossDead, popText, toast, giveXP, giveWeapon,
    hitFx, deathFx, explosionFx: (x, z, r) => V.explosion(x, 0.5, z, r), vfx: V,
    inWater: (x, z) => tileAt(x, z) === 2,
    pull: (x, z, amt) => { const P = G.player, dx = x - P.x, dz = z - P.z, d = Math.hypot(dx, dz) || 1; moveCircle(P, dx / d * amt, dz / d * amt, 0.45); },
  });
}
export { showEnd, roomAt };
