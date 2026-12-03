import { G } from './data.js?v=19';

let AC = null, master = null, musicGain = null, noiseBuf = null;
let musicMode = 'off', musicTimer = null, step = 0;

export function initAudio() {
  if (!AC) {
    try {
      AC = new (window.AudioContext || window.webkitAudioContext)();
      master = AC.createGain(); master.connect(AC.destination);
      musicGain = AC.createGain(); musicGain.gain.value = 0.35; musicGain.connect(master);
      noiseBuf = AC.createBuffer(1, AC.sampleRate, AC.sampleRate);
      const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    } catch (e) { return; }
  }
  if (AC.state === 'suspended') AC.resume();
  setVolume();
}
export function setVolume() { if (master) master.gain.value = G.settings.vol; if (musicGain) musicGain.gain.value = G.settings.music ? 0.32 : 0; }

function tone(f, dur, type = 'sine', vol = 0.1, slide = 0, dest, when = 0) {
  if (!AC) return;
  const t = AC.currentTime + when, o = AC.createOscillator(), g = AC.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, slide), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(dest || master); o.start(t); o.stop(t + dur + 0.03);
}
function noise(dur, vol = 0.2, freq = 1200, type = 'lowpass', dest, when = 0) {
  if (!AC) return;
  const t = AC.currentTime + when, s = AC.createBufferSource(), f = AC.createBiquadFilter(), g = AC.createGain();
  s.buffer = noiseBuf; f.type = type; f.frequency.value = freq;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f).connect(g).connect(dest || master); s.start(t, Math.random() * 0.5); s.stop(t + dur);
}

let lastSfx = {};
export function sfx(n) {
  if (!AC) return;
  const now = AC.currentTime; if (lastSfx[n] && now - lastSfx[n] < 0.03) return; lastSfx[n] = now;
  switch (n) {
    case 'swing': noise(0.15, 0.12, 2500, 'bandpass'); break;
    case 'bonk': tone(180, 0.12, 'square', 0.12, 90); noise(0.08, 0.15, 800); break;
    case 'shotgun': noise(0.3, 0.4, 900); tone(90, 0.2, 'sine', 0.25, 40); break;
    case 'plunger': tone(300, 0.15, 'sine', 0.15, 900); tone(120, 0.1, 'triangle', 0.1, 60, null, 0.05); break;
    case 'thwop': tone(500, 0.12, 'sine', 0.15, 150); break;
    case 'toxic': tone(700 + Math.random() * 200, 0.06, 'sawtooth', 0.035, 300); break;
    case 'destroyer': tone(1200, 0.08, 'square', 0.04, 200); noise(0.08, 0.06, 3000); break;
    case 'boom': noise(0.6, 0.45, 500); tone(80, 0.5, 'sine', 0.3, 30); break;
    case 'squish': noise(0.12, 0.2, 600); tone(220 + Math.random() * 120, 0.18, 'sine', 0.12, 70); break;
    case 'hurt': tone(240, 0.25, 'sawtooth', 0.12, 80); break;
    case 'coin': tone(1320, 0.07, 'square', 0.05); tone(1760, 0.12, 'square', 0.05, 0, null, 0.06); break;
    case 'heal': tone(523, 0.1, 'sine', 0.1); tone(784, 0.18, 'sine', 0.1, 0, null, 0.08); break;
    case 'level': [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.2, 'triangle', 0.12, 0, null, i * 0.09)); break;
    case 'gobble': tone(160 + Math.random() * 80, 0.18, 'square', 0.05, 90); tone(260, 0.1, 'square', 0.04, 140, null, 0.1); break;
    case 'spit': tone(400, 0.12, 'sine', 0.08, 120); noise(0.1, 0.08, 1500); break;
    case 'roar': tone(110, 0.8, 'sawtooth', 0.18, 50); noise(0.8, 0.15, 400); break;
    case 'flush': noise(1.2, 0.3, 700); tone(300, 1.1, 'sine', 0.08, 60); break;
    case 'crumble': noise(0.7, 0.35, 400); tone(70, 0.5, 'triangle', 0.2, 35); break;
    case 'step': noise(0.06, 0.06, 500); tone(70 + Math.random() * 20, 0.06, 'sine', 0.05, 40); break;
    case 'splash': noise(0.14, 0.08, 1400, 'bandpass'); break;
    case 'thump': tone(55 + Math.random() * 15, 0.18, 'sine', 0.2, 35); noise(0.1, 0.08, 300); break;
    case 'creak': tone(180 + Math.random() * 60, 0.5, 'sawtooth', 0.025, 120); tone(260, 0.35, 'triangle', 0.02, 200, null, 0.1); break;
    case 'gurgle': for (let k = 0; k < 5; k++) tone(140 + Math.random() * 160, 0.09, 'sine', 0.06, 60 + Math.random() * 60, null, k * 0.08); break;
    case 'hum': tone(60, 2.2, 'sawtooth', 0.012, 0); tone(120.5, 2.2, 'sine', 0.012, 0); break;
    case 'sneeze': noise(0.12, 0.05, 2000, 'bandpass'); tone(600, 0.1, 'triangle', 0.08, 900, null, 0.25); noise(0.3, 0.3, 2500, 'highpass', null, 0.3); break;
    case 'munch': for (let k = 0; k < 4; k++) noise(0.07, 0.15, 900, 'bandpass', null, k * 0.12); break;
    case 'clunk': tone(90, 0.2, 'square', 0.1, 50); noise(0.15, 0.2, 400); break;
    case 'vend': [660, 880, 1100].forEach((f, i) => tone(f, 0.1, 'square', 0.05, 0, null, i * 0.08)); noise(0.2, 0.2, 500, 'lowpass', null, 0.3); break;
    case 'power': [392, 523, 659, 784, 1046].forEach((f, i) => tone(f, 0.18, 'square', 0.06, 0, null, i * 0.06)); break;
    case 'sick': [400, 330, 260, 200].forEach((f, i) => tone(f, 0.22, 'sawtooth', 0.05, f * 0.8, null, i * 0.12)); break;
    case 'glitch': tone(1500 + Math.random() * 1500, 0.04, 'square', 0.03); break;
    case 'drip': tone(1300 + Math.random() * 600, 0.07, 'sine', 0.035, 500); break;
    case 'splat': noise(0.25, 0.3, 700); tone(140, 0.2, 'sine', 0.15, 50); break;
    case 'buzz': tone(180 + Math.random() * 40, 0.4, 'sawtooth', 0.03, 200); break;
    case 'talk': tone(300 + Math.random() * 300, 0.06, 'square', 0.03); break;
    case 'buy': tone(880, 0.08, 'triangle', 0.1); tone(1320, 0.15, 'triangle', 0.1, 0, null, 0.07); break;
    case 'nope': tone(200, 0.2, 'square', 0.07, 150); break;
    case 'roll': noise(0.25, 0.1, 900, 'bandpass'); break;
    case 'jump': tone(300, 0.15, 'sine', 0.06, 600); break;
    case 'fart': tone(90, 0.35, 'sawtooth', 0.12, 55); noise(0.35, 0.1, 300); break;
  }
}

