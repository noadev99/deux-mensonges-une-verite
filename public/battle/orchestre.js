// 🎺 L'orchestre de l'émission : aucun fichier, tout est joué par l'ordinateur de la télé.
// Chaque morceau est calculé d'avance, à part de l'image (ce fichier tourne dans un « worker ») : pendant l'émission, il n'y a plus qu'un son à lire.
//   · jouerAir(partition) : les airs du blind test, dans sept styles ;
//   · LITS : les musiques de fond de l'émission (compositions originales), en boucle sans raccord ;
//   · COUPS : les sons courts (bonne réponse, suspense, montée des pupitres…).
import './partition.js';
const SR = 44100, TAU = Math.PI * 2, hz = (n) => 440 * 2 ** ((n - 69) / 12), ONDES = { sine: 0, triangle: 1, sawtooth: 2, square: 3, quart: 4 };

// ═══ Le synthétiseur ═══ écrit directement les échantillons dans deux pistes (gauche, droite) : cent fois plus rapide que de passer par le navigateur
let X = new Float32Array(SR * 8), F = new Float32Array(SR * 8); const place = (n) => { if (X.length < n) { X = new Float32Array(n); F = new Float32Array(n); } };
const SIN = new Float32Array(4097); for (let i = 0; i < 4097; i++) SIN[i] = Math.sin((i / 4096) * TAU);
const coin = (p, d) => { if (p < d) { p /= d; return p + p - p * p - 1; } if (p > 1 - d) { p = (p - 1) / d; return p * p + p + p + 1; } return 0; };      // arrondit les angles de l'onde : pas de sifflement parasite
function pupitre(L, R) {
  const N = L.length, poser = (i0, n, pan) => { const a = ((pan + 1) * Math.PI) / 4, gl = pan ? Math.cos(a) * 1.414 : 1, gr = pan ? Math.sin(a) * 1.414 : 1; for (let i = 0, j = i0; i < n && j < N; i++, j++) { L[j] += X[i] * gl; R[j] += X[i] * gr; } };
  // une note : ondes [type, rapport, désaccord en cents, part] · a : attaque · r : extinction · s : tenue · passe : filtre [départ, sommet, tenue] · vib : [Hz, cents, retard] · chute : la note s'éteint toute seule en … s · glisse : demi-tons parcourus
  function note(t, d, n, { ondes, v = 0.2, a = 0.01, r = 0.08, s = 1, passe, q = 0.7, vib, pan = 0, chute, glisse }) {
    const i0 = Math.max(0, Math.round(t * SR)); if (i0 >= N) return; const len = Math.min(N - i0, Math.ceil((chute ? a + chute * 1.7 : Math.max(a, d) + r * 1.7) * SR)); if (len < 2) return; place(len); X.fill(0, 0, len);
    const bouge = !!(vib || glisse); if (bouge) { const dv = vib ? Math.round((vib[2] || 0) * SR) : 0, w = vib ? vib[0] / SR : 0; for (let i = 0; i < len; i += 16) { let c = vib ? SIN[((i * w) % 1) * 4096 | 0] * vib[1] * Math.min(1, Math.max(0, (i - dv) / (0.12 * SR))) : 0; if (glisse) c += glisse * 100 * Math.min(1, i / (d * SR)); const k = 2 ** (c / 1200); for (let j = i; j < i + 16 && j < len; j++) F[j] = k; } }
    for (const [type, k = 1, cents = 0, part = 1] of ondes) {
      const inc = (hz(n) * k * 2 ** (cents / 1200)) / SR, o = ONDES[type]; if (inc > 0.45) continue; let p = o === 0 ? 0 : Math.random();
      for (let i = 0; i < len; i++) { const dt = bouge ? inc * F[i] : inc; p += dt; if (p >= 1) p -= 1; let y; if (o === 2) y = 2 * p - 1 - coin(p, dt); else if (o === 0) y = SIN[(p * 4096) | 0]; else if (o === 1) y = p < 0.5 ? 4 * p - 1 : 3 - 4 * p; else { const w = o === 3 ? 0.5 : 0.25; let p2 = p + 1 - w; if (p2 >= 1) p2 -= 1; y = (p < w ? 1 : -1) + coin(p, dt) - coin(p2, dt); if (o === 4) y = (y + 0.5) * 0.9; } X[i] += y * part; }
    }
    const A = Math.max(1, a * SR), D = Math.max(a, d) * SR, kd = Math.exp(-1 / ((chute ? chute / 4 : 0.09) * SR)), kr = Math.exp(-1 / ((r / 3) * SR)), P = passe && (Array.isArray(passe) ? passe : [passe, passe, passe]), fa = (a + 0.03) * SR, kq = 1 / q; let e = 0, x = 1, i1 = 0, i2 = 0, g = 0, a1 = 0, a2 = 0, a3 = 0;
    for (let i = 0; i < len; i++) {
      if (i < A) e = i / A; else if (chute) { x *= kd; e = x; } else if (i < D) { x = s + (x - s) * kd; e = x; } else e *= kr;
      if (P) { if (i % 24 === 0) { const f = i < fa ? P[0] + (P[1] - P[0]) * (i / fa) : P[2] + (P[1] - P[2]) * Math.exp(-(i - fa) / (0.12 * SR)); g = Math.tan((Math.PI * Math.min(f, 18000)) / SR); a1 = 1 / (1 + g * (g + kq)); a2 = g * a1; a3 = g * a2; } const v3 = X[i] - i2, v1 = a1 * i1 + a2 * v3, v2 = i2 + a2 * i1 + a3 * v3; i1 = 2 * v1 - i1; i2 = 2 * v2 - i2; X[i] = v2 * e * v; } else X[i] *= e * v;
    } poser(i0, len, pan);
  }
  function souffle(t, d, v, type, f, { q = 0.7, a = 0.002, vers, pan = 0 } = {}) {
    const i0 = Math.max(0, Math.round(t * SR)); if (i0 >= N) return; const len = Math.min(N - i0, Math.ceil((a + d * 1.5) * SR)), A = Math.max(1, a * SR), kd = Math.exp(-1 / ((d / 4) * SR)), kq = 1 / q, D = d * SR, bas = type === 'lowpass', haut = type === 'highpass'; place(len); let e = 1, i1 = 0, i2 = 0, g = 0, a1 = 0, a2 = 0, a3 = 0;
    for (let i = 0; i < len; i++) { if (i % 32 === 0 && (!i || (vers && i <= D))) { const fc = vers ? f * (vers / f) ** Math.min(1, i / D) : f; g = Math.tan((Math.PI * Math.min(fc, 18000)) / SR); a1 = 1 / (1 + g * (g + kq)); a2 = g * a1; a3 = g * a2; } const x = Math.random() * 2 - 1, v3 = x - i2, v1 = a1 * i1 + a2 * v3, v2 = i2 + a2 * i1 + a3 * v3; i1 = 2 * v1 - i1; i2 = 2 * v2 - i2; if (i >= A) e *= kd; X[i] = (bas ? v2 : haut ? x - kq * v1 - v2 : kq * v1) * v * (i < A ? i / A : e); } poser(i0, len, pan);
  }
  function peau(t, f0, f1, d, v, type = 'sine') {
    const i0 = Math.max(0, Math.round(t * SR)); if (i0 >= N) return; const len = Math.min(N - i0, Math.ceil(d * 1.5 * SR)), chuteF = d * 0.4 * SR, kf = (f1 / f0) ** (1 / chuteF), kd = Math.exp(-1 / ((d / 4) * SR)); place(len); let f = f0 / SR, p = 0, e = v; const tri = type === 'triangle';
    for (let i = 0; i < len; i++) { p += f; if (p >= 1) p -= 1; if (i < chuteF) f *= kf; if (i > 176) e *= kd; X[i] = (tri ? (p < 0.25 ? 4 * p : p < 0.75 ? 2 - 4 * p : 4 * p - 4) : SIN[(p * 4096) | 0]) * e; } poser(i0, len, 0);
  }
  return {
    note, souffle, peau,
    grosse: (t, v = 0.8) => { peau(t, 165, 44, 0.3, v); souffle(t, 0.02, v * 0.18, 'lowpass', 3000); }, caisse: (t, v = 0.4) => { peau(t, 230, 160, 0.12, v * 0.7, 'triangle'); souffle(t, 0.17, v, 'highpass', 1500); }, charley: (t, v = 0.16, long) => souffle(t, long ? 0.24 : 0.05, v, 'highpass', 7800, { pan: 0.2 }),
    mains: (t, v = 0.4) => { for (const k of [0, 0.011, 0.023]) souffle(t + k, 0.03, v, 'bandpass', 1350, { q: 1.1 }); souffle(t + 0.03, 0.17, v * 0.6, 'bandpass', 1500, { q: 0.9 }); }, cymbale: (t, v = 0.3, d = 1.7) => { souffle(t, d, v, 'highpass', 5200, { pan: -0.2 }); souffle(t, d * 0.6, v * 0.5, 'bandpass', 3400, { q: 0.5 }); },
    bois: (t, v = 0.3, aigu) => peau(t, aigu ? 1180 : 860, aigu ? 1120 : 820, 0.06, v), triangle: (t, v = 0.07) => { peau(t, 4300, 4290, 0.5, v); peau(t, 6650, 6640, 0.35, v * 0.6); }, shaker: (t, v = 0.1) => souffle(t, 0.05, v, 'bandpass', 6200, { q: 0.8, a: 0.016, pan: -0.25 }), timbale: (t, n, v = 0.5) => { peau(t, hz(n) * 1.18, hz(n), 0.75, v); souffle(t, 0.05, v * 0.25, 'lowpass', 900); },
  };
}

