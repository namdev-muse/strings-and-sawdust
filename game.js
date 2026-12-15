// Strings & Sawdust v0.5.1 — PEAK graphics + menu max-out — a marionette pose puzzle.
// Three.js 0.160.0 via CDN import map, no build step.
// Pull a peg, strike the cue pose, take a bow.
import * as THREE from 'three';
import {
  VERSION, JOINTS, PEGS, SCENES, HEAVY_PEGS, SYSTEM_DEFS,
  createState, applyPeg, applyWax, applyBow,
  matchedCount, isPoseMatch, scoreFor, rankFor,
} from './physics.js';

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const SAVE_KEY = 'strings-and-sawdust-save-v1';

// ---------- settings / save ----------
const settings = { volume: 0.8, shake: true, flash: true, music: true, sfx: true, text: false, contrast: false, muted: false };
let save = { unlocked: 1, best: {} };
try {
  const raw = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
  if (raw && typeof raw === 'object') save = { unlocked: raw.unlocked || 1, best: raw.best || {} };
} catch { /* fresh playbill */ }
if (params.get('unlock') === '1') save.unlocked = SCENES.length;
function persist() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch { /* private mode */ } }

// ---------- audio: plucked strings + a music-box waltz ----------
let audioCtx = null, masterGain = null, musicTimer = null, musicStep = 0, musicLift = 0;
function ensureAudio() {
  if (audioCtx) { if (audioCtx.state === 'suspended') audioCtx.resume(); return; }
  try {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    masterGain = audioCtx.createGain();
    masterGain.gain.value = settings.muted ? 0 : settings.volume;
    masterGain.connect(audioCtx.destination);
  } catch { audioCtx = null; }
}
function tone(freq, dur = 0.25, type = 'triangle', vol = 0.2, when = 0) {
  if (!audioCtx || settings.muted) return;
  const t = audioCtx.currentTime + when;
  const osc = audioCtx.createOscillator(); const g = audioCtx.createGain();
  osc.type = type; osc.frequency.setValueAtTime(freq, t);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g); g.connect(masterGain); osc.start(t); osc.stop(t + dur + 0.02);
}
const PEG_NOTES = [262, 294, 330, 349, 392, 440, 494, 523, 587];
const HEAVY = HEAVY_PEGS; // torso / legs / twist strings
let noiseBuf = null;
function noiseBurst(dur, freq, vol, when = 0, q = 1.1) {
  if (!audioCtx || settings.muted) return;
  if (!noiseBuf) {
    noiseBuf = audioCtx.createBuffer(1, audioCtx.sampleRate * 0.5, audioCtx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const t = audioCtx.currentTime + when;
  const src = audioCtx.createBufferSource(); src.buffer = noiseBuf;
  const bp = audioCtx.createBiquadFilter(); bp.type = 'bandpass';
  bp.frequency.value = freq; bp.Q.value = q;
  const g = audioCtx.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(bp); bp.connect(g); g.connect(masterGain);
  src.start(t); src.stop(t + dur + 0.02);
}
// A plucked string voice: pitch sags a hair as it decays, a bright
// pick transient on top, and a low body thump on the heavy pegs.
function pluck(freq, vol = 0.22, heavy = false) {
  if (!audioCtx || settings.muted || !settings.sfx) return;
  const t = audioCtx.currentTime;
  const osc = audioCtx.createOscillator(); const g = audioCtx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(freq * 1.012, t);
  osc.frequency.exponentialRampToValueAtTime(freq * 0.994, t + 0.5);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + (heavy ? 0.95 : 0.65));
  osc.connect(g); g.connect(masterGain); osc.start(t); osc.stop(t + 1.0);
  tone(freq * 2, 0.22, 'sine', vol * 0.28);
  tone(freq * 3, 0.09, 'sine', vol * 0.10);
  noiseBurst(0.05, freq * 4, 0.05, 0, 2.5);
  if (heavy) tone(freq / 2, 0.8, 'sine', vol * 0.55);
}
function sfxPeg(peg) { pluck(PEG_NOTES[peg], HEAVY.has(peg) ? 0.26 : 0.21, HEAVY.has(peg)); }
// Matched joints climb a chime ladder — the pose audibly assembles.
const CHIME_LADDER = [523, 587, 659, 784, 880, 1047, 1175, 1319, 1568];
function sfxChime(matched, delay = 0) {
  if (!settings.sfx) return;
  const f = CHIME_LADDER[Math.max(0, Math.min(8, matched - 1))];
  tone(f, 0.55, 'sine', 0.14, delay);
  tone(f * 2, 0.3, 'sine', 0.05, delay);
}
function sfxSlip() { if (settings.sfx) tone(330, 0.3, 'sine', 0.07); }
function sfxDeny() {
  if (!settings.sfx) return;
  tone(110, 0.22, 'square', 0.08); tone(98, 0.3, 'square', 0.07, 0.11);
  noiseBurst(0.09, 240, 0.10, 0, 1.4);
}
function sfxWax() { // a soft wax rub, then the string sings true again
  if (!settings.sfx) return;
  noiseBurst(0.28, 900, 0.07, 0, 0.8);
  tone(659, 0.4, 'sine', 0.10, 0.16); tone(988, 0.35, 'sine', 0.06, 0.24);
}
function sfxCreak() { if (settings.sfx) noiseBurst(0.22, 420, 0.09, 0, 3.5); }
function sfxFlip() { // paper snap + a rising chime: the second cue
  if (!settings.sfx) return;
  noiseBurst(0.12, 2400, 0.08, 0, 0.7);
  [659, 880, 1175].forEach((f, i) => tone(f, 0.55, 'sine', 0.13, 0.10 + i * 0.11));
}
function sfxApplause() {
  if (!settings.sfx) return;
  for (let i = 0; i < 26; i++) {
    noiseBurst(0.07, 1100 + (i % 5) * 260, 0.05 + (i % 3) * 0.02, i * 0.055 + (i % 4) * 0.017, 0.9);
  }
}
function sfxBow() { if (settings.sfx) [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.7, 'triangle', 0.18, i * 0.09)); }
function sfxLose() { if (settings.sfx) [392, 330, 262].forEach((f, i) => tone(f, 0.55, 'sine', 0.16, i * 0.22)); }
const WALTZ = [262, 330, 392, 349, 440, 523, 392, 494, 587, 440, 523, 659];
function startMusic() {
  stopMusic();
  if (!settings.music) return;
  musicTimer = setInterval(() => {
    if (!audioCtx || settings.muted || document.hidden) return;
    // Music lift: as joints strike, the waltz gains a harmony line,
    // then a music-box sparkle octave near the full pose.
    const lift = musicLift;
    const base = WALTZ[musicStep % WALTZ.length];
    tone(base, 0.6, 'sine', 0.032 + lift * 0.0045);
    if (lift >= 5 && musicStep % 2 === 0) tone(base * 1.5, 0.55, 'sine', 0.026);
    if (lift >= 8) tone(base * 2, 0.4, 'triangle', 0.022, 0.14);
    musicStep++;
  }, 420);
}
function stopMusic() { if (musicTimer) { clearInterval(musicTimer); musicTimer = null; } }

// ---------- renderer / scene ----------
const wrap = $('canvas-wrap');
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
wrap.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x1a0b10);
scene.fog = new THREE.Fog(0x1a0b10, 18, 34);
const camera = new THREE.PerspectiveCamera(42, innerWidth / innerHeight, 0.1, 80);
const CAM_HOME = new THREE.Vector3(0, 3.1, 11.5);
camera.position.copy(CAM_HOME);

scene.add(new THREE.HemisphereLight(0xffe6c0, 0x2a1420, 0.75));
const key = new THREE.DirectionalLight(0xffd9a0, 1.6);
key.position.set(4, 9, 7); key.castShadow = true;
key.shadow.mapSize.set(1024, 1024);
key.shadow.camera.left = -7; key.shadow.camera.right = 7;
key.shadow.camera.top = 8; key.shadow.camera.bottom = -3;
scene.add(key);
const foot = new THREE.PointLight(0xffb45e, 26, 16, 1.8);
foot.position.set(0, 0.7, 4.6); scene.add(foot);
const rim = new THREE.PointLight(0x7fd4c9, 10, 18, 1.8);
rim.position.set(-6, 5, -2); scene.add(rim);
const spot = new THREE.SpotLight(0xffe0b0, 55, 26, 0.46, 0.55, 1.4);
spot.position.set(1.6, 9.5, 5.5);
spot.target.position.set(0, 2.4, 0.4);
scene.add(spot, spot.target);

