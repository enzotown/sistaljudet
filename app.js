/* Byt sista ljudet — byt ut det sista ljudet och hör ett nytt ord bli till.
   Kotten visar ett ord i bild och säger det: mus. Under bilden står ordet med det sista
   ljudet i en egen ruta, och i bricklådan ligger brickor med sista ljud: några bildar
   riktiga ord (mur, mun), några blir inget ord alls (muk, mup). Barnet drar en bricka till
   ordet, hör det nya ordet och hittar till slut alla ord i familjen.
   Tränar: fonemisk medvetenhet — sista ljudet i ett ord, steget efter första ljudet.
   Lgr22: språk och kommunikation, sambandet mellan ljud och bokstav.
   Ingen förlust, ingen tidspress, ingen text att läsa (bilden och rösten bär). Allt i canvas. */
'use strict';

/* Skolappar's snippet (kotten.js from skolappar.org): rounds for a teacher's class mode */
const report = (name, value) => window.skolappar?.event(name, value);

const cv = document.getElementById('c');
const ctx = cv.getContext('2d');

const COL = {
  ink: '#3f3a34', dim: '#7d766c', cream: '#fffaf3', paper: '#fffdf7',
  sky1: '#bfe3ef', sky2: '#e6f3e4', grass: '#a8cf8e', grassD: '#8bbb74', moss: '#c8e2b0',
  pine: '#5f8f5b', pineD: '#47713f', trunk: '#9a7038',
  wood: '#d8a866', woodD: '#a87b3f', woodL: '#f0d5aa',
  mint: '#7bcbb6', mintD: '#4fae94', coral: '#ef8064', coralD: '#c9553f',
  star: '#f7c948', starD: '#dfa616', sun: '#ffd75e', sunD: '#f0b62e',
  slot: 'rgba(120,110,95,.16)', slotEdge: 'rgba(95,85,70,.38)', glow: '#ffe9a3'
};

/* ---------------- ord ---------------- */
/* Varje familj har en gemensam ordstam och några sista ljud. Bara några brickor bildar
   riktiga ord; de andra (fake) blir nonsensord som appen vänligt vinkar av. */
const FAM = [
  {
    stam: 'mu', fake: ['k', 'p'],
    ord: [
      { ord: 'mus', slut: 's', bild: 'mus' },
      { ord: 'mur', slut: 'r', bild: 'mur' },
      { ord: 'mun', slut: 'n', bild: 'mun' }
    ]
  },
  {
    stam: 'bo', fake: ['f', 'p'],
    ord: [
      { ord: 'bok', slut: 'k', bild: 'bok' },
      { ord: 'bom', slut: 'm', bild: 'bom' },
      { ord: 'boj', slut: 'j', bild: 'boj' }
    ]
  },
  {
    stam: 'ka', fake: ['b', 'v'],
    ord: [
      { ord: 'kaj', slut: 'j', bild: 'kaj' },
      { ord: 'kam', slut: 'm', bild: 'kam' }
    ]
  }
];
const ALLA_ORD = [];
FAM.forEach(f => f.ord.forEach(o => ALLA_ORD.push(o)));

const ROST = {
  start: 'Byt sista ljudet!',
  fraga: 'Byt sista ljudet!',
  nej: 'Hm. Det blev inget ord. Prova en annan!',
  alla: 'Du hittade alla ord!',
  klar: 'Bra jobbat! Alla ord är hittade.'
};

/* ---------------- tillstånd ---------------- */
let W = 0, H = 0, DPR = 1, T0 = performance.now();
const L = {};
const G = {
  screen: 'intro', fam: 0, word: null, found: [], tray: [], misses: 0,
  t: 0, hits: [], conf: [], pop: -9, drag: null, until: 0, dans: 0, free: -9
};
window.__errs = [];

