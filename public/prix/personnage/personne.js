// 🏷️ Candidats et présentateur. Un seul maillage articulé par personne (léger pour la carte graphique), animé par le code :
// des poses mélangées en douceur, la respiration, le regard, la parole, la marche. Construit face à +X, puis tourné vers « cap ».
import * as THREE from '../../golf/vendor/three.js';
import { boite, borne, creerLot, cylindre, doux, hasard, melange, pose, volume } from '../../duel/moteur/matieres.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), ECH = 0.9, Y = V(0, 1, 0), BAS = V(0, -1, 0);
const PEAUX = ['#f3c9a8', '#8a5a3c', '#e3b08a', '#c98d66', '#f6d5bd', '#6b4430', '#d9a27c', '#a66d47'], POILS = ['#3a2417', '#17120f', '#a5602c', '#d8ae62', '#5b3a22', '#0e0b0a', '#8c8a92', '#6e2f1a'];
// os : [nom, x, y, z] dans la pose de construction (bras et jambes le long du corps) ; +z = main droite
const OS = [['bassin', -0.01, 1.005, 0], ['torse', -0.01, 1.1, 0], ['tete', 0, 1.725, 0], ['bG', 0, 1.51, -0.182], ['aG', 0, 1.225, -0.182], ['mG', 0, 0.92, -0.182], ['bD', 0, 1.51, 0.182], ['aD', 0, 1.225, 0.182], ['mD', 0, 0.92, 0.182], ['cG', -0.005, 0.95, -0.09], ['jG', -0.005, 0.5, -0.09], ['pG', -0.005, 0.065, -0.09], ['cD', -0.005, 0.95, 0.09], ['jD', -0.005, 0.5, 0.09], ['pD', -0.005, 0.065, 0.09], ['paup', 0.0975, 1.794, 0], ['sourc', 0.11, 1.835, 0], ['sour', 0.128, 1.705, 0], ['bouche', 0.129, 1.683, 0]];
const N0 = Object.fromEntries(OS.map((o, i) => [o[0], i])), LB = 0.285, LA = 0.265, LC = 0.45, LJ = 0.45;
let matiere = null, usages = 0;