// Procedural material variation (M5): walnut grain, velvet pile and
// dress brocade painted on canvas — no flat-fill surfaces on hero,
// curtains or floorboards.
function canvasTex(w, h, paint, rx = 1, ry = 1) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  paint(c.getContext('2d'), w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(rx, ry);
  tex.anisotropy = 4;
  return tex;
}
const woodTex = canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#6b4426'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 46; i++) {
    g.strokeStyle = i % 3 ? 'rgba(46,26,12,0.35)' : 'rgba(214,164,106,0.28)';
    g.lineWidth = 1 + (i % 4);
    g.beginPath();
    const y = (i * 37) % h;
    g.moveTo(0, y);
    for (let x = 0; x <= w; x += 32) g.lineTo(x, y + Math.sin(x * 0.05 + i) * 3.2);
    g.stroke();
  }
  for (let i = 0; i < 7; i++) { // knots
    const x = (i * 71) % w, y = (i * 53) % h;
    g.strokeStyle = 'rgba(40,22,10,0.55)';
    for (let r = 3; r < 11; r += 3) { g.beginPath(); g.ellipse(x, y, r * 1.6, r, 0.3, 0, Math.PI * 2); g.stroke(); }
  }
}, 3, 1);
const velvetTex = canvasTex(256, 256, (g, w, h) => {
  const grad = g.createLinearGradient(0, 0, w, 0);
  for (let i = 0; i <= 8; i++) grad.addColorStop(i / 8, i % 2 ? '#5e1624' : '#8c2738');
  g.fillStyle = grad; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 900; i++) {
    g.fillStyle = i % 2 ? 'rgba(255,190,170,0.05)' : 'rgba(20,4,8,0.09)';
    g.fillRect((i * 167) % w, (i * 89) % h, 2, 5);
  }
  // gilt damask diamonds woven into the pile
  g.strokeStyle = 'rgba(232,201,90,0.20)'; g.lineWidth = 1.6;
  for (let y = 24; y < h; y += 64) for (let x = 24; x < w; x += 64) {
    g.beginPath(); g.moveTo(x, y - 13); g.lineTo(x + 10, y); g.lineTo(x, y + 13);
    g.lineTo(x - 10, y); g.closePath(); g.stroke();
    g.fillStyle = 'rgba(232,201,90,0.24)'; g.fillRect(x - 1.5, y - 1.5, 3, 3);
  }
}, 2, 3);
const brocadeTex = canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#8c2b4a'; g.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 32) for (let x = 0; x < w; x += 32) {
    const ox = x + ((y / 32) % 2) * 16;
    g.fillStyle = 'rgba(232,201,90,0.55)';
    g.beginPath(); g.arc(ox + 8, y + 16, 3.2, 0, Math.PI * 2); g.fill();
    g.strokeStyle = 'rgba(242,227,198,0.35)'; g.lineWidth = 1.4;
    g.beginPath(); g.moveTo(ox + 8, y + 5); g.lineTo(ox + 17, y + 16);
    g.lineTo(ox + 8, y + 27); g.lineTo(ox - 1, y + 16); g.closePath(); g.stroke();
  }
  for (let i = 0; i < 500; i++) {
    g.fillStyle = 'rgba(30,6,14,0.08)';
    g.fillRect((i * 131) % w, (i * 67) % h, 2, 2);
  }
}, 3, 2);
const MAT = {
  walnut: new THREE.MeshStandardMaterial({ map: woodTex, color: 0xb98d63, roughness: 0.85 }),
  walnutDark: new THREE.MeshStandardMaterial({ map: woodTex, color: 0x7d5a3a, roughness: 0.9 }),
  crimson: new THREE.MeshStandardMaterial({ map: velvetTex, color: 0xd8a0a8, roughness: 0.95 }),
  crimsonDeep: new THREE.MeshStandardMaterial({ map: velvetTex, color: 0x9a6a72, roughness: 0.95 }),
  gilt: new THREE.MeshStandardMaterial({ color: 0xc9a227, roughness: 0.35, metalness: 0.75 }),
  cream: new THREE.MeshStandardMaterial({ color: 0xf2e3c6, roughness: 0.7 }),
  teal: new THREE.MeshStandardMaterial({ color: 0x1f4d4a, roughness: 0.8 }),
  skin: new THREE.MeshStandardMaterial({ color: 0xe8b48c, roughness: 0.65 }),
  dress: new THREE.MeshStandardMaterial({ map: brocadeTex, color: 0xe8c8d0, roughness: 0.8 }),
  dressTrim: new THREE.MeshStandardMaterial({ color: 0xe8c95a, roughness: 0.5, metalness: 0.4 }),
  hair: new THREE.MeshStandardMaterial({ color: 0x2e1a0e, roughness: 0.9 }),
  dark: new THREE.MeshStandardMaterial({ color: 0x140a10, roughness: 1 }),
};
function box(w, h, d, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
  return m;
}
function cyl(rt, rb, h, mat, seg = 14) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}