function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
function shuffle(a) {
  a = a.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
function familj() { return FAM[Math.min(G.fam, FAM.length - 1)]; }

/* ---------------- canvas och layout ---------------- */
function resize() {
  DPR = Math.min(window.devicePixelRatio || 1, 2.5);
  W = Math.max(300, window.innerWidth || 300);
  H = Math.max(300, window.innerHeight || 300);
  cv.width = Math.round(W * DPR);
  cv.height = Math.round(H * DPR);
  cv.style.width = W + 'px';
  cv.style.height = H + 'px';
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  layout();
}

function layout() {
  L.portrait = H >= W;
  L.top = H * (L.portrait ? 0.058 : 0.062);
  L.titleFs = clamp(Math.min(W * 0.038, H * 0.028), 13, 22);
  L.medY = H * (L.portrait ? 0.125 : 0.115);
  L.medR = clamp(Math.min(W, H) * 0.026, 10, 22);

  // ordkortet
  L.cardW = L.portrait ? Math.min(W * 0.76, H * 0.40, 470) : Math.min(W * 0.40, H * 0.50, 430);
  L.cardH = L.cardW * 1.02;
  L.cardX = W / 2;
  L.cardY = L.portrait ? H * 0.185 : Math.max(H * 0.155, L.medY + L.medR + 14);
  L.cardBot = L.cardY + L.cardH;

  // ordet under bilden: [stam][slutljud]
  L.tileW = L.cardW * 0.25;
  L.tileH = L.cardW * 0.20;
  L.wordY = L.cardY + L.cardH * 0.845;
  L.stamFs = clamp(L.cardW * 0.20, 24, 60);
  L.slutFs = clamp(L.tileH * 0.62, 18, 46);

  // bricklådan
  L.trayY = L.cardBot + (L.portrait ? H * 0.045 : H * 0.035);
  L.trayH = Math.max(90, H - L.trayY - H * 0.055);
  const n = Math.max(1, G.tray.length);
  L.gap = clamp(W * 0.018, 8, 18);
  L.brickW = Math.min((W * 0.88 - (n - 1) * L.gap) / n, L.trayH * 0.62, 132);
  L.brickH = L.brickW * 0.92;
  L.brickY = L.trayY + L.trayH * 0.52;
  L.brickX = (i) => {
    const total = n * L.brickW + (n - 1) * L.gap;
    return W / 2 - total / 2 + L.brickW / 2 + i * (L.brickW + L.gap);
  };
  L.brickFS = L.brickW * 0.46;
  L.trayX = W / 2 - (n * L.brickW + (n - 1) * L.gap) / 2 - Math.max(12, L.brickW * 0.16);
  L.trayW = (n * L.brickW + (n - 1) * L.gap) + Math.max(24, L.brickW * 0.32);

  // Kotten
  L.kW = clamp(Math.min(W * (L.portrait ? 0.15 : 0.16), H * 0.20), 64, 190);
}

/* ---------------- små hjälpare ---------------- */
function rr(x, y, w, h, r) {
  r = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function el(x, y, rx, ry, fill) {
  ctx.beginPath();
  ctx.ellipse(x, y, Math.max(0.4, rx), Math.max(0.4, ry), 0, 0, Math.PI * 2);
  ctx.fillStyle = fill; ctx.fill();
}
function tri(a, b, c, fill) {
  ctx.beginPath();
  ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(c[0], c[1]);
  ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
}
function setFont(fs) { ctx.font = 'bold ' + fs.toFixed(1) + 'px ui-rounded, "Trebuchet MS", system-ui, sans-serif'; }
function mw(str, fs) { setFont(fs); return ctx.measureText(str).width; }
function text(str, x, y, fs, col, align) {
  setFont(fs);
  ctx.textAlign = align || 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = col || COL.ink;
  ctx.fillText(str, x, y);
}
function fitFont(str, fs, maxW, min) {
  let f = fs;
  while (mw(str, f) > maxW && f > min) f -= 0.5;
  return f;
}
function starPath(x, y, r) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + i * Math.PI / 5;
    const rad = i % 2 ? r * 0.45 : r;
    const px = x + Math.cos(a) * rad, py = y + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

/* ---------------- ljud ---------------- */
let actx = null;
function audio() {
  if (!actx) { try { actx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { actx = null; } }
  if (actx && actx.state === 'suspended') actx.resume().catch(() => {});
  return actx;
}
function tone(freq, dur, type, vol, delay, slideTo) {
  const a = actx; if (!a) return;
  const t0 = a.currentTime + (delay || 0);
  const o = a.createOscillator(), g = a.createGain();
  o.type = type || 'sine';
  o.frequency.setValueAtTime(freq, t0);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol || 0.05, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g); g.connect(a.destination);
  o.start(t0); o.stop(t0 + dur + 0.03);
}
const SND = {
  tryck: () => tone(520, 0.06, 'sine', 0.026),
  lyft: () => tone(660, 0.07, 'triangle', 0.03),
  plats: () => { tone(784, 0.11, 'triangle', 0.045); tone(1046, 0.12, 'triangle', 0.035, 0.06); },
  fel: () => { tone(400, 0.12, 'sine', 0.03, 0, 300); tone(300, 0.13, 'sine', 0.022, 0.11, 230); },
  hint: () => { tone(880, 0.1, 'sine', 0.03); tone(1174, 0.12, 'sine', 0.03, 0.12); },
  win: () => { [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => tone(f, 0.3, 'triangle', 0.05, i * 0.1)); }
};

/* ---------------- röst ---------------- */

function speak(str, now) {
  /* rösten är en inspelad mp3-fil (Shipholm TTS) – saknas den är appen tyst */
  if (!str) return;
  if (window.__rost && window.__rost(str)) return;
}

/* ---------------- tecknade saker (ruta -50..50) ---------------- */
const RITA = {
  mus() {
    ctx.strokeStyle = '#b9aeb2'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(20, 18); ctx.quadraticCurveTo(40, 22, 30, -8); ctx.stroke();
    el(2, 14, 24, 15, '#b9b3b8');
    el(-16, 2, 13, 13, '#c7c1c6');
    el(-24, -8, 9, 9, '#c7c1c6');
    el(-27, -10, 5, 5, '#e0b3b8');
    el(8, 15, 16, 10, '#d3cdd2');
    el(-20, 0, 2.6, 3, COL.ink);
    el(-29, 6, 3, 2.6, '#e895a0');
  },
  mur() {
    // tegelmur med fyra skift
    rr(-42, -34, 84, 70, 4); ctx.fillStyle = '#d9c3aa'; ctx.fill();
    const rad = [
      [[-38, -30, 22], [-12, -30, 22], [14, -30, 24]],
      [[-30, -12, 22], [-4, -12, 22], [22, -12, 18]],
      [[-38, 6, 24], [-10, 6, 22], [16, 6, 22]],
      [[-26, 24, 20], [0, 24, 22], [26, 24, 14]]
    ];
    rad.forEach((row, i) => row.forEach(([x, y, w]) => {
      rr(x, y, w, 15, 2); ctx.fillStyle = i % 2 ? '#c47a5c' : '#b96c50'; ctx.fill();
      rr(x, y, w, 5, 2); ctx.fillStyle = 'rgba(255,255,255,.20)'; ctx.fill();
    }));
    rr(-42, -34, 84, 70, 4); ctx.lineWidth = 3; ctx.strokeStyle = '#a08a72'; ctx.stroke();
  },
  mun() {
    // en mun med tänder och tunga
    el(0, 0, 42, 34, '#f2c9bd');
    ctx.beginPath();
    ctx.moveTo(-34, -4);
    ctx.quadraticCurveTo(0, -22, 34, -4);
    ctx.quadraticCurveTo(0, 30, -34, -4);
    ctx.closePath(); ctx.fillStyle = '#8e3f4a'; ctx.fill();
    el(0, 14, 18, 8, '#e07a86');
    rr(-28, -6, 56, 9, 4); ctx.fillStyle = '#fffdf7'; ctx.fill();
    ctx.strokeStyle = '#e2c3b6'; ctx.lineWidth = 2;
    [-18, -6, 6, 18].forEach(x => {
      ctx.beginPath(); ctx.moveTo(x, -6); ctx.lineTo(x, 3); ctx.stroke();
    });
    rr(-34, 26, 68, 6, 3); ctx.fillStyle = 'rgba(180,120,110,.25)'; ctx.fill();
  },
  bok() {
    // uppslagen bok
    ctx.beginPath();
    ctx.moveTo(0, -22);
    ctx.quadraticCurveTo(-26, -34, -46, -24);
    ctx.lineTo(-46, 26);
    ctx.quadraticCurveTo(-26, 16, 0, 28);
    ctx.quadraticCurveTo(26, 16, 46, 26);
    ctx.lineTo(46, -24);
    ctx.quadraticCurveTo(26, -34, 0, -22);
    ctx.closePath(); ctx.fillStyle = '#fffaf3'; ctx.fill();
    ctx.strokeStyle = '#c9b79a'; ctx.lineWidth = 3; ctx.stroke();
    ctx.strokeStyle = '#b9a78a'; ctx.lineWidth = 2;
    for (let i = 0; i < 5; i++) {
      const y = -14 + i * 8;
      ctx.beginPath(); ctx.moveTo(-38, y); ctx.lineTo(-6, y + 3); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(6, y + 3); ctx.lineTo(38, y); ctx.stroke();
    }
    ctx.beginPath(); ctx.moveTo(0, -22); ctx.lineTo(0, 28); ctx.strokeStyle = '#a89272'; ctx.lineWidth = 3; ctx.stroke();
    rr(-46, -26, 8, 52, 3); ctx.fillStyle = COL.coralD; ctx.fill();
    rr(38, -26, 8, 52, 3); ctx.fillStyle = COL.coralD; ctx.fill();
  },
  bom() {
    // en vägbom med röda ränder
    el(0, 34, 46, 7, 'rgba(90,110,70,.18)');
    rr(-3, -36, 6, 70, 3); ctx.fillStyle = '#8a8175'; ctx.fill();
    ctx.save();
    ctx.translate(-2, -18); ctx.rotate(-0.06);
    rr(-44, -9, 88, 18, 5); ctx.fillStyle = '#fffaf3'; ctx.fill();
    ctx.save(); rr(-44, -9, 88, 18, 5); ctx.clip();
    for (let i = 0; i < 6; i++) {
      ctx.save(); ctx.translate(-40 + i * 16, 0); ctx.rotate(0.35);
      ctx.fillStyle = COL.coralD; ctx.fillRect(0, -14, 8, 30); ctx.restore();
    }
    ctx.restore();
    rr(-44, -9, 88, 18, 5); ctx.lineWidth = 2.5; ctx.strokeStyle = '#b2a08a'; ctx.stroke();
    ctx.restore();
    el(0, -36, 7, 7, '#e05a45');
    el(-2, -38, 2.6, 2.6, 'rgba(255,255,255,.45)');
  },
  boj() {
    // boj i vattnet
    rr(-48, 10, 96, 40, 4); ctx.fillStyle = '#8fd0e8'; ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-36, 24); ctx.quadraticCurveTo(-20, 20, -4, 24); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(8, 36); ctx.quadraticCurveTo(24, 32, 40, 36); ctx.stroke();
    el(0, 6, 26, 8, 'rgba(70,120,150,.25)');
    ctx.beginPath(); ctx.arc(0, -2, 24, Math.PI, 0); ctx.closePath(); ctx.fillStyle = COL.coral; ctx.fill();
    ctx.save(); ctx.beginPath(); ctx.arc(0, -2, 24, Math.PI, 0); ctx.closePath(); ctx.clip();
    rr(-4, -26, 8, 26, 0); ctx.fillStyle = '#fffaf3'; ctx.fill();
    ctx.restore();
    rr(-24, -3, 48, 9, 4); ctx.fillStyle = '#fffaf3'; ctx.fill();
    rr(-24, 6, 48, 9, 4); ctx.fillStyle = COL.coralD; ctx.fill();
    rr(-3, -32, 6, 12, 3); ctx.fillStyle = '#8a8175'; ctx.fill();
    el(0, -35, 4, 4, COL.star);
  },
  kaj() {
    // träbrygga med pålar och vatten
    rr(-48, 4, 96, 42, 4); ctx.fillStyle = '#8fd0e8'; ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.65)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-40, 22); ctx.quadraticCurveTo(-24, 18, -8, 22); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(10, 34); ctx.quadraticCurveTo(26, 30, 42, 34); ctx.stroke();
    [-30, 0, 30].forEach(x => {
      rr(x - 4, -12, 8, 40, 3); ctx.fillStyle = '#a87b3f'; ctx.fill();
    });
    rr(-46, -20, 92, 14, 3); ctx.fillStyle = COL.wood; ctx.fill();
    rr(-46, -20, 92, 4, 2); ctx.fillStyle = COL.woodL; ctx.fill();
    ctx.strokeStyle = 'rgba(140,100,55,.45)'; ctx.lineWidth = 2;
    [-28, -6, 16].forEach(x => { ctx.beginPath(); ctx.moveTo(x, -18); ctx.lineTo(x, -7); ctx.stroke(); });
  },
  kam() {
    // en kam med tänder
    rr(-44, -14, 88, 18, 6); ctx.fillStyle = COL.mintD; ctx.fill();
    rr(-44, -14, 88, 7, 5); ctx.fillStyle = 'rgba(255,255,255,.30)'; ctx.fill();
    for (let i = 0; i < 9; i++) {
      const x = -40 + i * 10;
      rr(x, 0, 6, 34, 2); ctx.fillStyle = COL.mintD; ctx.fill();
      el(x + 3, 34, 3, 2.6, COL.mintD);
    }
    rr(-44, -14, 88, 18, 6); ctx.lineWidth = 2.5; ctx.strokeStyle = '#3f8a7a'; ctx.stroke();
  }
};

