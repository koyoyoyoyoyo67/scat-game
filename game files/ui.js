import { THREE, G, WEAPONS, WEAPON_ORDER, LEVELS, NPCS, MISSIONS, UPGRADES, upgradeCost, writeSave, deleteSave, loadSave,
  writeSettings, xpNeeded, maxHp, ammoCap, SURFACE, SURFACE_MISSIONS, MATS, ARMOUR_SLOTS, ARMOUR_TIERS, armourPoints, armourReduce } from './data.js?v=19';
import { ABIL, ABIL_ORDER, abilCost, abilLevel, buyAbility, MAX_LVL } from './abilities.js?v=19';
import { icon } from './icons.js?v=19';
import { sfx, initAudio, setVolume } from './audio.js?v=19';

const $ = id => document.getElementById(id);
const SCREENS = ['menu', 'levelSelect', 'settings', 'credits', 'clickToPlay', 'pauseMenu', 'dialog', 'endScreen'];
let settingsBack = 'menu';
const MENU_BG = ['menu', 'levelSelect', 'settings', 'credits'];
export function show(id) {
  SCREENS.forEach(s => $(s).classList.toggle('hidden', s !== id));
  $('sewerBg').classList.toggle('hidden', !(MENU_BG.includes(id) && !G.level));
}
export function hideScreens() { SCREENS.forEach(s => $(s).classList.add('hidden')); $('sewerBg').classList.add('hidden'); }
export function showHUD(on) { $('hud').classList.toggle('hidden', !on); }

/* ---------------- menus ---------------- */
export function initUI() {
  $('btnPlay').onclick = () => { initAudio(); sfx('buy'); openLevelSelect(); };
  $('btnSettings').onclick = () => { initAudio(); settingsBack = 'menu'; openSettings(); };
  $('btnCredits').onclick = () => { initAudio(); show('credits'); };
  $('btnCredBack').onclick = () => show('menu');
  $('btnLvlBack').onclick = () => show('menu');
  $('btnSetBack').onclick = () => { writeSettings(); show(settingsBack); };
  $('btnPauseSettings').onclick = () => { settingsBack = 'pauseMenu'; openSettings(); };
  $('btnReset').onclick = () => { if (confirm('Delete all progress? Your coins, weapons and unlocked sewers will be gone.')) { deleteSave(); toast('Save deleted'); } };
  $('btnResume').onclick = () => G.api.lock();
  $('btnLock').onclick = () => { initAudio(); G.api.lock(); };
  $('btnQuit').onclick = () => G.api.quitToMenu();
  $('setSens').oninput = e => G.settings.sens = +e.target.value;
  $('setVol').oninput = e => { G.settings.vol = +e.target.value; setVolume(); };
  $('setMusic').onchange = e => { G.settings.music = e.target.checked; setVolume(); };
  $('setQuality').onchange = e => { G.settings.quality = e.target.value; G.api.applyQuality(); };
  buildSlots();
}
function openSettings() {
  $('setSens').value = G.settings.sens; $('setVol').value = G.settings.vol; $('setMusic').checked = G.settings.music; $('setQuality').value = G.settings.quality;
  show('settings');
}
export function openLevelSelect() {
  loadSave();
  const s = G.save;
  $('saveInfo').textContent = `Level ${s.lvl} slayer · ${s.coins} coins · ${s.weapons.length} of 6 weapons`;
  const box = $('levelBtns'); box.innerHTML = '';
  LEVELS.forEach((L, i) => {
    const b = document.createElement('button'); b.className = 'lvl' + (s.beaten[i] ? ' green' : '');
    const locked = i + 1 > s.unlocked;
    b.innerHTML = `<b>Sewer ${i + 1}${s.beaten[i] ? ' ✓' : ''}</b>${locked ? '🔒 Locked' : L.name}`;
    b.disabled = locked;
    b.onclick = () => { sfx('buy'); G.api.startLevel(i); };
    box.appendChild(b);
  });
  show('levelSelect');
}

