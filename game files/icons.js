/* Hand-drawn vector icons for the HUD (sharp at any size, glowing outlines) */
let uid = 0;
const grad = (id, a, b, x2 = 0, y2 = 1) => `<linearGradient id="${id}" x1="0" y1="0" x2="${x2}" y2="${y2}"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`;
const wrap = (body, defs = '') => `<svg viewBox="0 0 48 48" class="svgi" xmlns="http://www.w3.org/2000/svg"><defs>${defs}</defs><g stroke-linejoin="round" stroke-linecap="round">${body}</g></svg>`;
const OL = 'stroke="#0b0d08" stroke-width="2.2"';

const DRAW = {
  pipe: i => wrap(`
    <path d="M8 40 L30 18" stroke="#0b0d08" stroke-width="9"/><path d="M8 40 L30 18" stroke="url(#r${i})" stroke-width="6"/>
    <path d="M7 41 L14 34" stroke="#2a2a2a" stroke-width="7"/>${[0, 1, 2].map(k => `<path d="M${8 + k * 2.2} ${39 - k * 2.2} l3 3" stroke="#555" stroke-width="1.2"/>`).join('')}
    <path d="M27 21 l6 -6 q4 -4 8 0 l0 0 l-3 3 q-2 -2 -4 0 l-4 4z" fill="url(#r${i})" ${OL}/>
    <circle cx="22" cy="26" r="5.5" fill="none" stroke="#0b0d08" stroke-width="4"/><circle cx="22" cy="26" r="5.5" fill="none" stroke="#d63a2a" stroke-width="2"/>
    <circle cx="20" cy="28" r="1.4" fill="#8a4a22"/><circle cx="27" cy="21" r="1" fill="#8a4a22"/>`,
    grad('r' + i, '#c8ccd2', '#7a4a2a', 1, 1)),
  shotgun: i => wrap(`
    <path d="M4 30 L14 24 L18 27 L10 34 Z" fill="url(#w${i})" ${OL}/>
    <rect x="14" y="20" width="10" height="8" rx="1.5" fill="#3a3d42" ${OL}/>
    <rect x="23" y="19" width="22" height="3.4" rx="1.2" fill="url(#m${i})" ${OL}/><rect x="23" y="23" width="22" height="3.4" rx="1.2" fill="url(#m${i})" ${OL}/>
    <rect x="26" y="26" width="9" height="4" rx="1.5" fill="url(#w${i})" ${OL}/>
    <path d="M18 28 q0 5 3 5" fill="none" stroke="#0b0d08" stroke-width="2"/>
    <rect x="15" y="13" width="3" height="6" rx="1" fill="#d63a2a" stroke="#0b0d08" stroke-width="1.2"/><rect x="19" y="13" width="3" height="6" rx="1" fill="#d63a2a" stroke="#0b0d08" stroke-width="1.2"/>
    <rect x="15" y="17" width="3" height="2" fill="#e8b84a"/><rect x="19" y="17" width="3" height="2" fill="#e8b84a"/>`,
    grad('w' + i, '#b0703a', '#5a3018') + grad('m' + i, '#e8ecf0', '#6a7078')),
  plunger: i => wrap(`
    <path d="M6 30 L14 25 L17 28 L10 33 Z" fill="#2a2d32" ${OL}/>
    <rect x="13" y="20" width="16" height="9" rx="2" fill="url(#b${i})" ${OL}/>
    <rect x="16" y="14" width="10" height="6" rx="3" fill="#eae6dc" ${OL}/>
    <circle cx="21" cy="17" r="2" fill="#fff" stroke="#c8a040" stroke-width="1"/>
    <rect x="28" y="22" width="9" height="4" fill="#c8a46a" ${OL}/>
    <path d="M36 15 q8 9 0 18 q-3 -9 0 -18z" fill="url(#p${i})" ${OL}/>`,
    grad('b' + i, '#6aa0d8', '#2a5a8a') + grad('p' + i, '#ff5a4a', '#8a1010', 1, 0)),
  toxic: i => wrap(`
    <path d="M5 31 L13 26 L16 29 L9 34 Z" fill="#1e2a1e" ${OL}/>
    <rect x="12" y="20" width="18" height="10" rx="2" fill="#2a3a2a" ${OL}/>
    <rect x="13" y="12" width="14" height="7" rx="3.5" fill="url(#g${i})" ${OL}/>
    <circle cx="17" cy="15" r="1.2" fill="#eaffc0"/><circle cx="22" cy="16" r="0.9" fill="#eaffc0"/>
    ${[0, 1, 2, 3].map(k => `<rect x="${30 + k * 2.6}" y="21" width="1.6" height="8" rx="0.8" fill="#d8843a" stroke="#0b0d08" stroke-width="0.8"/>`).join('')}
    <rect x="40" y="22" width="5" height="6" rx="1.5" fill="#2a2d32" ${OL}/>
    <circle cx="45" cy="25" r="2.4" fill="#b8ff6a" class="glow"/>
    <path d="M21 25 l-2.6 4.4 h5.2z M21 25 l2.6 -4.4 M21 25 l-5 0" stroke="#ffd23f" stroke-width="1.4" fill="none"/>`,
    grad('g' + i, '#c8ff7a', '#3a9a10')),
  sword: i => wrap(`
    <path d="M14 34 L36 6 L40 8 L38 12 L18 38 Z" fill="url(#s${i})" ${OL}/>
    <path d="M16 35 L37 8" stroke="#ffffff" stroke-width="1" opacity=".8"/>
    <ellipse cx="15" cy="34" rx="7" ry="4.5" transform="rotate(-50 15 34)" fill="none" stroke="#0b0d08" stroke-width="5"/>
    <ellipse cx="15" cy="34" rx="7" ry="4.5" transform="rotate(-50 15 34)" fill="none" stroke="url(#gd${i})" stroke-width="3"/>
    <path d="M12 37 L6 43" stroke="#0b0d08" stroke-width="6"/><path d="M12 37 L6 43" stroke="#7a1a2a" stroke-width="3.6"/>
    <circle cx="5" cy="44" r="2.8" fill="#3ad6ff" ${OL}/>
    ${[0, 1, 2].map(k => `<circle cx="${24 + k * 4.4}" cy="${23 - k * 5.6}" r="1" fill="#ffd23f" class="glow"/>`).join('')}`,
    grad('s' + i, '#ffffff', '#9aa8c0', 1, 1) + grad('gd' + i, '#fff0a0', '#c88a10')),
  destroyer: i => wrap(`
    <path d="M4 32 L12 27 L15 30 L8 35 Z" fill="#2a1a3a" ${OL}/>
    <path d="M11 19 h20 l4 4 v6 l-4 4 h-20 z" fill="url(#d${i})" ${OL}/>
    <circle cx="23" cy="26" r="5" fill="url(#c${i})" stroke="#0b0d08" stroke-width="1.6" class="glow"/>
    <circle cx="23" cy="26" r="8" fill="none" stroke="#ff6aff" stroke-width="1" opacity=".7"/>
    <path d="M35 20 l9 -3 M35 26 h10 M35 32 l9 3" stroke="#0b0d08" stroke-width="4"/><path d="M35 20 l9 -3 M35 26 h10 M35 32 l9 3" stroke="#6a5a7a" stroke-width="2"/>
    <circle cx="44" cy="17" r="1.6" fill="#ff9aff"/><circle cx="45" cy="26" r="1.6" fill="#ff9aff"/><circle cx="44" cy="35" r="1.6" fill="#ff9aff"/>`,
    grad('d' + i, '#6a4a8a', '#2a1a3a') + `<radialGradient id="c${i}"><stop offset="0" stop-color="#fff"/><stop offset=".45" stop-color="#ff8aff"/><stop offset="1" stop-color="#8a2aaa"/></radialGradient>`),
  /* abilities */
  stink: i => wrap(`
    <circle cx="22" cy="28" r="12" fill="url(#k${i})" ${OL}/>
    <rect x="18" y="12" width="8" height="5" rx="1.5" fill="#4a4a40" ${OL}/>
    <path d="M26 13 q6 -6 10 -2" fill="none" stroke="#0b0d08" stroke-width="2"/>
    <path d="M35 9 l2 -3 l1 4z" fill="#ffd23f" stroke="#ff7a1a" stroke-width="1" class="glow"/>
    <circle cx="18" cy="25" r="2" fill="#eaffc0" opacity=".8"/>
    <path d="M14 42 q3 -4 0 -7 M22 44 q3 -4 0 -7 M30 42 q3 -4 0 -7" stroke="#b8ff6a" stroke-width="2" fill="none" opacity=".8"/>`,
    grad('k' + i, '#a8e050', '#3a6a10', 1, 1)),
  pound: i => wrap(`
    <path d="M24 4 l-5 12 h4 l-3 10 l9 -14 h-5 l3 -8z" fill="#ffd23f" ${OL}/>
    <path d="M4 36 q20 -10 40 0" fill="none" stroke="#ffb23f" stroke-width="2.5" class="glow"/>
    <path d="M8 42 q16 -8 32 0" fill="none" stroke="#ffb23f" stroke-width="2" opacity=".6"/>
    <path d="M24 30 l-3 6 l3 2 l-2 6 M24 30 l4 5 l-2 3 l4 4 M24 30 l-8 3" stroke="#0b0d08" stroke-width="1.8" fill="none"/>
    <rect x="12" y="40" width="4" height="3" fill="#8a7050"/><rect x="32" y="38" width="3" height="3" fill="#8a7050"/>`),
  shield: i => wrap(`
    <path d="M24 4 L40 10 V24 C40 34 32 41 24 44 C16 41 8 34 8 24 V10 Z" fill="url(#h${i})" ${OL}/>
    <ellipse cx="24" cy="24" rx="9" ry="11" fill="none" stroke="#0b0d08" stroke-width="5"/>
    <ellipse cx="24" cy="24" rx="9" ry="11" fill="none" stroke="#f4f8ff" stroke-width="3"/>
    <path d="M14 10 L24 6.5 L34 10" stroke="#fff" stroke-width="1.4" fill="none" opacity=".8"/>`,
    grad('h' + i, '#9ae8ff', '#1a5a9a')),
  dash: i => wrap(`
    <path d="M4 14 h14 M2 24 h12 M4 34 h14" stroke="#c08aff" stroke-width="3" opacity=".8"/>
    <circle cx="30" cy="24" r="12" fill="url(#a${i})" ${OL}/>
    <path d="M30 24 m-7 0 a7 7 0 1 1 7 7 a4 4 0 1 1 -4 -4 a1.8 1.8 0 1 1 1.8 1.8" fill="none" stroke="#fff" stroke-width="2.2"/>`,
    `<radialGradient id="a${i}"><stop offset="0" stop-color="#e8d0ff"/><stop offset="1" stop-color="#6a2ab0"/></radialGradient>`),
  heal: i => wrap(`
    <circle cx="24" cy="26" r="15" fill="url(#e${i})" ${OL}/>
    <ellipse cx="18" cy="19" rx="5" ry="3" fill="#fff" opacity=".7" transform="rotate(-30 18 19)"/>
    <path d="M24 18 v16 M16 26 h16" stroke="#0b0d08" stroke-width="6.5"/><path d="M24 18 v16 M16 26 h16" stroke="#fff" stroke-width="3.6"/>
    <circle cx="39" cy="10" r="4" fill="url(#e${i})" stroke="#0b0d08" stroke-width="1.6"/><circle cx="9" cy="9" r="2.6" fill="url(#e${i})" stroke="#0b0d08" stroke-width="1.4"/>`,
    `<radialGradient id="e${i}" cx=".35" cy=".3"><stop offset="0" stop-color="#ffe0f2"/><stop offset="1" stop-color="#d0408a"/></radialGradient>`),
  /* status */
  heart: i => wrap(`<path d="M24 42 C8 31 4 22 8 14 C12 7 21 8 24 15 C27 8 36 7 40 14 C44 22 40 31 24 42Z" fill="url(#t${i})" ${OL}/><ellipse cx="15" cy="16" rx="4" ry="2.4" fill="#fff" opacity=".6" transform="rotate(-35 15 16)"/>`, grad('t' + i, '#ff8a9a', '#b01828')),
  coin: i => wrap(`<circle cx="24" cy="24" r="17" fill="url(#o${i})" ${OL}/><circle cx="24" cy="24" r="12" fill="none" stroke="#b8860b" stroke-width="2"/><path d="M24 15 v18 M28 18 q-4 -3 -7 0 q-2 3 3 5 q5 2 3 5 q-3 3 -7 0" stroke="#8a5a00" stroke-width="2.4" fill="none"/>`, grad('o' + i, '#fff2a0', '#e0a010', 1, 1)),
  armour: i => wrap(`<path d="M24 4 L40 10 V24 C40 34 32 41 24 44 C16 41 8 34 8 24 V10 Z" fill="url(#q${i})" ${OL}/><path d="M24 4 V44" stroke="#0b0d08" stroke-width="1.5" opacity=".5"/><path d="M16 18 l8 6 l8 -6" stroke="#fff" stroke-width="2.4" fill="none"/>`, grad('q' + i, '#e0e8f0', '#5a6a7a')),
  star: i => wrap(`<path d="M24 4 l6 13 l14 1.5 l-10.5 9.5 l3 14 L24 35 l-12.5 7 l3 -14 L4 18.5 L18 17z" fill="url(#x${i})" ${OL}/>`, grad('x' + i, '#fff2a0', '#e8a010')),
};
export function icon(name) { const f = DRAW[name]; return f ? f(++uid) : ''; }
