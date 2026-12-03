import * as THREE from 'https://artifactcdn.diabrowser.engineering/ajax/libs/three.js/three.module.js';
export { THREE };

/* Shared game state */
export const G = {
  state: 'menu', // menu | play | paused | dialog | end
  scene: null, camera: null, renderer: null,
  level: null, levelIdx: 0,
  player: null,
  enemies: [], projectiles: [], eprojs: [], pickups: [], fx: [], hazards: [], npcs: [], allies: [], props: [],
  boss: null,
  keys: {}, mouse: { down: false }, yaw: 0, pitch: 0.25, locked: false,
  time: 0,
  save: null,
  session: { kills: {}, missionCount: 0 },
  settings: { sens: 1, vol: 0.7, music: true, quality: 'high' },
  api: {},
};

/* ---------------- Weapons ---------------- */
export const WEAPON_ORDER = ['pipe', 'shotgun', 'plunger', 'toxic', 'sword', 'destroyer'];
export const WEAPONS = {
  pipe:     { name: 'Rusty Pipe', icon: '🔧', kind: 'melee', dmg: 22, rate: 0.42, range: 2.9, arc: 1.5, knock: 5,
              desc: 'Starting weapon. Bonk. Reliable. Smells of rust.' },
  shotgun:  { name: 'Sewer Shotgun', icon: '💥', kind: 'gun', dmg: 10, pellets: 7, spread: 0.22, speed: 45, life: 0.32, rate: 0.75, knock: 3,
              ammoMax: 24, pack: 8, ammoPrice: 15, price: 150,
              desc: 'Close range. Seven pellets of pure regret.' },
  plunger:  { name: 'Plunger Launcher', icon: '🪠', kind: 'gun', dmg: 48, pellets: 1, spread: 0, speed: 26, life: 1.3, rate: 0.7, knock: 12, stun: 0.9,
              ammoMax: 30, pack: 10, ammoPrice: 20, price: 220,
              desc: 'Sticks to Scatlings and stuns them. Big knockback.' },
  toxic:    { name: 'Toxic Blaster', icon: '☢️', kind: 'gun', dmg: 7, pellets: 1, spread: 0.03, speed: 36, life: 0.9, rate: 0.09, knock: 0.6, poison: 6,
              ammoMax: 220, pack: 60, ammoPrice: 25, price: 340,
              desc: 'Rapid green goo. Poisons over time. Armour hates it less.' },
  sword:    { name: 'Golden Toilet Sword', icon: '🗡️', kind: 'melee', dmg: 75, rate: 0.5, range: 3.8, arc: 2.4, knock: 9, wave: true,
              desc: 'Rare. Every third swing throws a golden wave. Ignores armour.' },
  destroyer:{ name: 'Scatling Destroyer', icon: '🌀', kind: 'gun', dmg: 34, pellets: 1, spread: 0.02, speed: 52, life: 1.1, rate: 0.13, knock: 4, explode: 2.6,
              ammoMax: 320, pack: 100, ammoPrice: 40,
              desc: 'Legendary. Explosive rounds. The Scat Lord fears it.' },
};

/* ---------------- Scatlings ---------------- */
export const ENEMIES = {
  baby:     { name: 'Baby Scatling', hp: 20, spd: 3.6, dmg: 6, r: 0.45, col: 0x9a6233, xp: 5, coins: [1, 3] },
  speed:    { name: 'Speed Scatling', hp: 16, spd: 7.5, dmg: 5, r: 0.45, col: 0xe0a030, xp: 8, coins: [2, 4] },
  tank:     { name: 'Tank Scatling', hp: 170, spd: 1.9, dmg: 18, r: 1.3, col: 0x5c3b25, xp: 30, coins: [8, 14] },
  toxic:    { name: 'Toxic Scatling', hp: 36, spd: 2.8, dmg: 9, r: 0.65, col: 0x74c93c, xp: 12, coins: [3, 6], ranged: true },
  exploder: { name: 'Exploding Scatling', hp: 22, spd: 5.6, dmg: 28, r: 0.65, col: 0xe8532f, xp: 10, coins: [2, 5] },
  armour:   { name: 'Armoured Scatling', hp: 95, spd: 2.6, dmg: 12, r: 0.85, col: 0x7d8390, xp: 22, coins: [6, 10], armor: 9 },
  swarm:    { name: 'Fly Swarm', hp: 14, spd: 6.2, dmg: 3, r: 0.7, col: 0x222222, xp: 2, coins: [0, 1] },
  frost:    { name: 'Frostbite Scatling', hp: 40, spd: 3.2, dmg: 9, r: 0.55, col: 0x9ad8ff, xp: 16, coins: [3, 7] },
  spore:    { name: 'Sporeling', hp: 30, spd: 3.0, dmg: 7, r: 0.5, col: 0xb05ad0, xp: 14, coins: [2, 6] },
  sludgy:   { name: 'Sludge Crawler', hp: 55, spd: 2.6, dmg: 11, r: 0.65, col: 0x5ac83a, xp: 18, coins: [4, 8], ranged: true },
  skeleton: { name: 'Scat Skeleton', hp: 45, spd: 3.4, dmg: 10, r: 0.6, col: 0xe8dcc0, xp: 16, coins: [3, 7] },
};

