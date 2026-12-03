import { THREE, G, maxHp, writeSave } from './data.js?v=19';
import { sfx } from './audio.js?v=19';
import { toast, popText } from './ui.js?v=19';
import { damageEnemy } from './ai.js?v=19';
import { moveCircle, blocked } from './world.js?v=19';
import * as V from './vfx.js?v=19';
import { icon } from './icons.js?v=19';

/* ================= ABILITIES (buy + upgrade from Mystic Mabel) ================= */
export const ABIL_ORDER = ['stink', 'pound', 'shield', 'dash', 'heal'];
export const ABIL = {
  stink:  { name: 'Stink Bomb', key: 'F', code: 'KeyF', icon: '💨', color: '#9dff4a', cd: [12, 11, 10, 9, 8],
            desc: l => `Throw a gas bomb. Poisons Scatlings for ${4 + l}s (${10 + l * 6} damage per second).` },
  pound:  { name: 'Ground Pound', key: 'G', code: 'KeyG', icon: '💥', color: '#ffb23f', cd: [10, 9, 8, 7, 6],
            desc: l => `Leap and SLAM the ground. ${50 + l * 30} damage in a ${4 + l * 0.6}m shockwave.` },
  shield: { name: 'Toilet Seat Shield', key: 'V', code: 'KeyV', icon: '🛡️', color: '#6ad6ff', cd: [22, 20, 18, 16, 14],
            desc: l => `Block ALL damage for ${(2 + l * 0.8).toFixed(1)} seconds.` },
  dash:   { name: 'Turbo Flush Dash', key: 'X', code: 'KeyX', icon: '🌀', color: '#c08aff', cd: [8, 7, 6, 5, 4],
            desc: l => `Dash forward through Scatlings, dealing ${40 + l * 25} damage to each.` },
  heal:   { name: 'Bubble Bath Heal', key: 'R', code: 'KeyR', icon: '🫧', color: '#ff9ad6', cd: [28, 25, 22, 19, 16],
            desc: l => `Heal ${30 + l * 18} health over 4 seconds.` },
};
export const MAX_LVL = 5;
export function abilCost(k) { const l = (G.save.abilities || {})[k] || 0; return l === 0 ? 250 : Math.round(300 * Math.pow(1.6, l)); }
export function abilLevel(k) { return (G.save.abilities || {})[k] || 0; }
export function buyAbility(k) {
  const s = G.save; s.abilities = s.abilities || {};
  s.abilities[k] = Math.min(MAX_LVL, (s.abilities[k] || 0) + 1); writeSave(); buildBar();
}

const cd = {}; let clouds = [], bombs = [], pounding = false, wasAir = false, healT = 0, healAmt = 0, healTick = 0, slT = 0, bubble = null;
const R = (a, b) => a + Math.random() * (b - a);