function construire({ couleur, graine, animateur }) {
  const R = hasard(graine * 131 + 17), mt = {}, morceaux = [], K = new THREE.Color(), col = new THREE.Color(couleur), H = (c) => `#${c.getHexString()}`, sombre = H(col.clone().multiplyScalar(0.62)), clair = H(col.clone().lerp(new THREE.Color('#5a3cff'), 0.5)), peau = animateur ? '#e8b894' : PEAUX[(graine * 3 + 1) % 8], poil = animateur ? '#4a4048' : POILS[(graine * 5 + 2) % 8], tenue = animateur ? 9 : graine % 6, coiffe = animateur ? 0 : [4, 1, 0, 3, 2, 6, 5, 7][graine % 8];
  // os2, poids(x,y,z) : part donnée au second os (coude, genou)
  const mettre = (os, g, c, os2, poids) => { morceaux.push([os, g, c, os2, poids]); };
  const base = (os) => OS[N0[os]], dans = (os, g) => g.translate(base(os)[1], base(os)[2], base(os)[3]);
  const T = (os, g, c, o2, p) => mettre(os, dans(os, g), c, o2, p);

  // ─── bassin, torse, vêtements ───
  const pant = animateur ? '#1a1636' : ['#2c3454', '#39322f', '#24406b', '#4a3a55', '#23262f', '#5a4a3a'][(graine * 7) % 6], haut = tenue === 1 ? clair : tenue === 5 ? (C, x, y) => C.set(Math.sin(y * 105) > 0.1 ? couleur : '#f7f4ff') : tenue === 4 ? '#f3f0ff' : tenue === 9 ? '#fbfaff' : couleur;
  T('bassin', volume([[-0.13, 0.115, 0.16], [-0.02, 0.135, 0.175], [0.07, 0.125, 0.165], [0.13, 0.122, 0.158]], { n: 28, carre: 0.9 }), pant);
  T('torse', volume([[-0.05, 0.13, 0.168], [0.0, 0.124, 0.16], [0.14, 0.13, 0.166], [0.3, 0.145, 0.19], [0.41, 0.136, 0.203], [0.45, 0.115, 0.182], [0.478, 0.09, 0.135], [0.505, 0.066, 0.08], [0.53, 0.058, 0.062]], { n: 32, carre: 0.92 }), haut);
  if (tenue === 1 || tenue === 9) { for (const s of [-1, 1]) T('torse', pose(boite(0.012, 0.055, 0.07), 0.068, 0.515, s * 0.04, s * 0.5, 0, -0.5), tenue === 9 ? '#fbfaff' : '#fff'); for (let i = 0; i < 4; i++) T('torse', new THREE.SphereGeometry(0.0075, 8, 6).translate(0.128 + (i > 1 ? 0.016 : 0.004 * i), 0.06 + i * 0.09, 0), tenue === 9 ? '#1a1030' : '#fff'); }
  if (tenue === 0) T('torse', new THREE.TorusGeometry(0.064, 0.011, 8, 28).rotateX(Math.PI / 2).rotateZ(-0.12).translate(0.004, 0.52, 0), sombre);
  if (tenue === 2) { T('torse', new THREE.TorusGeometry(0.092, 0.036, 10, 28).rotateX(Math.PI / 2).rotateZ(-0.42).scale(1, 1, 1.08).translate(-0.028, 0.512, 0), sombre); T('torse', pose(volume([[-0.05, 0.02, 0.085], [0.05, 0.018, 0.062]], { n: 18 }), 0.128, 0.05, 0), sombre); for (const s of [-1, 1]) T('torse', cylindre(0.004, 0.004, 0.12, 0.142, 0.39, s * 0.035, 0, 0, -0.12, 6), '#fff'); }
  if (tenue === 3) T('bassin', volume([[-0.44, 0.2, 0.245], [-0.3, 0.185, 0.23], [-0.05, 0.146, 0.186], [0.09, 0.13, 0.17]], { n: 30, bouche: false }), sombre);
  if (tenue === 4 || tenue === 9) { const vc = tenue === 9 ? '#4b2bb0' : couleur, ve = volume([[-0.13, 0.152, 0.19, -0.006], [0.0, 0.142, 0.178, -0.006], [0.14, 0.148, 0.184, -0.006], [0.3, 0.164, 0.208, -0.004], [0.41, 0.153, 0.219, -0.003], [0.455, 0.13, 0.198, -0.004], [0.485, 0.102, 0.15, -0.006], [0.516, 0.08, 0.098, -0.01]], { n: 34, ouvert: tenue === 9 ? 0.75 : 1.15, carre: 0.92 }), int = ve.clone(), id = int.index.array; for (let i = 0; i < id.length; i += 3) [id[i], id[i + 1]] = [id[i + 1], id[i]]; int.scale(0.985, 1, 0.985); int.computeVertexNormals(); T('torse', ve, tenue === 9 ? (C, x, y, z) => C.set(vc).multiplyScalar(0.8 + 0.5 * Math.max(0, Math.sin(x * 260) * Math.sin(y * 260) * Math.sin(z * 260))) : vc); T('torse', int, sombre);
    if (tenue === 9) { for (const s of [-1, 1]) { T('torse', pose(boite(0.012, 0.3, 0.05), 0.148, 0.3, s * 0.088, s * 0.12, s * -0.45, -0.05), '#150f2c'); T('torse', pose(new THREE.ConeGeometry(0.03, 0.055, 12).scale(0.55, 1, 1), 0.107, 0.482, s * 0.03, s * Math.PI / 2), '#ffb84d'); } T('torse', new THREE.SphereGeometry(0.014, 10, 8).translate(0.116, 0.482, 0), '#e08a1c'); T('torse', pose(boite(0.01, 0.03, 0.05), 0.158, 0.35, -0.125, 0, 0.5, 0), '#ffb84d'); } }
  // ─── bras et jambes : tubes souples au coude et au genou ───
  const longue = [1, 2, 4, 5, 9].includes(tenue), mBras = tenue === 4 ? couleur : tenue === 9 ? '#4b2bb0' : tenue === 2 ? couleur : tenue === 1 ? clair : haut, gros = longue ? 1.12 : 1, fem = tenue === 3 ? 0.9 : 1;
  for (const [s, b, a, m] of [[-1, 'bG', 'aG', 'mG'], [1, 'bD', 'aD', 'mD']]) {
    T(b, volume([[-0.548, 0.026 * gros, 0.024 * gros], [-0.5, 0.029 * gros, 0.027 * gros], [-0.4, 0.039 * gros, 0.037 * gros], [-0.32, 0.042 * gros, 0.04 * gros], [-0.285, 0.041 * gros, 0.04 * gros], [-0.25, 0.043 * gros, 0.041 * gros], [-0.15, 0.05 * gros * fem, 0.048 * gros * fem], [-0.05, 0.058 * fem, 0.056 * fem], [0.01, 0.058 * fem, 0.054 * fem], [0.045, 0.04, 0.036], [0.058, 0.012, 0.012]], { n: 18 }), (C, x, y, z) => { const yy = y - base(b)[2]; if (!longue && yy < -0.17) C.set(peau); else if (typeof mBras === 'function') mBras(C, x, y, z); else C.set(mBras); }, a, (x, y) => doux((base(b)[2] - LB + 0.045 - y) / 0.09));
    if (!longue) T(b, volume([[-0.185, 0.056, 0.055], [-0.06, 0.062, 0.06], [0.02, 0.06, 0.056]], { n: 18, bouche: false }), typeof mBras === 'function' ? couleur : mBras);
    if (tenue === 9) { T(a, volume([[-0.268, 0.034, 0.032], [-0.245, 0.034, 0.032]], { n: 16 }), '#fbfaff'); T(a, new THREE.SphereGeometry(0.007, 8, 6).translate(0, -0.256, s * 0.034), '#ffb84d'); }
    // main : paume vers le corps, pouce vers l'avant ; le présentateur serre son micro
    const serre = animateur && s > 0; T(m, new THREE.SphereGeometry(0.04, 14, 10).scale(1, 1.1, 0.52).translate(0, -0.012, 0), peau); T(m, volume([[0.0, 0.028, 0.02], [0.05, 0.023, 0.021]], { n: 14 }), peau);
    for (let i = 0; i < 4; i++) { const x = 0.026 - i * 0.0175, L = [0.03, 0.036, 0.034, 0.026][i]; T(m, pose(new THREE.CapsuleGeometry(0.0095, L, 3, 8), x, -0.058, -s * (serre ? 0.012 : 0.004), s * (serre ? 0.9 : 0.14)), peau); T(m, pose(new THREE.CapsuleGeometry(0.0088, L * 0.85, 3, 8), x, serre ? -0.05 : -0.092, -s * (serre ? 0.036 : 0.014), s * (serre ? 2.4 : 0.42)), peau); } T(m, pose(new THREE.CapsuleGeometry(0.0112, 0.036, 3, 8), 0.042, -0.026, -s * 0.012, s * 0.35, 0, 0.6), peau);
    if (serre) { T(m, cylindre(0.017, 0.013, 0.17, 0.02, -0.036, -0.022, 0, 0, -Math.PI / 2, 14), '#17142a'); T(m, cylindre(0.0185, 0.0185, 0.014, 0.098, -0.036, -0.022, 0, 0, -Math.PI / 2, 14), '#ffb84d'); T(m, new THREE.SphereGeometry(0.03, 14, 10).scale(1.1, 1, 1).translate(0.128, -0.036, -0.022), (C, x, y, z) => C.set('#9a97ad').multiplyScalar(0.75 + 0.35 * Math.sin(x * 900) * Math.sin(y * 900 + z * 900))); }
  }
  for (const [c, j, p] of [['cG', 'jG', 'pG'], ['cD', 'jD', 'pD']]) {
    T(c, volume([[-0.86, 0.05, 0.048], [-0.8, 0.052, 0.05], [-0.6, 0.061, 0.058, -0.004], [-0.49, 0.062, 0.06], [-0.45, 0.063, 0.061], [-0.4, 0.066, 0.063], [-0.2, 0.083, 0.078], [-0.03, 0.094, 0.085], [0.03, 0.08, 0.07]], { n: 18 }), tenue === 3 ? (C, x, y) => C.set(y < 0.5 ? peau : pant) : pant, j, (x, y) => doux((base(c)[2] - LC + 0.05 - y) / 0.1));
    const ch = animateur ? '#120d20' : ['#f4f1ff', '#ff5f7a', '#2c2a3a', '#ffd45c', '#45c9f0'][(graine * 3) % 5]; T(p, volume([[-0.08, 0.045, 0.036], [-0.03, 0.053, 0.044], [0.05, 0.046, 0.047], [0.12, 0.034, 0.042, -0.008], [0.17, 0.02, 0.028, -0.014], [0.19, 0.006, 0.01, -0.014]], { n: 18 }).rotateZ(-Math.PI / 2).translate(0, 0.002, 0), ch); T(p, boite(0.24, 0.02, 0.084, 0.05, -0.045, 0), animateur ? '#060410' : '#ece8f8');
  }
  // ─── tête ───
  const E = 1.25, tt = (g) => g.scale(E, E, E), blush = new THREE.Color('#e8604a'); const M = (g, c) => T('tete', tt(g), c);
  M(volume([[-0.13, 0.044, 0.046, 0.0], [-0.04, 0.048, 0.05, 0.002]], { n: 20 }), H(K.set(peau).multiplyScalar(0.9)));
  M(volume([[-0.078, 0.026, 0.028, 0.045], [-0.069, 0.054, 0.047, 0.038], [-0.042, 0.08, 0.069, 0.024], [0, 0.092, 0.08, 0.013], [0.045, 0.095, 0.083, 0.006], [0.09, 0.096, 0.083, 0], [0.14, 0.088, 0.076, -0.006], [0.175, 0.055, 0.05, -0.006], [0.19, 0.012, 0.012, -0.006]], { n: 34, carre: 0.96 }), (C, x, y, z) => { C.set(peau); const yy = (y - 1.725) / E, zz = z / E, xx = x / E; const r = Math.hypot(yy - 0.012, Math.abs(zz) - 0.05); if (xx > 0.03) C.lerp(blush, 0.26 * Math.max(0, 1 - r / 0.03)); });
  M(new THREE.SphereGeometry(0.0165, 12, 10).scale(1.05, 0.9, 1).translate(0.107, 0.018, 0), (C) => C.set(peau).lerp(blush, 0.14));
  for (const s of [-1, 1]) { M(new THREE.SphereGeometry(0.024, 12, 10).scale(0.7, 1.12, 0.45).translate(-0.004, 0.036, s * 0.084), H(K.set(peau).multiplyScalar(0.88))); M(new THREE.SphereGeometry(0.0205, 16, 12).translate(0.078, 0.055, s * 0.034), '#ffffff'); M(new THREE.SphereGeometry(0.0122, 14, 10).translate(0.0885, 0.055, s * 0.0335), animateur ? '#3b7f9c' : ['#4a2f1c', '#2f6f73', '#4f6a2c', '#241711'][graine % 4]); M(new THREE.SphereGeometry(0.0072, 10, 8).translate(0.0945, 0.055, s * 0.0335), '#0a0706'); M(new THREE.SphereGeometry(0.0032, 6, 6).translate(0.0995, 0.06, s * 0.0335 - 0.004), '#ffffff'); }
  const F = (os, g, c) => T(os, tt(g), c); for (const s of [-1, 1]) { F('paup', new THREE.SphereGeometry(0.0222, 16, 8, 0, 6.3, 0, 1.4).translate(0, 0, s * 0.034), H(K.set(peau).multiplyScalar(0.93))); F('sourc', pose(new THREE.CapsuleGeometry(0.0052, 0.028, 4, 8), 0, 0, s * 0.035, Math.PI / 2 + s * 0.16), animateur ? '#4a4048' : coiffe === 5 ? '#3a2a20' : poil); }
  { const g = new THREE.TorusGeometry(0.027, 0.0042, 6, 18, Math.PI * 0.9).rotateZ(Math.PI * 1.05).rotateY(Math.PI / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) - p.getZ(i) ** 2 * 7); F('sour', g, '#7d2f30'); } { const g = new THREE.SphereGeometry(0.026, 18, 16).scale(0.32, 0.8, 1.12), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, Math.min(p.getY(i), 0.007) + p.getZ(i) ** 2 * 5); g.computeVertexNormals(); F('bouche', g, (C, x, y) => C.set(y > 1.683 + 0.005 ? '#fff6f2' : y < 1.683 - 0.013 ? '#e0606c' : '#5a1420')); }
  // coiffures
  const calotte = (e = 1, b = -0.03, front = 2.35) => { M(volume([[b, 0.074 * e, 0.079 * e, -0.03], [0.03, 0.09 * e, 0.089 * e, -0.018], [0.1, 0.102 * e, 0.091 * e, -0.01]], { n: 22, ouvert: front }), poil); M(volume([[0.092, 0.103 * e, 0.09 * e, -0.005], [0.145, 0.097 * e, 0.086 * e, -0.008], [0.182, 0.064 * e, 0.06 * e, -0.01], [0.2, 0.012, 0.012, -0.01]], { n: 26 }), poil); };
  const boule = (r, x, y, z, ex = 1, ey = 1, ez = 1) => M(new THREE.SphereGeometry(r, 16, 12).scale(ex, ey, ez).translate(x, y, z), poil);
  if (coiffe !== 5) calotte(coiffe === 3 ? 1.05 : 1.03);
  if (coiffe === 0) { for (let i = 0; i < 5; i++) boule(0.03, 0.05 - i * 0.012, 0.165 + Math.sin(i) * 0.008, -0.055 + i * 0.027, 1.5, 0.75, 1); }
  if (coiffe === 1) { M(volume([[-0.2, 0.03, 0.075, -0.075], [-0.12, 0.042, 0.095, -0.062], [0, 0.06, 0.1, -0.04], [0.1, 0.07, 0.092, -0.03]], { n: 22 }), poil); for (const s of [-1, 1]) M(volume([[-0.19, 0.014, 0.012, 0.0], [-0.08, 0.026, 0.018, 0.012], [0.06, 0.03, 0.014, 0.02], [0.13, 0.03, 0.02, 0.02]], { n: 12 }).translate(0, 0, s * 0.088), poil); }
  if (coiffe === 2) { boule(0.052, -0.06, 0.2, 0); boule(0.034, 0.06, 0.145, 0.03, 1.2, 0.6, 1.5); }
  if (coiffe === 3) { for (let i = 0; i < 34; i++) { const a = i * 2.4, h = 1 - (i / 34) * 1.25, r = Math.sqrt(Math.max(0, 1 - h * h)), x = -0.03 + Math.cos(a) * r * 0.105, y = 0.085 + h * 0.115; if (x > 0.045 && y < 0.115) continue; boule(0.05, x, y, Math.sin(a) * r * 0.105); } }
  if (coiffe === 4) { for (let i = 0; i < 9; i++) boule(0.034, 0.066 - i * 0.017, 0.15 + Math.sin(i * 1.3) * 0.014, 0.05 - (i % 3) * 0.045, 1.2, 0.95, 1); boule(0.036, 0.075, 0.125, 0.045, 0.9, 1, 1.1); }
  if (coiffe === 6) { M(volume([[-0.075, 0.078, 0.094, -0.022], [-0.05, 0.088, 0.101, -0.02], [0.03, 0.097, 0.1, -0.016], [0.11, 0.1, 0.092, -0.01]], { n: 24, ouvert: 1.9 }), poil); M(boite(0.02, 0.04, 0.12, 0.085, 0.112, 0, 0, 0, -0.2), poil); }
  if (coiffe === 7) { boule(0.03, -0.11, 0.12, 0); M(volume([[-0.15, 0.012, 0.014, -0.15], [-0.08, 0.03, 0.034, -0.155], [0.03, 0.034, 0.036, -0.145], [0.11, 0.02, 0.022, -0.115]], { n: 16 }), poil); boule(0.034, 0.066, 0.142, -0.03, 1, 0.7, 1.7); }
  if (coiffe === 5 || (!animateur && graine % 8 === 2)) { M(volume([[-0.09, 0.03, 0.034, 0.04], [-0.072, 0.056, 0.052, 0.036], [-0.045, 0.079, 0.073, 0.022]], { n: 22 }), coiffe === 5 ? '#3a2a20' : poil); }
  if (animateur) { for (const s of [-1, 1]) M(volume([[0, 0.009, 0.01], [0.018, 0.0085, 0.011], [0.036, 0.004, 0.005]], { n: 10 }).rotateX(s * 1.75).translate(0.108, -0.006, s * 0.003), poil); }
  if (!animateur && graine % 5 === 3) for (const s of [-1, 1]) { M(new THREE.TorusGeometry(0.027, 0.0034, 6, 24).rotateY(Math.PI / 2).translate(0.102, 0.055, s * 0.034), '#241a3c'); M(boite(0.1, 0.005, 0.004, 0.05, 0.06, s * 0.082), '#241a3c'); M(boite(0.004, 0.004, 0.014, 0.104, 0.058, 0), '#241a3c'); }
  void R; void mt;

  // ─── assemblage ───
  const geos = [], C = new THREE.Color(); for (const [os, g0, c, os2, poids] of morceaux) { const g = g0.index ? g0.toNonIndexed() : g0, p = g.attributes.position, n = p.count, co = new Float32Array(n * 3), si = new Uint16Array(n * 4), sw = new Float32Array(n * 4); for (const a of Object.keys(g.attributes)) if (!['position', 'normal'].includes(a)) g.deleteAttribute(a); for (let i = 0; i < n; i++) { typeof c === 'function' ? c(C, p.getX(i), p.getY(i), p.getZ(i)) : C.set(c); C.toArray(co, i * 3); const w = os2 ? poids(p.getX(i), p.getY(i), p.getZ(i)) : 0; si[i * 4] = N0[os]; si[i * 4 + 1] = os2 ? N0[os2] : 0; sw[i * 4] = 1 - w; sw[i * 4 + 1] = w; } g.setAttribute('color', new THREE.BufferAttribute(co, 3)); g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); geos.push(g); }
  const tout = THREE.mergeGeometries(geos); geos.forEach((g) => g.dispose()); return tout;
}