function drawPic(bild, x, y, s) {
  const f = RITA[bild];
  if (!f) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s / 100, s / 100);
  try { f(); } catch (e) { window.__errs.push('bild ' + bild + ': ' + e.message); }
  ctx.restore();
}

/* ---------------- bakgrund ---------------- */
function drawBg() {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, COL.sky1);
  g.addColorStop(0.62, COL.sky2);
  g.addColorStop(1, COL.moss);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);

  // (till höger om Kottens hörn, 80 × 80 uppe till vänster)
  const sunR = Math.min(W, H) * 0.055;
  el(Math.max(W * 0.10, 84 + sunR), H * 0.09, sunR, sunR, 'rgba(255,231,150,.75)');

  ctx.fillStyle = '#c2e0ae';
  ctx.beginPath();
  ctx.moveTo(-20, H * 0.62);
  ctx.quadraticCurveTo(W * 0.22, H * 0.48, W * 0.5, H * 0.60);
  ctx.quadraticCurveTo(W * 0.78, H * 0.72, W + 20, H * 0.56);
  ctx.lineTo(W + 20, H); ctx.lineTo(-20, H); ctx.closePath(); ctx.fill();

  const py = H * 0.635;
  const tr = Math.min(W, H) * 0.055;
  [[W * 0.05, 0.9], [W * 0.14, 0.7], [W * 0.86, 0.85], [W * 0.95, 0.65]].forEach(([x, k], i) => {
    const r = tr * k;
    ctx.fillStyle = COL.trunk;
    ctx.fillRect(x - r * 0.10, py - r * 0.1, r * 0.2, r * 0.55);
    ctx.fillStyle = i % 2 ? COL.pine : COL.pineD;
    for (let j = 0; j < 3; j++) {
      tri([x - r * (1 - j * 0.22), py - r * (0.15 + j * 0.42)],
        [x + r * (1 - j * 0.22), py - r * (0.15 + j * 0.42)],
        [x, py - r * (1.25 - j * 0.05)], i % 2 ? COL.pine : COL.pineD);
    }
  });

  ctx.fillStyle = COL.grass;
  ctx.beginPath();
  ctx.moveTo(-10, H * 0.80);
  ctx.quadraticCurveTo(W * 0.5, H * 0.775, W + 10, H * 0.80);
  ctx.lineTo(W + 10, H + 10); ctx.lineTo(-10, H + 10); ctx.closePath(); ctx.fill();
  ctx.fillStyle = COL.grassD;
  ctx.fillRect(-10, H * 0.945, W + 20, H * 0.06);
  ctx.strokeStyle = 'rgba(70,120,55,.35)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
  for (let i = 0; i < 9; i++) {
    const x = W * (0.04 + i * 0.115), y = H * 0.88 + (i % 3) * 6;
    ctx.beginPath();
    ctx.moveTo(x, y); ctx.lineTo(x - 4, y - 10);
    ctx.moveTo(x, y); ctx.lineTo(x + 5, y - 8);
    ctx.stroke();
  }
}