// Painted backdrop: teal night, moon, rooftops (canvas texture).
function backdropTexture() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, '#143c3e'); grad.addColorStop(0.6, '#1f4d4a'); grad.addColorStop(1, '#2c5f52');
  g.fillStyle = grad; g.fillRect(0, 0, 1024, 512);
  g.fillStyle = '#f2e3c6';
  for (let i = 0; i < 130; i++) {
    g.globalAlpha = 0.35 + ((i * 37) % 60) / 100;
    g.fillRect((i * 173) % 1024, (i * 89) % 300, 2.4, 2.4);
  }
  g.globalAlpha = 1;
  g.beginPath(); g.arc(820, 105, 52, 0, Math.PI * 2); g.fillStyle = '#f6ead0'; g.fill();
  g.beginPath(); g.arc(795, 92, 46, 0, Math.PI * 2); g.fillStyle = '#1a4442'; g.fill();
  // moon halo + painted brush streaks in the night sky
  const halo = g.createRadialGradient(820, 105, 40, 820, 105, 190);
  halo.addColorStop(0, 'rgba(246,234,208,0.35)'); halo.addColorStop(1, 'rgba(246,234,208,0)');
  g.fillStyle = halo; g.fillRect(600, 0, 424, 330);
  g.strokeStyle = 'rgba(127,212,201,0.10)'; g.lineWidth = 7;
  for (let i = 0; i < 16; i++) {
    g.beginPath(); const y = 30 + i * 17;
    g.moveTo((i * 97) % 500, y); g.lineTo(340 + ((i * 131) % 620), y + 9); g.stroke();
  }
  // far hill + church spire silhouette layer
  g.fillStyle = '#1b4743';
  g.beginPath(); g.moveTo(0, 392);
  for (let x = 0; x <= 1024; x += 128) g.lineTo(x, 392 - Math.sin(x * 0.006) * 42 - (x % 256 === 0 ? 18 : 0));
  g.lineTo(1024, 512); g.lineTo(0, 512); g.fill();
  g.fillRect(472, 268, 34, 130);
  g.beginPath(); g.moveTo(464, 268); g.lineTo(489, 196); g.lineTo(514, 268); g.fill();
  g.fillStyle = '#ffca7a'; g.fillRect(483, 300, 12, 20);
  g.fillStyle = '#122e30';
  const roofs = [[0, 360, 190, 152], [170, 395, 150, 117], [310, 345, 210, 167], [505, 400, 160, 112],
    [650, 355, 200, 157], [835, 390, 189, 122]];
  for (const [x, y, w, h] of roofs) {
    g.fillRect(x, y, w, h);
    g.beginPath(); g.moveTo(x - 8, y); g.lineTo(x + w / 2, y - 52); g.lineTo(x + w + 8, y); g.fill();
    g.fillRect(x + w * 0.68, y - 62, 17, 42); // chimney
    g.fillStyle = 'rgba(242,227,198,0.16)';
    g.beginPath(); g.ellipse(x + w * 0.68 + 20, y - 82, 15, 8, -0.4, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#122e30';
  }
  for (let i = 0; i < 52; i++) {
    g.fillStyle = i % 5 === 0 ? '#ffe9b0' : '#ffca7a';
    g.globalAlpha = 0.72 + ((i * 29) % 28) / 100;
    g.fillRect(30 + ((i * 211) % 960), 385 + ((i * 67) % 95), 9, 12);
    g.fillStyle = 'rgba(18,46,48,0.8)';
    g.fillRect(34 + ((i * 211) % 960), 385 + ((i * 67) % 95), 1.6, 12);
  }
  g.globalAlpha = 1;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// ---------- the stage ----------
const stage = new THREE.Group(); scene.add(stage);
const curtainFolds = [], audienceHeads = [], footFlames = [], footGlows = [];
{
  // floorboards
  for (let i = 0; i < 13; i++) {
    const plank = box(13, 0.18, 0.62, i % 2 ? MAT.walnut : MAT.walnutDark, 0, -0.09, -2.6 + i * 0.63);
    stage.add(plank);
  }
  const apron = box(13, 0.5, 0.3, MAT.crimsonDeep, 0, -0.32, 5.6); stage.add(apron);
  // backdrop
  const back = new THREE.Mesh(new THREE.PlaneGeometry(15, 7.5),
    new THREE.MeshStandardMaterial({ map: backdropTexture(), roughness: 0.95 }));
  back.position.set(0, 3.4, -3.4); back.receiveShadow = true; stage.add(back);
  // proscenium: pillars, arch beam, gilt trim, crest
  for (const sx of [-1, 1]) {
    stage.add(box(0.85, 7.6, 0.85, MAT.walnutDark, sx * 6.1, 3.8, -0.6));
    stage.add(box(1.05, 0.5, 1.05, MAT.gilt, sx * 6.1, 7.35, -0.6));
    stage.add(box(1.05, 0.6, 1.05, MAT.gilt, sx * 6.1, 0.3, -0.6));
    // curtain: folded swags of alternating crimson cylinders
    for (let i = 0; i < 5; i++) {
      const fold = cyl(0.30, 0.42, 7.0, i % 2 ? MAT.crimson : MAT.crimsonDeep, 10);
      fold.position.set(sx * (5.55 - i * 0.34), 3.6, -0.15 + (i % 2) * 0.16);
      fold.rotation.z = sx * 0.05;
      fold.userData = { baseX: fold.position.x, baseZ: fold.rotation.z, sx, i };
      stage.add(fold); curtainFolds.push(fold);
    }
    const tie = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.09, 8, 20), MAT.gilt);
    tie.position.set(sx * 5.15, 2.1, 0.1); tie.rotation.x = Math.PI / 2.4; stage.add(tie);
  }
  stage.add(box(13.2, 0.9, 0.9, MAT.walnutDark, 0, 7.65, -0.6));
  stage.add(box(13.2, 0.16, 0.95, MAT.gilt, 0, 7.14, -0.6));
  const valance = cyl(0.34, 0.34, 11.4, MAT.crimson, 12);
  valance.rotation.z = Math.PI / 2; valance.position.set(0, 6.95, -0.1); stage.add(valance);
  const crest = new THREE.Mesh(new THREE.SphereGeometry(0.29, 18, 14), MAT.gilt);
  crest.position.set(0, 8.32, -0.6); crest.castShadow = true; stage.add(crest);
  const crestRing = new THREE.Mesh(new THREE.TorusGeometry(0.40, 0.045, 8, 24), MAT.gilt);
  crestRing.position.copy(crest.position); stage.add(crestRing);
  for (const sx of [-1, 1]) {
    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.17, 14, 12), MAT.gilt);
    finial.position.set(sx * 6.1, 7.95, -0.6); finial.castShadow = true; stage.add(finial);
  }
  // carved gilt rosettes marching along the arch beam + column fluting
  for (let i = 0; i < 11; i++) {
    const ros = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.045, 8, 16), MAT.gilt);
    ros.position.set(-5 + i, 7.65, -0.12); stage.add(ros);
    const bead = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 8), MAT.crimson);
    bead.position.set(-5 + i, 7.65, -0.08); stage.add(bead);
  }
  for (const sx of [-1, 1]) for (let i = -1; i <= 1; i++) {
    const flute = cyl(0.045, 0.045, 6.4, MAT.gilt, 6);
    flute.position.set(sx * 6.1 + i * 0.24, 3.85, -0.14); stage.add(flute);
  }
  // valance scallops + gilt fringe tassels
  for (let i = 0; i < 15; i++) {
    const x = -5.25 + i * 0.75;
    const scallop = new THREE.Mesh(new THREE.SphereGeometry(0.38, 12, 10), i % 2 ? MAT.crimson : MAT.crimsonDeep);
    scallop.scale.set(1, 0.72, 0.55); scallop.position.set(x, 6.72, -0.05);
    scallop.castShadow = true; stage.add(scallop);
    const tassel = cyl(0.015, 0.07, 0.24, MAT.gilt, 8);
    tassel.position.set(x, 6.38, -0.02); stage.add(tassel);
  }
  // footlights: brass cups + flames + additive glow, set back far
  // enough to read above the peg bar in landscape (M4 defect)
  const glowTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d');
    const grad = g.createRadialGradient(64, 64, 2, 64, 64, 62);
    grad.addColorStop(0, 'rgba(255,214,140,0.9)');
    grad.addColorStop(0.4, 'rgba(255,170,80,0.32)');
    grad.addColorStop(1, 'rgba(255,150,60,0)');
    g.fillStyle = grad; g.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);
  })();
  for (let i = 0; i < 9; i++) {
    const x = -4.8 + i * 1.2;
    const cup = cyl(0.10, 0.19, 0.26, MAT.gilt, 10); cup.position.set(x, 0.13, 3.68); stage.add(cup);
    const flame = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8),
      new THREE.MeshBasicMaterial({ color: 0xffd98a }));
    flame.position.set(x, 0.40, 3.68); flame.scale.y = 1.7; stage.add(flame);
    footFlames.push(flame);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTex, transparent: true, opacity: 0.75,
      blending: THREE.AdditiveBlending, depthWrite: false }));
    glow.scale.set(1.15, 1.15, 1); glow.position.set(x, 0.44, 3.68);
    stage.add(glow); footGlows.push(glow);
  }
  // visible spotlight beam from the flies onto the marionette
  const beam = new THREE.Mesh(
    new THREE.ConeGeometry(2.15, 7.6, 24, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xffd9a0, transparent: true, opacity: 0.055,
      blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  beam.position.set(0.7, 4.3, 1.5); beam.rotation.z = 0.10; beam.rotation.x = -0.13;
  beam.name = 'beam'; stage.add(beam);
  // side flats: painted trees
  for (const sx of [-1, 1]) {
    const trunk = cyl(0.09, 0.14, 1.6, MAT.walnutDark, 8);
    trunk.position.set(sx * 4.5, 0.8, -2.2); stage.add(trunk);
    for (let i = 0; i < 3; i++) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(0.85 - i * 0.16, 12, 10), MAT.teal);
      puff.position.set(sx * 4.5 + (i - 1) * 0.4, 1.9 + i * 0.55, -2.2);
      puff.castShadow = true; stage.add(puff);
    }
  }
  // painted house flats behind the trees, lamp posts, and the
  // working props of the depth systems: sandbag stacks on ropes
  // (tension) and a wax pot on a stool (wear) at the wings.
  for (const sx of [-1, 1]) {
    const house = box(1.7, 1.9, 0.18, MAT.walnutDark, sx * 3.78, 0.95, -3.0); stage.add(house);
    const roof = cyl(0.02, 1.25, 0.8, MAT.crimsonDeep, 4);
    roof.rotation.y = Math.PI / 4; roof.scale.z = 0.28;
    roof.position.set(sx * 3.78, 2.25, -3.0); stage.add(roof);
    for (const [wx, wy] of [[-0.42, 1.25], [0.42, 1.25], [0, 0.55]]) {
      const frame = box(0.38, 0.46, 0.04, MAT.cream, sx * 3.78 + wx, wy, -2.90);
      stage.add(frame);
      const win = box(0.28, 0.36, 0.05,
        new THREE.MeshBasicMaterial({ color: 0xe8b96a }), sx * 3.78 + wx, wy, -2.88);
      stage.add(win);
    }
    const post = cyl(0.045, 0.06, 2.3, MAT.dark, 8);
    post.position.set(sx * 3.30, 1.15, -1.35); stage.add(post);
    const lampBall = new THREE.Mesh(new THREE.SphereGeometry(0.17, 14, 12),
      new THREE.MeshBasicMaterial({ color: 0xffd9a0 }));
    lampBall.position.set(sx * 3.30, 2.48, -1.35); stage.add(lampBall);
    const lampCap = cyl(0.02, 0.26, 0.22, MAT.dark, 10);
    lampCap.position.set(sx * 3.30, 2.72, -1.35); stage.add(lampCap);
    // sandbags: three slumped sacks + rope up into the flies
    for (let i = 0; i < 3; i++) {
      const sack = new THREE.Mesh(new THREE.SphereGeometry(0.34, 12, 10),
        new THREE.MeshStandardMaterial({ color: i % 2 ? 0x8a6f4d : 0x77592f, roughness: 1 }));
      sack.scale.set(1.25, 0.62, 0.85);
      sack.position.set(sx * 4.72 + (i - 1) * 0.16, 0.20 + i * 0.30, 1.35);
      sack.rotation.y = sx * i * 0.35; sack.castShadow = true; stage.add(sack);
    }
    const rope = cyl(0.016, 0.016, 5.6, new THREE.MeshStandardMaterial({ color: 0x9a7c55, roughness: 1 }), 6);
    rope.position.set(sx * 4.72, 3.6, 1.35); stage.add(rope);
    const pulley = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.05, 8, 18), MAT.gilt);
    pulley.position.set(sx * 4.72, 6.35, 1.35); stage.add(pulley);
  }
  // wax pot + brush on a stool, stage left
  {
    const stool = cyl(0.34, 0.28, 0.55, MAT.walnut, 12);
    stool.position.set(3.95, 0.28, 1.9); stage.add(stool);
    const pot = cyl(0.24, 0.19, 0.30, MAT.gilt, 14);
    pot.position.set(3.95, 0.70, 1.9); stage.add(pot);
    const waxTop = cyl(0.21, 0.21, 0.05, MAT.cream, 14);
    waxTop.position.set(3.95, 0.86, 1.9); stage.add(waxTop);
    const brush = cyl(0.025, 0.04, 0.55, MAT.walnutDark, 8);
    brush.position.set(4.18, 0.92, 1.9); brush.rotation.z = -0.7; stage.add(brush);
  }
  // audience silhouettes (foreground)
  for (let i = 0; i < 11; i++) {
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.34, 12, 10), MAT.dark);
    head.position.set(-5.6 + i * 1.12, -0.16 + ((i * 29) % 3) * 0.09, 7.35);
    head.userData = { baseY: head.position.y, i };
    stage.add(head); audienceHeads.push(head);
    const shoulders = new THREE.Mesh(new THREE.SphereGeometry(0.52, 12, 10), MAT.dark);
    shoulders.scale.set(1.25, 0.62, 0.8);
    shoulders.position.copy(head.position); shoulders.position.y -= 0.42; stage.add(shoulders);
    head.userData.shoulders = shoulders;
    if (i % 3 === 0) { // top hat
      const hat = cyl(0.24, 0.26, 0.42, MAT.dark, 12);
      hat.position.copy(head.position); hat.position.y += 0.48; stage.add(hat);
      const brim = cyl(0.40, 0.40, 0.05, MAT.dark, 14);
      brim.position.copy(head.position); brim.position.y += 0.28; stage.add(brim);
      head.userData.hat = hat; head.userData.brim = brim;
    } else if (i % 3 === 1) { // bowler
      const hat = new THREE.Mesh(new THREE.SphereGeometry(0.30, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), MAT.dark);
      hat.position.copy(head.position); hat.position.y += 0.16; stage.add(hat);
      const brim = cyl(0.42, 0.42, 0.045, MAT.dark, 14);
      brim.position.copy(head.position); brim.position.y += 0.17; stage.add(brim);
      head.userData.hat = hat; head.userData.brim = brim;
    } // else: bare head / hair bun reads as silhouette variety
  }
  // dust motes in the footlight glow
  const dustGeo = new THREE.BufferGeometry();
  const pts = [];
  for (let i = 0; i < 260; i++) pts.push((Math.random() - 0.5) * 10, Math.random() * 6.4, -2 + Math.random() * 6);
  dustGeo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({
    color: 0xffd9a0, size: 0.035, transparent: true, opacity: 0.55 }));
  dust.name = 'dust'; stage.add(dust);
}

// Pooled burst particles: gilt petals on the bow, sawdust puffs on
// a hard pull. One Points cloud, vertex colours, no per-frame alloc.
const P_COUNT = 260;
const pPos = new Float32Array(P_COUNT * 3).fill(-40);
const pCol = new Float32Array(P_COUNT * 3);
const pVel = new Float32Array(P_COUNT * 3);
const pLife = new Float32Array(P_COUNT);
let pCursor = 0;
const pGeo = new THREE.BufferGeometry();
pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
pGeo.setAttribute('color', new THREE.BufferAttribute(pCol, 3));
const petalTex = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const ctx = c.getContext('2d');
  const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.55, 'rgba(255,255,255,0.9)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
})();
const particles = new THREE.Points(pGeo, new THREE.PointsMaterial({
  size: 0.23, map: petalTex, vertexColors: true, transparent: true,
  opacity: 0.95, depthWrite: false }));