// ═══ Les instruments ═══ (t : début, d : durée en secondes, n : note MIDI)
const I = {
  orgue: (P, t, d, n, v = 0.26) => P.note(t, d, n, { ondes: [['triangle', 1, 0, 0.75], ['square', 2, 0, 0.13], ['sine', 4, 0, 0.14], ['sine', 1, 9, 0.4]], v, a: 0.014, r: 0.06, vib: [6.2, 7], pan: 0.06 }),
  accordeon: (P, t, d, n, v = 0.16) => P.note(t, d, n, { ondes: [['sawtooth', 1, -9, 0.6], ['sawtooth', 1, 9, 0.6], ['square', 0.5, 0, 0.2]], v, a: 0.032, r: 0.08, passe: [1500, 3400, 2900], vib: [5.4, 5] }),
  synthe: (P, t, d, n, v = 0.14) => P.note(t, d, n, { ondes: [['sawtooth', 1, -11, 0.6], ['sawtooth', 1, 0, 0.6], ['sawtooth', 1, 11, 0.6], ['square', 0.5, 0, 0.25]], v, a: 0.012, r: 0.1, s: 0.8, passe: [1900, 5600, 2900] }),
  puce: (P, t, d, n, v = 0.17) => P.note(t, d, n, { ondes: [['quart']], v, a: 0.003, r: 0.03, s: 0.75, vib: [6.5, 9, 0.14] }),
  cuivres: (P, t, d, n, v = 0.15) => P.note(t, d, n, { ondes: [['sawtooth', 1, -6, 0.7], ['sawtooth', 1, 6, 0.7], ['square', 1, 0, 0.2]], v, a: 0.026, r: 0.09, s: 0.85, passe: [700, 4200, 2500], q: 0.9, vib: [5.2, 6, 0.25] }),
  cordes: (P, t, d, n, v = 0.12, pan = 0) => P.note(t, d, n, { ondes: [['sawtooth', 1, -13, 0.5], ['sawtooth', 1, -5, 0.5], ['sawtooth', 1, 5, 0.5], ['sawtooth', 1, 13, 0.5]], v, a: Math.min(0.08, d * 0.4), r: 0.22, passe: [1400, 3600, 3100], vib: [5.6, 8, 0.18], pan }),
  trompette: (P, t, d, n, v = 0.15, pan = 0) => P.note(t, d, n, { ondes: [['sawtooth', 1, 0, 0.9], ['square', 1, 4, 0.25]], v, a: 0.02, r: 0.07, s: 0.85, passe: [900, 5200, 3300], q: 1, vib: [5.8, 12, 0.2], pan }),
  marimba: (P, t, d, n, v = 0.3, pan = 0) => P.note(t, d, n, { ondes: [['sine', 1, 0, 1], ['sine', 4, 0, 0.22], ['triangle', 1, 0, 0.25]], v, a: 0.002, chute: 0.42, pan }),
  piano: (P, t, d, n, v = 0.2, pan = 0) => P.note(t, d, n, { ondes: [['triangle', 1, -5, 0.9], ['triangle', 1, 5, 0.9], ['sawtooth', 1, 0, 0.16], ['sine', 2, 0, 0.3]], v, a: 0.003, chute: Math.min(1.3, 0.35 + d * 1.2), passe: [5200, 4200, 1700], pan }),
  electrique: (P, t, d, n, v = 0.14, pan = 0) => P.note(t, d, n, { ondes: [['sine', 1, 0, 1], ['sine', 2, 0, 0.3], ['sine', 7, 0, 0.05], ['triangle', 1, 6, 0.25]], v, a: 0.006, chute: 0.5 + d, vib: [4.6, 4], pan }),
  guitare: (P, t, d, n, v = 0.16, pan = 0) => P.note(t, d, n, { ondes: [['triangle', 1, 0, 1], ['sawtooth', 1, 3, 0.35]], v, a: 0.002, chute: 0.34, passe: [4200, 3200, 1100], pan }),
  basse: (P, t, d, n, v = 0.34) => P.note(t, d, n, { ondes: [['triangle', 1, 0, 1], ['sine', 1, 0, 0.5], ['sawtooth', 1, 0, 0.12]], v, a: 0.006, r: 0.06, s: 0.7, passe: [1400, 900, 500] }),
  tuba: (P, t, d, n, v = 0.3) => P.note(t, d, n, { ondes: [['sawtooth', 1, 0, 0.8], ['sine', 1, 0, 0.8]], v, a: 0.022, r: 0.07, passe: [260, 620, 420] }),
  basseSynthe: (P, t, d, n, v = 0.3) => P.note(t, d, n, { ondes: [['sawtooth', 1, 0, 0.8], ['square', 1, 6, 0.4], ['sine', 1, 0, 0.5]], v, a: 0.004, r: 0.04, s: 0.75, passe: [520, 1700, 520], q: 3 }),
};
// accords : notes d'un accord rangées autour d'une hauteur · seconde voix : la note de l'accord juste en dessous de la mélodie
const voicing = (h, bas = 55) => h.forme.map((x) => { const pc = (h.base + x) % 12; return bas + (((pc - bas) % 12) + 12) % 12; }).sort((a, b) => a - b);
const basse = (h, quinte = 0, bas = 34) => { const pc = (h.base + (quinte ? 7 : 0)) % 12; return bas + (((pc - bas) % 12) + 12) % 12; };
const dessous = (n, h) => { if (!h) return n - 12; for (let k = n - 3; k > n - 10; k--) if (h.forme.includes((((k - h.base) % 12) + 12) % 12)) return k; return n - 12; };