/* ---------------- Bosses ---------------- */
export const BOSSES = {
  troll:  { name: 'The Toilet Troll', hp: 900, r: 2.2, dmg: 22, spd: 3.2, coins: 120, xp: 200, drop: 'shotgun', col: 0x6aa84f,
            phases: ['Brush Sweep', 'Calls the babies', 'TANTRUM MODE'] },
  sludge: { name: 'Sewer Sludge King', hp: 1500, r: 2.6, dmg: 20, spd: 2.6, coins: 200, xp: 350, drop: 'toxic', col: 0x5fcf3a,
            phases: ['Sludge Lobs', 'Splits Apart', 'Toxic Flood'] },
  siege:  { name: 'Scatling Siege', hp: 1, r: 1, dmg: 0, spd: 0, coins: 260, xp: 450, drop: null, col: 0xffffff,
            phases: ['Wave 1 of 3', 'Wave 2 of 3', 'Wave 3 of 3'], waves: true },
  flush:  { name: 'The Flushinator', hp: 2600, r: 2.4, dmg: 24, spd: 3.0, coins: 320, xp: 600, drop: null, col: 0xe8eef2,
            phases: ['Water Cannon', 'Homing Plungers', 'FLUSH VORTEX'] },
  king:   { name: 'The Scat Lord', hp: 4400, r: 3.2, dmg: 26, spd: 2.6, coins: 1000, xp: 1500, drop: null, col: 0x6a4422,
            phases: ['Scat Storm', 'Fly Swarm', 'THE GREAT STINK'] },
  // surface bosses (up the staircase, in the swamp)
  bog:      { name: 'The Bog Beast', hp: 3000, r: 3.0, dmg: 24, spd: 3.0, coins: 700, xp: 900, drop: null, col: 0x4a6a2a, surface: true,
              phases: ['Mud Slam', 'Leech Swarm', 'SWAMP RAGE'] },
  yeti:     { name: 'The Abominable Snowmound', hp: 3800, r: 3.0, dmg: 26, spd: 3.2, coins: 1000, xp: 1200, drop: null, col: 0xe8f4ff, surface: true, phases: ['Snowball Fight', 'Avalanche', 'DEEP FREEZE'] },
  fungus:   { name: 'King Fungus', hp: 4200, r: 3.0, dmg: 24, spd: 2.6, coins: 1100, xp: 1300, drop: null, col: 0xc83a5a, surface: true, phases: ['Spore Spew', 'Mushroom Army', 'TOTAL ROT'] },
  titan:    { name: 'The Toxic Titan', hp: 4800, r: 3.2, dmg: 28, spd: 2.8, coins: 1300, xp: 1500, drop: null, col: 0x6a7a5a, surface: true, phases: ['Barrel Toss', 'Sludge Storm', 'MELTDOWN'] },
  mosquito: { name: 'The Mosquito Queen', hp: 3400, r: 2.6, dmg: 22, spd: 4.2, coins: 900, xp: 1100, drop: null, col: 0x8a2a3a, surface: true,
              phases: ['Buzzing Dives', 'Blood Rain', 'THE ITCHENING'] },
};