/* ---------------- Kotten ---------------- */
function drawKotten(x, feet, size, wave) {
  if (!window.KOTTEN) return;
  ctx.save();
  el(x, feet - size * 0.02, size * 0.26, size * 0.055, 'rgba(60,80,50,.20)');
  KOTTEN.drawAtFeet(ctx, x, feet, size, { wave: !!wave });
  ctx.restore();
}
function drawKottenSpel() {
  if (L.portrait) {
    drawKotten(W - L.kW * 0.62, H * 0.028 + L.kW * 0.82, L.kW * 0.82, true);
  } else {
    drawKotten(W * 0.11, H * 0.90, L.kW, true);
  }
}

function drawSpeaker(x, y, r) {
  el(x, y, r, r, 'rgba(255,255,255,.86)');
  ctx.strokeStyle = COL.woodD; ctx.lineWidth = Math.max(2, r * 0.09);
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
  const s = r * 0.5;
  ctx.fillStyle = COL.mintD;
  rr(x - s * 0.75, y - s * 0.42, s * 0.55, s * 0.84, s * 0.14); ctx.fill();
  tri([x - s * 0.25, y], [x + s * 0.12, y - s * 0.62], [x + s * 0.12, y + s * 0.62], COL.mintD);
  ctx.strokeStyle = COL.mintD; ctx.lineWidth = Math.max(2, r * 0.08); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(x + s * 0.06, y, s * 0.78, -0.9, 0.9); ctx.stroke();
  ctx.beginPath(); ctx.arc(x + s * 0.06, y, s * 1.12, -0.95, 0.95); ctx.stroke();
}