particles.frustumCulled = false; scene.add(particles);
const _c = new THREE.Color();
function spawnBurst(x, y, z, n, hex, spread = 1.6, up = 2.2) {
  _c.setHex(hex);
  for (let k = 0; k < n; k++) {
    const i = pCursor; pCursor = (pCursor + 1) % P_COUNT;
    pPos.set([x + (Math.random()-0.5)*0.9, y + (Math.random()-0.5)*0.5, z + (Math.random()-0.5)*0.5], i * 3);
    pVel.set([(Math.random() - 0.5) * spread, up * (0.5 + Math.random() * 0.8),
      (Math.random() - 0.5) * spread], i * 3);
    pCol.set([_c.r, _c.g, _c.b], i * 3);
    pLife[i] = 0.9 + Math.random() * 0.9;
  }
  pGeo.attributes.color.needsUpdate = true;
}
function updateParticles(dt) {
  for (let i = 0; i < P_COUNT; i++) {
    if (pLife[i] <= 0) continue;
    pLife[i] -= dt;
    if (pLife[i] <= 0) { pPos[i * 3 + 1] = -40; continue; }
    pVel[i * 3 + 1] -= 2.6 * dt;               // petals flutter down
    pVel[i * 3] *= (1 - 1.4 * dt); pVel[i * 3 + 2] *= (1 - 1.4 * dt);
    pPos[i * 3] += pVel[i * 3] * dt + Math.sin(pLife[i] * 9 + i) * 0.35 * dt;
    pPos[i * 3 + 1] += pVel[i * 3 + 1] * dt;
    pPos[i * 3 + 2] += pVel[i * 3 + 2] * dt;
  }
  pGeo.attributes.position.needsUpdate = true;
}

// ---------- the marionette ----------
const puppet = new THREE.Group(); puppet.position.set(0, 0, 0.4); scene.add(puppet);
const rig = {};
{
  const hips = new THREE.Group(); hips.position.y = 2.55; puppet.add(hips); rig.hips = hips;
  const skirt = cyl(0.34, 0.78, 1.15, MAT.dress, 18); skirt.position.y = -0.45; hips.add(skirt);
  const skirtTrim = new THREE.Mesh(new THREE.TorusGeometry(0.78, 0.045, 8, 28), MAT.dressTrim);
  skirtTrim.rotation.x = Math.PI / 2; skirtTrim.position.y = -1.0; hips.add(skirtTrim);
  // cream apron panel + scalloped underskirt peeking at the hem
  const apron = cyl(0.30, 0.54, 0.88, MAT.cream, 18);
  apron.scale.set(0.66, 1, 0.42); apron.position.set(0, -0.48, 0.34); hips.add(apron);
  const apronTrim = new THREE.Mesh(new THREE.TorusGeometry(0.40, 0.028, 8, 24), MAT.crimson);
  apronTrim.rotation.x = Math.PI / 2; apronTrim.scale.set(0.92, 0.60, 1);
  apronTrim.position.set(0, -0.90, 0.34); hips.add(apronTrim);
  const pocket = box(0.20, 0.16, 0.03, MAT.crimson, 0.10, -0.62, 0.55); hips.add(pocket);
  const pocketTrim = box(0.20, 0.035, 0.035, MAT.gilt, 0.10, -0.545, 0.55); hips.add(pocketTrim);
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    const scallop = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), MAT.cream);
    scallop.scale.y = 0.62;
    scallop.position.set(Math.sin(a) * 0.76, -1.06, Math.cos(a) * 0.76);
    hips.add(scallop);
  }

  const torso = new THREE.Group(); torso.position.y = 0.12; hips.add(torso); rig.torso = torso;
  const bodice = cyl(0.30, 0.40, 0.95, MAT.dress, 16); bodice.position.y = 0.48; torso.add(bodice);
  const sash = new THREE.Mesh(new THREE.TorusGeometry(0.37, 0.06, 8, 24), MAT.dressTrim);
  sash.rotation.x = Math.PI / 2; sash.position.y = 0.08; torso.add(sash);
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.20, 0.07, 8, 20), MAT.cream);
  collar.rotation.x = Math.PI / 2; collar.position.y = 0.98; torso.add(collar);
  // gilt bodice buttons, necklace, sash bow at the waist front
  for (let i = 0; i < 4; i++) {
    const btn = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), MAT.gilt);
    btn.position.set(0, 0.82 - i * 0.19, 0.34 - i * 0.018); torso.add(btn);
  }
  const necklace = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.022, 8, 20), MAT.gilt);
  necklace.position.set(0, 0.94, 0.10); necklace.rotation.x = 1.15; torso.add(necklace);
  for (const sx of [-1, 1]) {
    const loop = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), MAT.dressTrim);
    loop.scale.set(1.35, 0.62, 0.4); loop.rotation.z = sx * 0.45;
    loop.position.set(sx * 0.16, 0.10, 0.36); torso.add(loop);
  }

  const head = new THREE.Group(); head.position.y = 1.12; torso.add(head); rig.head = head;
  const neck = cyl(0.105, 0.13, 0.40, MAT.skin, 12); neck.position.y = -0.10; head.add(neck);
  const neckBall = new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 12), MAT.gilt);
  neckBall.position.y = -0.16; head.add(neckBall);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.34, 22, 18), MAT.skin);
  skull.position.y = 0.34; skull.castShadow = true; head.add(skull);
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.24, 10), MAT.skin);
  nose.rotation.x = Math.PI / 2; nose.position.set(0, 0.32, 0.38); head.add(nose);
  for (const sx of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), MAT.dark);
    eye.position.set(sx * 0.13, 0.42, 0.31); head.add(eye);
    const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8),
      new THREE.MeshStandardMaterial({ color: 0xd96a6a, roughness: 0.8 }));
    cheek.position.set(sx * 0.21, 0.26, 0.27); cheek.scale.z = 0.4; head.add(cheek);
    const bun = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), MAT.hair);
    bun.position.set(sx * 0.30, 0.52, -0.05); head.add(bun);
  }
  const hairCap = new THREE.Mesh(new THREE.SphereGeometry(0.36, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.52), MAT.hair);
  hairCap.position.y = 0.38; head.add(hairCap);
  const hat = new THREE.Group(); hat.position.set(0.1, 0.72, 0); hat.rotation.z = -0.22; head.add(hat);
  const brim = cyl(0.34, 0.34, 0.045, MAT.teal, 20); hat.add(brim);
  const crown = cyl(0.19, 0.22, 0.30, MAT.teal, 16); crown.position.y = 0.16; hat.add(crown);
  const hatBand = cyl(0.225, 0.235, 0.08, MAT.gilt, 16); hatBand.position.y = 0.05; hat.add(hatBand);
  const feather = cyl(0.012, 0.05, 0.46, MAT.crimson, 8);
  feather.position.set(-0.20, 0.34, 0); feather.rotation.z = 0.55; hat.add(feather);
  // painted mouth + hair bow: the face reads at play distance
  const mouth = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.018, 8, 16, Math.PI),
    new THREE.MeshStandardMaterial({ color: 0xa63a4a, roughness: 0.7 }));
  mouth.position.set(0, 0.20, 0.325); mouth.rotation.z = Math.PI; head.add(mouth);
  for (const sx of [-1, 1]) {
    const bowLoop = new THREE.Mesh(new THREE.SphereGeometry(0.10, 10, 8), MAT.crimson);
    bowLoop.scale.set(1.4, 0.6, 0.45); bowLoop.rotation.z = sx * 0.5;
    bowLoop.position.set(-0.24 + sx * 0.11, 0.66, 0.16); head.add(bowLoop);
  }

  function arm(side) { // side -1 left, +1 right
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.40, 0.88, 0); torso.add(shoulder);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 12), MAT.gilt);
    ball.castShadow = true; shoulder.add(ball);
    const puff = new THREE.Mesh(new THREE.SphereGeometry(0.19, 14, 12), MAT.dress);
    puff.position.y = -0.10; puff.castShadow = true; shoulder.add(puff);
    const upper = cyl(0.085, 0.075, 0.72, MAT.dress, 10); upper.position.y = -0.36; shoulder.add(upper);
    const elbow = new THREE.Group(); elbow.position.y = -0.72; shoulder.add(elbow);
    const eball = new THREE.Mesh(new THREE.SphereGeometry(0.10, 12, 10), MAT.gilt);
    elbow.add(eball);
    const fore = cyl(0.07, 0.06, 0.66, MAT.skin, 10); fore.position.y = -0.33; elbow.add(fore);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), MAT.skin);
    hand.position.y = -0.72; hand.castShadow = true; elbow.add(hand);
    return { shoulder, elbow, hand };
  }
  const aL = arm(-1), aR = arm(1);
  rig.armL = aL.shoulder; rig.foreL = aL.elbow; rig.handL = aL.hand;
  rig.armR = aR.shoulder; rig.foreR = aR.elbow; rig.handR = aR.hand;

  function leg(side) {
    const hip = new THREE.Group(); hip.position.set(side * 0.20, -0.95, 0); hips.add(hip);
    const thigh = cyl(0.10, 0.085, 0.78, MAT.cream, 10); thigh.position.y = -0.39; hip.add(thigh);
    const knee = new THREE.Group(); knee.position.y = -0.78; hip.add(knee);
    const shin = cyl(0.08, 0.065, 0.74, MAT.cream, 10); shin.position.y = -0.37; knee.add(shin);
    for (let i = 0; i < 3; i++) { // striped stocking rings
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.082 - i * 0.006, 0.020, 8, 16), MAT.crimson);
      ring.rotation.x = Math.PI / 2; ring.position.y = -0.18 - i * 0.20; knee.add(ring);
    }
    const shoe = box(0.16, 0.10, 0.34, MAT.crimson, 0, -0.78, 0.08); knee.add(shoe);
    const buckle = box(0.09, 0.05, 0.03, MAT.gilt, 0, -0.74, 0.26); knee.add(buckle);
    return { hip, knee };
  }
  const lL = leg(-1), lR = leg(1);
  rig.legL = lL.hip; rig.kneeL = lL.knee; rig.legR = lR.hip; rig.kneeR = lR.knee;
}