export function useAbility(code) {
  const k = ABIL_ORDER.find(a => ABIL[a].code === code); if (!k) return false;
  const l = abilLevel(k), P = G.player;
  if (!P || P.dead) return true;
  if (!l) { toast(`${ABIL[k].icon} ${ABIL[k].name} is locked. Buy it from Mystic Mabel up on the surface!`); sfx('nope'); return true; }
  if ((cd[k] || 0) > 0) { sfx('nope'); return true; }
  cd[k] = ABIL[k].cd[l - 1];
  const fx = Math.sin(G.yaw), fz = Math.cos(G.yaw);
  if (k === 'stink') {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.25, 12, 10), new THREE.MeshStandardMaterial({ color: 0x6a8a2a, emissive: 0x3a8a10, roughness: 0.6 }));
    m.position.set(P.x + fx * 0.8, P.y + 1.4, P.z + fz * 0.8); G.scene.add(m);
    bombs.push({ m, vx: fx * 13, vz: fz * 13, vy: 5 + Math.sin(-G.pitch) * 6, l });
    sfx('swing'); V.spray(P.x + fx, P.y + 1.4, P.z + fz, fx, fz, 0x9dff4a, 8, 6, 0.5, 0.18, 0.4); flashHud(ABIL.stink.color);
  } else if (k === 'pound') {
    pounding = true; if (P.y <= 0.01) { P.vy = 9.5; sfx('jump'); } else P.vy = -22;
    V.spiral(P.x, P.y, P.z, 0xffb23f, 2, 22, 1.0); V.spray(P.x, 0.2, P.z, fx, fz, 0x8a7050, 10, 4, 3.14, 0.25, 0.6, false, 10); flashHud(ABIL.pound.color);
  } else if (k === 'shield') {
    G.shieldT = 2 + l * 0.8; sfx('power'); toast('🛡️ TOILET SEAT SHIELD!');
    V.energyRing(P.x, P.y + 1, P.z, 0x6ad6ff, 9, 36, 0.24); V.pillar(P.x, P.z, 0x9ae8ff, 3, 26); V.flash(P.x, P.y + 1.5, P.z, 0x6ad6ff, 60, 0.3, 10); flashHud(ABIL.shield.color);
  } else if (k === 'dash') {
    G.dashT = 0.28; G.dashDir = [fx, fz]; G.dashHits = new Set(); G.dashLvl = l; sfx('flush'); P.inv = Math.max(P.inv, 0.35);
    V.spiral(P.x, P.y, P.z, 0xc08aff, 1.5, 20, 0.8); V.energyRing(P.x, P.y + 0.8, P.z, 0xc08aff, 7, 24, 0.2); V.flash(P.x, P.y + 1.2, P.z, 0xc08aff, 50, 0.25, 10); flashHud(ABIL.dash.color); speedLines(0.35);
  } else if (k === 'heal') {
    healT = 4; healAmt = (30 + l * 18) / 4; sfx('heal'); toast('🫧 BUBBLE BATH!');
    V.pillar(P.x, P.z, 0xff9ad6, 3.5, 34); V.energyRing(P.x, P.y + 0.3, P.z, 0xff9ad6, 6, 28, 0.22); V.flash(P.x, P.y + 1.5, P.z, 0xff9ad6, 50, 0.4, 10); flashHud(ABIL.heal.color);
  }
  return true;
}