function drawVidare(cx, cy, r, typ, tint) {
  const p = 1 + 0.035 * Math.sin(G.t * 6.2);
  el(cx, cy + r * 0.10, r * 1.02, r * 0.98, 'rgba(60,80,50,.16)');
  el(cx, cy, r * p, r * p, tint || COL.mint);
  el(cx, cy, r * p * 0.88, r * p * 0.88, 'rgba(255,255,255,.22)');
  if (typ === 'play') {
    tri([cx - r * 0.24, cy - r * 0.36], [cx - r * 0.24, cy + r * 0.36], [cx + r * 0.40, cy], '#fffaf3');
  } else {
    // "igen": en cirkelpil med tydligt pilhuvud (annars läses den som ett C)
    const r0 = r * 0.44;
    const a0 = 0.95, a1 = Math.PI * 2 - 0.10;
    ctx.strokeStyle = '#fffaf3'; ctx.lineWidth = r * 0.15; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(cx, cy, r0, a0, a1); ctx.stroke();
    const ex = cx + Math.cos(a1) * r0, ey = cy + Math.sin(a1) * r0;
    const tx = -Math.sin(a1), ty = Math.cos(a1);
    const nx = Math.cos(a1), ny = Math.sin(a1);
    const hs = r * 0.30;
    tri([ex + tx * hs * 1.05, ey + ty * hs * 1.05],
      [ex - nx * hs * 0.85, ey - ny * hs * 0.85],
      [ex + nx * hs * 0.85, ey + ny * hs * 0.85], '#fffaf3');
  }
  return { id: typ === 'play' ? 'start' : 'igen', x: cx, y: cy, r: r * p + 10 };
}

/* ---------------- ordkort och brickor ---------------- */
function drawCard() {
  const cw = L.cardW, ch = L.cardH, x = L.cardX, y = L.cardY;
  const hot = !!G.drag;
  const pulse = hot ? 0.5 + 0.5 * Math.sin(G.t * 8) : 0;
  ctx.save();
  ctx.shadowColor = 'rgba(60,50,40,.18)';
  ctx.shadowBlur = hot ? 26 : 14;
  ctx.shadowOffsetY = hot ? 12 : 6;
  rr(x - cw / 2, y, cw, ch, cw * 0.08);
  ctx.fillStyle = COL.paper; ctx.fill();
  ctx.restore();
  rr(x - cw / 2, y, cw, ch, cw * 0.08);
  ctx.lineWidth = hot ? 4 + pulse * 3 : 3;
  ctx.strokeStyle = hot ? 'rgba(79,174,148,' + (0.55 + 0.35 * pulse) + ')' : 'rgba(150,113,70,.35)';
  ctx.stroke();

  const w = G.word;
  if (!w) return;
  const pop = G.pop > -8 ? Math.max(0, 1 - G.pop * 3) : 0;
  drawPic(w.bild, x, y + ch * 0.46, cw * 0.52 * (1 + pop * 0.08));

  // ordet: [stam] + [sista ljudet]
  const stam = w.ord.slice(0, w.ord.length - w.slut.length);
  const gap = Math.max(8, cw * 0.02);
  const fs = fitFont(stam, L.stamFs, cw * 0.56 - L.tileW, 16);
  const stamW = mw(stam, fs);
  const total = stamW + gap + L.tileW;
  const bx = x - total / 2;
  const by = L.wordY;

  // stammen
  text(stam, bx, by + 1, fs, COL.ink, 'left');

  // rutan med sista ljudet
  const tx = bx + stamW + gap;
  ctx.save();
  ctx.shadowColor = 'rgba(60,50,40,.16)';
  ctx.shadowBlur = 8; ctx.shadowOffsetY = 3;
  rr(tx, by - L.tileH / 2, L.tileW, L.tileH, L.tileH * 0.24);
  ctx.fillStyle = '#fff3de'; ctx.fill();
  ctx.restore();
  rr(tx, by - L.tileH / 2, L.tileW, L.tileH, L.tileH * 0.24);
  ctx.lineWidth = hot ? 4 : 3;
  ctx.strokeStyle = hot ? COL.mintD : COL.woodD;
  ctx.stroke();
  text(w.slut, tx + L.tileW / 2, by + 1, fitFont(w.slut, L.slutFs, L.tileW - 16, 12), COL.ink, 'center');

  // högtalare nere till höger
  const sr = clamp(cw * 0.075, 15, 28);
  drawSpeaker(x + cw / 2 - sr * 1.5, y + ch - sr * 1.5, sr);

  // hela kortet är en träffyta: tryck för att höra ordet igen
  G.hits.push({ id: 'kort', x: x, y: y + ch / 2, w: cw, h: ch });
}

function drawBrick(b, x, y, lift) {
  const w = L.brickW, h = L.brickH;
  let dx = 0;
  if (b.shake && G.t - b.shake < 0.45) dx = Math.sin((G.t - b.shake) * 46) * 7 * (1 - (G.t - b.shake) / 0.45);
  const y2 = y + (lift ? -8 : 0);
  ctx.save();
  ctx.shadowColor = 'rgba(60,50,40,.22)';
  ctx.shadowBlur = lift ? 24 : 10;
  ctx.shadowOffsetY = lift ? 14 : 5;
  rr(x - w / 2 + dx, y2 - h / 2, w, h, h * 0.24);
  ctx.fillStyle = '#fff8ea'; ctx.fill();
  ctx.restore();

  const glow = G.misses >= 2 && b.real && !G.drag;
  rr(x - w / 2 + dx, y2 - h / 2, w, h, h * 0.24);
  ctx.lineWidth = glow ? 4 + 2 * Math.sin(G.t * 6) : 3;
  ctx.strokeStyle = glow ? COL.star : COL.woodD;
  ctx.stroke();

  rr(x - w / 2 + dx + 5, y2 - h / 2 + 5, w - 10, h * 0.18, h * 0.09);
  ctx.fillStyle = 'rgba(216,168,102,.28)'; ctx.fill();

  text(b.slut, x + dx, y2 + 2, fitFont(b.slut, L.brickFS, w - 20, 12), COL.ink, 'center');
}