/* The surface: Soggy Bottom Swamp and the little town of Muddlebury */
export const SURFACE = {
  name: 'The Surface: Soggy Bottom Swamp', pool: { baby: 3, speed: 3, toxic: 3, exploder: 2, skeleton: 3, tank: 1, armour: 1 },
  floor: 0x5a6a3a, wall: 0x5a4a32, brick: 0x6a5a40, water: 0x4a6a2a, fog: 0x9ab090, sky: 0xbfd8c0, toxicWater: false,
};
export const SURFACE_MISSIONS = [
  { text: 'Squish 15 swamp Scatlings', kind: 'kill', need: 15, coins: 300, xp: 250 },
  { text: 'Defeat the Bog Beast', kind: 'boss', target: 'bog', need: 1, coins: 800, xp: 600 },
  { text: 'Defeat the Mosquito Queen', kind: 'boss', target: 'mosquito', need: 1, coins: 1000, xp: 800 },
  { text: "Squish 40 swamp Scatlings (the Mayor's big bounty)", kind: 'kill', need: 40, coins: 1500, xp: 1000 },
  { text: 'Explore the Frostbite Tundra and defeat the Abominable Snowmound', kind: 'boss', target: 'yeti', need: 1, coins: 1400, xp: 1100 },
  { text: 'Clean up the Toxic Wasteland: squish 30 Scatlings out there', kind: 'kill', need: 30, coins: 1200, xp: 900 },
  { text: 'Defeat the Toxic Titan in the junkyard', kind: 'boss', target: 'titan', need: 1, coins: 1700, xp: 1300 },
  { text: 'Cut down King Fungus in the Glowcap Forest', kind: 'boss', target: 'fungus', need: 1, coins: 2000, xp: 1500 },
  { text: 'Become the Hero of the Surface: squish 100 Scatlings', kind: 'kill', need: 100, coins: 5000, xp: 3000 },
];

/* ---------------- Levels ---------------- */
export const LEVELS = [
  { name: 'Sewer Entrance', rooms: 4, pool: { baby: 6, speed: 2, skeleton: 1 }, perRoom: [5, 7],
    floor: 0x8c8f70, wall: 0xb8a98a, brick: 0x9a8a6a, water: 0x6f8f4a, fog: 0x7d8a6a, sky: 0xd8e6c0, toxicWater: false, boss: 'troll',
    npcs: ['steve', 'carl', 'rat'], tutorial: true },
  { name: 'Toxic Tunnels', rooms: 5, pool: { baby: 4, speed: 3, toxic: 3, exploder: 1, skeleton: 2 }, perRoom: [6, 9],
    floor: 0x6f7f62, wall: 0x8fa58a, brick: 0x6e8a62, water: 0x7dff3a, fog: 0x5f8a4a, sky: 0xc8f0a0, toxicWater: true, boss: 'sludge',
    npcs: ['steve', 'carl', 'plunger', 'rat'] },
  { name: 'Abandoned Sewer City', rooms: 5, pool: { baby: 3, speed: 3, toxic: 2, exploder: 2, tank: 1, armour: 1, skeleton: 3 }, perRoom: [7, 10],
    floor: 0x9a8d7a, wall: 0xc9a27a, brick: 0xa8704a, water: 0x4fb3bf, fog: 0x8a7a6a, sky: 0xf0d8b8, toxicWater: false, boss: 'siege',
    npcs: ['steve', 'carl', 'plunger', 'rat', 'flush'], city: true },
  { name: 'Monster Laboratory', rooms: 6, pool: { speed: 3, toxic: 3, exploder: 3, tank: 2, armour: 2, skeleton: 3 }, perRoom: [8, 11],
    floor: 0xa9b4bf, wall: 0xdfe8ee, brick: 0x9fb8c8, water: 0xc04fff, fog: 0x8a9aaa, sky: 0xe0ecf8, toxicWater: true, boss: 'flush',
    npcs: ['steve', 'carl', 'plunger', 'rat', 'flush'], lab: true },
  { name: 'Scatling Kingdom', rooms: 6, pool: { baby: 2, speed: 3, toxic: 3, exploder: 3, tank: 2, armour: 3, skeleton: 4 }, perRoom: [9, 12],
    floor: 0x8a6a4a, wall: 0xd8b04a, brick: 0xa8804a, water: 0x9a5a2a, fog: 0x8a6040, sky: 0xffd890, toxicWater: true, boss: 'king',
    npcs: ['steve', 'carl', 'plunger', 'rat'], kingdom: true },
];