// ─── Poses : écrivent les cibles dans D ; mains en mètres (corps face à +X), pd/pg : direction du pouce ───
const main = (o, x, y, z) => o.set(x, y, z);
const BUREAU = (D, t) => { main(D.d, 0.37, 1.235 + Math.sin(t * 1.3) * 0.004, 0.2); main(D.g, 0.37, 1.235, -0.2); D.pd.set(0.2, 0, -1); D.pg.set(0.2, 0, 1); };
const MICRO = (D, t) => { main(D.d, 0.205, 1.545 + Math.sin(t * 2.1) * 0.006, 0.1); D.pd.set(-0.32, 1, -0.32); };
const POSES = {
  repos(D, t) { main(D.d, 0.05, 0.95, 0.27); main(D.g, 0.05, 0.95, -0.27); D.pd.set(1, 0, 0); D.pg.set(1, 0, 0); },
  attente(D, t) { BUREAU(D, t); D.sou = 0.6; },
  reflechir(D, t, P) { main(D.d, 0.155, 1.585 + Math.sin(t * 2) * 0.006, 0.045); D.pd.set(0.1, 0.4, -1); main(D.g, 0.27, 1.24, 0.06); D.pg.set(0.6, 0.3, 1); D.roul = 0.1 * Math.sin(t * 0.7 + P); D.tang = 0.13 + 0.06 * Math.sin(t * 0.9); D.sou = 0.05; D.sourc = 0.011; D.pen = 0.03; },
  chercher(D, t, P) { BUREAU(D, t); main(D.d, 0.3 + 0.02 * Math.sin(t * 9), 1.27, 0.12); main(D.g, 0.3, 1.27, -0.12); D.tang = -0.26 + 0.06 * Math.sin(t * 1.1 + P); D.sou = 0.2; D.pen = 0.07; },
  valider(D, t) { BUREAU(D, t); const k = Math.sin(borne(t / 0.42) * Math.PI); main(D.d, 0.4 - 0.02 * k, 1.27 + 0.2 * Math.sin(borne(t / 0.2) * Math.PI), 0.22 - 0.02 * k); D.pen = 0.1 * k; D.sou = 1; D.tang = -0.1; },
  confiant(D, t) { main(D.d, 0.03, 1.09, 0.265); main(D.g, 0.03, 1.09, -0.265); D.pd.set(-0.4, 0.2, -1); D.pg.set(-0.4, 0.2, 1); D.sou = 1; D.pen = -0.04; D.roul = 0.05 * Math.sin(t * 0.8); D.tour = 0.06 * Math.sin(t * 0.6); },
  suspense(D, t, P) { const tr = Math.sin(t * 21 + P) * 0.004; main(D.d, 0.2, 1.47 + tr, 0.028); main(D.g, 0.2, 1.47 - tr, -0.028); D.pd.set(-0.5, 1, -0.2); D.pg.set(-0.5, 1, 0.2); D.pen = 0.13; D.sou = -0.35; D.sourc = 0.014; D.bou = 0.08; D.rou = Math.sin(t * 1.7 + P) * 0.03; },
  joie(D, t, P) { const b = t * 7.4 + P, s = Math.abs(Math.sin(b)); D.saut = s * 0.17; main(D.d, 0.09, 2.02 + s * 0.06, 0.33 + 0.05 * Math.sin(b * 2)); main(D.g, 0.09, 2.02 + s * 0.06, -0.33 - 0.05 * Math.sin(b * 2)); D.pd.set(-0.4, 0, -1); D.pg.set(-0.4, 0, 1); D.sou = 1; D.bou = 0.85; D.sourc = 0.014; D.pen = -0.05; D.gen = 1 - s; },
  poing(D, t, P) { const k = Math.abs(Math.sin(t * 5 + P)); BUREAU(D, t); main(D.d, 0.2, 1.62 + 0.13 * k, 0.24); D.pd.set(-0.6, 0.3, -1); D.sou = 1; D.bou = 0.4; D.saut = 0.03 * k; },
  applaudir(D, t, P) { const k = Math.abs(Math.sin(t * 9.5 + P)); main(D.d, 0.29, 1.43, 0.018 + 0.1 * k); main(D.g, 0.29, 1.43, -0.018 - 0.1 * k); D.pd.set(-0.3, 1, 0); D.pg.set(-0.3, 1, 0); D.sou = 0.9; D.rou = 0.03 * Math.sin(t * 2 + P); },
  decu(D, t, P) { const a = doux((t - 0.25) / 0.5) * (1 - doux((t - 3.2) / 0.8)); BUREAU(D, t); D.d.lerp(new THREE.Vector3(0.165, 1.79, 0.035), a); if (a > 0.5) D.pd.set(-0.4, 0.5, -0.8); D.tang = -0.3; D.pen = 0.09; D.sou = -0.8; D.sourc = 0.005; D.roul = 0.07 * Math.sin(t * 3.2 + P) * Math.exp(-t * 0.4); },
  hausser(D, t) { const k = Math.sin(borne(t / 1.5) * Math.PI); BUREAU(D, t); D.d.lerp(new THREE.Vector3(0.2, 1.4, 0.45), k); D.g.lerp(new THREE.Vector3(0.2, 1.4, -0.45), k); D.pd.set(-0.2, 0.3, 1); D.pg.set(-0.2, 0.3, -1); D.roul = 0.14 * k; D.sou = -0.25; D.sourc = 0.014 * k; },
  saluer(D, t, P) { BUREAU(D, t); main(D.d, 0.16, 1.93, 0.3 + 0.09 * Math.sin(t * 8 + P)); D.pd.set(-0.2, 0.2, -1); D.sou = 1; D.bou = 0.25; },
  // présentateur
  ecouter(D, t) { main(D.d, 0.24, 1.3, 0.14); D.pd.set(0.5, 1, -0.4); main(D.g, 0.06, 0.96, -0.27); D.pg.set(1, 0, 0); D.sou = 0.7; D.tour = 0.05 * Math.sin(t * 0.5); },
  parler(D, t) { MICRO(D, t); const a = t * 1.9; main(D.g, 0.3 + 0.05 * Math.sin(a), 1.3 + 0.1 * Math.sin(a * 1.27 + 1), -0.26 - 0.09 * Math.sin(a * 0.8)); D.pg.set(0.2, 0.7 + 0.4 * Math.sin(a * 0.9), -0.7); D.tour = 0.09 * Math.sin(t * 0.8); D.roul = 0.05 * Math.sin(t * 1.4); D.tang = 0.04 * Math.sin(t * 2.7); D.sou = 0.6; },
  montrer(D, t, P, S) { MICRO(D, t); D.vise = true; D.pg.set(0, 1, 0); D.sou = 0.9; D.sourc = 0.008; D.pen = 0.03 * Math.sin(t * 1.5); },
  suspensePres(D, t) { MICRO(D, t); main(D.g, 0.25, 1.68 + 0.02 * Math.sin(t * 3), -0.17); D.pg.set(-0.5, 0.2, 1); D.pen = 0.12; D.sou = 0.1; D.sourc = 0.014; D.tang = -0.05; },
  accueillir(D, t) { MICRO(D, t); const k = doux(t / 0.6); main(D.g, 0.22, 1.5 + 0.06 * Math.sin(t * 2), -0.3 - 0.28 * k); D.pg.set(-0.2, 1, -0.1); D.sou = 1; D.pen = -0.05; D.sourc = 0.01; },
  rire(D, t) { const b = Math.sin(t * 17) * Math.exp(-Math.max(0, t - 1.6)); main(D.d, 0.24, 1.33, 0.15); D.pd.set(0.4, 1, -0.4); main(D.g, 0.17, 1.24, -0.05); D.pg.set(0.2, 0.6, 1); D.saut = 0.012 * Math.max(0, b); D.tang = 0.2 * Math.exp(-Math.max(0, t - 1.8)); D.bou = 0.55 + 0.25 * b; D.sou = 1; D.pen = -0.05 + 0.02 * b; },
};