function drawMedaljer() {
  const f = familj();
  const n = f.ord.length;
  const gap = L.medR * 2.55;
  const x0 = W / 2 - (n - 1) * gap / 2;
  f.ord.forEach((o, i) => {
    const x = x0 + i * gap, y = L.medY;
    const funnen = G.found.some(wd => wd.ord === o.ord);
    el(x, y, L.medR, L.medR, funnen ? '#fffaf3' : 'rgba(255,255,255,.45)');
    ctx.beginPath(); ctx.arc(x, y, L.medR, 0, Math.PI * 2);
    ctx.lineWidth = funnen ? 2.5 : 2;
    ctx.strokeStyle = funnen ? COL.woodD : 'rgba(120,110,95,.35)';
    if (!funnen) ctx.setLineDash([4, 4]);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.save();
    ctx.beginPath(); ctx.arc(x, y, L.medR - 1, 0, Math.PI * 2); ctx.clip();
    drawPic(o.bild, x, y, L.medR * 1.55);
    ctx.restore();
  });
}

/* ---------------- skärmar ---------------- */
function drawIntro() {
  drawBg();
  const titleFs = clamp(Math.min(W * 0.070, H * 0.072), 22, 44);
  text('Byt sista ljudet', W / 2, H * (L.portrait ? 0.095 : 0.10), titleFs, COL.ink, 'center');
  text('Sista ljudet blir ett nytt ord', W / 2, H * (L.portrait ? 0.095 : 0.10) + titleFs * 0.92,
    clamp(titleFs * 0.36, 12, 18), COL.dim, 'center');

  const cw = L.portrait ? Math.min(W * 0.50, H * 0.22) : Math.min(W * 0.24, H * 0.34);
  const ch = cw * 1.02;
  const cyy = L.portrait ? H * 0.36 : H * 0.42;
  rr(W / 2 - cw / 2, cyy - ch / 2, cw, ch, cw * 0.08);
  ctx.fillStyle = COL.paper; ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(150,113,70,.35)'; ctx.stroke();
  drawPic('bok', W / 2, cyy - ch * 0.06, cw * 0.50);

  const tw = cw * 0.26, th = cw * 0.21;
  const fs = Math.min(cw * 0.20, 52);
  const total = mw('bo', fs) + cw * 0.02 + tw;
  const bx = W / 2 - total / 2;
  text('bo', bx, cyy + ch * 0.34 + 1, fs, COL.ink, 'left');
  const tx = bx + mw('bo', fs) + cw * 0.02;
  rr(tx, cyy + ch * 0.34 - th / 2, tw, th, th * 0.24);
  ctx.fillStyle = '#fff3de'; ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = COL.woodD; ctx.stroke();
  text('k', tx + tw / 2, cyy + ch * 0.34 + 1, th * 0.62, COL.ink, 'center');

  const r = clamp(Math.min(W, H) * (L.portrait ? 0.075 : 0.085), 34, 62);
  const by = L.portrait ? H * 0.76 : H * 0.80;
  G.hits.push(drawVidare(W / 2, by, r, 'play', COL.mint));
  text('Tryck för att börja', W / 2, by + r + clamp(H * 0.028, 12, 22), clamp(Math.min(W, H) * 0.026, 11, 17), COL.dim, 'center');

  if (L.portrait) drawKotten(W * 0.16, H * 0.985, L.kW * 1.1, true);
  else drawKotten(W * 0.13, H * 0.90, L.kW * 1.15, true);
}

function drawSpel() {
  drawBg();
  text('Byt sista ljudet', Math.max(W * 0.045, 84), L.top, L.titleFs, COL.dim, 'left');
  drawKottenSpel();
  drawMedaljer();
  drawCard();

  // bricklådan
  rr(L.trayX, L.trayY, L.trayW, L.trayH, Math.min(L.trayH * 0.18, 26));
  ctx.fillStyle = 'rgba(216,168,102,.26)'; ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(168,123,63,.40)'; ctx.stroke();

  G.tray.forEach((b, i) => {
    if (G.drag && G.drag.i === i) return;
    const x = L.brickX(i), y = L.brickY;
    drawBrick(b, x, y, false);
    G.hits.push({ id: 'brick:' + i, x: x, y: y, w: L.brickW * 1.08, h: L.brickH * 1.14 });
  });
  if (G.drag) drawBrick(G.drag.b, G.drag.b.x, G.drag.b.y, true);
}