export function scaleFor(idx) { return { hp: 1 + 0.4 * idx, dmg: 1 + 0.25 * idx }; }

/* ---------------- NPCs ---------------- */
export const NPCS = {
  carl: { name: 'Crazy Carl', role: 'Weapons and ammo dealer', emoji: '🤪', col: '#b48ce0', action: 'shop',
    lines: ["WELCOME to Carl's Discount Death Emporium! Everything is 100% legal down here. Probably.",
            "I traded my left sock for this shotgun once. Best deal I ever made. The sock was haunted.",
            "Ammo! Get your ammo! Slightly damp but mostly functional!"] },
  plunger: { name: 'Dr. Plunger', role: 'Upgrade scientist', emoji: '🧪', col: '#9fe0d0', action: 'upgrade',
    lines: ["Ah, a test subject. I mean... a valued customer. Let me improve you.",
            "Science has proven that a plunger on the head increases intelligence by 4 percent.",
            "Hold still. This will only tingle a lot."] },
  steve: { name: 'Sewer Steve', role: 'Missions and advice', emoji: '👷', col: '#ffd23f', action: 'mission',
    lines: ["Alright, mate? Name's Steve. Been down here 30 years. Got a job for you if you want it.",
            "Tip: Armoured Scatlings shrug off weak hits. Use big damage or the toxic stuff.",
            "Exploding Scatlings blow up their friends too. Lure them into a crowd.",
            "Press C to roll. Rolling makes you invincible for a moment. Very handy."] },
  rat: { name: 'The Old Rat', role: 'Keeper of secrets', emoji: '🐀', col: '#c8c0b8', action: 'secret',
    lines: ["Squeak. I know every crack in these walls, young one.",
            "Cracked walls crumble if you whack them hard enough. I've marked one for you.",
            "Treasure hides where the bricks look tired."] },
  mayor: { name: 'Mayor Muckworth', role: 'Mayor of Muddlebury · missions', emoji: '🎩', col: '#ffd23f', action: 'surfaceMission',
    lines: ["Welcome to Muddlebury, finest town in the whole swamp! Only town in the swamp, actually.",
            "The Scatlings keep crawling out of the bog. Squish them and I'll pay you handsomely!",
            "Two terrible beasts lurk in the swamp: the Bog Beast and the Mosquito Queen. Follow the signs to their lairs."] },
  mabel: { name: 'Mystic Mabel', role: 'Ability shop · buy and upgrade', emoji: '🔮', col: '#c08aff', action: 'abilities',
    lines: ["Ooooh, I sense... a customer. Also a very strong smell. That's probably you.",
            "My abilities are 100% magic and 0% refundable.",
            "Press the ability key to use it. F, G, V, X and R. The spirits told me. Also it's written on the screen."] },
  fran: { name: 'Frosty Fran', role: 'Tundra explorer', emoji: '🧣', col: '#9ad8ff', action: 'hide',
    lines: ["Brrr! Welcome to the Frostbite Tundra. Even the poop is frozen solid up here.",
            "Watch out for the ice. It is slippery. Like, really slippery.",
            "Frostbite Scatlings chill you when they get close. You'll slow right down, so keep your distance!",
            "The Abominable Snowmound lives in the big ice cave up north. It throws snowballs the size of cars."] },
  shroomy: { name: 'Old Shroomy', role: 'Forest hermit', emoji: '🍄', col: '#d08aff', action: 'hide',
    lines: ["Shhh... the mushrooms are listening. Welcome to the Glowcap Forest.",
            "Jump on the big bouncy mushrooms. Wheee! Good for my back. Bad for my hat.",
            "Sporelings puff out poison gas when they pop. Squish them from far away.",
            "King Fungus rules the forest from his glowing grove in the south-east. He is VERY fun-gi. Ha. Ha."] },
  rusty: { name: 'Rusty the Scrapper', role: 'Junk dealer · buys materials', emoji: '🔩', col: '#d8a04a', action: 'trade',
    lines: ["Welcome to the Toxic Wasteland! Mind the green puddles. They burn.",
            "I buy materials! Scrap, goo, bones, moss. Cash in hand, no questions asked.",
            "Sludge Crawlers spit toxic goo. And the barrels? Don't shoot the barrels. Okay, maybe shoot the barrels.",
            "The Toxic Titan is a big walking barrel of sludge. It lives in the junkyard down south."] },
  bertha: { name: 'Bertha the Blacksmith', role: 'Armour · buy or craft', emoji: '⚒️', col: '#ff9a4a', action: 'armour',
    lines: ["CLANG! Oh, hello. Need armour? I hammer it out of whatever the Scatlings drop.",
            "Bring me Scrap Metal, Slime Goo, Scat Bones and Swamp Moss and I'll craft it cheap. Or just pay coins.",
            "Skeletons drop bones, toxic ones drop goo, and the swamp Scatlings drop moss. Everything drops scrap.",
            "A full set of Golden Throne armour? Fit for a king. A very smelly king."] },
  gus: { name: 'Gus the Fisherman', role: 'Swamp expert', emoji: '🎣', col: '#6ad6c8', action: 'hide',
    lines: ["Caught a Scatling on my line once. Threw it back. It threw ME back.",
            "Swamp water slows you down. Stick to the dry paths if you're in a hurry.",
            "The Mosquito Queen flies, so she's hard to hit up close. Ranged weapons work best!",
            "The Bog Beast's mud slam makes a shockwave. Jump right over it!"] },
  norman: { name: 'Nervous Norman', role: 'Hiding behind the fridges', emoji: '😰', col: '#9adfa8', action: 'hide',
    lines: ["AAAH! Oh. Oh, you're not a Scatling. Phew. I've been hiding behind this fridge for three weeks.",
            "Some fridges have a little green light on top. Those ones have the GOOD stuff inside.",
            "Don't eat the purple donuts on the toilets! ...Unless you want superpowers. And the sniffles.",
            "The milk glows. Why does the milk glow?! Don't step in it, it's slippery."] },
  sheila: { name: 'Shy Sheila', role: 'Hiding in the laundry', emoji: '🫣', col: '#ffb0d0', action: 'hide',
    lines: ["Shhh! The washing machines... some of them have Scatlings INSIDE. They jump out at you!",
            "I heard there's a secret room behind a row of washing machines. You just have to shove them.",
            "I came down here to wash ONE sock. That was a year ago.",
            "If you find the maintenance stash, there's a note about a secret mission. Very hush-hush."] },
  flush: { name: 'Captain Flush', role: 'Sewer hero', emoji: '🦸', col: '#6fa8ff', action: 'ally',
    lines: ["Fear not, citizen! Captain Flush has arrived! Together we will clean up this town!",
            "My cape? It's a shower curtain. Don't tell anyone.",
            "TO THE SEWER-MOBILE! ...it's a bathtub with wheels."] },
};