/* ---------------- HUD ---------------- */
export function buildSlots() {
  const box = $('slots'); box.innerHTML = '';
  const hi = document.querySelector('#stats .hpIcon'); if (hi) hi.innerHTML = icon('heart');
  const ci = $('coinIc'); if (ci) ci.innerHTML = icon('coin');
  WEAPON_ORDER.forEach((w, i) => {
    const d = document.createElement('div'); d.className = 'slot panel'; d.id = 'slot_' + w;
    d.innerHTML = `<span class="sk">${i + 1}</span><em>${icon(w)}</em><span class="sn">${WEAPONS[w].name.split(' ').pop()}</span><i class="sammo"></i>`;
    box.appendChild(d);
  });
}
let hudT = 0, ghost = 100, lastArm = '', lastW = '';
const WCOL = { pipe: '#ffb060', shotgun: '#ffc46a', plunger: '#ff5a4a', toxic: '#9dff4a', sword: '#ffd23f', destroyer: '#ff6aff' };
export function updateHUD(dt) {
  hudT -= dt; if (hudT > 0) return; hudT = 0.08;
  const P = G.player, s = G.save; if (!P) return;
  const mh = maxHp();
  $('hpFill').style.width = Math.max(0, P.hp / mh * 100) + '%';
  $('hpText').textContent = `${Math.ceil(Math.max(0, P.hp))} / ${mh}`;
  $('xpFill').style.width = Math.min(100, s.xp / xpNeeded(s.lvl) * 100) + '%';
  $('lvlText').textContent = `Lv ${s.lvl} Slayer`;
  $('coins').textContent = s.coins;
  const mt = s.mats || {}, ak = [armourPoints(), mt.scrap, mt.goo, mt.bone, mt.moss].join();
  if (ak !== lastArm) { lastArm = ak; $('armourRow').innerHTML = `<span title="Armour">${icon('armour')} ${armourPoints()}<em>${Math.round(armourReduce() * 100)}%</em></span><span>🔩${mt.scrap || 0}</span><span>🟢${mt.goo || 0}</span><span>🦴${mt.bone || 0}</span><span>🌿${mt.moss || 0}</span>`; }
  $('levelName').textContent = G.level && G.level.surface ? '☀️ ' + (G.level.biomeName || SURFACE.name) : `Sewer ${G.levelIdx + 1}: ${LEVELS[G.levelIdx].name}`;
  $('objective').textContent = G.objective || '';
  const W = WEAPONS[P.weapon];
  if (lastW !== P.weapon) { lastW = P.weapon; $('weaponName').innerHTML = `<i class="wic">${icon(P.weapon)}</i>${W.name}`; $('weapon').style.setProperty('--wc', WCOL[P.weapon]); }
  $('ammo').textContent = W.kind === 'melee' ? '∞' : `${s.ammo[P.weapon] || 0} / ${ammoCap(P.weapon)}`;
  WEAPON_ORDER.forEach(w => { const el = $('slot_' + w); el.classList.toggle('own', s.weapons.includes(w)); el.classList.toggle('on', P.weapon === w); el.style.setProperty('--wc', WCOL[w]);
    const am = el.querySelector('.sammo'); if (am) { const g = WEAPONS[w].kind === 'gun' && s.weapons.includes(w); am.style.width = g ? Math.min(100, (s.ammo[w] || 0) / ammoCap(w) * 100) + '%' : '0'; } });
  $('weapon').classList.toggle('lowammo', W.kind === 'gun' && (s.ammo[P.weapon] || 0) <= ammoCap(P.weapon) * 0.2);
  const B = G.boss;
  $('bossWrap').classList.toggle('hidden', !(B && !B.dead && (B.siege ? B.wave > 0 : B.spawnT <= 1.4)));
  if (B && !B.dead) {
    $('bossName').textContent = B.def.name;
    $('bossFill').style.width = Math.max(0, B.hp / B.max * 100) + '%';
    $('bossPhase').textContent = B.siege ? `${B.def.phases[B.phase]} · ${B.hp} Scatlings left` : `Phase ${B.phase + 1}: ${B.def.phases[B.phase]}`;
  }
  const m = MISSIONS[G.levelIdx], ms = s.missions[G.levelIdx];
  const mel = $('mission');
  if (ms && ms.state === 'active') { mel.classList.remove('hidden'); mel.innerHTML = `<b>MISSION · Sewer Steve</b><br>${m.text}<br>${Math.min(ms.count, m.need)} / ${m.need}${ms.count >= m.need ? ' ✓ Go see Steve!' : ''}`; }
  else mel.classList.add('hidden');
  const sm = s.secretMissions && s.secretMissions[G.levelIdx];
  if (sm && sm.state === 'active') { mel.classList.remove('hidden'); if (!(ms && ms.state === 'active')) mel.innerHTML = ''; mel.innerHTML += `<br><b>🧺 SECRET · Laundry Day</b><br>Stinky Scatlings washed: ${sm.count} / 8`; }
  const su = s.surface, sm2 = su && su.state === 'active' && SURFACE_MISSIONS[su.m];
  if (sm2) { const pr = sm2.kind === 'boss' ? (su.bosses[sm2.target] ? 1 : 0) : su.count; if (mel.classList.contains('hidden')) mel.innerHTML = ''; mel.classList.remove('hidden');
    mel.innerHTML += `${mel.innerHTML ? '<br>' : ''}<b>🎩 MAYOR · Muddlebury</b><br>${sm2.text}<br>${Math.min(pr, sm2.need)} / ${sm2.need}${pr >= sm2.need ? ' ✓ See the Mayor!' : ''}`; }
  // ghost bar: shows recent damage draining away
  ghost += (P.hp / mh * 100 - ghost) * (P.hp / mh * 100 > ghost ? 1 : 0.06);
  $('hpGhost').style.width = Math.max(0, ghost) + '%';
  $('stats').classList.toggle('low', P.hp < mh * 0.3);
  $('xpText').textContent = `${s.xp} / ${xpNeeded(s.lvl)} XP`;
}
export function setPrompt(text) { const p = $('prompt'); if (!text) p.classList.add('hidden'); else { p.classList.remove('hidden'); p.innerHTML = text; } }
let hintTimer = null;
export function hint(text, dur = 6) {
  const h = $('hint'); h.innerHTML = text; h.classList.remove('hidden');
  clearTimeout(hintTimer); hintTimer = setTimeout(() => h.classList.add('hidden'), dur * 1000);
}
export function toast(text) {
  const t = document.createElement('div'); t.className = 'toast'; t.textContent = text; $('toasts').appendChild(t);
  setTimeout(() => t.remove(), 2400);
  while ($('toasts').children.length > 3) $('toasts').firstChild.remove();
}
export function hurtFlash(a) { $('hurt').style.opacity = a; }