function drawFest() {
  drawBg();
  const cols = L.portrait ? 3 : 4;
  const rows = Math.ceil(ALLA_ORD.length / cols);
  const availW = W * (L.portrait ? 0.88 : 0.80);
  const availH = H * 0.60;
  const cw = Math.min(availW / cols - 12, availH / rows - 12, 190);
  const chh = cw * 1.02;
  const gapX = 12, gapY = 12;
  const totalW = cols * cw + (cols - 1) * gapX;
  const totalH = rows * chh + (rows - 1) * gapY;
  const x0 = W / 2 - totalW / 2 + cw / 2;
  const y0 = Math.max(H * 0.10, H * 0.46 - totalH / 2 + chh / 2);

  ALLA_ORD.forEach((o, i) => {
    const c = i % cols, r2 = Math.floor(i / cols);
    const x = x0 + c * (cw + gapX), y = y0 + r2 * (chh + gapY);
    const bob = Math.sin(G.t * 2.2 + i) * 2;
    rr(x - cw / 2, y - chh / 2 + bob, cw, chh, cw * 0.10);
    ctx.fillStyle = COL.paper; ctx.fill();
    ctx.lineWidth = 2.5; ctx.strokeStyle = G.free === i ? COL.mintD : 'rgba(150,113,70,.35)'; ctx.stroke();
    drawPic(o.bild, x, y - chh * 0.10 + bob, cw * 0.52);
    text(o.ord, x, y + chh * 0.33 + bob, fitFont(o.ord, cw * 0.19, cw - 16, 10), COL.ink, 'center');
    G.hits.push({ id: 'fest:' + i, x: x, y: y, w: cw, h: chh });
  });

  const r = clamp(Math.min(W, H) * (L.portrait ? 0.068 : 0.080), 28, 54);
  const by = H - r - 26;
  G.hits.push(drawVidare(W * (L.portrait ? 0.5 : 0.86), by, r, 'igen', COL.coral));
  if (!L.portrait) drawKotten(W * 0.06, H * 0.985, L.kW * 0.9, true);
}

/* ---------------- spel ---------------- */
function start() {
  G.screen = 'spel';
  G.fam = 0;
  G.conf = []; G.dans = 0; G.free = -9;
  nyFamilj();
}

function nyFamilj() {
  const f = familj();
  G.word = f.ord[Math.floor(Math.random() * f.ord.length)];
  G.found = [G.word];
  G.misses = 0; G.drag = null; G.pop = -9; G.until = 0;
  const rest = f.ord.filter(o => o !== G.word).map(o => ({ slut: o.slut, real: true, ord: o.ord }));
  const fake = f.fake.map(s => ({ slut: s, real: false, ord: f.stam + s }));
  G.tray = shuffle(rest.concat(fake));
  layout();
  report('round_start');
  setTimeout(() => { if (G.screen === 'spel') speak(G.word.ord, true); }, 350);
  setTimeout(() => { if (G.screen === 'spel') speak(ROST.fraga, true); }, 1250);
}

function konfetti(x, y, n) {
  for (let i = 0; i < n; i++) {
    G.conf.push({
      x: x + (Math.random() - 0.5) * W * 0.4, y: y + (Math.random() - 0.5) * H * 0.2,
      vy: -70 - Math.random() * 130, vx: (Math.random() - 0.5) * 110,
      a: Math.random() * 6, va: (Math.random() - 0.5) * 8, s: 7 + Math.random() * 9,
      col: [COL.star, COL.mint, COL.coral, '#a97fb5'][Math.floor(Math.random() * 4)], liv: 1.8
    });
  }
}

function apply(b) {
  if (G.until || G.screen !== 'spel') return;
  if (!b.real) {
    b.shake = G.t;
    SND.fel();
    G.misses++;
    report('hint');
    speak(ROST.nej, true);
    return;
  }
  const f = familj();
  const ny = f.ord.find(o => o.slut === b.slut);
  if (!ny) return;
  G.word = ny;
  if (!G.found.some(w => w.ord === ny.ord)) G.found.push(ny);
  const i = G.tray.indexOf(b);
  if (i >= 0) G.tray.splice(i, 1);
  G.pop = 0;
  SND.plats();
  konfetti(L.cardX, L.cardY + L.cardH * 0.45, 10);
  speak('Rätt! ' + ny.ord, true);

  if (G.tray.filter(t => t.real).length === 0) {
    G.until = G.t + 2.9;
    /* the share of the family's bricks that made a word at the first try */
    const hittade = f.ord.length - 1;
    report('round_done', Math.round(100 * hittade / (hittade + G.misses)));
    SND.win();
    setTimeout(() => { if (G.screen === 'spel') speak(ROST.alla, true); }, 1300);
    for (let k = 0; k < 22; k++) konfetti(W / 2, H * 0.45, 1);
  }
  layout();
}

function nastaFamilj() {
  if (G.fam < FAM.length - 1) {
    G.fam++;
    G.screen = 'spel';
    nyFamilj();
  } else {
    G.screen = 'fest';
    G.dans = G.t;
    SND.win();
    speak(ROST.klar, true);
    for (let i = 0; i < 30; i++) {
      G.conf.push({
        x: Math.random() * W, y: -20 - Math.random() * H * 0.4,
        vy: 60 + Math.random() * 90, vx: (Math.random() - 0.5) * 40,
        a: Math.random() * 6, va: (Math.random() - 0.5) * 6, s: 7 + Math.random() * 10,
        col: [COL.star, COL.mint, COL.coral, '#a97fb5'][Math.floor(Math.random() * 4)], liv: 7
      });
    }
  }
}

function update(dt) {
  G.t = (performance.now() - T0) / 1000;
  if (G.pop > -8) G.pop += dt;
  if (G.screen === 'spel' && G.until && G.t > G.until) { G.until = 0; nastaFamilj(); }
  for (const c of G.conf) {
    c.x += c.vx * dt; c.y += c.vy * dt; c.vy += 260 * dt; c.a += c.va * dt; c.liv -= dt;
  }
  G.conf = G.conf.filter(c => c.liv > 0 && c.y < H + 40);
}