// Control bar + pegs + strings
const barGroup = new THREE.Group(); barGroup.position.set(0, 6.02, 0.4); scene.add(barGroup);
const pegMeshes = [];
{
  const barA = box(4.6, 0.12, 0.16, MAT.walnut); barGroup.add(barA);
  const barB = box(0.16, 0.12, 2.4, MAT.walnut); barGroup.add(barB);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 12), MAT.gilt);
  knob.position.y = 0.16; barGroup.add(knob);
  for (let i = 0; i < 9; i++) {
    const x = -2 + i * 0.5;
    const peg = cyl(0.055, 0.07, 0.42, MAT.gilt, 10);
    peg.position.set(x, -0.2, 0); peg.userData.peg = i; barGroup.add(peg);
    pegMeshes.push(peg);
    const c = document.createElement('canvas'); c.width = c.height = 96;
    const g = c.getContext('2d');
    g.fillStyle = '#f2e3c6'; g.beginPath(); g.arc(48, 48, 42, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#7a1f2b'; g.lineWidth = 6; g.stroke();
    g.fillStyle = '#4d1220'; g.font = 'bold 54px Georgia'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(String(i + 1), 48, 52);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    const label = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true }));
    label.scale.set(0.30, 0.30, 1); label.position.set(x, -0.60, 0.12); barGroup.add(label);
  }
}
const stringTargets = () => [
  rig.head, rig.torso, rig.handL, rig.foreL, rig.handR, rig.foreR, rig.kneeL, rig.kneeR, rig.hips,
];
const STRING_SEG = 18;
const stringLines = [];
const stringEnergy = Array(9).fill(0); // pluck vibration, decays
for (let i = 0; i < 9; i++) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position',
    new THREE.Float32BufferAttribute(new Float32Array((STRING_SEG + 1) * 3), 3));
  const line = new THREE.Line(geo, new THREE.LineBasicMaterial({
    color: 0xf2e3c6, transparent: true, opacity: 0.75 }));
  line.frustumCulled = false;
  scene.add(line); stringLines.push(line);
}
const _top = new THREE.Vector3(), _bot = new THREE.Vector3();
const STRING_REST = new THREE.Color(0xf2e3c6), STRING_HOT = new THREE.Color(0xffd98a);
function updateStrings(now) {
  const targets = stringTargets();
  for (let i = 0; i < 9; i++) {
    const pos = stringLines[i].geometry.attributes.position;
    pegMeshes[i].getWorldPosition(_top); _top.y -= 0.2;
    targets[i].getWorldPosition(_bot); _bot.y += 0.1;
    const e = stringEnergy[i];
    for (let s = 0; s <= STRING_SEG; s++) {
      const t = s / STRING_SEG;
      // Standing wave: pinned at both ends, belly in the middle.
      const wob = Math.sin(Math.PI * t) * Math.sin(now * 0.085 - t * 10 + i * 1.7) * e * 0.085;
      pos.setXYZ(s,
        _top.x + (_bot.x - _top.x) * t + wob,
        _top.y + (_bot.y - _top.y) * t,
        _top.z + (_bot.z - _top.z) * t + wob * 0.55);
    }
    pos.needsUpdate = true;
    const m = stringLines[i].material;
    m.color.copy(STRING_REST).lerp(STRING_HOT, Math.min(1, e));
    m.opacity = 0.75 + Math.min(1, e) * 0.25;
  }
}

// Pose angles per joint notch (0..3)
const POSE_ANGLES = {
  head: [-0.38, -0.13, 0.13, 0.38],       // tilt z
  torso: [0, 0.20, 0.40, 0.62],           // bow x
  armL: [0.12, 0.72, 1.32, 1.92],         // shoulder z (mirrored sign)
  foreL: [0, 0.55, 1.10, 1.65],           // elbow z
  armR: [0.12, 0.72, 1.32, 1.92],
  foreR: [0, 0.55, 1.10, 1.65],
  legL: [-0.48, -0.16, 0.16, 0.48],       // hip x
  legR: [-0.48, -0.16, 0.16, 0.48],
  twist: [-0.42, -0.14, 0.14, 0.42],      // hips y
};
let displayedPose = [1, 1, 2, 1, 2, 1, 1, 1, 2]; // menu pose, fractional
let idleDance = 1, slumpAmt = 0, slumpTarget = 0, headShake = 0;
function applyPoseToRig(pose, bowAmt = 0, sway = 0) {
  const a = (id, i) => {
    const table = POSE_ANGLES[id];
    const f = pose[i]; // extrapolate past the ends: overshoot reads
    if (f < 0) return table[0] + (table[1] - table[0]) * f;
    if (f > 3) return table[3] + (table[3] - table[2]) * (f - 3);
    const lo = Math.floor(f), hi = Math.min(3, lo + 1);
    return table[lo] + (table[hi] - table[lo]) * (f - lo);
  };
  const now = performance.now();
  const dance = idleDance; // 0 in play, 1 on the menu / long idle
  const breathe = Math.sin(now * 0.0021) * 0.012 * (1 - slumpAmt);
  rig.head.rotation.z = a('head', 0) + sway * 0.4
    + Math.sin(now * 0.0016) * 0.07 * dance + headShake * Math.sin(now * 0.045) * 0.16;
  rig.head.rotation.x = slumpAmt * 0.55 - bowAmt * 0.12;
  rig.torso.rotation.x = a('torso', 1) + bowAmt * 0.85 + slumpAmt * 0.34 + breathe;
  rig.armL.rotation.z = -a('armL', 2) + Math.sin(now * 0.0019) * 0.09 * dance + slumpAmt * 0.30;
  rig.foreL.rotation.z = -a('foreL', 3) + Math.sin(now * 0.0019 + 1.2) * 0.07 * dance;
  rig.armR.rotation.z = a('armR', 4) - Math.sin(now * 0.0019 + 0.6) * 0.09 * dance - slumpAmt * 0.30;
  rig.foreR.rotation.z = a('foreR', 5) - Math.sin(now * 0.0019 + 1.8) * 0.07 * dance;
  rig.legL.rotation.x = a('legL', 6);
  rig.legR.rotation.x = a('legR', 7);
  rig.kneeL.rotation.x = Math.max(0, -a('legL', 6)) * 0.7;
  rig.kneeR.rotation.x = Math.max(0, -a('legR', 7)) * 0.7;
  rig.hips.rotation.y = a('twist', 8) + Math.sin(now * 0.0013) * 0.05 * dance;
  puppet.position.y = Math.sin(now * 0.0016) * 0.05 * (1 - slumpAmt)
    + Math.abs(Math.sin(now * 0.0019)) * 0.07 * dance - slumpAmt * 0.20;
}

// ---------- game state / screens ----------
let screen = 'menu'; // menu | playing | paused | complete | gameover
let state = null;
let sceneIdx = 0;
let busyUntil = 0;
let bowAmt = 0, bowTarget = 0;
let trauma = 0;
let focusPeg = 0;
let waxMode = false;
let prevMatchedSet = null, lastActionAt = performance.now();
let flourish = 0, candleRatio = 1;
const pegDip = Array(9).fill(0), jointPop = Array(9).fill(0);
let barTilt = 0;
const tweens = [];

// Each joint swings on its own spring: the pulled joint leads, the
// lifted joint follows, the counter-string falls last — the three
// strings read as three events, all inside half a second.
function tweenPose(toPose, peg = -1, dur = 0.46) {
  tweens.length = 0;
  const delayFor = (j) => {
    if (peg < 0) return j * 0.02;
    const p = PEGS[peg];
    if (j === p.joint) return 0;
    if (j === p.up) return 0.055;
    if (j === p.down) return 0.11;
    return 0.03;
  };
  for (let j = 0; j < 9; j++) {
    if (displayedPose[j] === toPose[j]) continue;
    tweens.push({ joint: j, from: displayedPose[j], to: toPose[j], t: -delayFor(j), dur });
  }
  busyUntil = performance.now() + (dur + 0.11) * 1000 * 0.66;
}
function wiggle(el) {
  if (!el) return;
  el.classList.remove('wiggle'); void el.offsetWidth; el.classList.add('wiggle');
  setTimeout(() => el.classList.remove('wiggle'), 420);
}
function showScreen(name) {
  screen = name;
  for (const id of ['screen-menu', 'screen-how', 'screen-settings', 'screen-pause', 'screen-complete', 'screen-gameover']) {
    $(id).classList.toggle('open', id === 'screen-' + name);
  }
  const inGame = ['playing', 'paused', 'complete', 'gameover'].includes(name);
  $('hud').classList.toggle('hidden', !inGame);
  $('cuecard').classList.toggle('hidden', !inGame);
  $('pegbar').classList.toggle('hidden', name !== 'playing');
  $('controls-line').classList.toggle('hidden', name !== 'playing');
}
let toastTimer = null;
function toast(msg) {
  $('toast-text').textContent = msg;
  $('toast').classList.add('show');
  $('sr-status').textContent = msg;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $('toast').classList.remove('show'), 2600);
}
function intro(msg) {
  $('intro-text').textContent = msg;
  $('intro').classList.add('show');
  setTimeout(() => $('intro').classList.remove('show'), 1900);
}
function pop(text, xPct = 50, yPct = 38, size = 30) {
  const el = document.createElement('span');
  el.className = 'pop'; el.textContent = text;
  el.style.left = xPct + '%'; el.style.top = yPct + '%'; el.style.fontSize = size + 'px';
  $('pops').appendChild(el);
  setTimeout(() => el.remove(), 1150);
}
function flashScreen() {
  if (!settings.flash) return;
  const f = $('flash');
  f.style.transition = 'none'; f.style.opacity = '0.55';
  requestAnimationFrame(() => { f.style.transition = 'opacity 0.5s ease'; f.style.opacity = '0'; });
}