const t1 = V(), t2 = V(), t3 = V(), cp = V(), mp = V(), xa = V(), ya = V(), za = V(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), mB = new THREE.Matrix4();
function plier(a, b, l1, l2, pole, out) { t1.subVectors(b, a); let d = t1.length(); const m = (l1 + l2) * 0.997; if (d > m) { t1.multiplyScalar(m / d); b.copy(a).add(t1); d = m; } t1.divideScalar(d || 1e-3); const x = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - x * x)); t2.copy(pole).addScaledVector(t1, -pole.dot(t1)).normalize(); return out.copy(a).addScaledVector(t1, x).addScaledVector(t2, h); }

export function creerPersonne({ couleur = '#ff6b6b', graine = 0, animateur = false }) {
  if (!matiere) matiere = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62 }); matiere.userData.matiere = { matiere: 'tissu', relief: 0.35, usure: 0.3, lisere: [0.75, 0.7, 1, 0.35] }; usages++;
  const racine = new THREE.Group(), geo = construire({ couleur, graine, animateur }), os = OS.map(([n]) => { const b = new THREE.Bone(); b.name = n; racine.add(b); return b; }), inv = OS.map(([, x, y, z]) => new THREE.Matrix4().makeTranslation(-x, -y, -z)), sq = new THREE.Skeleton(os, inv), mesh = new THREE.SkinnedMesh(geo, matiere); mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = true; racine.add(mesh); mesh.bind(sq, new THREE.Matrix4()); racine.scale.setScalar(ECH * (animateur ? 1.04 : 0.96 + (hasard(graine + 3)() * 0.08))); racine.rotation.order = 'YXZ';
  const B = Object.fromEntries(OS.map(([n], i) => [n, os[i]])), phase = hasard(graine * 7 + 1)() * 9, champs = ['pen', 'tour', 'roul', 'rou', 'tang', 'saut', 'bou', 'sou', 'sourc', 'gen'], D = { d: V(), g: V(), pd: V(), pg: V(), vise: false }, A = { d: V(0.05, 0.95, 0.27), g: V(0.05, 0.95, -0.27), pd: V(1, 0, 0), pg: V(1, 0, 0), yaw: 0, tan: 0 }; for (const c of champs) D[c] = A[c] = 0;
  let nom = 'repos', tp = 0, T = phase, regard = null, vise = null, parle = 0, cligne = 1 + phase % 3, cap = 0, route = null, pas = 0, marche = 0, suite = null, vif = 9;
  const API = {
    groupe: racine, get pose() { return nom; }, get enRoute() { return !!route; },
    prendre(n, { vers = null, vitesse = 9, puis = null, apres = 0 } = {}) { suite = puis ? { n: puis, t: apres } : null; vise = vers; if (n === nom) return; nom = n; tp = 0; vif = vitesse; },
    regarder(p) { regard = p; }, tourner(a, net) { cap = a; if (net) racine.rotation.y = a - Math.PI / 2; }, parler(s) { parle = s; }, taire() { parle = 0; },
    placer(x, y, z, a) { route = null; marche = 0; racine.position.set(x, y, z); API.tourner(a, true); },
    // marche jusqu'à (x, z) puis se tourne vers a ; y : hauteur d'arrivée (estrade)
    aller(x, y, z, a, fin) { route = { x, y, z, a, fin }; },
    tete(out) { return B.tete.getWorldPosition(out); },
    maj(dt) {
      T += dt; tp += dt; if (suite && tp > suite.t) { const s = suite; suite = null; API.prendre(s.n); }
      for (const c of champs) D[c] = 0; D.vise = false; POSES[nom](D, tp, phase, API);
      // déplacement
      let but = cap, v = 0; if (route) { const dx = route.x - racine.position.x, dz = route.z - racine.position.z, d = Math.hypot(dx, dz); v = Math.min(1.75, 0.5 + d * 1.6); if (d < 0.05) { racine.position.set(route.x, route.y, route.z); cap = route.a; const f = route.fin; route = null; v = 0; f?.(); } else { const k = Math.min(1, (v * dt) / d); racine.position.x += dx * k; racine.position.z += dz * k; racine.position.y += (route.y - racine.position.y) * Math.min(1, d < 0.9 ? dt * 7 : 0); if (d > 0.35) but = Math.atan2(dx, dz); else but = route.a; } }
      marche += ((v > 0.1 ? 1 : 0) - marche) * Math.min(1, dt * 8); pas += dt * (v > 0.1 ? v * 5.4 : 0); let da = but - (racine.rotation.y + Math.PI / 2); da = Math.atan2(Math.sin(da), Math.cos(da)); racine.rotation.y += da * (1 - Math.exp(-dt * 5)); if (marche > 0.02) { const s = Math.sin(pas); if (!animateur) { t1.set(0.03 + s * 0.2, 0.99, 0.24); D.d.lerp(t1, marche); } t1.set(0.03 - s * 0.2, 0.99, -0.24); D.g.lerp(t1, marche); D.pg.lerp(t2.set(1, 0, 0), marche); }
      const k = 1 - Math.exp(-dt * vif), kd = 1 - Math.exp(-dt * vif * 1.8); vif += (9 - vif) * Math.min(1, dt); for (const c of champs) A[c] += (D[c] - A[c]) * (c === 'saut' ? kd : k);
      // bras tendu vers une cible du plateau
      if (D.vise && vise) { racine.updateMatrixWorld(); t1.copy(vise); racine.worldToLocal(t1); t2.set(0, 1.525, -0.2); t1.sub(t2).normalize(); D.g.copy(t2).addScaledVector(t1, 0.53); D.g.y += Math.sin(T * 2.2) * 0.012; D.tour = borne(Math.atan2(-t1.z, t1.x) * 0.3, -0.45, 0.45); A.tour += (D.tour - A.tour) * k; }
      A.d.lerp(D.d, k); A.g.lerp(D.g, k); A.pd.lerp(D.pd, k); A.pg.lerp(D.pg, k);
      // regard
      let yaw = 0.25 * Math.sin(T * 0.37), tan = 0; if (regard) { racine.updateMatrixWorld(); t1.copy(regard); racine.worldToLocal(t1); t1.y -= 1.78; yaw = borne(Math.atan2(-t1.z, t1.x), -1.25, 1.25); tan = borne(Math.atan2(t1.y, Math.hypot(t1.x, t1.z)), -0.5, 0.6); } yaw += Math.sin(T * 0.71) * 0.04; const kr = 1 - Math.exp(-dt * 5); A.yaw += (yaw - A.yaw) * kr; A.tan += (tan + D.tang - A.tan) * kr;

      // ─── corps ───
      const souffle = Math.sin(T * 1.6), poids = Math.sin(T * 0.45) * 0.014 * (1 - marche), rebond = Math.abs(Math.sin(pas)) * 0.03 * marche, yB = 1.0 + souffle * 0.002 + A.saut + rebond - A.gen * 0.05 - marche * 0.02, tour = A.tour + A.yaw * 0.3;
      B.bassin.position.set(-0.01 - A.pen * 0.2, yB, poids); B.bassin.rotation.set(0, tour * 0.25 + Math.sin(pas) * 0.1 * marche, 0); B.torse.position.set(-0.01 - A.pen * 0.2, yB + 0.095, poids); B.torse.rotation.set(A.rou + poids * 1.2, tour - Math.sin(pas) * 0.12 * marche, -A.pen - 0.02); B.torse.scale.set(1 + souffle * 0.014, 1, 1 + souffle * 0.007); B.torse.updateMatrix();
      t1.set(0.005, 0.622, 0).applyMatrix4(B.torse.matrix); B.tete.position.copy(t1); B.tete.rotation.set(-A.roul, A.yaw, A.tan - A.pen * 0.25, 'YZX'); B.tete.updateMatrix();
      // visage : clignement, parole, sourire
      cligne -= dt; if (cligne < -0.14) cligne = 1.4 + Math.random() * 3.6; const fer = cligne < 0 ? Math.sin((-cligne / 0.14) * Math.PI) : 0; parle = Math.max(0, parle - dt); const mot = parle > 0 ? borne(0.35 + 0.45 * Math.sin(T * 19) * Math.sin(T * 7.3) + 0.25 * Math.sin(T * 31)) : 0, ouv = Math.max(A.bou, mot * 0.75), rel = (b, i, dy = 0) => { t1.set(OS[i][1], OS[i][2] - 1.725 + dy, 0).applyMatrix4(B.tete.matrix); b.position.copy(t1); b.quaternion.copy(B.tete.quaternion); };
      rel(B.paup, N0.paup); B.paup.quaternion.multiply(q1.setFromAxisAngle(za.set(0, 0, 1), melange(0.62, -0.72, fer))); rel(B.sourc, N0.sourc, A.sourc + mot * 0.004); rel(B.sour, N0.sour, A.sou < 0 ? -0.022 : 0); const sv = ouv > 0.22 ? 0.001 : 1; B.sour.scale.set(sv, sv * (Math.abs(A.sou) < 0.12 ? 0.12 : A.sou), sv * (0.75 + 0.35 * Math.abs(A.sou))); rel(B.bouche, N0.bouche, 0.012 * A.sou - ouv * 0.008); B.bouche.scale.set(1, Math.max(0.02, ouv * 1.25), 0.75 + 0.35 * Math.max(0, A.sou) - mot * 0.2); if (ouv <= 0.22) B.bouche.scale.setScalar(0.001);
      // bras
      for (const [s, h, p, b, a, m] of [[-1, A.g, A.pg, B.bG, B.aG, B.mG], [1, A.d, A.pd, B.bD, B.aD, B.mD]]) {
        t3.set(0, 0.41 + souffle * 0.004 + Math.max(0, h.y - 1.75) * 0.12, s * 0.182).applyMatrix4(B.torse.matrix); b.position.copy(t3); mp.copy(h); mp.y += A.saut; plier(b.position, mp, LB, LA + 0.04, cp.set(-0.6, -0.75, s * 0.32), a.position); xa.subVectors(a.position, b.position).normalize(); b.quaternion.setFromUnitVectors(BAS, xa); ya.subVectors(mp, a.position).normalize(); a.quaternion.copy(q2.setFromUnitVectors(xa, ya)).multiply(b.quaternion); m.position.copy(mp);
        ya.negate(); xa.copy(p).addScaledVector(ya, -p.dot(ya)); if (xa.lengthSq() < 1e-4) xa.set(ya.y, -ya.x, 0); xa.normalize(); za.crossVectors(xa, ya); m.quaternion.setFromRotationMatrix(mB.makeBasis(xa, ya, za));
      }
      // jambes
      for (const [s, c, j, p] of [[-1, B.cG, B.jG, B.pG], [1, B.cD, B.jD, B.pD]]) { const f = pas + (s > 0 ? Math.PI : 0), av = Math.sin(f) * 0.24 * marche, lev = Math.max(0, Math.cos(f)) * 0.1 * marche; c.position.set(-0.005, yB - 0.055, s * 0.09 + poids); mp.set((s > 0 ? -0.03 : 0.03) * (1 - marche) + av, 0.1 + lev + Math.max(0, A.saut - 0.02), s * (0.115 - marche * 0.03)); plier(c.position, mp, LC, LJ, cp.set(1, 0.05, s * 0.16), j.position); xa.subVectors(j.position, c.position).normalize(); c.quaternion.setFromUnitVectors(BAS, xa); ya.subVectors(mp, j.position).normalize(); j.quaternion.copy(q2.setFromUnitVectors(xa, ya)).multiply(c.quaternion); p.position.set(mp.x + 0.01, mp.y - 0.035, mp.z); p.rotation.set(0, -s * 0.22 * (1 - marche), -Math.sin(f) * 0.25 * marche - Math.max(0, A.saut) * 1.5); }
    },
    detruire() { racine.parent?.remove(racine); geo.dispose(); sq.dispose(); if (!--usages) { matiere.dispose(); matiere = null; } },
  };
  void Y; return API;
}