/* Simple music sequencer: bouncy sewer groove, or an epic boss march */
const SCALES = { level: [0, 3, 5, 7, 10, 12], boss: [0, 1, 3, 5, 7, 8, 12] };
export function music(mode) {
  if (musicMode === mode) return;
  musicMode = mode; step = 0;
  if (musicTimer) { clearInterval(musicTimer); musicTimer = null; }
  if (!AC || mode === 'off') return;
  const boss = mode === 'boss';
  const bpm = boss ? 150 : 108, stepDur = 60 / bpm / 2;
  const root = boss ? 55 : 65.4;
  const bassLine = boss ? [0, 0, 7, 0, 8, 7, 5, 3] : [0, 0, 5, 7, 3, 3, 7, 5];
  musicTimer = setInterval(() => {
    if (G.state !== 'play' && G.state !== 'dialog') return;
    const s = step++ % 16, bi = Math.floor(step / 2) % bassLine.length;
    const sc = SCALES[mode];
    if (s % 2 === 0) tone(root * Math.pow(2, bassLine[bi] / 12), stepDur * 1.8, boss ? 'sawtooth' : 'triangle', boss ? 0.09 : 0.12, 0, musicGain);
    if (s % 4 === 0) { tone(120, 0.15, 'sine', 0.25, 40, musicGain); }
    if (s % 4 === 2) noise(0.08, boss ? 0.12 : 0.06, 6000, 'highpass', musicGain);
    if (boss && s % 8 === 4) noise(0.18, 0.18, 1800, 'bandpass', musicGain);
    if ((boss && s % 2 === 1) || (!boss && (s === 3 || s === 6 || s === 11 || s === 14))) {
      const n = sc[(step * 7 + (s * 3)) % sc.length] + 12 * (boss ? 2 : 1);
      tone(root * Math.pow(2, n / 12), stepDur * 1.2, boss ? 'square' : 'sine', boss ? 0.035 : 0.05, 0, musicGain);
    }
  }, stepDur * 1000);
}