export function updateAbilities(dt) {
  const P = G.player; if (!P) return;
  for (const k of ABIL_ORDER) if (cd[k] > 0) cd[k] -= dt;
  // stink bombs fly, then burst into a poison cloud
  for (let i = bombs.length - 1; i >= 0; i--) {
    const b = bombs[i]; b.vy -= 20 * dt; b.m.position.x += b.vx * dt; b.m.position.y += b.vy * dt; b.m.position.z += b.vz * dt;
    V.trail(b.m.position.x, b.m.position.y, b.m.position.z, 0x9dff4a, 0.3, 0.4);
    if (b.m.position.y <= 0.2 || blocked(b.m.position.x, b.m.position.z)) {
      const x = b.m.position.x, z = b.m.position.z; G.scene.remove(b.m); bombs.splice(i, 1);
      sfx('fart'); V.explosion(x, 0.4, z, 2, 0x9dff4a); V.goo(x, 0.4, z, 0x7bff3a, 14, 7); V.splat(x, z, 0x6adf2a, 2.4); V.energyRing(x, 0.5, z, 0x9dff4a, 9, 30, 0.26);
      const disc = new THREE.Mesh(new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x7bff3a, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false })); disc.position.set(x, 0.07, z); disc.scale.setScalar(3.5 + b.l * 0.4); G.scene.add(disc);
      clouds.push({ x, z, r: 3.5 + b.l * 0.4, t: 4 + b.l, max: 4 + b.l, dps: 10 + b.l * 6, tick: 0, puff: 0, disc });
    }
  }
  for (let i = clouds.length - 1; i >= 0; i--) {
    const c = clouds[i]; c.t -= dt; c.tick -= dt; c.puff -= dt;
    if (c.puff <= 0) { c.puff = 0.12; V.smoke(c.x + R(-c.r, c.r) * 0.7, 0.3, c.z + R(-c.r, c.r) * 0.7, 0x8adf4a, 2, 1.6); if (Math.random() < 0.5) V.rise(c.x + R(-c.r, c.r) * 0.6, 0.1, c.z + R(-c.r, c.r) * 0.6, 0xc8ff6a, 2); }
    c.disc.material.opacity = 0.22 * Math.min(1, c.t) * (0.8 + Math.sin(G.time * 6) * 0.2); c.disc.rotation.y += dt;
    if (c.tick <= 0) { c.tick = 0.5; for (const e of G.enemies) if (!e.dead && Math.hypot(e.x - c.x, e.z - c.z) < c.r + e.r) damageEnemy(e, c.dps * 0.5, { pierce: true, poisonTick: true }); }
    if (c.t <= 0) { G.scene.remove(c.disc); clouds.splice(i, 1); }
  }
  // ground pound lands with a shockwave
  const air = P.y > 0.01;
  if (pounding && air && P.vy < 0) { P.vy -= 30 * dt; V.trail(P.x + R(-0.4, 0.4), P.y + 0.5, P.z + R(-0.4, 0.4), 0xffb23f, 0.5, 0.3); }
  if (pounding && wasAir && !air) {
    pounding = false; const l = abilLevel('pound'), rad = 4 + l * 0.6, dmg = 50 + l * 30;
    V.explosion(P.x, 0.2, P.z, rad * 0.55, 0xc08a4a); V.shockRing(P.x, P.z, rad * 1.4, 0xffb23f); V.shockRing(P.x, P.z, rad * 0.8, 0xfff0c0); sfx('boom'); G.shake = Math.max(G.shake || 0, 0.7);
    V.energyRing(P.x, 0.3, P.z, 0xffb23f, rad * 3, 40, 0.3); V.spray(P.x, 0.3, P.z, 1, 0, 0x7a6448, 26, rad * 2, 3.14, 0.3, 0.9, false, 18); V.splat(P.x, P.z, 0x2a2018, rad * 0.7); V.screenFlash('rgba(255,190,90,.35)', 160);
    for (const e of G.enemies) { if (e.dead) continue; const d = Math.hypot(e.x - P.x, e.z - P.z); if (d < rad + e.r) damageEnemy(e, dmg * (1 - d / (rad + e.r) * 0.4), { pierce: true, knock: 16, kx: (e.x - P.x) / (d || 1), kz: (e.z - P.z) / (d || 1), stun: 0.6 }); }
  }
  wasAir = air;
  // turbo dash
  if (G.dashT > 0) {
    G.dashT -= dt; P.vx = G.dashDir[0] * 30; P.vz = G.dashDir[1] * 30;
    V.trail(P.x, 1, P.z, 0xc08aff, 0.9, 0.35); V.trail(P.x + R(-0.5, 0.5), 0.5, P.z + R(-0.5, 0.5), 0x6ad6ff, 0.5, 0.3);
    V.spray(P.x, P.y + R(0.3, 1.8), P.z, -G.dashDir[0], -G.dashDir[1], 0xe0c8ff, 3, 10, 0.15, 0.14, 0.25); if (G.dashT <= 0) V.energyRing(P.x, P.y + 0.8, P.z, 0xc08aff, 8, 24, 0.2);
    for (const e of G.enemies) if (!e.dead && !G.dashHits.has(e) && Math.hypot(e.x - P.x, e.z - P.z) < e.r + 1.3) {
      G.dashHits.add(e); damageEnemy(e, 40 + G.dashLvl * 25, { pierce: true, knock: 14, kx: G.dashDir[0], kz: G.dashDir[1] }); sfx('bonk'); V.zap(P.x, 1.2, P.z, e.x, 1.2, e.z, 0xc08aff, 5); V.sparks(e.x, 1.2, e.z, 0xc08aff, 12, 8);
    }
  }
  // shield bubble + healing bubbles
  shieldBubble(P, dt);
  if (G.shieldT > 0) { G.shieldT -= dt; if (Math.random() < 0.5) V.trail(P.x + R(-1, 1), P.y + R(0.3, 2), P.z + R(-1, 1), 0x6ad6ff, 0.25, 0.4); if (G.shieldT <= 0) { toast('Shield gone!'); V.sparks(P.x, P.y + 1.2, P.z, 0x9ae8ff, 24, 9); V.energyRing(P.x, P.y + 1, P.z, 0x6ad6ff, 10, 30); sfx('clunk'); } }
  if (healT > 0) { healT -= dt; P.hp = Math.min(maxHp(), P.hp + healAmt * dt); if (Math.random() < 0.6) V.rise(P.x, 0.4, P.z, 0xff9ad6, 1); if (Math.random() < 0.25) V.rise(P.x, 0.4, P.z, 0xffffff, 1);
    healTick -= dt; if (healTick <= 0) { healTick = 1; popText(P.x, 2.6, P.z, '+' + Math.round(healAmt), '#ff9ad6'); V.energyRing(P.x, 0.2, P.z, 0xff9ad6, 3, 16, 0.15); } }
  const sl = document.getElementById('speedLines'); if (sl) { slT = Math.max(0, slT - dt); sl.style.opacity = Math.min(1, slT * 4 + (G.fly && (G.keys.ShiftLeft || G.keys.ShiftRight) ? 0.35 : 0)); }
  renderBar();
}
export function resetAbilities() { for (const k in cd) cd[k] = 0; clouds.forEach(c => G.scene.remove(c.disc)); clouds = []; if (bubble) { G.scene.remove(bubble); bubble = null; } bombs.forEach(b => G.scene.remove(b.m)); bombs = []; G.shieldT = 0; G.dashT = 0; healT = 0; pounding = false; }