/* ---------------- pek ---------------- */
function hitAt(x, y) {
  for (let i = G.hits.length - 1; i >= 0; i--) {
    const h = G.hits[i];
    if (h.r != null) {
      if ((x - h.x) ** 2 + (y - h.y) ** 2 <= h.r * h.r) return h;
    } else if (Math.abs(x - h.x) <= h.w / 2 && Math.abs(y - h.y) <= h.h / 2) return h;
  }
  return null;
}
function overCard(x, y) {
  return Math.abs(x - L.cardX) <= L.cardW / 2 + 24 &&
    y >= L.cardY - 24 && y <= L.cardY + L.cardH + 24;
}

function onDown(x, y) {
  audio();
  const h = hitAt(x, y);
  if (!h) return;
  const id = String(h.id);
  if (id === 'start' || id === 'igen') { SND.tryck(); start(); return; }
  if (id.indexOf('fest:') === 0) {
    const o = ALLA_ORD[+id.split(':')[1]];
    if (o) { SND.tryck(); G.free = +id.split(':')[1]; speak(o.ord, true); }
    return;
  }
  if (id.indexOf('brick:') === 0) {
    const i = +id.split(':')[1];
    const b = G.tray[i];
    if (!b || G.until) return;
    b.x = L.brickX(i); b.y = L.brickY;
    G.drag = { i: i, b: b, dx: x - b.x, dy: y - b.y, sx: x, sy: y, moved: false };
    SND.lyft();
    return;
  }
  if (id === 'kort') {
    SND.tryck();
    if (G.word) speak(G.word.ord, true);
  }
}

function onMove(x, y) {
  const d = G.drag;
  if (!d) return;
  d.b.x = x - d.dx;
  d.b.y = y - d.dy;
  if (Math.abs(x - d.sx) + Math.abs(y - d.sy) > 8) d.moved = true;
}

function onUp(x, y) {
  const d = G.drag;
  if (!d) return;
  G.drag = null;
  const b = d.b;
  if (d.moved && !overCard(x, y)) {
    layout(); // brickan tillbaka till sin plats, inget straff
    return;
  }
  apply(b);
  layout();
}

cv.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  try { cv.setPointerCapture(e.pointerId); } catch (err) {}
  const r = cv.getBoundingClientRect();
  onDown(e.clientX - r.left, e.clientY - r.top);
});
cv.addEventListener('pointermove', (e) => {
  if (!G.drag) return;
  e.preventDefault();
  const r = cv.getBoundingClientRect();
  onMove(e.clientX - r.left, e.clientY - r.top);
});
cv.addEventListener('pointerup', (e) => {
  const r = cv.getBoundingClientRect();
  onUp(e.clientX - r.left, e.clientY - r.top);
});
cv.addEventListener('pointercancel', (e) => {
  const r = cv.getBoundingClientRect();
  onUp(e.clientX - r.left, e.clientY - r.top);
});
cv.addEventListener('contextmenu', (e) => e.preventDefault());

/* ---------------- loop ---------------- */
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  try {
    update(dt);
    if (W !== window.innerWidth || H !== window.innerHeight) resize();
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.clearRect(0, 0, W, H);
    G.hits = [];
    if (G.screen === 'intro') drawIntro();
    else if (G.screen === 'spel') drawSpel();
    else drawFest();
    for (const c of G.conf) {
      ctx.save();
      ctx.translate(c.x, c.y); ctx.rotate(c.a);
      ctx.fillStyle = c.col;
      ctx.globalAlpha = Math.min(1, c.liv);
      ctx.fillRect(-c.s / 2, -c.s / 2, c.s, c.s * 0.6);
      ctx.restore();
    }
  } catch (e) {
    window.__errs.push(e.message);
  }
  requestAnimationFrame(frame);
}

/* ---------------- start ---------------- */
resize();
window.addEventListener('resize', resize);
window.addEventListener('orientationchange', () => setTimeout(resize, 120));
T0 = performance.now();

if ('serviceWorker' in navigator && location.protocol === 'https:') {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
requestAnimationFrame(frame);

/* ---------------- testkrok ---------------- */
window.__sl = {
  state() {
    return {
      screen: G.screen, fam: G.fam, word: G.word ? G.word.ord : null,
      slut: G.word ? G.word.slut : null,
      found: G.found.map(w => w.ord),
      tray: G.tray.map(t => ({ slut: t.slut, real: t.real, ord: t.ord })),
      misses: G.misses, until: G.until, hits: G.hits.length,
      errs: window.__errs.slice(), size: [W, H]
    };
  },
  start() { start(); return this.state(); },
  apply(slut) {
    const b = G.tray.find(t => t.slut === slut);
    if (b) apply(b);
    return this.state();
  },
  brick(slut) {
    const i = G.tray.findIndex(t => t.slut === slut);
    return i < 0 ? null : { x: L.brickX(i), y: L.brickY, g: G.tray[i] };
  },
  card() { return { x: L.cardX, y: L.cardY + L.cardH / 2, w: L.cardW, h: L.cardH }; },
  tap(x, y) { onDown(x, y); onUp(x, y); return this.state(); },
  dragTo(slut) {
    const i = G.tray.findIndex(t => t.slut === slut);
    if (i < 0) return null;
    const p = { x: L.brickX(i), y: L.brickY }, c = this.card();
    onDown(p.x, p.y);
    onMove(c.x, c.y);
    onUp(c.x, c.y);
    return this.state();
  },
  skip() { G.until = G.t - 1; },
  right() { return G.tray.filter(t => t.real).map(t => t.slut); },
  layout() { return JSON.parse(JSON.stringify(L)); },
  drawAll() { ALLA_ORD.forEach(o => drawPic(o.bild, 100, 100, 80)); return window.__errs.slice(); },
  allWords() { return ALLA_ORD.map(o => o.ord); }
};