/* floating damage numbers */
const pops = [];
const v3 = new THREE.Vector3();
export function popText(x, y, z, text, color) {
  if (pops.length > 40) { pops.shift().el.remove(); }
  const el = document.createElement('div');
  el.style.cssText = `position:absolute;font:900 20px var(--head);color:${color};-webkit-text-stroke:1px #2a2218;text-shadow:0 2px 0 #2a2218;pointer-events:none;white-space:nowrap`;
  el.textContent = text; $('hud').appendChild(el);
  pops.push({ el, x: x + (Math.random() - 0.5) * 0.6, y, z, t: 0.8 });
}
export function updatePops(dt) {
  for (let i = pops.length - 1; i >= 0; i--) {
    const p = pops[i]; p.t -= dt; p.y += dt * 1.6;
    if (p.t <= 0) { p.el.remove(); pops.splice(i, 1); continue; }
    v3.set(p.x, p.y, p.z).project(G.camera);
    if (v3.z > 1) { p.el.style.display = 'none'; continue; }
    p.el.style.display = '';
    p.el.style.transform = `translate(${(v3.x * 0.5 + 0.5) * innerWidth - 12}px,${(-v3.y * 0.5 + 0.5) * innerHeight}px)`;
    p.el.style.opacity = Math.min(1, p.t * 3);
  }
}
export function clearPops() { pops.forEach(p => p.el.remove()); pops.length = 0; }

/* ---------------- NPC dialogue ---------------- */
let typing = null;
function say(text) {
  const el = $('dlgText'); el.textContent = ''; clearInterval(typing);
  let i = 0; typing = setInterval(() => { el.textContent = text.slice(0, ++i); if (i % 3 === 0) sfx('talk'); if (i >= text.length) clearInterval(typing); }, 18);
}
function opts(list) {
  const box = $('dlgOpts'); box.innerHTML = '';
  list.forEach(([label, fn, cls]) => { const b = document.createElement('button'); b.textContent = label; if (cls) b.className = cls; b.onclick = fn; box.appendChild(b); });
}
function body(html) { $('dlgBody').innerHTML = html || ''; }
const pick = a => a[Math.random() * a.length | 0];