// ═══ Les styles ═══ mel : la mélodie (k : numéro du passage) · acc(genre 'b' basse | 'a' accord) · temps : les percussions, à chaque noire
const STYLES = {
  manege: { mel(P, t, d, n, h, k) { I.orgue(P, t, d * 0.92, n); I.orgue(P, t, d * 0.92, k % 2 ? n + 12 : dessous(n, h), 0.11); }, b: (P, t, d, h, q5) => I.tuba(P, t, d * 0.7, basse(h, q5), 0.26), a: (P, t, d, h) => voicing(h, 57).forEach((n) => I.orgue(P, t, Math.min(0.16, d * 0.6), n, 0.085)), temps(P, t, pos) { if (pos === 0) P.grosse(t, 0.4); else { P.triangle(t, 0.05); P.caisse(t, 0.09); } } },
  guinguette: { mel(P, t, d, n, h, k) { I.accordeon(P, t, d * 0.94, n); if (k % 2) I.accordeon(P, t, d * 0.94, dessous(n, h), 0.09); }, b: (P, t, d, h, q5) => I.basse(P, t, d * 0.85, basse(h, q5), 0.34), a: (P, t, d, h) => voicing(h, 55).forEach((n) => I.accordeon(P, t, Math.min(0.15, d * 0.55), n, 0.06)), temps(P, t, pos) { if (pos === 0) P.grosse(t, 0.3); else P.souffle(t, 0.1, 0.1, 'highpass', 3600); } },
  disco: { croches: true, mel(P, t, d, n, h, k) { I.synthe(P, t, d * 0.9, n); I.cordes(P, t, d * 0.95, n + 12, k % 2 ? 0.075 : 0.045, 0.2); }, b: (P, t, d, h, q5, i) => I.basseSynthe(P, t, d * 0.8, basse(h) + (i % 2 ? 12 : 0)), a: (P, t, d, h) => voicing(h, 58).forEach((n) => I.synthe(P, t, 0.09, n, 0.055)), temps(P, t, pos, q) { P.grosse(t, 0.75); P.charley(t + q / 2, 0.15, true); P.charley(t + q / 4, 0.06); P.charley(t + q * 0.75, 0.06); if (pos % 2) P.mains(t, 0.32); } },
  chip: { croches: true, mel(P, t, d, n, h, k) { I.puce(P, t, d * 0.9, k % 2 ? n + 12 : n); I.puce(P, t + 0.17, d * 0.7, k % 2 ? n + 12 : n, 0.045); }, b: (P, t, d, h, q5, i) => P.note(t, d * 0.8, basse(h, i % 4 === 3, 36) + (i % 2 ? 12 : 0), { ondes: [['triangle']], v: 0.3, a: 0.003, r: 0.02 }), a: (P, t, d, h) => voicing(h, 64).forEach((n, i) => I.puce(P, t + (i * d) / 4, d / 5, n, 0.05)), temps(P, t, pos, q) { if (pos % 2) P.souffle(t, 0.09, 0.3, 'bandpass', 2600, { q: 0.5 }); else P.peau(t, 210, 52, 0.14, 0.55, 'triangle'); P.souffle(t + q / 2, 0.03, 0.13, 'highpass', 9000); } },
  fanfare: { mel(P, t, d, n, h, k) { I.cuivres(P, t, d * 0.88, n); I.cuivres(P, t, d * 0.88, dessous(n, h), 0.085); if (k % 2) I.orgue(P, t, d * 0.8, n + 12, 0.07); }, b: (P, t, d, h, q5) => I.tuba(P, t, d * 0.75, basse(h, q5), 0.32), a: (P, t, d, h) => voicing(h, 55).forEach((n) => I.cuivres(P, t, Math.min(0.15, d * 0.5), n, 0.055)), temps(P, t, pos, q, mes, m) { if (pos === 0) { P.grosse(t, 0.62); if (m % 2 === 0) P.cymbale(t, 0.12, 0.7); } P.caisse(t, pos ? 0.24 : 0.13); P.caisse(t + q * 0.5, 0.1); P.caisse(t + q * 0.75, 0.13); } },
  cordes: { mel(P, t, d, n, h, k) { I.cordes(P, t, d, n, 0.13, -0.15); I.cordes(P, t, d, dessous(n, h), 0.07, 0.25); if (k % 2) I.cordes(P, t, d, n + 12, 0.05, 0.1); }, b: (P, t, d, h, q5) => P.note(t, d * 0.9, basse(h, q5, 36), { ondes: [['sawtooth', 1, -4, 0.7], ['sawtooth', 1, 4, 0.7]], v: 0.17, a: 0.05, r: 0.16, passe: [300, 800, 620] }), a: (P, t, d, h) => voicing(h, 60).forEach((n, i) => I.guitare(P, t + i * 0.006, d, n, 0.09, 0.3)), nappe: (P, t, d, h) => voicing(h, 55).forEach((n) => P.note(t, d * 0.97, n, { ondes: [['sawtooth', 1, -8, 0.5], ['sawtooth', 1, 8, 0.5]], v: 0.045, a: 0.18, r: 0.25, passe: 1500 })), temps() {} },
  mariachi: { mel(P, t, d, n, h) { I.trompette(P, t, d * 0.86, n, 0.15, -0.2); I.trompette(P, t, d * 0.86, dessous(n, h), 0.1, 0.25); }, b: (P, t, d, h, q5) => { const n = basse(h, q5, 33); I.basse(P, t, d * 0.7, n, 0.34); I.guitare(P, t, d, n + 12, 0.15); }, a: (P, t, d, h) => voicing(h, 57).forEach((n, i) => I.guitare(P, t + i * 0.011, d, n, 0.13, 0.15)), temps(P, t, pos, q) { P.shaker(t, 0.1); P.shaker(t + q / 2, 0.13); if (pos === 0) P.peau(t, 130, 70, 0.18, 0.3); } },
  // ─── les styles de l'émission elle-même ───
  plateau: { croches: true, mel(P, t, d, n, h, k) { I.cuivres(P, t, d * 0.84, n, 0.15); I.cuivres(P, t, d * 0.84, dessous(n, h), 0.1); I.trompette(P, t, d * 0.84, n + 12, 0.05); I.cordes(P, t, d, n + 12, 0.05, 0.25); }, b: (P, t, d, h, q5, i) => I.basseSynthe(P, t, d * 0.72, basse(h, i % 8 === 6) + (i % 2 ? 12 : 0), 0.3), a: (P, t, d, h) => voicing(h, 58).forEach((n) => I.guitare(P, t, 0.1, n, 0.1, -0.3)), nappe: (P, t, d, h) => voicing(h, 62).forEach((n) => I.cordes(P, t, d * 0.97, n, 0.03, -0.1)), temps(P, t, pos, q, mes, m) { P.grosse(t, 0.8); P.charley(t + q / 2, 0.16, true); P.charley(t, 0.07); P.shaker(t + q / 4, 0.06); P.shaker(t + q * 0.75, 0.08); if (pos % 2) { P.mains(t, 0.34); P.caisse(t, 0.22); } if (pos === 0 && m % 8 === 0) P.cymbale(t, 0.3); if (m % 4 === 3 && pos === 3) for (let i = 0; i < 4; i++) P.caisse(t + (i * q) / 4, 0.14 + i * 0.06); } },
  doux: { mel: (P, t, d, n) => I.marimba(P, t, d, n, 0.24, 0.15), b: (P, t, d, h, q5) => I.basse(P, t, d * 0.9, basse(h, q5), 0.3), a: (P, t, d, h) => voicing(h, 57).forEach((n, i) => I.electrique(P, t + i * 0.004, d, n, 0.085, -0.2)), temps(P, t, pos, q) { if (pos === 0) P.grosse(t, 0.34); if (pos === 2) P.bois(t, 0.1); P.shaker(t + q / 2, 0.07); P.shaker(t, 0.04); } },
  muet: { mel(P, t, d, n) { I.piano(P, t, d, n, 0.21, 0.12); I.piano(P, t, d, n + 12, 0.07, 0.2); }, b: (P, t, d, h, q5) => { I.piano(P, t, d, basse(h, q5, 36), 0.24, -0.2); I.basse(P, t, d * 0.6, basse(h, q5, 36), 0.16); }, a: (P, t, d, h) => voicing(h, 57).forEach((n) => I.piano(P, t, 0.1, n, 0.085, -0.15)), temps(P, t, pos, q, mes, m) { if (pos % 2) P.bois(t, 0.12, m % 2); if (m % 4 === 3 && pos === 3) { P.bois(t, 0.2, true); P.bois(t + q / 2, 0.2); } } },
};

