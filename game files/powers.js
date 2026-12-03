import { G, maxHp } from './data.js?v=19';
import { sfx } from './audio.js?v=19';
import { toast, hint, popText } from './ui.js?v=19';
import * as V from './vfx.js?v=19';

/* ================= STRANGE DONUT POWERS + SICKNESSES ================= */
export const POWERS = {
  strength:   { name: 'Super Strength', icon: '💪', color: '#ff5a3a', hex: 0xff5a3a, dur: [20, 30], msg: 'Your muscles have muscles! Double damage!' },
  speed:      { name: 'Super Speed', icon: '⚡', color: '#3ad6ff', hex: 0x3ad6ff, dur: [20, 30], msg: 'Zoom zoom! You are FAST!' },
  giant:      { name: 'Giant Mode', icon: '🦍', color: '#ffa53a', hex: 0xffa53a, dur: [18, 26], msg: 'You grew HUGE! Bigger hits, better view!' },
  ammo:       { name: 'Infinite Ammo', icon: '♾️', color: '#ffd23f', hex: 0xffd23f, dur: [18, 28], msg: 'Your guns never run dry!' },
  jump:       { name: 'Super Jump', icon: '🦘', color: '#7bd13a', hex: 0x7bd13a, dur: [20, 30], msg: 'Boing! You can jump super high!' },
  gold:       { name: 'Golden Touch', icon: '🪙', color: '#ffd700', hex: 0xffd700, dur: [25, 35], msg: 'Scatlings drop TRIPLE coins!' },
  invincible: { name: 'Invincibility', icon: '🛡️', color: '#e8e8ff', hex: 0xe8e8ff, dur: [12, 18], msg: 'Nothing can hurt you! (for now)' },
};
export const SICK = {
  blurry:   { name: 'Blurry Vision', icon: '😵‍💫', dur: [10, 22], msg: 'Your eyes have gone all wibbly-wobbly!' },
  dizzy:    { name: 'Dizzy Mode', icon: '🌀', dur: [10, 20], msg: 'Is the room spinning, or is it you?' },
  slow:     { name: 'Slow Movement', icon: '🐌', dur: [12, 22], msg: 'Your legs feel like wet spaghetti.' },
  weak:     { name: 'Weakness', icon: '🥀', dur: [12, 24], msg: 'Your arms turned into noodles. Less damage!' },
  sneeze:   { name: 'Random Sneezing', icon: '🤧', dur: [14, 26], msg: 'Something tickly is up your nose...' },
  slippery: { name: 'Slippery Feet', icon: '🧈', dur: [12, 22], msg: 'Your shoes are full of butter. Somehow.' },
  confused: { name: 'Confusion', icon: '🤪', dur: [10, 20], msg: 'What colour is a Tuesday? Nobody knows.' },
};
const pick = o => { const k = Object.keys(o); return k[Math.random() * k.length | 0]; };
const R = (a, b) => a + Math.random() * (b - a);

const B = { power: null, pT: 0, pMax: 1, sick: null, sT: 0, sMax: 1, sneezeT: 3, partT: 0, emojiT: 0 };
G.buff = B;
G.mods = { dmg: 1, speed: 1, jump: 1, accel: 1, eye: 1.65, infAmmo: false, gold: 1, invincible: false };

export function eatDonut(x, z) {
  sfx('munch');
  const p = pick(POWERS), s = pick(SICK);
  B.power = p; B.pMax = B.pT = R(...POWERS[p].dur);
  B.sick = s; B.sMax = B.sT = R(...SICK[s].dur);
  if (s === 'sneeze') B.sneezeT = R(2, 4);
  setTimeout(() => { sfx('power'); toast(`${POWERS[p].icon} ${POWERS[p].name.toUpperCase()}!`); V.screenFlash(hexA(POWERS[p].color, 0.45), 500); }, 350);
  setTimeout(() => { sfx('sick'); toast(`${SICK[s].icon} ...BUT ${SICK[s].name.toUpperCase()}!`); }, 1400);
  hint(`<b>You ate the strange donut...</b><br>${POWERS[p].icon} <b>${POWERS[p].name}</b>: ${POWERS[p].msg}<br>${SICK[s].icon} <b>${SICK[s].name}</b>: ${SICK[s].msg}`, 8);
  if (x !== undefined) { V.twinkle(x, 1.9, z, 0xd08aff, 30); V.goo(x, 1.9, z, 0xd9964a, 10, 3); }
}
function hexA(h, a) { const n = parseInt(h.slice(1), 16); return `rgba(${n >> 16},${n >> 8 & 255},${n & 255},${a})`; }
export function clearBuffs() {
  B.power = B.sick = null; B.pT = B.sT = 0;
  applyMods(); applyScreen(0);
  const el = document.getElementById('confuseLayer'); if (el) el.innerHTML = '';
}