function pegLabel(i) {
  const p = PEGS[i];
  const short = (n) => n.replace(' ', '');
  return `↑${short(JOINTS[p.up].name)} ↓${short(JOINTS[p.down].name)}`;
}
function buildPegBar() {
  const row = $('peg-row'); row.innerHTML = '';
  PEGS.forEach((p, i) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'peg-btn'; b.id = 'peg-btn-' + i;
    b.setAttribute('aria-label', `Pull peg ${i + 1}, ${JOINTS[p.joint].name}, lifts ${JOINTS[p.up].name}, drops ${JOINTS[p.down].name}`);
    b.innerHTML = `<span class="peg-num">${i + 1}</span><span class="peg-name">${JOINTS[p.joint].name}</span><span class="peg-couple">${pegLabel(i)}</span><span class="peg-heavy">— heavy —</span><span class="peg-wear" id="peg-wear-${i}"></span>`;
    b.addEventListener('click', () => { ensureAudio(); pullPeg(i); });
    b.addEventListener('mouseenter', () => { if (audioCtx) tone(PEG_NOTES[i] * 2, 0.08, 'sine', 0.018); });
    row.appendChild(b);
  });
}
function buildCueCard() {
  const rows = $('cue-rows'); rows.innerHTML = '';
  JOINTS.forEach((j, i) => {
    const row = document.createElement('div');
    row.className = 'cue-row'; row.id = 'cue-row-' + i;
    let pips = '';
    for (let n = 0; n < 4; n++) pips += `<span class="pip" id="pip-${i}-${n}"></span>`;
    row.innerHTML = `<span class="cue-name">${j.name}</span><span class="pips">${pips}</span><span class="cue-stamp" id="stamp-${i}"></span>`;
    rows.appendChild(row);
  });
}
function refreshHUD() {
  if (!state) return;
  const sc = SCENES[sceneIdx];
  $('hud-scene').textContent = `Scene ${sc.id} — ${sc.name}`;
  const left = state.budget - state.moves;
  $('hud-moves-left').textContent = left;
  $('candle-wax').style.height = Math.max(0, left / state.budget * 100) + '%';
  $('hud-candle').classList.toggle('low', left <= 3 && left > 0);
  $('hud-candle').classList.toggle('out', left <= 0);
  $('hud-moves').textContent = `Move ${state.moves} / ${state.budget} · par ${sc.par + 1} with bow`;
  const matched = matchedCount(state.pose, state.target);
  musicLift = state.status === 'playing' ? matched : 0;
  $('hud-matched').textContent = `Pose ${matched}/9`;
  $('hud-score').textContent = `${scoreFor(state)} pts`;
  $('hud-bar').style.width = (state.moves / state.budget * 100) + '%';
  $('hud-par-marker').style.left = ((sc.par + 1) / state.budget * 100) + '%';
  $('hint').textContent = sc.hint;
  JOINTS.forEach((j, i) => {
    const isMatch = state.pose[i] === state.target[i];
    const row = $('cue-row-' + i);
    if (isMatch && prevMatchedSet && !prevMatchedSet.has(i)) {
      row.classList.remove('stamp-pop'); void row.offsetWidth;
      row.classList.add('stamp-pop');
    }
    row.classList.toggle('matched', isMatch);
    $('stamp-' + i).textContent = isMatch ? '✓' : '';
    for (let n = 0; n < 4; n++) {
      const pip = $(`pip-${i}-${n}`);
      pip.classList.toggle('cur', state.pose[i] === n);
      pip.classList.toggle('tgt', state.target[i] === n);
    }
  });
  prevMatchedSet = new Set(JOINTS.map((j, i) => i).filter((i) => state.pose[i] === state.target[i]));
  const bowable = isPoseMatch(state.pose, state.target) && state.status === 'playing'
    && (!state.cue || state.cue.flipped);
  $('btn-bow').classList.toggle('ready', bowable);
  PEGS.forEach((p, i) => $('peg-btn-' + i).classList.toggle('focused', i === focusPeg));
  refreshSystems();
}

// Cue-card chips become live gauges when their system binds, and
// stay sealed "?" chips (naming the binding scene on tap) before.
function refreshSystems() {
  if (!state) return;
  const wearChip = $('chip-wear'), tensionChip = $('chip-tension'), cueChip = $('chip-cue');
  if (state.wear) {
    const frayed = state.wear.pulls.filter((n) => n >= state.wear.limit).length;
    wearChip.className = 'chip chip-live' + (frayed ? ' chip-hot' : '');
    wearChip.textContent = `String wear · wax ×${state.wear.waxPots}`
      + (frayed ? ` · ${frayed} frayed` : ` · frays at ${state.wear.limit}`);
  } else {
    wearChip.className = 'chip chip-locked';
    wearChip.textContent = '? String wear';
  }
  if (state.tension) {
    const { strain, cap } = state.tension;
    tensionChip.className = 'chip chip-live' + (strain >= cap ? ' chip-hot' : '');
    tensionChip.textContent = `Sandbags · strain ${'●'.repeat(strain)}${'○'.repeat(cap - strain)} ${strain}/${cap}`;
  } else {
    tensionChip.className = 'chip chip-locked';
    tensionChip.textContent = '? Sandbags';
  }
  if (state.cue) {
    if (state.cue.flipped) {
      cueChip.className = 'chip chip-live chip-flipped';
      cueChip.textContent = 'Scene cue · second cue!';
      $('cue-title').firstChild.textContent = 'Second cue ';
      $('cue-title-sub').textContent = 'strike this pose';
    } else {
      cueChip.className = 'chip chip-live';
      cueChip.textContent = `Scene cue · flips in ${state.cue.atMove - state.moves}`;
      $('cue-title').firstChild.textContent = 'First cue ';
      $('cue-title-sub').textContent = `flips at move ${state.cue.atMove}`;
    }
  } else {
    cueChip.className = 'chip chip-locked';
    cueChip.textContent = '? Scene cue';
    $('cue-title').firstChild.textContent = 'Cue card ';
    $('cue-title-sub').textContent = 'strike this pose';
  }
  // Peg buttons: wear pips + frayed label, heavy badge, wax mode.
  PEGS.forEach((p, i) => {
    const btn = $('peg-btn-' + i);
    btn.classList.toggle('heavy-bound', !!state.tension && HEAVY.has(i));
    btn.classList.toggle('wear-bound', !!state.wear);
    const frayed = !!state.wear && state.wear.pulls[i] >= state.wear.limit;
    btn.classList.toggle('frayed', frayed);
    if (state.wear) {
      let pips = '';
      for (let n = 0; n < state.wear.limit; n++) {
        pips += `<span class="wear-pip${n < state.wear.pulls[i] ? ' used' : ''}"></span>`;
      }
      $('peg-wear-' + i).innerHTML = pips
        + (frayed ? '<span class="peg-frayed-text">frayed · wax</span>' : '');
    }
  });
  $('pegbar').classList.toggle('wax-mode', waxMode);
  const waxBtn = $('btn-wax');
  waxBtn.classList.toggle('hidden', !state.wear);
  waxBtn.classList.toggle('active', waxMode);
  if (state.wear) {
    waxBtn.textContent = waxMode
      ? 'Choose a frayed peg…'
      : `Wax a peg · ×${state.wear.waxPots}`;
  }
}

function startScene(idx) {
  sceneIdx = Math.max(0, Math.min(SCENES.length - 1, idx));
  state = createState(SCENES[sceneIdx]);
  tweenPose(Array(9).fill(0));
  bowAmt = 0; bowTarget = 0; focusPeg = 0; waxMode = false;
  $('cuecard').classList.remove('flip-anim');
  slumpTarget = 0; flourish = 0; prevMatchedSet = null;
  lastActionAt = performance.now();
  showScreen('playing');
  refreshHUD();
  intro(`Scene ${SCENES[sceneIdx].id} — ${SCENES[sceneIdx].name}`);
}
function endScene() {
  const sc = SCENES[sceneIdx];
  if (state.status === 'won') {
    bowTarget = 1; flourish = 1;
    sfxBow(); sfxApplause(); flashScreen();
    pop('APPLAUSE!', 50, 28, 42);
    setTimeout(() => pop('BRAVA!', 30, 36, 30), 260);
    setTimeout(() => pop('ENCORE!', 70, 36, 30), 520);
    spawnBurst(-1.6, 4.6, 1.2, 46, 0xe8c95a, 2.6, 2.6);
    spawnBurst(1.6, 4.6, 1.2, 46, 0xf2e3c6, 2.6, 2.6);
    spawnBurst(0, 5.4, 1.0, 40, 0x9c2b3c, 3.2, 2.2);
    const rank = rankFor(state), score = scoreFor(state);
    const prev = save.best[sc.id];
    if (!prev || score > prev.score) save.best[sc.id] = { score, rank };
    save.unlocked = Math.max(save.unlocked, Math.min(SCENES.length, sc.id + 1));
    persist();
    $('complete-rank').textContent = rank;
    $('complete-line').textContent =
      `${sc.name} struck in ${state.moves} moves (par ${sc.par + 1} with the bow). The little theatre roars.`;
    $('complete-score').textContent = `${score} pts`;
    $('btn-next').textContent = 'Next scene';
    $('btn-next').style.display = sceneIdx + 1 < SCENES.length ? '' : 'none';
    setTimeout(() => { if (state && state.status === 'won') showScreen('complete'); }, 1750);
  } else if (state.status === 'lost') {
    slumpTarget = 1;
    sfxLose();
    spawnBurst(0, 0.4, 1.4, 26, 0xb08968, 2.2, 0.9);
    if (settings.shake) trauma = Math.min(1, trauma + 0.35);
    $('gameover-line').textContent =
      `Out of moves on ${sc.name} with ${matchedCount(state.pose, state.target)}/9 joints struck. Restage and plan the whole pose.`;
    $('gameover-score').textContent = `${scoreFor(state)} pts`;
    setTimeout(() => { if (state && state.status === 'lost') showScreen('gameover'); }, 900);
  }
}
// The card flip moment: animation, toast, pop and chime.
function handleFlip(res, toastMsg) {
  if (!res.cueFlipped || !state || state.status !== 'playing') return;
  const card = $('cuecard');
  card.classList.remove('flip-anim'); void card.offsetWidth;
  card.classList.add('flip-anim');
  setTimeout(() => card.classList.remove('flip-anim'), 780);
  toast(toastMsg || 'The card flips — a second cue! Strike the new pose, then bow.');
  pop('SECOND CUE!', 50, 24, 36);
  sfxFlip(); flashScreen();
  prevMatchedSet = null; // stamps re-earn against the second cue
}
function pullPeg(i) {
  if (screen !== 'playing' || !state) return { ok: false, reason: 'not playing' };
  if (waxMode) return waxPeg(i);
  if (performance.now() < busyUntil) return { ok: false, reason: 'busy' };
  const before = matchedCount(state.pose, state.target);
  const res = applyPeg(state, i);
  if (!res.ok) {
    toast(res.reason); sfxDeny(); wiggle($('peg-btn-' + i)); wiggle($('cuecard'));
    if (/frayed/.test(res.reason)) wiggle($('chip-wear'));
    if (/sandbag/.test(res.reason)) wiggle($('chip-tension'));
    headShake = 1; return res;
  }
  focusPeg = i; lastActionAt = performance.now();
  sfxPeg(i);
  tweenPose(state.pose, i);
  const p = PEGS[i];
  stringEnergy[p.joint] = 1; stringEnergy[p.up] = Math.max(stringEnergy[p.up], 0.65);
  stringEnergy[p.down] = Math.max(stringEnergy[p.down], 0.5);
  pegDip[i] = 1; barTilt = (i - 4) * 0.016;
  jointPop[p.joint] = 1; jointPop[p.up] = 0.8; jointPop[p.down] = 0.6;
  const btn = $('peg-btn-' + i);
  btn.classList.remove('pulled'); void btn.offsetWidth; btn.classList.add('pulled');
  if (HEAVY.has(i)) spawnBurst((i - 4) * 0.5, 5.6, 0.9, 7, 0xd9c49a, 0.9, 0.5);
  const after = matchedCount(state.pose, state.target);
  if (after > before) {
    for (let k = before + 1; k <= after; k++) sfxChime(k, (k - before - 1) * 0.09);
    pop(`Pose ${after}/9`, 50 + (i - 4) * 4, 34, 26);
  } else if (after < before) sfxSlip();
  if (state.wear && state.wear.pulls[i] === state.wear.limit) {
    pop(`Peg ${i + 1} frayed!`, 50 + (i - 4) * 4, 44, 24); sfxCreak();
  }
  if (state.tension && HEAVY.has(i) && state.tension.strain >= state.tension.cap) {
    pop('Sandbag straining!', 50, 44, 24);
  }
  if (isPoseMatch(state.pose, state.target) && !res.cueFlipped) {
    if (!state.cue || state.cue.flipped) { pop('THE POSE — BOW!', 50, 26, 34); flashScreen(); }
    else pop(`First cue struck — the card flips at move ${state.cue.atMove}`, 50, 26, 26);
  }
  handleFlip(res);
  refreshHUD();
  if (state.status !== 'playing') endScene();
  return res;
}
function waxPeg(i) {
  if (screen !== 'playing' || !state) return { ok: false, reason: 'not playing' };
  if (performance.now() < busyUntil) return { ok: false, reason: 'busy' };
  const res = applyWax(state, i);
  if (!res.ok) {
    toast(res.reason); sfxDeny(); wiggle($('peg-btn-' + i)); wiggle($('chip-wear'));
    headShake = 1; refreshHUD(); return res;
  }
  waxMode = false;
  focusPeg = i; lastActionAt = performance.now();
  sfxWax();
  stringEnergy[i] = 0.7; pegDip[i] = 0.6;
  spawnBurst((i - 4) * 0.5, 5.6, 0.9, 10, 0xf2e3c6, 0.8, 0.6);
  pop(`Peg ${i + 1} waxed`, 50 + (i - 4) * 4, 40, 26);
  toast(`Peg ${i + 1} waxed sound — ${state.wear.waxPots} wax left.`);
  handleFlip(res);
  refreshHUD();
  if (state.status !== 'playing') endScene();
  return res;
}
function toggleWaxMode() {
  if (screen !== 'playing' || !state) return;
  if (!state.wear) {
    toast('No string wear binds this scene — the wax stays in its pot.');
    sfxDeny(); wiggle($('chip-wear')); return;
  }
  waxMode = !waxMode;
  if (waxMode) toast('Wax in hand — choose a frayed peg (W again to put it back).');
  refreshHUD();
}
function takeBow() {
  if (screen !== 'playing' || !state) return { ok: false, reason: 'not playing' };
  if (performance.now() < busyUntil) return { ok: false, reason: 'busy' };
  const res = applyBow(state);
  if (res.won) { refreshHUD(); endScene(); return res; }
  toast(res.reason); sfxDeny();
  wiggle($('cuecard')); wiggle($('btn-bow')); headShake = 1;
  if (/not flipped/.test(res.reason)) wiggle($('chip-cue'));
  if (settings.shake) trauma = Math.min(1, trauma + 0.18);
  handleFlip(res, res.cueFlipped
    ? `${res.reason} And now the card flips — second cue!` : undefined);
  refreshHUD();
  if (state.status !== 'playing') endScene();
  return res;
}