// joue un air en boucle pendant D secondes
function jouer(P, a, D, debut = 0.04) {
  const A = PARTITION.preparer(a), q = 60 / a.bpm, S = STYLES[a.style] || STYLES.manege, mes = a.mes || 4, ton = a.ton || 0, lent = a.bpm < 112 && mes !== 3, pos = (t) => (((t - A.levee) % mes) + mes) % mes, fin = debut + D;
  for (const h of A.accords) h.base = (h.base + ton + 12) % 12; let t0 = debut;
  for (let k = 0; t0 < fin && k < 40; k++) {
    for (const n of A.notes) { const t = t0 + n.t * q; if (n.n === null || t >= fin) continue; S.mel(P, t, n.d * q, n.n + ton, A.accords.find((h) => n.t >= h.t - 1e-6 && n.t < h.t + h.d - 1e-6), k); }
    A.accords.forEach((h, j) => {
      if (t0 + h.t * q >= fin) return; S.nappe?.(P, t0 + h.t * q, h.d * q, h); const meme = j > 0 && A.accords[j - 1].base === h.base;
      for (let b = 0; b < h.d - 1e-6; b++) {
        const t = t0 + (h.t + b) * q, x = Math.round(pos(h.t + b) * 2) / 2; if (t >= fin) break;
        if (S.croches) { for (const e of [0, 1]) S.b(P, t + (e * q) / 2, q / 2, h, 0, Math.round(x * 2) + e); S.a(P, t + q / 2, q / 2, h); continue; }
        if (mes === 3) { if (x === 0) S.b(P, t, q, h, meme && Math.round((h.t - A.levee) / 3) % 2); else S.a(P, t, q, h); } else if (lent) { S.b(P, t, q / 2, h, x % 2); S.a(P, t + q / 2, q / 2, h); } else if (x % 2 === 0) S.b(P, t, q, h, x % 4 === 2 || (mes === 2 && meme && Math.round((h.t - A.levee) / 2) % 2)); else S.a(P, t, q, h);
      }
    });
    for (let b = A.levee; b < A.fin - 1e-6; b++) { const t = t0 + b * q; if (t < fin) S.temps(P, t, Math.round(pos(b)), q, mes, Math.floor((b - A.levee) / mes + 1e-6)); }
    t0 += A.fin * q;
  }
}