function applyMods() {
  const p = B.power, s = B.sick, M = G.mods;
  M.dmg = (p === 'strength' ? 2 : 1) * (p === 'giant' ? 1.35 : 1) * (s === 'weak' ? 0.55 : 1) * (G.devDmg || 1);
  M.speed = (p === 'speed' ? 1.7 : 1) * (p === 'giant' ? 1.1 : 1) * (s === 'slow' ? 0.55 : 1) * (G.devSpeedT > 0 ? 1.8 : 1);
  M.jump = p === 'jump' ? 1.7 : p === 'giant' ? 1.15 : 1;
  M.accel = s === 'slippery' ? 0.12 : 1;
  M.eye = p === 'giant' ? 3.4 : 1.65;
  M.infAmmo = p === 'ammo';
  M.gold = p === 'gold' ? 3 : 1;
  M.invincible = p === 'invincible' || !!G.god;
}
function applyScreen(t) {
  const c = G.renderer && G.renderer.domElement; if (!c) return;
  const s = B.sick; let f = '';
  if (s === 'blurry') f += `blur(${2.2 + Math.sin(t * 1.7) * 1.2}px) `;
  if (s === 'confused') f += `hue-rotate(${(t * 90) % 360}deg) saturate(1.8) `;
  if (B.power === 'invincible') f += `brightness(${1.08 + Math.sin(t * 10) * 0.06}) `;
  c.style.filter = f.trim();
  const glow = document.getElementById('buffGlow');
  if (glow) {
    const col = B.power ? (B.power === 'invincible' ? `hsl(${(t * 200) % 360},90%,70%)` : POWERS[B.power].color) : null;
    glow.style.boxShadow = col ? `inset 0 0 ${60 + Math.sin(t * 4) * 20}px ${col}` : 'none';
  }
}

export function updateBuffs(dt) {
  const P = G.player; if (!P) return;
  const t = G.time;
  if (B.power) { B.pT -= dt; if (B.pT <= 0) { toast(`${POWERS[B.power].icon} ${POWERS[B.power].name} wore off`); B.power = null; } }
  if (B.sick) { B.sT -= dt; if (B.sT <= 0) { toast(`${SICK[B.sick].icon} You feel better!`); B.sick = null; G.renderer.domElement.style.filter = ''; document.getElementById('confuseLayer').innerHTML = ''; } }
  if (G.devSpeedT > 0) G.devSpeedT -= dt;
  applyMods(); applyScreen(t);
  // power sparkles around you
  if (B.power) { B.partT -= dt; if (B.partT <= 0) { B.partT = 0.15; V.rise(P.x + Math.sin(G.yaw) * 1.2, P.y + 0.4, P.z + Math.cos(G.yaw) * 1.2, POWERS[B.power].hex, 2); } }
  // sneezing!
  if (B.sick === 'sneeze') {
    B.sneezeT -= dt;
    if (B.sneezeT <= 0) {
      B.sneezeT = R(3, 7); sfx('sneeze');
      setTimeout(() => {
        if (!G.player) return;
        toast(['ACHOO!', 'AH-AH-ACHOOOO!', 'HA-CHOO!', '*SNEEZE*'][Math.random() * 4 | 0]);
        G.pitch -= 0.35; G.yaw += R(-0.25, 0.25); G.shake = Math.max(G.shake || 0, 0.35);
        const P = G.player; P.kx -= Math.sin(G.yaw) * 7; P.kz -= Math.cos(G.yaw) * 7;
        V.goo(P.x + Math.sin(G.yaw) * 1.1, P.y + 1.5, P.z + Math.cos(G.yaw) * 1.1, 0x9dff4a, 14, 6);
        V.screenFlash('rgba(160,255,120,.25)', 250);
      }, 300);
    }
  }
  // confusion: random floating emojis
  if (B.sick === 'confused') {
    B.emojiT -= dt;
    if (B.emojiT <= 0) {
      B.emojiT = R(0.3, 0.8);
      const L = document.getElementById('confuseLayer'), e = document.createElement('div');
      e.className = 'confEmoji'; e.textContent = ['🦆', '🍌', '❓', '🐸', '🌈', '🧀', '👁️', '🎺', '🥴', '🦄'][Math.random() * 10 | 0];
      e.style.left = R(5, 90) + 'vw'; e.style.top = R(10, 80) + 'vh'; e.style.animationDuration = R(1.5, 3) + 's';
      L.appendChild(e); setTimeout(() => e.remove(), 3000);
      if (Math.random() < 0.3) sfx('glitch');
    }
  }
  renderHUD();
}
/* camera effects used by the game camera */
export function camWobble(t) {
  if (B.sick !== 'dizzy') return { roll: 0, yaw: 0, pitch: 0 };
  return { roll: Math.sin(t * 1.3) * 0.18, yaw: Math.sin(t * 0.9) * 0.08, pitch: Math.sin(t * 1.7) * 0.06 };
}
let lastHUD = '';
function renderHUD() {
  const el = document.getElementById('buffs'); if (!el) return;
  let h = '';
  if (B.power) { const P = POWERS[B.power]; h += `<div class="buff pow" style="--c:${P.color}"><span>${P.icon}</span><div><b>${P.name}</b><i style="width:${B.pT / B.pMax * 100}%"></i></div><em>${Math.ceil(B.pT)}s</em></div>`; }
  if (B.sick) { const S = SICK[B.sick]; h += `<div class="buff sick"><span>${S.icon}</span><div><b>${S.name}</b><i style="width:${B.sT / B.sMax * 100}%"></i></div><em>${Math.ceil(B.sT)}s</em></div>`; }
  if (h !== lastHUD) { el.innerHTML = h; lastHUD = h; }
}