/* Missions from Sewer Steve, one per level */
export const MISSIONS = [
  { text: 'Squish 10 Baby Scatlings', kind: 'kill', target: 'baby', need: 10, coins: 60, xp: 40 },
  { text: 'Defeat 5 Toxic Scatlings', kind: 'kill', target: 'toxic', need: 5, coins: 110, xp: 80 },
  { text: 'Find the secret room in the city', kind: 'secret', need: 1, coins: 160, xp: 120 },
  { text: 'Pop 6 Exploding Scatlings', kind: 'kill', target: 'exploder', need: 6, coins: 220, xp: 180 },
  { text: 'Defeat 6 Armoured Scatlings', kind: 'kill', target: 'armour', need: 6, coins: 320, xp: 260 },
];

/* Secret room rewards per level */
export const SECRETS = [
  { coins: 80, text: 'A stash of 80 coins and a spare health pack!' },
  { coins: 150, weapon: 'plunger', text: 'A Plunger Launcher, wrapped in old newspaper!' },
  { coins: 120, weapon: 'sword', text: 'THE GOLDEN TOILET SWORD! It gleams with porcelain power.' },
  { coins: 300, text: 'A lab safe with 300 coins and a free damage upgrade!', upg: 'dmg' },
  { coins: 200, weapon: 'destroyer', text: 'THE SCATLING DESTROYER! Legendary. Glowing. Slightly humming.' },
];