// ═══ Calcul d'un son ═══ boucle : la queue (réverbération) est repliée sur le début, la reprise ne s'entend pas
// la salle : huit échos en parallèle puis quatre en série, légèrement différents à gauche et à droite
function salle(E, ecart) {
  const n = E.length, S = new Float32Array(n); for (const t of [1116, 1188, 1277, 1356, 1422, 1491, 1557, 1617]) { const m = t + ecart, b = new Float32Array(m); let k = 0, f = 0; for (let i = 0; i < n; i++) { const y = b[k]; f = y * 0.68 + f * 0.32; b[k] = E[i] + f * 0.8; if (++k === m) k = 0; S[i] += y; } }
  for (const t of [556, 441, 341, 225]) { const m = t + ecart, b = new Float32Array(m); let k = 0; for (let i = 0; i < n; i++) { const y = b[k], x = S[i]; b[k] = x + y * 0.5; S[i] = y - x; if (++k === m) k = 0; } } return S;
}
function calculer(duree, ecrire, { echo = 0.16, boucle = false, force = 0.15 } = {}) {
  const n = Math.ceil(duree * SR), queue = boucle ? SR * 2 : Math.floor(SR * 0.6), T = n + queue, L = new Float32Array(T), R = new Float32Array(T); ecrire(pupitre(L, R));
  const M = new Float32Array(T); for (let i = 0; i < T; i++) M[i] = (L[i] + R[i]) * 0.5; const a = salle(M, 0), b = salle(M, 23), e = echo * 0.19; for (let i = 0; i < T; i++) { L[i] += a[i] * e; R[i] += b[i] * e; }
  if (boucle) for (let i = 0; i < queue; i++) { L[i] += L[n + i]; R[i] += R[n + i]; }
  // même force pour tous les sons : on se règle sur les passages les plus présents, sans jamais saturer
  const pas = Math.floor(SR * 0.25), E = []; for (let i = 0; i + pas <= n; i += pas) { let s = 0; for (let j = i; j < i + pas; j += 3) s += L[j] * L[j] + R[j] * R[j]; E.push(Math.sqrt(s / (pas / 3) / 2)); } if (!E.length) { let s = 0; for (let j = 0; j < n; j++) s += L[j] * L[j]; E.push(Math.sqrt(s / n)); } E.sort((x, y) => x - y);
  const k = force / Math.max(1e-4, E[Math.floor(E.length * 0.85)]), m = boucle ? n : T, doux = (x) => { x *= k; const y = Math.abs(x); return y < 0.6 ? x : Math.sign(x) * (0.6 + 0.38 * Math.tanh((y - 0.6) / 0.38)); }, sortie = [L, R].map((d) => { const o = new Float32Array(m); for (let j = 0; j < m; j++) o[j] = doux(d[j]); if (!boucle) for (let j = 0; j < 2000; j++) o[m - 1 - j] *= j / 2000; return o; }); return sortie;
}