export function openDialog(id) {
  const n = NPCS[id];
  G.api.enterDialog();
  $('dlgPortrait').textContent = n.emoji; $('dlgPortrait').style.background = n.col;
  $('dlgName').textContent = n.name; $('dlgRole').textContent = n.role;
  body(''); show('dialog');
  const bye = ['Bye!', () => G.api.exitDialog(), 'alt'];
  const main = () => {
    body('');
    if (n.action === 'shop') { say(pick(n.lines)); opts([['Show me the goods', shop, 'green'], ['🛡️ Armour', armourShop, 'green'], ['Got any jokes?', () => say(pick(["Why did the Scatling cross the road? It didn't. It went down the drain. Like my career.", "What's brown and sticky? A stick. What did you think I meant?", "I sell plungers by the pound. Nobody knows what that means. Least of all me."]))], bye]); }
    if (n.action === 'upgrade') { say(pick(n.lines)); opts([['Upgrade me, Doc', upgrades, 'green'], bye]); }
    if (n.action === 'mission') mission();
    if (n.action === 'secret') secret();
    if (n.action === 'ally') ally();
    if (n.action === 'hide') hiding();
    if (n.action === 'surfaceMission') mayorMission();
    if (n.action === 'armour') { say(pick(n.lines)); opts([['Show me the armour', armourShop, 'green'], ['How do I get materials?', () => say(n.lines[2])], bye]); }
    if (n.action === 'trade') { say(pick(n.lines)); opts([['Sell materials', tradeShop, 'green'], ['Any tips?', () => say(pick(n.lines.slice(2)))], bye]); }
    if (n.action === 'abilities') { say(pick(n.lines)); opts([['Show me your magic', abilShop, 'green'], ['What are abilities?', () => say('Special moves! Buy one, then press its key: F, G, V, X or R. Each one recharges after use. Pay me more and I make them stronger, up to 5 stars.')], bye]); }
  };
  const shop = () => {
    say("Cash only. No refunds. No questions. No... where was I?");
    const s = G.save, rows = [];
    const forSale = ['shotgun', 'plunger', 'toxic'].slice(0, Math.min(3, G.levelIdx + 1));
    forSale.forEach(w => { if (!s.weapons.includes(w)) rows.push({ w, label: `${WEAPONS[w].icon} ${WEAPONS[w].name}`, desc: WEAPONS[w].desc, price: WEAPONS[w].price, kind: 'weapon' }); });
    s.weapons.forEach(w => { const W = WEAPONS[w]; if (W.kind === 'gun') rows.push({ w, label: `${W.icon} ${W.name} ammo`, desc: `+${W.pack} rounds (${s.ammo[w] || 0} / ${ammoCap(w)})`, price: W.ammoPrice, kind: 'ammo' }); });
    rows.push({ label: '🧻 Toilet Paper Healing Roll', desc: 'Restores 50 health right now', price: 25, kind: 'heal' });
    renderItems(rows, r => {
      if (s.coins < r.price) return nope("You're short on coins, friend. Go squish more Scatlings.");
      if (r.kind === 'ammo' && (s.ammo[r.w] || 0) >= ammoCap(r.w)) return nope("Your pockets are full! Use some first.");
      s.coins -= r.price; sfx('buy');
      if (r.kind === 'weapon') { G.api.giveWeapon(r.w); say(`The ${WEAPONS[r.w].name}! Excellent choice. Press ${WEAPON_ORDER.indexOf(r.w) + 1} to equip it.`); }
      else if (r.kind === 'ammo') { s.ammo[r.w] = Math.min(ammoCap(r.w), (s.ammo[r.w] || 0) + WEAPONS[r.w].pack); say('Ammo! Fresh from the... let\'s say "factory".'); }
      else { G.player.hp = Math.min(maxHp(), G.player.hp + 50); say('Two-ply. Only the best for you.'); }
      writeSave(); shop();
    });
    opts([['Back', main, 'alt'], bye]);
  };
  const upgrades = () => {
    const s = G.save;
    const rows = Object.entries(UPGRADES).map(([k, u]) => ({ k, label: `${u.name} (${s.upg[k]}/${u.max})`, desc: u.desc, price: s.upg[k] >= u.max ? null : upgradeCost(k) }));
    renderItems(rows, r => {
      if (r.price === null) return nope('You are already at peak science.');
      if (s.coins < r.price) return nope('Science is expensive. Come back with more coins.');
      s.coins -= r.price; s.upg[r.k]++; sfx('level');
      if (r.k === 'hp') G.player.hp += 25;
      say(pick(['Fascinating! You barely exploded at all.', 'Success! Mostly. Do you feel a tingle?', 'Upgrade complete. Side effects may include awesomeness.']));
      writeSave(); upgrades();
    });
    opts([['Back', main, 'alt'], bye]);
  };
  const mission = () => {
    const m = MISSIONS[G.levelIdx], s = G.save, ms = s.missions[G.levelIdx];
    if (!ms) { say(`${pick(n.lines.slice(0, 1))} Your job: ${m.text}. Reward: ${m.coins} coins.`); opts([['I\'ll do it!', () => { s.missions[G.levelIdx] = { state: 'active', count: m.kind === 'secret' && G.level.secretBroken ? 1 : 0 }; writeSave(); say('Legend. Come back when it\'s done.'); opts([['Any tips?', tip], bye]); }, 'green'], ['Any tips?', tip], bye]); return; }
    if (ms.state === 'active' && ms.count >= m.need) { say('You did it! Here, take this. Don\'t spend it all on plungers.'); ms.state = 'claimed'; s.coins += m.coins; G.api.giveXP(m.xp); sfx('level'); writeSave(); opts([['Any tips?', tip], bye]); return; }
    if (ms.state === 'active') { say(`Still working on it? ${m.text}: ${ms.count} of ${m.need}. You've got this.`); opts([['Any tips?', tip], bye]); return; }
    say('You already did my job for this sewer. Proud of you, kid.'); opts([['Any tips?', tip], bye]);
  };
  const tip = () => say(pick(n.lines.slice(1)));
  const surf = () => { const s = G.save; return s.surface = s.surface || { m: 0, state: 'none', count: 0, bosses: {} }; };
  const mayorMission = () => {
    const su = surf(), m = SURFACE_MISSIONS[su.m], s = G.save;
    if (!m) { say("You've done EVERYTHING for Muddlebury! I'm putting up a statue of you. Made of mud, but still."); opts([['Any tips?', tip], bye]); return; }
    const prog = m.kind === 'boss' ? (su.bosses[m.target] ? 1 : 0) : su.count;
    if (su.state !== 'active') {
      say(`${pick(n.lines.slice(0, 1))} Here's a job for you: ${m.text}. Reward: ${m.coins} coins.`);
      opts([["I'm on it, Mayor!", () => { su.state = 'active'; su.count = 0; writeSave(); say('Splendid! Muddlebury thanks you. Well, I do. Muddlebury is mostly frogs.'); opts([['Any tips?', tip], bye]); }, 'green'], ['Any tips?', tip], bye]);
      return;
    }
    if (prog >= m.need) {
      say(pick(['Marvellous! Here is your reward, straight from the town treasury (a jar under my hat).', 'You did it! The frogs are cheering. Here, take these coins.']));
      s.coins += m.coins; G.api.giveXP(m.xp); sfx('level'); su.m++; su.state = 'none'; su.count = 0; writeSave();
      opts([['Got another job?', mayorMission, 'green'], bye]); return;
    }
    say(`Still working on it? ${m.text}: ${Math.min(prog, m.need)} of ${m.need}.`); opts([['Any tips?', tip], bye]);
  };
  const tradeShop = () => { // Rusty buys crafting materials for coins
    const s = G.save; s.mats = s.mats || {};
    const PRICE = { scrap: 12, goo: 18, bone: 22, moss: 25 };
    const rows = Object.entries(MATS).map(([m, d]) => ({ m, label: `${d.icon} Sell 5 ${d.name}`, desc: `You have ${s.mats[m] || 0} · ${PRICE[m]} coins each`, price: (s.mats[m] || 0) >= 5 ? PRICE[m] * 5 : null }));
    renderItems(rows, r => {
      if (r.price === null) return nope("You need at least 5 of those, pal.");
      s.mats[r.m] -= 5; s.coins += r.price; sfx('coin'); writeSave();
      say(pick(["Pleasure doing business!", "Ooh, quality junk. I'll take it.", "Cash in hand. Don't spend it all on donuts."])); tradeShop();
    });
    $('dlgBody').querySelectorAll('button').forEach((b, i) => { if (rows[i].price !== null) b.textContent = '+' + rows[i].price + ' 🪙'; });
    opts([['Back', main, 'alt'], bye]);
  };
  const armourShop = () => {
    const s = G.save; s.armour = s.armour || { head: 0, body: 0, legs: 0 }; s.mats = s.mats || {};
    const have = r => Object.entries(r).every(([m, c]) => (s.mats[m] || 0) >= c);
    const cost = r => Object.entries(r).map(([m, c]) => `<span class="${(s.mats[m] || 0) >= c ? '' : 'bad'}">${MATS[m].icon}${c}</span>`).join(' ');
    const rows = Object.entries(ARMOUR_SLOTS).map(([k, sl]) => {
      const cur = s.armour[k] || 0, nx = ARMOUR_TIERS[cur];
      const now = cur ? `${ARMOUR_TIERS[cur - 1].name} ${sl.name}` : 'nothing';
      if (!nx) return `<div class="item"><div><b>${sl.icon} ${sl.name}</b><br><span class="small">Wearing ${now}. MAXED OUT! 👑</span></div><button disabled>MAX</button></div>`;
      const df = Math.round(nx.def * sl.share);
      return `<div class="item"><div><b>${sl.icon} ${nx.name} ${sl.name}</b> <span class="small">(+${df} armour)</span><br><span class="small">Wearing: ${now} · Craft: ${cost(nx.craft)}</span></div>
        <div class="btn2"><button data-k="${k}" data-m="buy">${nx.price} 🪙</button><button data-k="${k}" data-m="craft" class="green" ${have(nx.craft) ? '' : 'disabled'}>⚒️ Craft</button></div></div>`;
    }).join('');
    const mats = Object.entries(MATS).map(([m, d]) => `${d.icon} ${s.mats[m] || 0}`).join(' &nbsp; ');
    body(`<p class="small">You have <b>${s.coins}</b> coins · ${mats}<br>Armour: <b>${armourPoints()}</b> (blocks ${Math.round(armourReduce() * 100)}% of damage)</p><div class="items">${rows}</div>`);
    $('dlgBody').querySelectorAll('button[data-k]').forEach(b => b.onclick = () => {
      const k = b.dataset.k, nx = ARMOUR_TIERS[s.armour[k] || 0]; if (!nx) return;
      if (b.dataset.m === 'buy') { if (s.coins < nx.price) return nope("Not enough coins! Squish more Scatlings, or craft it from materials instead."); s.coins -= nx.price; sfx('buy'); }
      else { if (!have(nx.craft)) return nope('You need more materials for that one.'); for (const [m, c] of Object.entries(nx.craft)) s.mats[m] -= c; sfx('thump'); }
      s.armour[k] = (s.armour[k] || 0) + 1; sfx('level'); writeSave(); G.api.equipModel && G.player && G.api.equipModel();
      toast(`🛡️ ${nx.name.toUpperCase()} ${ARMOUR_SLOTS[k].name.toUpperCase()}!`);
      say(b.dataset.m === 'craft' ? pick(['CLANG CLANG CLANG! Freshly hammered, still warm.', 'Crafted with love. And scrap. Mostly scrap.']) : pick(['Ooh, that suits you!', 'Try not to get it slimed. Who am I kidding.']));
      armourShop();
    });
    opts([['Back', main, 'alt'], bye]);
  };
  const abilShop = () => {
    say(pick(["Pick a power, any power. Coins first, though.", "Ooooh, the orb says you need... ALL of them."]));
    const s = G.save;
    const rows = ABIL_ORDER.map(k => { const A = ABIL[k], l = abilLevel(k), maxed = l >= MAX_LVL;
      return { k, label: `${A.icon} ${A.name} [${A.key}] ${l ? '★'.repeat(l) + '☆'.repeat(MAX_LVL - l) : '(not owned)'}`,
        desc: (l ? 'Now: ' + A.desc(l) + (maxed ? '' : '<br>Next: ' + A.desc(l + 1)) : A.desc(1)) + `<br>Recharge: ${A.cd[Math.max(0, l - 1)]}s`, price: maxed ? null : abilCost(k) }; });
    renderItems(rows, r => {
      if (r.price === null) return nope('That one is already as strong as my magic goes!');
      if (s.coins < r.price) return nope('The orb says... you are too poor. Come back with more coins, dearie.');
      s.coins -= r.price; const was = abilLevel(r.k); buyAbility(r.k); sfx('power');
      say(was ? `${ABIL[r.k].name} is now level ${was + 1}! Feel that tingle?` : `You learned ${ABIL[r.k].name}! Press ${ABIL[r.k].key} to use it.`);
      toast(`${ABIL[r.k].icon} ${ABIL[r.k].name.toUpperCase()} ${was ? 'LEVEL ' + (was + 1) : 'LEARNED'}!`);
      abilShop();
    });
    opts([['Back', main, 'alt'], bye]);
  };
  const secret = () => {
    if (G.level.secretBroken) { say('Squeak! You found the secret already. Clever little slayer.'); opts([bye]); return; }
    say(n.lines[0] + ' ' + n.lines[1]);
    G.api.revealSecret();
    opts([['Where is it?', () => say(G.api.secretHint()), 'green'], bye]);
  };
  const ally = () => {
    if (G.api.hasFlush()) { say(pick(n.lines.slice(1)) + ' I am already by your side!'); opts([bye]); return; }
    say(n.lines[0] + ' Want me to come along and fight with you?');
    opts([['Join me, Captain!', () => { G.api.recruitFlush(); say('CAPTAIN FLUSH, REPORTING FOR DOODY! I mean duty.'); opts([bye]); }, 'green'], bye]);
  };
  const hiding = () => {
    G.session.found = G.session.found || {};
    const key = id + G.levelIdx;
    if (!G.session.found[key]) {
      G.session.found[key] = true;
      const c = 40 * (1 + G.levelIdx);
      say(n.lines[0] + ` Here, take these ${c} coins for finding me. Just... don't tell the Scatlings where I am.`);
      G.save.coins += c; sfx('coin'); writeSave();
      opts([['Any tips?', () => say(pick(n.lines.slice(1)))], bye]);
      return;
    }
    say(pick(n.lines.slice(1)));
    opts([['Another tip?', () => say(pick(n.lines.slice(1)))], bye]);
  };
  const nope = t => { sfx('nope'); say(t); };
  main();
}
function renderItems(rows, onBuy) {
  const s = G.save;
  const html = `<p class="small">You have <b>${s.coins}</b> coins</p><div class="items">${rows.map((r, i) =>
    `<div class="item"><div><b>${r.label}</b><br><span class="small">${r.desc}</span></div><button data-i="${i}" ${r.price === null ? 'disabled' : ''}>${r.price === null ? 'MAX' : r.price + ' 🪙'}</button></div>`).join('')}</div>`;
  body(html);
  $('dlgBody').querySelectorAll('button').forEach(b => b.onclick = () => onBuy(rows[+b.dataset.i]));
}