/* Upgrades from Dr. Plunger */
export const UPGRADES = {
  hp:   { name: 'Rubber Ducky Armour', desc: '+25 max health', base: 80, max: 8 },
  dmg:  { name: 'Grime Serum', desc: '+15% damage', base: 100, max: 8 },
  ammo: { name: 'Bigger Bucket', desc: '+30% ammo capacity', base: 90, max: 5 },
};
/* ---------- ARMOUR: buy it with coins or craft it from materials Scatlings drop ---------- */
export const MATS = { scrap: { name: 'Scrap Metal', icon: '🔩' }, goo: { name: 'Slime Goo', icon: '🟢' }, bone: { name: 'Scat Bone', icon: '🦴' }, moss: { name: 'Swamp Moss', icon: '🌿' } };
export const ARMOUR_SLOTS = { head: { name: 'Helmet', icon: '⛑️', share: 0.3 }, body: { name: 'Chestplate', icon: '🦺', share: 0.45 }, legs: { name: 'Boots', icon: '🥾', share: 0.25 } };
export const ARMOUR_TIERS = [ // tier 1..6
  { name: 'Cardboard', col: 0xb8946a, met: 0, def: 6, price: 60, craft: { scrap: 2 } },
  { name: 'Tin Can', col: 0xb8c0c8, met: 0.8, def: 12, price: 180, craft: { scrap: 5, goo: 1 } },
  { name: 'Rusty Pipe', col: 0x9a5a32, met: 0.7, def: 20, price: 420, craft: { scrap: 8, bone: 3 } },
  { name: 'Bone Plate', col: 0xe8dcc0, met: 0.1, def: 30, price: 800, craft: { bone: 8, scrap: 6, goo: 3 } },
  { name: 'Swamp Scale', col: 0x3a8a4a, met: 0.4, def: 42, price: 1500, craft: { moss: 10, bone: 6, scrap: 8 } },
  { name: 'Golden Throne', col: 0xffc83a, met: 1, def: 56, price: 3200, craft: { moss: 14, bone: 10, scrap: 14, goo: 10 } },
];
export function armourPoints() { const a = (G.save && G.save.armour) || {}; let p = 0; for (const k in ARMOUR_SLOTS) { const t = a[k] || 0; if (t) p += ARMOUR_TIERS[t - 1].def * ARMOUR_SLOTS[k].share; } return Math.round(p); }
export function armourReduce() { const p = armourPoints(); return p / (p + 40); } // 0 to about 0.58
export function upgradeCost(k) { return Math.round(UPGRADES[k].base * Math.pow(1.6, G.save.upg[k])); }

/* ---------------- Save system ---------------- */
const KEY = 'scatlings_save_v1';
export function newSave() {
  return { unlocked: 1, coins: 0, xp: 0, lvl: 1, weapons: ['pipe'], ammo: {}, upg: { hp: 0, dmg: 0, ammo: 0 },
           missions: {}, secrets: {}, beaten: {}, flush: false, won: false,
           armour: { head: 0, body: 0, legs: 0 }, mats: { scrap: 0, goo: 0, bone: 0, moss: 0 } };
}
export function loadSave() {
  try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && s.weapons) { G.save = Object.assign(newSave(), s); return; } } catch (e) {}
  G.save = newSave();
}
export function writeSave() {
  try {
    // dev mode coins are pretend coins, so save your real coin total instead
    const out = G.dev ? { ...G.save, coins: G.devCoinsReal || 0 } : G.save;
    localStorage.setItem(KEY, JSON.stringify(out));
  } catch (e) {}
}
export function deleteSave() { localStorage.removeItem(KEY); G.save = newSave(); }

const SKEY = 'scatlings_settings_v1';
export function loadSettings() { try { Object.assign(G.settings, JSON.parse(localStorage.getItem(SKEY)) || {}); } catch (e) {} }
export function writeSettings() { localStorage.setItem(SKEY, JSON.stringify(G.settings)); }

/* Player derived stats */
export function xpNeeded(lvl) { return Math.round(50 * Math.pow(lvl, 1.5)); }
export function maxHp() { return 100 + G.save.upg.hp * 25 + (G.save.lvl - 1) * 5; }
export function dmgMult() { return (1 + G.save.upg.dmg * 0.15 + (G.save.lvl - 1) * 0.03) * (G.mods ? G.mods.dmg : 1); }
export function ammoCap(w) { return Math.round((WEAPONS[w].ammoMax || 0) * (1 + G.save.upg.ammo * 0.3)); }