// ═══ Les musiques de l'émission ═══ compositions originales
const THEME = { m: 'bes8 r bes d f4 d8 f~ | f4 g8 f d4 r | g,8 r g bes d4 bes8 d~ | d4 ees8 d bes4 r | ees8 r ees g bes4 g8 bes~ | bes4 a8 g f4 a | bes4. f8 d4 f | c\'2 a8 r c r', ref: 'b\'', cle: 'Bb', mode: 'M', mes: 4, bpm: 128, h: 'Bb Bb Gm Gm Eb F Bb F7' };
const SALON = { m: 'r1 | r2 f8 d bes4 | r1 | r4 f\'8 g f d r4 | r1 | r2 g8 f d4 | r1 | r4 a8 c d c r4', ref: 'f\'', cle: 'Bb', mode: 'M', mes: 4, bpm: 100, h: 'Bb Gm7 Eb F7 Bb Gm7 Cm7 F7', style: 'doux' };
const MUET = { m: 'e8 g e c d4 g, | e\'8 g e c d4 r | f8 a f d e4 c | b8 d g, a b4 r | e8 g e c a\'4 g | f8 a f d c\'4 a | g8 e c e d4 b | c8 r g r c4 r', ref: 'e\'\'', cle: 'C', mode: 'M', mes: 4, bpm: 138, h: 'C C F/C G7 C F C/G7 C', style: 'muet' };
const mesures = (b) => (4 * 60) / b, accords = (h, b) => PARTITION.lireAccords(h, 4).map((x) => ({ ...x, t: (x.t * 60) / b, d: (x.d * 60) / b }));
const LITS = {
  generique: () => calculer(8 * mesures(128) + 0.6, (P) => { jouer(P, { ...THEME, style: 'plateau' }, 8 * mesures(128) - 0.08, 0.02); const t = 8 * mesures(128) - 0.02; for (const n of [46, 58, 62, 65, 70, 74]) I.cuivres(P, t, 0.35, n, 0.14); P.grosse(t, 1); P.cymbale(t, 0.4, 1.4); }, { force: 0.17 }),
  victoire: () => calculer(8 * mesures(128), (P) => jouer(P, { ...THEME, ton: 2, style: 'plateau' }, 8 * mesures(128) - 0.05, 0), { boucle: true, force: 0.17 }),
  salon: () => calculer(8 * mesures(100), (P) => jouer(P, SALON, 8 * mesures(100) - 0.05, 0), { boucle: true, echo: 0.24 }),
  scene: () => calculer(8 * mesures(138), (P) => jouer(P, MUET, 8 * mesures(138) - 0.05, 0), { boucle: true }),
  // réflexion : une pulsation, un balancier de marimba, une montre
  question: () => calculer(8 * mesures(112), (P) => {
    const q = 60 / 112; for (const [k, h] of accords('Gm Gm Eb D Gm Gm Cm D7', 112).entries()) {
      for (const b of [0, 1.5, 3]) I.basse(P, h.t + b * q, q * 0.6, basse(h, b === 3 ? 1 : 0), 0.3); const l = voicing(h, 62); for (let i = 0; i < 8; i++) I.marimba(P, h.t + (i * q) / 2, q / 2, l[[0, 2, 1, 2, 0, 2, 1, 2][i] % l.length] + (i === 6 && k % 2 ? 12 : 0), i % 2 ? 0.1 : 0.15, i % 2 ? 0.35 : -0.35);
      for (let i = 0; i < 4; i++) { P.bois(h.t + i * q, 0.085, i % 2); P.shaker(h.t + (i + 0.5) * q, 0.035); } for (const n of voicing(h, 55)) P.note(h.t, h.d * 0.98, n, { ondes: [['sawtooth', 1, -8, 0.5], ['sawtooth', 1, 8, 0.5]], v: 0.03, a: 0.5, r: 0.5, passe: 900 });
    }
  }, { boucle: true, echo: 0.22 }),
  // le duel : cordes qui courent, timbales, cuivres qui montent
  finale: () => calculer(8 * mesures(134), (P) => {
    const q = 60 / 134; for (const [k, h] of accords('Dm Dm Bb C Dm Dm Gm A7', 134).entries()) {
      const b = basse(h, 0, 50), l = [0, 7, 12, 7]; for (let i = 0; i < 16; i++) P.note(h.t + (i * q) / 4, q / 5, b + l[i % 4], { ondes: [['sawtooth', 1, -7, 0.6], ['sawtooth', 1, 7, 0.6]], v: i % 4 ? 0.07 : 0.12, a: 0.006, r: 0.03, passe: [900, 2400, 1500], pan: i % 2 ? 0.3 : -0.3 });
      for (const x of [0, 1.5, 2.5]) { P.timbale(h.t + x * q, basse(h, 0, 33), 0.5); I.basseSynthe(P, h.t + x * q, q * 0.5, basse(h), 0.24); } for (let i = 0; i < 4; i++) { P.grosse(h.t + i * q, 0.5); P.charley(h.t + (i + 0.5) * q, 0.09); if (i % 2) P.caisse(h.t + i * q, 0.2); }
      if (k % 4 === 3) { for (const n of voicing(h, 57)) P.note(h.t, h.d, n, { ondes: [['sawtooth', 1, -6, 0.7], ['sawtooth', 1, 6, 0.7]], v: 0.09, a: h.d * 0.85, r: 0.1, passe: [500, 900, 3600] }); for (let i = 0; i < 8; i++) P.caisse(h.t + h.d / 2 + (i * q) / 4, 0.05 + i * 0.03); } else for (const n of voicing(h, 62)) I.cordes(P, h.t, h.d * 0.95, n, 0.035);
    }
  }, { boucle: true }),
};
// ═══ Les sons courts ═══
const COUPS = {
  ouvre: [0.5, (P) => { I.marimba(P, 0, 0.2, 74, 0.4); I.marimba(P, 0.09, 0.2, 79, 0.4); I.marimba(P, 0.18, 0.3, 86, 0.45); }], tuile: [0.16, (P) => { P.bois(0, 0.5, true); P.souffle(0, 0.09, 0.2, 'bandpass', 2400, { vers: 5200 }); }], recu: [0.35, (P) => { I.marimba(P, 0, 0.1, 81, 0.35); I.marimba(P, 0.07, 0.2, 88, 0.3); }],
  verrou: [0.5, (P) => { P.peau(0, 130, 48, 0.4, 0.9); P.souffle(0, 0.06, 0.5, 'bandpass', 900, { q: 2 }); P.bois(0.02, 0.4); }], tic: [0.08, (P) => P.bois(0, 0.6, true)], tac: [0.08, (P) => P.bois(0, 0.6)], souffle: [0.9, (P) => { P.souffle(0, 0.8, 0.5, 'bandpass', 380, { q: 0.8, a: 0.34, vers: 4200 }); P.souffle(0.3, 0.5, 0.25, 'highpass', 3000, { a: 0.1 }); }],
  bon: [1.5, (P) => { [[0, 70], [0.09, 74], [0.18, 77], [0.27, 82]].forEach(([t, n]) => { I.cuivres(P, t, t === 0.27 ? 0.6 : 0.08, n, 0.16); I.marimba(P, t, 0.3, n + 12, 0.25); }); for (const n of [58, 65, 70, 74]) I.cuivres(P, 0.27, 0.6, n, 0.09); P.cymbale(0.27, 0.22, 0.9); P.grosse(0.27, 0.7); }],
  rien: [1.5, (P) => { [[0, 62, 0.3], [0.34, 61, 0.3], [0.68, 60, 0.62]].forEach(([t, n, d]) => P.note(t, d, n, { ondes: [['sawtooth', 1, 0, 0.8], ['square', 1, 5, 0.3]], v: 0.2, a: 0.04, r: 0.1, passe: [380, 1500, 620], vib: [4.5, t > 0.6 ? 45 : 8, 0.05] })); }],
  non: [0.6, (P) => { for (const n of [43, 49]) P.note(0, 0.42, n, { ondes: [['sawtooth', 1, -6, 0.8], ['square', 1, 6, 0.6]], v: 0.22, a: 0.004, r: 0.05, passe: [1800, 1500, 900] }); }], buzz: [0.75, (P) => { for (const n of [53, 57, 60]) P.note(0, 0.5, n, { ondes: [['square', 1, -7, 0.6], ['sawtooth', 1, 7, 0.6]], v: 0.17, a: 0.003, r: 0.06, passe: [3600, 3000, 2200] }); P.grosse(0, 0.9); }],
  frappe: [1.8, (P) => { for (const n of [34, 46, 58, 62, 65, 70, 74]) I.cuivres(P, 0, 0.5, n, 0.13); P.grosse(0, 1); P.cymbale(0, 0.45, 1.6); P.timbale(0, 34, 0.6); }], carte: [0.45, (P) => { P.souffle(0, 0.12, 0.4, 'bandpass', 1600, { vers: 3600 }); I.marimba(P, 0.07, 0.3, 82, 0.5); I.marimba(P, 0.07, 0.3, 94, 0.2); }], point: [0.12, (P) => I.marimba(P, 0, 0.1, 89, 0.4)],
  roulement: [2.9, (P) => { for (let i = 0; i < 46; i++) P.caisse(i * 0.055 + Math.random() * 0.006, 0.05 + (i / 46) ** 1.6 * 0.3); P.timbale(0, 38, 0.25); P.note(0, 2.5, 50, { ondes: [['sawtooth', 1, -8, 0.6], ['sawtooth', 1, 8, 0.6]], v: 0.08, a: 2.3, r: 0.1, passe: [300, 600, 2600] }); }],
  montee: [3.6, (P) => { for (const [n, g] of [[46, 24], [53, 24], [58, 24], [62, 24]]) P.note(0, 3.1, n, { ondes: [['sawtooth', 1, -9, 0.5], ['sawtooth', 1, 9, 0.5]], v: 0.1, a: 2.6, r: 0.12, passe: [300, 800, 5200], glisse: g }); for (let i = 0; i < 34; i++) P.timbale(i * 0.092, 34 + Math.floor(i / 9), 0.06 + (i / 34) * 0.28); P.souffle(0, 3.2, 0.2, 'bandpass', 400, { a: 2.9, vers: 7000 }); }],
  joker: [1.3, (P) => { [70, 74, 77, 82, 86, 89, 94].forEach((n, i) => { I.marimba(P, i * 0.055, 0.4, n, 0.3, i % 2 ? 0.3 : -0.3); P.triangle(i * 0.055, 0.05); }); for (const n of [70, 74, 77]) I.cordes(P, 0.38, 0.6, n, 0.08); P.cymbale(0.36, 0.14, 0.8); }], battement: [0.8, (P) => { P.peau(0, 92, 46, 0.34, 1); P.peau(0.24, 82, 42, 0.34, 0.75); }],
};
const NIVEAU = { tic: 0.1, tac: 0.1, tuile: 0.1, point: 0.1, souffle: 0.07, battement: 0.2, ouvre: 0.12, recu: 0.1 };
const aPart = (nom) => { const [d, f] = COUPS[nom]; return calculer(d, f, { echo: 0.2, force: NIVEAU[nom] || 0.17 }); };
export const ORCHESTRE = { SR, lits: Object.keys(LITS), coups: Object.keys(COUPS), lit: (nom) => LITS[nom](), coup: aPart, air: (a, d = 31) => calculer(d, (P) => jouer(P, a, d - 0.5), { force: 0.17 }), THEME, SALON, MUET };
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) self.onmessage = ({ data: { id, genre, quoi } }) => { try { const [g, d] = ORCHESTRE[genre](quoi); self.postMessage({ id, g, d }, [g.buffer, d.buffer]); } catch (e) { self.postMessage({ id, erreur: String(e) }); } };