// ---------- menu ----------
function buildSceneCards() {
  const wrapEl = $('scene-cards'); wrapEl.innerHTML = '';
  let lastAct = null;
  SCENES.forEach((sc, i) => {
    if (sc.act !== lastAct) {
      lastAct = sc.act;
      const h = document.createElement('p');
      h.className = 'act-heading'; h.textContent = sc.act;
      wrapEl.appendChild(h);
    }
    const locked = sc.id > save.unlocked;
    const best = save.best[sc.id];
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'scene-card' + (locked ? ' locked' : ''); b.disabled = locked;
    b.setAttribute('aria-label', locked
      ? `Scene ${sc.id}, not yet billed`
      : `Scene ${sc.id}, ${sc.name}, par ${sc.par} pulls`);
    b.innerHTML = locked
      ? `<span class="card-name">Scene ${sc.id} — <span class="silhouette">not yet billed</span></span>
        <span class="card-meta"><span>strike scene ${sc.id - 1} to bill it</span></span>`
      : `<span class="card-name">Scene ${sc.id} — ${sc.name}</span>
        <span class="card-meta"><span>par ${sc.par} pulls · ${sc.budget} moves</span>
        <span>${best ? `best ${best.score} · rank ${best.rank}` : 'unstruck'}</span>${systemsLine(sc)}</span>`;
    b.addEventListener('click', () => { ensureAudio(); startScene(i); });
    wrapEl.appendChild(b);
  });
  const struck = Object.keys(save.best).length;
  const totalBest = Object.values(save.best).reduce((s, b) => s + b.score, 0);
  const ranks = Object.values(save.best).map((b) => b.rank).join(' ');
  $('menu-stats').textContent = struck
    ? `Tonight's takings — ${totalBest} pts across ${struck} struck scene${struck === 1 ? '' : 's'}${ranks ? ` · ranks ${ranks}` : ''}.`
    : 'Tonight\'s takings — the box office waits on your first bow.';
  $('menu-progress').textContent = struck
    ? `Playbill — ${struck} scene${struck === 1 ? '' : 's'} struck. The strings remember.`
    : 'Playbill — no scenes struck yet. The strings are yours.';
}
const SYSTEM_TAGS = { wear: 'string wear', tension: 'sandbags', cue: 'scene cue' };
function systemsLine(sc) {
  if (!sc.systems) return '';
  const tags = Object.keys(SYSTEM_TAGS).filter((id) => sc.systems[id])
    .map((id) => SYSTEM_TAGS[id]);
  return tags.length ? `<span class="card-systems">binds: ${tags.join(' · ')}</span>` : '';
}
function toMenu() {
  bowTarget = 0; slumpTarget = 0; musicLift = 0;
  tweenPose([1, 1, 2, 1, 2, 1, 1, 1, 2]);
  buildSceneCards(); showScreen('menu');
}

// ---------- wiring ----------
buildPegBar(); buildCueCard(); buildSceneCards();
$('btn-play').addEventListener('click', () => { ensureAudio(); startMusic(); startScene(Math.min(save.unlocked, SCENES.length) - 1); });
$('btn-how').addEventListener('click', () => showScreen('how'));
$('btn-how-back').addEventListener('click', toMenu);
$('btn-settings').addEventListener('click', () => showScreen('settings'));
$('btn-settings-back').addEventListener('click', toMenu);
$('btn-pause').addEventListener('click', () => { if (screen === 'playing') showScreen('paused'); });
$('btn-resume').addEventListener('click', () => showScreen('playing'));
$('btn-restart-pause').addEventListener('click', () => startScene(sceneIdx));
$('btn-quit-pause').addEventListener('click', toMenu);
$('btn-next').addEventListener('click', () => {
  if (sceneIdx + 1 < SCENES.length) startScene(sceneIdx + 1); else toMenu();
});
$('btn-replay').addEventListener('click', () => startScene(sceneIdx));
$('btn-menu-complete').addEventListener('click', toMenu);
$('btn-retry').addEventListener('click', () => startScene(sceneIdx));
$('btn-menu-gameover').addEventListener('click', toMenu);
$('btn-bow').addEventListener('click', () => { ensureAudio(); takeBow(); });
for (const def of SYSTEM_DEFS) {
  $('chip-' + def.id).addEventListener('click', () => {
    if (!state) return;
    if (def.id === 'wear' && state.wear) {
      toast(`String wear — pegs fray after ${state.wear.limit} pulls; wax pots left: ${state.wear.waxPots}. Wax with W, then the peg.`);
    } else if (def.id === 'tension' && state.tension) {
      toast(`Sandbags — strain ${state.tension.strain}/${state.tension.cap}. Heavy pegs (2, 7, 8, 9) strain the bag; light pegs settle it.`);
    } else if (def.id === 'cue' && state.cue) {
      toast(state.cue.flipped
        ? 'Scene cue — the card has flipped. Strike the second pose and bow.'
        : `Scene cue — the card flips at move ${state.cue.atMove} to a second pose. No bow lands before the flip.`);
    } else {
      toast(`${def.name} — sealed until scene ${def.bindsAt}. The playbill keeps its secrets until then.`);
    }
  });
}
$('btn-wax').addEventListener('click', () => { ensureAudio(); toggleWaxMode(); });
function setMuted(m) {
  settings.muted = m;
  if (masterGain) masterGain.gain.value = m ? 0 : settings.volume;
  $('btn-mute').textContent = m ? 'Sound: off' : 'Sound: on';
  $('btn-mute-hud').textContent = m ? '✕' : '♪';
}
$('btn-mute').addEventListener('click', () => { ensureAudio(); setMuted(!settings.muted); });
$('btn-mute-hud').addEventListener('click', () => { ensureAudio(); setMuted(!settings.muted); });
$('set-volume').addEventListener('input', (e) => {
  settings.volume = e.target.value / 100;
  if (masterGain && !settings.muted) masterGain.gain.value = settings.volume;
});
$('set-shake').addEventListener('change', (e) => { settings.shake = e.target.checked; });
$('set-flash').addEventListener('change', (e) => { settings.flash = e.target.checked; });
$('set-music').addEventListener('change', (e) => { settings.music = e.target.checked; if (settings.music) startMusic(); else stopMusic(); });
$('set-sfx').addEventListener('change', (e) => { settings.sfx = e.target.checked; });
$('set-text').addEventListener('change', (e) => { settings.text = e.target.checked; document.body.classList.toggle('large-text', settings.text); });
$('set-contrast').addEventListener('change', (e) => { settings.contrast = e.target.checked; document.body.classList.toggle('high-contrast', settings.contrast); });