/* ---------------- end screens ---------------- */
export function showEnd(kind, info = {}) {
  const t = $('endTitle'), p = $('endText'), b = $('endBtns'); b.innerHTML = '';
  const btn = (label, fn, cls) => { const e = document.createElement('button'); e.textContent = label; e.onclick = fn; if (cls) e.className = cls; b.appendChild(e); };
  if (kind === 'death') {
    t.textContent = 'You got flushed!';
    p.textContent = pick(['The Scatlings are doing a little victory dance.', 'You have been returned to the sewer entrance, slightly smellier.', 'Even heroes slip on sewer sludge sometimes.']) + ' You keep your coins and XP.';
    btn('Try again', () => G.api.startLevel(G.levelIdx), 'green'); btn('Main menu', () => G.api.quitToMenu(), 'alt');
  } else if (kind === 'done') {
    t.textContent = 'Sewer cleared!';
    p.innerHTML = `${info.boss} has been defeated. You earned <b>${info.coins}</b> coins this run.<br>${G.levelIdx + 1 < LEVELS.length ? `Next up: <b>${LEVELS[G.levelIdx + 1].name}</b>.` : ''}`;
    if (G.levelIdx + 1 < LEVELS.length) btn('Next sewer', () => G.api.startLevel(G.levelIdx + 1), 'green');
    btn('Main menu', () => G.api.quitToMenu(), 'alt');
  } else if (kind === 'victory') {
    t.textContent = 'THE SCAT LORD IS DEFEATED!';
    p.innerHTML = 'The big smelly blob has gone down the drain for good, and his flies have buzzed off. Crazy Carl is throwing a party. Dr. Plunger is crying into a test tube. Sewer Steve says you are "alright, actually". The Old Rat winks. Captain Flush takes all the credit.<br><br><b>You are the Sewer Slayer.</b>';
    btn('Main menu', () => G.api.quitToMenu(), 'green');
  }
  show('endScreen');
}