/* ----- the ability bar on the HUD ----- */
let built = false;
export function buildBar() {
  const bar = document.getElementById('abilBar'); if (!bar) return;
  bar.innerHTML = ABIL_ORDER.map(k => `<div class="ab" id="ab_${k}" style="--c:${ABIL[k].color}"><span class="ic">${icon(k)}</span><i class="ring"></i><span class="ky">${ABIL[k].key}</span><span class="lv"></span><i class="cdw"></i><b class="cdt"></b></div>`).join('');
  built = true;
}
function renderBar() {
  if (!built) buildBar();
  for (const k of ABIL_ORDER) {
    const el = document.getElementById('ab_' + k); if (!el) continue;
    const l = abilLevel(k), c = Math.max(0, cd[k] || 0), max = l ? ABIL[k].cd[l - 1] : 1;
    el.classList.toggle('locked', !l); el.classList.toggle('ready', l > 0 && c <= 0);
    el.querySelector('.lv').textContent = l ? '★'.repeat(l) : '🔒';
    el.querySelector('.cdw').style.height = (c > 0 ? c / max * 100 : 0) + '%'; el.style.setProperty('--p', (c > 0 ? (1 - c / max) * 360 : 360) + 'deg'); if (c <= 0 && el.dataset.cd === '1' && l) { el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); } el.dataset.cd = c > 0 ? '1' : '0';
    el.querySelector('.cdt').textContent = c > 0 ? Math.ceil(c) : '';
  }
}

/* a see-through hexagon force-field around you while the shield is up */
function shieldBubble(P, dt) {
  const on = G.shieldT > 0;
  if (!bubble && !on) return;
  if (!bubble) {
    bubble = new THREE.Group();
    const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
    x.strokeStyle = 'rgba(160,230,255,1)'; x.lineWidth = 3;
    for (let r = 0; r < 6; r++) for (let q = 0; q < 6; q++) { const cx = q * 24 + (r % 2) * 12, cy = r * 21 + 10; x.beginPath(); for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2 + Math.PI / 6; x.lineTo(cx + Math.cos(a) * 12, cy + Math.sin(a) * 12); } x.closePath(); x.stroke(); }
    const hex = new THREE.CanvasTexture(c); hex.wrapS = hex.wrapT = THREE.RepeatWrapping; hex.repeat.set(4, 2);
    const m1 = new THREE.MeshBasicMaterial({ map: hex, color: 0x6ad6ff, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    const m2 = new THREE.MeshBasicMaterial({ color: 0x3aa6ff, transparent: true, opacity: 0.08, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    bubble.add(new THREE.Mesh(new THREE.SphereGeometry(1.6, 32, 20), m1), new THREE.Mesh(new THREE.SphereGeometry(1.58, 24, 16), m2));
    bubble.userData = { m1, m2, s: 0 }; G.scene.add(bubble);
  }
  const u = bubble.userData; u.s += ((on ? 1 : 0) - u.s) * Math.min(1, dt * (on ? 10 : 6));
  bubble.position.set(P.x, P.y + 1.1, P.z); bubble.scale.setScalar(0.3 + u.s * 0.7); bubble.rotation.y += dt * 0.8;
  const warn = on && G.shieldT < 1 ? (Math.sin(G.time * 20) > 0 ? 0.4 : 1) : 1;
  u.m1.opacity = 0.35 * u.s * warn; u.m2.opacity = 0.08 * u.s; u.m1.map.offset.y += dt * 0.2;
  bubble.visible = u.s > 0.02;
}
/* coloured flash on the edges of the screen when you use an ability */
function flashHud(col) {
  const el = document.getElementById('abilFlash'); if (!el) return;
  el.style.boxShadow = `inset 0 0 120px 30px ${col}`; el.style.transition = 'none'; el.style.opacity = '0.55';
  requestAnimationFrame(() => { el.style.transition = 'opacity .5s'; el.style.opacity = '0'; });
}
function speedLines(t) { slT = Math.max(slT, t); }