// Raycast peg clicks in 3D
const raycaster = new THREE.Raycaster();
renderer.domElement.addEventListener('pointerdown', (e) => {
  ensureAudio();
  if (screen !== 'playing') return;
  const ndc = new THREE.Vector2((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  raycaster.setFromCamera(ndc, camera);
  const hit = raycaster.intersectObjects(pegMeshes, false)[0];
  if (hit) pullPeg(hit.object.userData.peg);
});

addEventListener('keydown', (e) => {
  ensureAudio();
  const k = e.key;
  if (screen === 'playing') {
    if (k >= '1' && k <= '9') pullPeg(Number(k) - 1);
    else if (k === ' ') { e.preventDefault(); takeBow(); }
    else if (k === 'ArrowLeft') { focusPeg = (focusPeg + 8) % 9; refreshHUD(); }
    else if (k === 'ArrowRight') { focusPeg = (focusPeg + 1) % 9; refreshHUD(); }
    else if (k === 'Enter') pullPeg(focusPeg);
    else if (k === 'w' || k === 'W') toggleWaxMode();
    else if (k === 'r' || k === 'R') startScene(sceneIdx);
    else if (k === 'p' || k === 'P' || k === 'Escape') showScreen('paused');
    else if (k === 'm' || k === 'M') setMuted(!settings.muted);
  } else if (screen === 'paused' && (k === 'p' || k === 'P' || k === 'Escape')) showScreen('playing');
  else if (screen === 'menu' && k === 'Enter') { startMusic(); startScene(0); }
});

function onResize() {
  camera.aspect = innerWidth / innerHeight;
  const portrait = camera.aspect < 0.85;
  camera.position.set(0, portrait ? 3.6 : 3.1, portrait ? 16.5 : 11.5);
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
}
addEventListener('resize', onResize);
onResize();
renderer.domElement.addEventListener('webglcontextlost', (e) => { e.preventDefault(); stopMusic(); });

// Deep link ?level=N
const levelParam = Number(params.get('level'));
if (levelParam >= 1 && levelParam <= SCENES.length) {
  save.unlocked = Math.max(save.unlocked, levelParam);
  startScene(levelParam - 1);
} else {
  showScreen('menu');
}

// ---------- loop ----------
let lastT = performance.now();
let lookX = 1.18;
function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, (now - lastT) / 1000); lastT = now;
  // Per-joint pose tweens, easeOutBack overshoot past the notch.
  for (let i = tweens.length - 1; i >= 0; i--) {
    const tw = tweens[i]; tw.t += dt;
    if (tw.t < 0) continue;
    const f = Math.min(1, tw.t / tw.dur);
    const s = 1.9, u = f - 1;
    const ease = 1 + (s + 1) * u * u * u + s * u * u;
    let d = tw.to - tw.from; // shortest wrap on the 4-notch wheel
    if (d > 2) d -= 4; if (d < -2) d += 4;
    displayedPose[tw.joint] = tw.from + d * ease;
    if (f >= 1) { displayedPose[tw.joint] = tw.to; tweens.splice(i, 1); }
  }
  bowAmt += (bowTarget - bowAmt) * Math.min(1, dt * 3.2);
  slumpAmt += (slumpTarget - slumpAmt) * Math.min(1, dt * 2.4);
  headShake = Math.max(0, headShake - dt * 2.6);
  flourish = Math.max(0, flourish - dt * 0.32);
  // Idle states: menu dance, a breathing wait in play, slump on loss.
  const idleFor = (now - lastActionAt) / 1000;
  const danceTarget = screen === 'menu' ? 1
    : (screen === 'playing' && idleFor > 5 ? Math.min(0.55, (idleFor - 5) / 6) : 0);
  idleDance += (danceTarget - idleDance) * Math.min(1, dt * 1.6);
  const sway = Math.sin(now * 0.0011) * 0.05;
  applyPoseToRig(displayedPose, bowAmt, sway);
  // Joint pops + peg dips + bar tilt settle back to rest.
  const popTargets = [rig.head, rig.torso, rig.armL, rig.foreL, rig.armR,
    rig.foreR, rig.legL, rig.legR, rig.hips];
  for (let j = 0; j < 9; j++) {
    jointPop[j] = Math.max(0, jointPop[j] - dt * 3.4);
    const sc = 1 + jointPop[j] * jointPop[j] * 0.10;
    popTargets[j].scale.set(sc, sc, sc);
    pegDip[j] = Math.max(0, pegDip[j] - dt * 3.8);
    pegMeshes[j].position.y = -0.2 - pegDip[j] * pegDip[j] * 0.20;
    stringEnergy[j] *= Math.exp(-dt * 3.1);
  }
  barTilt *= Math.exp(-dt * 3.2);
  barGroup.rotation.z = Math.sin(now * 0.0009) * 0.02 + barTilt;
  barGroup.position.y = 6.35 + Math.sin(now * 0.0013) * 0.04;
  updateStrings(now);
  updateParticles(dt);
  // Bow flourish: curtains sway, the audience bounces.
  for (const fold of curtainFolds) {
    const u = fold.userData;
    fold.rotation.z = u.baseZ + Math.sin(now * 0.005 + u.i * 0.9) * 0.055 * flourish;
    fold.position.x = u.baseX + u.sx * Math.sin(now * 0.004 + u.i) * 0.07 * flourish;
  }
  for (const head of audienceHeads) {
    const dy = Math.abs(Math.sin(now * 0.009 + head.userData.i * 1.3)) * 0.17 * flourish;
    head.position.y = head.userData.baseY + dy;
    if (head.userData.shoulders) head.userData.shoulders.position.y = head.userData.baseY - 0.42 + dy;
    if (head.userData.hat) head.userData.hat.position.y = head.userData.baseY
      + (head.userData.i % 3 === 0 ? 0.48 : 0.16) + dy;
    if (head.userData.brim) head.userData.brim.position.y = head.userData.baseY
      + (head.userData.i % 3 === 0 ? 0.28 : 0.17) + dy;
  }
  // Candle burn-down in the world: footlights dim as moves spend.
  const candleTarget = (screen === 'playing' || screen === 'paused') && state
    ? 0.42 + 0.58 * Math.max(0, state.budget - state.moves) / state.budget
    : (screen === 'gameover' ? 0.30 : 1);
  candleRatio += (candleTarget - candleRatio) * Math.min(1, dt * 2.2);
  footFlames.forEach((fl, i) => {
    const s = (1 + Math.sin(now * 0.012 + i * 1.7) * 0.22)
      * (0.55 + 0.45 * candleRatio) * (1 + flourish * 0.85);
    fl.scale.set(s, 1.7 * s, s);
  });
  const dust = stage.getObjectByName('dust');
  if (dust) dust.rotation.y = now * 0.000012;
  foot.intensity = (26 + Math.sin(now * 0.011) * 2.4) * candleRatio * (1 + flourish * 1.15);
  spot.intensity = 55 * (0.55 + 0.45 * candleRatio) * (1 + flourish * 0.5);
  const beamMesh = stage.getObjectByName('beam');
  if (beamMesh) beamMesh.material.opacity = 0.018 + 0.022 * candleRatio + flourish * 0.035;
  for (const glow of footGlows) {
    glow.material.opacity = 0.30 + 0.45 * candleRatio + flourish * 0.25;
  }
  // camera: gentle menu drift + trauma shake
  trauma = Math.max(0, trauma - dt * 1.6);
  const shakeAmp = settings.shake ? trauma * trauma * 0.22 : 0;
  const drift = screen === 'menu' ? Math.sin(now * 0.00022) * 0.9 : 0;
  camera.position.x = drift + (Math.random() - 0.5) * shakeAmp;
  // Slow push-in as the pose assembles; the bow lands close.
  const pushZ = camera.aspect < 0.85 ? 16.5
    : 11.5 - (screen === 'playing' || screen === 'complete' ? musicLift / 9 * 0.75 : 0)
      - bowAmt * 0.35;
  camera.position.z += (pushZ - camera.position.z) * Math.min(1, dt * 1.8);
  camera.position.y += ((camera.aspect < 0.85 ? 3.6 : 3.1) - camera.position.y) * 0.08
    + (Math.random() - 0.5) * shakeAmp;
  lookX += ((screen === 'menu' && camera.aspect >= 0.85 ? 1.18 : 0) - lookX)
    * Math.min(1, dt * 2.4);
  camera.lookAt(lookX, 3.0, 0);
  renderer.render(scene, camera);
}
requestAnimationFrame(animate);

// Test hooks (not player-facing)
window.__strings = {
  version: VERSION,
  info: () => ({
    version: VERSION, screen,
    levelId: state ? state.sceneId : null,
    moves: state ? state.moves : 0,
    budget: state ? state.budget : 0,
    par: state ? state.par : 0,
    pose: state ? state.pose.slice() : null,
    target: state ? state.target.slice() : null,
    matched: state ? matchedCount(state.pose, state.target) : 0,
    status: state ? state.status : null,
    score: state ? scoreFor(state) : 0,
    rank: state ? rankFor(state) : null,
    unlocked: save.unlocked,
    busy: performance.now() < busyUntil,
    waxMode,
    wear: state && state.wear ? {
      pulls: state.wear.pulls.slice(), limit: state.wear.limit,
      waxPots: state.wear.waxPots,
      frayed: state.wear.pulls.map((n, i) => (n >= state.wear.limit ? i : -1)).filter((i) => i >= 0),
    } : null,
    tension: state && state.tension ? { ...state.tension } : null,
    cue: state && state.cue ? { atMove: state.cue.atMove, flipped: state.cue.flipped } : null,
    musicLift, flourish, candleRatio,
    stringEnergy: Math.max(...stringEnergy),
  }),
  startLevel: (n) => startScene(n - 1),
  pullPeg: (i) => pullPeg(i),
  waxPeg: (i) => waxPeg(i),
  bow: () => takeBow(),
  toMenu: () => toMenu(),
};
