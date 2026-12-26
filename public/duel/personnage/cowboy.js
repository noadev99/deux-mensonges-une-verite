// 🤠 Le cow-boy : corps, vêtements, revolver. Il regarde vers +X ; sa main droite est du côté +Z.
// Son bras armé est piloté par un seul nombre : l'angle réel du bras du joueur (0 = le long du corps, 90 = à l'horizontale).
import * as THREE from '../../golf/vendor/three.js';
import { borne, boite, creerLot, cylindre, doux, hasard, melange, pose, textures, volume } from '../moteur/matieres.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), RAD = Math.PI / 180, Y = V(0, 1, 0);
const TENUES = [
  { manteau: '#5b3d28', pantalon: '#39322f', chapeau: '#4a3020', botte: '#3b2417', peau: '#d9a27c', poil: '#3a2417' }, { manteau: '#2c2a30', pantalon: '#4b4136', chapeau: '#1e1c20', botte: '#241a16', peau: '#c98d66', poil: '#17120f' },
  { manteau: '#8d6f4c', pantalon: '#2f3a4d', chapeau: '#c4ab80', botte: '#5a3520', peau: '#e8b894', poil: '#a5602c' }, { manteau: '#4d5141', pantalon: '#5e4a35', chapeau: '#6d5638', botte: '#2c1d14', peau: '#8a5a3c', poil: '#120d0b' },
  { manteau: '#6e2f24', pantalon: '#2c2826', chapeau: '#2b2020', botte: '#452a1a', peau: '#dcae8a', poil: '#77706a' }, { manteau: '#3a4756', pantalon: '#6b5a44', chapeau: '#8b8478', botte: '#3a2a20', peau: '#6b4430', poil: '#0e0b0a' },
];
export function creerRevolver() {
  const g = new THREE.Group(), l = creerLot(), acier = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.85, roughness: 0.32 }), bois = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45 });
  const a = '#8d939c', b = '#5c6068'; l.mettre(acier, cylindre(0.0105, 0.0115, 0.19, 0.175, 0.052, 0, 0, 0, Math.PI / 2, 14), a); l.mettre(acier, cylindre(0.006, 0.006, 0.15, 0.165, 0.033, 0.004, 0, 0, Math.PI / 2, 8), b); l.mettre(acier, boite(0.012, 0.012, 0.004, 0.262, 0.067, 0), a);
  l.mettre(acier, cylindre(0.023, 0.023, 0.048, 0.052, 0.045, 0, 0, 0, Math.PI / 2, 18), b); for (let i = 0; i < 6; i++) l.mettre(acier, cylindre(0.005, 0.005, 0.03, 0.062, 0.045 + Math.sin(i * 1.047) * 0.022, Math.cos(i * 1.047) * 0.022, 0, 0, Math.PI / 2, 6), '#24262b');
  l.mettre(acier, boite(0.1, 0.01, 0.018, 0.05, 0.073, 0), a); l.mettre(acier, boite(0.035, 0.055, 0.02, 0.01, 0.043, 0), a); l.mettre(acier, boite(0.07, 0.012, 0.016, 0.055, 0.017, 0), a); l.mettre(acier, new THREE.TorusGeometry(0.019, 0.003, 6, 16).translate(0.035, 0, 0), '#b08a45'); l.mettre(acier, boite(0.004, 0.022, 0.005, 0.034, 0.003, 0, 0, 0, 0.3), b); l.mettre(acier, boite(0.012, 0.034, 0.009, -0.012, 0.078, 0, 0, 0, 0.5), b);
  l.mettre(bois, volume([[-0.075, 0.024, 0.015, -0.026], [-0.06, 0.021, 0.015, -0.02], [-0.02, 0.016, 0.013, -0.004], [0.03, 0.017, 0.012, 0.002]], { n: 14 }), '#6b3a1e'); l.fondre(g); g.userData.bouche = V(0.275, 0.052, 0); g.userData.m = [acier, bois]; return g;
}
// deux os vers une cible ; le coude ou le genou part vers « pole »
const t1 = V(), t2 = V(), t3 = V(), q1 = new THREE.Quaternion();
function plier(a, b, l1, l2, pole, out) { t1.subVectors(b, a); let d = t1.length(); const m = (l1 + l2) * 0.998; if (d > m) { t1.multiplyScalar(m / d); b.copy(a).add(t1); d = m; } t1.divideScalar(d || 1e-3); const x = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - x * x)); t2.copy(pole).addScaledVector(t1, -pole.dot(t1)).normalize(); return out.copy(a).addScaledVector(t1, x).addScaledVector(t2, h); }
// suite de positions clés [instant, x, y, z, angle] → position adoucie
function cles(L, t, out) { let i = 0; while (i < L.length - 1 && t > L[i + 1][0]) i++; const a = L[i], b = L[Math.min(i + 1, L.length - 1)], k = b === a ? 1 : doux((t - a[0]) / (b[0] - a[0])); out.set(melange(a[1], b[1], k), melange(a[2], b[2], k), melange(a[3], b[3], k)); return melange(a[4] || 0, b[4] || 0, k); }

export function creerCowboy({ couleur = '#c0392b', graine = 1, gaucher = false }) {
  const T = textures(), R = hasard(graine * 97 + 5), S = TENUES[graine % TENUES.length], jeter = [], perso = new THREE.Color(couleur), foulard = `#${perso.clone().lerp(new THREE.Color('#7a2a20'), 0.12).getHexString()}`, gilet = `#${perso.clone().multiplyScalar(0.55).lerp(new THREE.Color('#40302a'), 0.35).getHexString()}`;
  const mat = (o) => { const m = new THREE.MeshStandardMaterial({ vertexColors: true, ...o }); jeter.push(m); return m; };
  const tissu = mat({ roughness: 0.95, bumpMap: T.tissu, bumpScale: 0.7 }), cuir = mat({ roughness: 0.62, bumpMap: T.cuir, bumpScale: 1.1 }), chair = mat({ roughness: 0.58 }), brillant = mat({ roughness: 0.28, metalness: 0.8 }), oeil = mat({ roughness: 0.12 }), pan = mat({ roughness: 0.92, side: THREE.DoubleSide, bumpMap: T.cuir, bumpScale: 1 });
  const racine = new THREE.Group(), corps = new THREE.Group(); racine.add(corps); if (gaucher) racine.scale.z = -1;
  const G = () => { const g = new THREE.Group(); corps.add(g); return g; }, C = new THREE.Color();
  const bassin = G(), torse = G(), tete = G(), l = creerLot();
  const usure = (c, s = 0.2) => (K, x, y, z) => K.set(c).multiplyScalar(1 - s / 2 + s * (0.5 + 0.5 * Math.sin(x * 37 + y * 23) * Math.sin(z * 31 - y * 41)));

  // ─── Bassin : pantalon, ceinture, cartouchière, étui ───
  l.mettre(tissu, volume([[-0.13, 0.115, 0.165], [-0.02, 0.135, 0.18], [0.07, 0.125, 0.168], [0.12, 0.12, 0.16]], { n: 28, carre: 0.9 }), usure(S.pantalon)); l.mettre(cuir, volume([[0.07, 0.137, 0.178], [0.115, 0.135, 0.175]], { n: 28, bouche: false }), '#2c1a10'); l.mettre(brillant, boite(0.018, 0.055, 0.075, 0.137, 0.092, 0), '#d2a64c'); l.mettre(cuir, boite(0.02, 0.032, 0.048, 0.141, 0.092, 0), '#2c1a10');
  const biais = (g) => pose(g, 0, 0.012, 0, 0.17); l.mettre(cuir, biais(volume([[-0.028, 0.148, 0.194], [0.028, 0.148, 0.192]], { n: 30, bouche: false })), '#5e3620'); for (let i = 0; i < 26; i++) { const a = 1.0 + i * 0.17; l.mettre(brillant, biais(cylindre(0.0065, 0.0065, 0.05, Math.cos(a) * 0.153, 0.004, -Math.sin(a) * 0.199, 0, 0, 0, 6)), '#c99a45'); }
  const et = (g) => g.translate(0.012, -0.1, 0.222); l.mettre(cuir, et(volume([[-0.215, 0.012, 0.01, 0], [-0.2, 0.03, 0.026, 0], [-0.08, 0.04, 0.033, 0], [0.02, 0.05, 0.037, 0], [0.09, 0.056, 0.037, 0.004]], { n: 18, bouche: false })), usure('#6b3d22')); l.mettre(cuir, et(boite(0.095, 0.17, 0.008, 0, 0.09, -0.03)), '#54301b'); l.mettre(brillant, et(new THREE.SphereGeometry(0.011, 8, 6).translate(0.02, 0.03, 0.032)), '#c9ccd2'); l.mettre(cuir, et(cylindre(0.003, 0.003, 0.09, -0.01, -0.24, 0)), '#2c1a10'); l.fondre(bassin);
  // ─── Torse : chemise, gilet, manteau ouvert, foulard ───
  l.mettre(tissu, volume([[0, 0.12, 0.155], [0.14, 0.13, 0.165], [0.3, 0.145, 0.185], [0.42, 0.135, 0.185], [0.49, 0.1, 0.13], [0.53, 0.062, 0.07]], { n: 28, carre: 0.92 }), usure('#d8ccb4', 0.12)); l.mettre(tissu, volume([[-0.03, 0.134, 0.168], [0.14, 0.142, 0.176], [0.3, 0.157, 0.193], [0.42, 0.145, 0.188], [0.475, 0.115, 0.15]], { n: 28, ouvert: 0.42, carre: 0.92 }), usure(gilet)); for (let i = 0; i < 5; i++) for (const s of [1]) l.mettre(brillant, new THREE.SphereGeometry(0.0075, 8, 6).translate(0.146 + (i > 1 ? 0.012 : 0) - (i > 3 ? 0.01 : 0), 0.03 + i * 0.075, -s * 0.045), '#d8b25a');
  l.mettre(brillant, new THREE.TorusGeometry(0.055, 0.0025, 5, 20, Math.PI).rotateZ(Math.PI).rotateY(Math.PI / 2).translate(0.152, 0.14, 0.045), '#e0b850');   // chaîne de montre
  l.mettre(pan, volume([[-0.06, 0.158, 0.19, -0.012], [0.14, 0.165, 0.2, -0.012], [0.3, 0.176, 0.215, -0.008], [0.41, 0.165, 0.222, -0.006], [0.465, 0.13, 0.185, -0.008], [0.505, 0.095, 0.115, -0.014]], { n: 32, ouvert: 1.55, carre: 0.92 }), usure(S.manteau)); for (const s of [-1, 1]) { l.mettre(cuir, boite(0.009, 0.17, 0.055, 0.134, 0.35, s * 0.128, 0, s * -0.7, s * 0.05), usure(S.manteau, 0.1)); }
  l.mettre(tissu, volume([[0.46, 0.112, 0.118, 0.01], [0.49, 0.096, 0.102, 0.01], [0.53, 0.073, 0.077, 0.008], [0.56, 0.064, 0.068, 0.006]], { n: 24 }), usure(foulard, 0.3)); l.mettre(tissu, volume([[0.31, 0.006, 0.006, 0.158], [0.35, 0.012, 0.035, 0.156], [0.41, 0.02, 0.075, 0.138], [0.47, 0.035, 0.1, 0.09], [0.5, 0.03, 0.09, 0.07]], { n: 18 }), usure(foulard, 0.3)); l.mettre(brillant, pose(new THREE.CylinderGeometry(0.027, 0.027, 0.006, 5), 0.166, 0.33, 0.1, 0, 0, Math.PI / 2 - 0.1), '#e3bd5c'); l.fondre(torse);
  // ─── Tête ───
  const pe = S.peau, ombre = `#${C.set(pe).multiplyScalar(0.72).getHexString()}`, barbe = graine % 3 !== 1;
  l.mettre(chair, volume([[-0.12, 0.052, 0.055, 0.005], [-0.05, 0.056, 0.06, 0.004]], { n: 20 }), pe); l.mettre(chair, volume([[-0.075, 0.03, 0.03, 0.062], [-0.066, 0.056, 0.045, 0.047], [-0.04, 0.078, 0.064, 0.03], [0, 0.09, 0.074, 0.016], [0.045, 0.094, 0.079, 0.008], [0.09, 0.096, 0.081, 0], [0.14, 0.088, 0.075, -0.006], [0.175, 0.055, 0.05, -0.006], [0.19, 0.012, 0.012, -0.006]], { n: 32, carre: 0.95 }), (K, x, y, z) => { K.set(pe); if (barbe && y < 0.012 && x > -0.01) K.lerp(new THREE.Color(S.poil), 0.42 * borne((0.012 - y) / 0.03)); if (y > 0.0 && y < 0.05 && Math.abs(z) > 0.035 && x > 0.05) K.lerp(new THREE.Color('#c8583e'), 0.16); if (y > 0.055 && y < 0.082 && x > 0.06) K.multiplyScalar(0.86); });
  l.mettre(chair, volume([[-0.004, 0.017, 0.021, 0.106], [0.01, 0.024, 0.02, 0.107], [0.035, 0.015, 0.0125, 0.1], [0.068, 0.009, 0.01, 0.092]], { n: 14 }), (K, x, y) => K.set(pe).multiplyScalar(y < 0.004 ? 0.75 : 1.03)); for (const s of [-1, 1]) {
    l.mettre(chair, new THREE.SphereGeometry(0.026, 12, 10).scale(0.75, 1.15, 0.4).translate(-0.004, 0.045, s * 0.082), ombre); l.mettre(oeil, new THREE.SphereGeometry(0.0155, 16, 12).translate(0.079, 0.064, s * 0.032), '#f4eee2'); l.mettre(oeil, new THREE.SphereGeometry(0.0082, 12, 10).translate(0.0885, 0.063, s * 0.0315), ['#4a3020', '#3e6b6e', '#5b6b34', '#241711'][graine % 4]); l.mettre(oeil, new THREE.SphereGeometry(0.0045, 8, 8).translate(0.0935, 0.063, s * 0.0315), '#0a0706');
    l.mettre(chair, new THREE.SphereGeometry(0.0172, 16, 10, 0, 6.3, 0, 1.32).rotateZ(-0.12).translate(0.079, 0.0645, s * 0.032), ombre); l.mettre(chair, new THREE.SphereGeometry(0.0168, 16, 8, 0, 6.3, 2.25, 0.9).translate(0.079, 0.064, s * 0.032), pe);
    l.mettre(chair, pose(new THREE.CapsuleGeometry(0.0062, 0.03, 4, 8), 0.0915, 0.087, s * 0.032, Math.PI / 2 + s * 0.24), S.poil); l.mettre(chair, boite(0.03, 0.085, 0.014, -0.005, 0.02, s * 0.074), S.poil);
  }
  l.mettre(chair, boite(0.008, 0.006, 0.042, 0.1, -0.026, 0), '#7d3b30'); const mou = graine % 4; if (mou !== 2) for (const s of [-1, 1]) { const m = volume(mou === 1 ? [[0, 0.011, 0.011], [0.022, 0.011, 0.013], [0.045, 0.007, 0.009, -0.012], [0.06, 0.002, 0.003, -0.018]] : [[0, 0.011, 0.01], [0.02, 0.013, 0.015], [0.04, 0.01, 0.012, -0.014], [0.062, 0.006, 0.006, -0.02], [0.082, 0.002, 0.002, -0.012]], { n: 10 }).rotateX(s * (mou === 1 ? 1.75 : 2.05)); l.mettre(chair, m.translate(0.108, -0.011, s * 0.003), S.poil); }
  if (graine % 3 === 2) l.mettre(chair, volume([[-0.125, 0.012, 0.016, 0.088], [-0.1, 0.03, 0.035, 0.072], [-0.07, 0.045, 0.05, 0.058], [-0.045, 0.04, 0.045, 0.066]], { n: 16 }), usure(S.poil, 0.4)); l.mettre(chair, volume([[-0.03, 0.07, 0.074, -0.034], [0.03, 0.088, 0.085, -0.02], [0.1, 0.1, 0.087, -0.011]], { n: 20, ouvert: 2.3 }), usure(S.poil, 0.4)); l.mettre(chair, volume([[0.098, 0.099, 0.086, -0.006], [0.145, 0.093, 0.08, -0.008], [0.18, 0.06, 0.055, -0.01], [0.196, 0.01, 0.01, -0.01]], { n: 24 }), usure(S.poil, 0.4)); l.fondre(tete);
  // chapeau : bord relevé sur les côtés, calotte pincée
  const chapeau = new THREE.Group(); { const f = usure(S.chapeau, 0.25), br = new THREE.RingGeometry(0.08, 0.2, 48, 8).rotateX(-Math.PI / 2), p = br.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), r = Math.hypot(x, z), k = borne((r - 0.09) / 0.11); p.setXYZ(i, x * 1.12, k * k * (0.075 * (z / r) ** 2 - 0.035 * (x / r) ** 2) + Math.sin(i * 1.7) * 0.0006, z * 0.95); } br.computeVertexNormals(); const db = br.clone().translate(0, -0.006, 0), id = db.index.array; for (let i = 0; i < id.length; i += 3) [id[i], id[i + 1]] = [id[i + 1], id[i]]; db.computeVertexNormals(); l.mettre(cuir, br, f); l.mettre(cuir, db, f); { const o = new THREE.TorusGeometry(0.2, 0.0042, 6, 60).rotateX(Math.PI / 2), q = o.attributes.position; for (let i = 0; i < q.count; i++) { const x = q.getX(i), z = q.getZ(i), r = Math.hypot(x, z); q.setXYZ(i, x * 1.12, q.getY(i) + 0.075 * (z / r) ** 2 - 0.035 * (x / r) ** 2 - 0.003, z * 0.95); } o.computeVertexNormals(); l.mettre(cuir, o, '#1c1410'); } const cal = volume([[0, 0.108, 0.09], [0.05, 0.104, 0.086], [0.1, 0.096, 0.075], [0.125, 0.08, 0.056], [0.128, 0.05, 0.03], [0.112, 0.02, 0.01]], { n: 32 }), c = cal.attributes.position; for (let i = 0; i < c.count; i++) { const x = c.getX(i), y = c.getY(i), z = c.getZ(i); if (y > 0.06) { const pince = Math.exp(-(((x - 0.07) / 0.04) ** 2)) * borne((y - 0.06) / 0.05); c.setZ(i, z * (1 - pince * 0.42)); c.setY(i, y + (x < 0 ? 0.008 : 0)); } } cal.computeVertexNormals(); l.mettre(cuir, cal, f); l.mettre(cuir, volume([[0.003, 0.111, 0.093], [0.024, 0.109, 0.091]], { n: 32, bouche: false }), graine % 2 ? foulard : '#1b1310'); l.fondre(chapeau); }
  tete.add(chapeau); chapeau.position.set(-0.006, 0.121, 0); chapeau.rotation.z = -0.04;

  // ─── Membres ───
  const membre = (coupes, m, c, long, extra) => { l.mettre(m, volume(coupes.map(([y, a, b = a, x = 0]) => [(y - 0.5) * long, a, b, x]), { n: 18 }), c); extra?.(l, long); const g = G(); l.fondre(g); return g; };
  const LB = 0.285, LA = 0.265, LC = 0.45, LJ = 0.45, cM = usure(S.manteau), cP = usure(S.pantalon);
  const bras = () => membre([[-0.1, 0.05, 0.05], [0.03, 0.072, 0.07], [0.3, 0.065, 0.063], [0.75, 0.056, 0.055], [1.02, 0.053], [1.08, 0.03]], tissu, cM, LB), avant = () => membre([[-0.09, 0.03], [0, 0.053], [0.35, 0.052], [0.8, 0.05], [0.93, 0.054], [0.94, 0.045]], tissu, cM, LA, (q, L) => { q.mettre(tissu, volume([[0.4 * L, 0.039, 0.036], [0.52 * L, 0.036, 0.033]], { n: 16 }), '#d8ccb4'); q.mettre(brillant, new THREE.SphereGeometry(0.007, 8, 6).translate(0, 0.36 * L, 0.053), '#c9a04a'); });
  const cuisse = () => membre([[-0.08, 0.075, 0.07], [0.05, 0.095, 0.088], [0.35, 0.088, 0.083], [0.8, 0.069, 0.066], [1.02, 0.063, 0.061], [1.09, 0.035]], tissu, cP, LC), jambe = () => membre([[-0.08, 0.035], [0, 0.064, 0.061], [0.22, 0.067, 0.063, -0.006], [0.32, 0.065, 0.062, -0.006]], tissu, cP, LJ, (q, L) => { const b = usure(S.botte, 0.3), v = (a, c, e, x = 0) => [(a - 0.5) * L, c, e, x]; q.mettre(cuir, volume([v(0.27, 0.074, 0.068, -0.006), v(0.3, 0.076, 0.07, -0.006), v(0.6, 0.067, 0.06, -0.004), v(0.85, 0.053, 0.05), v(1.0, 0.05, 0.047)], { n: 20 }), b); });
  const M = { bg: bras(), bd: bras(), ag: avant(), ad: avant(), cg: cuisse(), cd: cuisse(), jg: jambe(), jd: jambe() };
  const pied = () => { const b = usure(S.botte, 0.3); l.mettre(cuir, volume([[-0.08, 0.045, 0.034, -0.002], [-0.03, 0.053, 0.043], [0.04, 0.05, 0.047, 0.004], [0.11, 0.036, 0.043, -0.006], [0.17, 0.02, 0.028, -0.012], [0.2, 0.006, 0.01, -0.012]], { n: 18 }).rotateZ(-Math.PI / 2), b); l.mettre(cuir, boite(0.17, 0.012, 0.075, 0.09, -0.052, 0), '#17100c'); l.mettre(cuir, volume([[-0.09, 0.03, 0.03], [-0.045, 0.036, 0.035]], { n: 12 }).translate(-0.042, 0, 0), '#17100c'); l.mettre(brillant, new THREE.TorusGeometry(0.05, 0.004, 5, 16, Math.PI).rotateX(Math.PI / 2).rotateY(-Math.PI / 2).translate(-0.02, 0, 0), '#c0c4cc'); for (let i = 0; i < 4; i++) l.mettre(brillant, boite(0.045, 0.004, 0.003, -0.098, 0, 0, 0, 0, i * 0.785), '#c0c4cc'); const g = G(); l.fondre(g); return g; };
  const main = (serre) => { const c = '#6a4128', g = G(); l.mettre(cuir, new THREE.SphereGeometry(0.042, 16, 12).scale(1, 1.1, 0.55).translate(0, -0.02, 0), usure(c)); l.mettre(cuir, volume([[-0.005, 0.033, 0.029], [0.055, 0.045, 0.042]], { n: 16 }), usure(c)); for (let i = 0; i < 4; i++) { const x = -0.027 + i * 0.018, L = [0.03, 0.036, 0.036, 0.03][i]; l.mettre(cuir, pose(new THREE.CapsuleGeometry(0.0098, L, 4, 8), x, -0.062, 0.006, serre ? -0.45 : -0.18), usure(c)); l.mettre(cuir, pose(new THREE.CapsuleGeometry(0.009, L * 0.8, 4, 8), x, serre ? -0.078 : -0.094, serre ? 0.026 : 0.018, serre ? -1.7 : -0.5), usure(c)); } l.mettre(cuir, pose(new THREE.CapsuleGeometry(0.0115, 0.036, 4, 8), 0.04, -0.03, 0.018, -0.4, 0, 0.55), usure(c)); l.fondre(g); return g; };
  const pg = pied(), pd = pied(), mg = main(false), md = main(true), arme = creerRevolver(); corps.add(arme); arme.traverse((o) => { o.castShadow = true; });

  // ─── Pans du manteau, animés par le vent ───
  const NA = 22, NV = 7, panG = volume(Array.from({ length: NV }, (_, j) => { const v = j / (NV - 1); return [-v * 0.56, 0.162 + v * 0.045, 0.192 + v * 0.06, -0.012 - v * 0.02]; }), { n: NA, ouvert: 2.5, carre: 0.92 }), panP = panG.attributes.position, pan0 = panP.array.slice();
  { const c = new Float32Array(panP.count * 3), f = usure(S.manteau); for (let i = 0; i < panP.count; i++) { f(C, panP.getX(i), panP.getY(i), panP.getZ(i)); C.multiplyScalar(1 - 0.28 * borne(-panP.getY(i) / 0.56 - 0.5) * 2).toArray(c, i * 3); } panG.setAttribute('color', new THREE.BufferAttribute(c, 3)); }
  const pans = new THREE.Mesh(panG, pan); pans.castShadow = pans.receiveShadow = true; pans.frustumCulled = false; torse.add(pans); pans.position.y = -0.045;

  // ─── Animation ───
  let cible = 0, theta = 0, mode = 'attente', tm = 0, vie = R() * 9, recul = 0, garde = 0, gardeC = 0, force = false, sol = null, chute = null, surSol = null;
  const eG = V(), eD = V(), cG = V(), cD = V(), hG = V(), hD = V(), po = V(), han = V(), gen = V(), pi = V(), tir = V();
  const tendre = (g, a, b) => { t3.subVectors(b, a); g.position.copy(a).addScaledVector(t3, 0.5); g.quaternion.setFromUnitVectors(Y, t3.normalize()); };
  const GRIP = V(-0.055, 1.045, 0.236), VICT = [[0, 0.62, 1.53, 0.08, 0], [0.55, 0.6, 1.53, 0.08, 4], [1.15, 0.27, 1.56, 0.06, 78], [2.0, 0.25, 1.575, 0.05, 82], [2.5, 0.33, 1.26, 0.2, 0], [3.1, 0.3, 1.18, 0.24, -720], [3.5, -0.03, 0.98, 0.24, -810], [9, -0.03, 0.98, 0.25, -810]], SALUT = [[0, 0.06, 0.96, -0.3], [2.9, 0.06, 0.96, -0.3], [3.5, 0.2, 1.8, -0.1], [4.3, 0.21, 1.79, -0.1], [4.9, 0.16, 1.18, -0.22], [9, 0.14, 1.12, -0.27]];
  function poser(dt, vent) {
    vie += dt; tm += dt; const mort = mode === 'mort' ? tm : -1, vict = mode === 'victoire' ? tm : -1, honte = mode === 'honte' ? doux(tm / 0.8) : 0, th = theta, a = th / 90, souffle = Math.sin(vie * 1.55), poids = Math.sin(vie * 0.37) * 0.012;
    garde += (gardeC - garde) * Math.min(1, dt * 3); recul *= Math.exp(-dt * 9);
    // chute : choc, genoux qui lâchent, puis le dos touche le sol
    const choc = mort >= 0 ? Math.sin(borne(mort / 0.22) * Math.PI * 0.5) * (1 - doux((mort - 0.2) / 0.7)) : 0, tombe = mort >= 0 ? borne((mort - 0.18) / 0.78) ** 2 : 0, reb = mort > 0.96 ? Math.exp(-(mort - 0.96) * 7) * Math.abs(Math.sin((mort - 0.96) * 13)) * 0.09 : 0, plie = mort >= 0 ? doux(mort / 0.6) : 0;
    corps.rotation.z = tombe * 1.5 - reb; corps.position.set(-tombe * 0.12, tombe * 0.15, 0); corps.rotation.x = tombe * 0.08;
    const yB = 1.005 - garde * 0.035 + souffle * 0.0025 - plie * 0.16 * (1 - tombe * 0.5) - honte * 0.01;
    bassin.position.set(-0.01, yB, poids); bassin.rotation.set(0, -garde * 0.06, 0);
    const tourne = (vict >= 0 ? 0.5 * (1 - doux((vict - 0.5) / 0.7)) : 0.5 * borne(a)) + garde * 0.08; torse.position.set(-0.01, yB + 0.095, poids); torse.rotation.set(Math.sin(vie * 0.5) * 0.008, tourne, -garde * 0.05 - 0.02 - honte * 0.16 + choc * 0.55 + recul * 0.12 - tombe * 0.1); torse.scale.set(1 + souffle * 0.012, 1, 1 + souffle * 0.006); torse.updateMatrix(); bassin.updateMatrix();
    eD.set(0, 0.425 + souffle * 0.004, 0.205).applyMatrix4(torse.matrix); eG.set(0, 0.425 + souffle * 0.004, -0.205).applyMatrix4(torse.matrix);
    // tête : elle fixe l'adversaire même quand le buste tourne
    t1.set(0.008, 0.625, 0).applyMatrix4(torse.matrix); tete.position.copy(t1); tete.rotation.set(0, honte * Math.sin(Math.max(0, tm - 0.6) * 5) * 0.28 * Math.exp(-Math.max(0, tm - 1.4)) + Math.sin(vie * 0.6) * 0.03 * (1 - garde), -0.03 - garde * 0.07 - honte * 0.5 + choc * 0.7 + tombe * 0.15 - (vict > 3.3 ? 0.28 * Math.sin(borne((vict - 3.3) / 1.5) * Math.PI) : 0));

    // ─── bras armé : il suit le téléphone ───
    let rz; if (vict >= 0) { rz = cles(VICT, vict, hD) * RAD; if (vict < 0.5) hD.set(0.62, 1.53, 0.08); }
    else {
      const an = (th + recul * 24) * RAD, prise = doux(th / 11), haut = doux((th - 9) / 32), r = melange(0.5, 0.6, borne(a)) - recul * 0.05;
      po.set(0.05 + Math.sin(vie * 2.3) * 0.004, 1.0 + souffle * 0.004, 0.31).lerp(GRIP, prise); hD.copy(eD).add(t1.set(Math.sin(an) * r, -Math.cos(an) * r, melange(0.05, -0.1, borne(a)))); hD.lerpVectors(po, hD, haut); rz = (melange(-90, Math.min(th, 100) - 90 + recul * 24, doux((th - 8) / 24))) * RAD;
    }
    if (mort >= 0) { hD.lerp(t1.set(0.12 - tombe * 0.1, 1.2 + choc * 0.55 + tombe * 0.32, 0.55), borne(mort / 0.2)); }
    if (honte) hD.lerp(t1.set(0.08, 0.93, 0.3), honte);
    plier(eD, hD, LB, LA + 0.04, po.set(-0.55, -0.55, 0.42), cD); tendre(M.bd, cD, eD); t2.subVectors(hD, cD).normalize(); tir.copy(cD).addScaledVector(t2, LA); tendre(M.ad, cD, tir);
    // main gauche : le long du corps, ouverte sur le côté pendant le duel
    if (vict >= 0) cles(SALUT, vict, hG); else hG.set(0.07 + garde * 0.03, 0.96 + souffle * 0.004, -0.3 - garde * 0.04 - borne(a) * 0.03); if (mort >= 0) hG.lerp(t1.set(0.1 - tombe * 0.1, 1.15 + choc * 0.6 + tombe * 0.25, -0.58), borne(mort / 0.25)); if (honte) hG.lerp(t1.set(0.16, 1.7, -0.13), doux((tm - 0.5) / 0.7));
    plier(eG, hG, LB, LA + 0.04, po.set(-0.5, -0.5, -0.45), cG); tendre(M.bg, cG, eG); t2.subVectors(hG, cG).normalize(); tir.copy(cG).addScaledVector(t2, LA); tendre(M.ag, cG, tir);
    // mains orientées dans le prolongement de l'avant-bras
    mg.position.copy(hG); mg.quaternion.setFromUnitVectors(Y, t3.subVectors(cG, hG).normalize()); mg.quaternion.multiply(q1.setFromAxisAngle(Y, -0.4)); md.position.copy(hD);
    const enMain = mode === 'victoire' || (mode === 'attente' && th > 9); if (enMain) { md.rotation.set(-Math.PI / 2, 0, 0); md.quaternion.setFromEuler(new THREE.Euler(0, 0, rz + Math.PI / 2 - 0.35)); } else { md.quaternion.setFromUnitVectors(Y, t3.subVectors(cD, hD).normalize()); }

    // ─── revolver : dans l'étui, en main, ou lâché ───
    if (chute) { chute.v.y -= 9.8 * dt; chute.p.addScaledVector(chute.v, dt); chute.r += chute.vr * dt; if (chute.p.y < 0.02) { if (chute.v.y < -1) surSol?.(chute.p); chute.p.y = 0.02; chute.v.set(chute.v.x * 0.35, -chute.v.y * 0.28, chute.v.z * 0.35); chute.vr *= 0.3; chute.plat = true; } arme.position.copy(chute.p); arme.rotation.set(chute.plat ? Math.PI / 2 : 0, 0, chute.r); }
    else if (enMain) { arme.position.copy(hD); arme.position.addScaledVector(t1.set(Math.cos(rz), Math.sin(rz), 0), 0.012); arme.rotation.set(0, 0, rz); } else { arme.position.set(-0.042, 0.045, 0.222).applyMatrix4(bassin.matrix); arme.rotation.set(0, 0, -Math.PI / 2); }
    // chapeau qui s'envole
    if (sol) { sol.v.y -= 5.5 * dt; sol.p.addScaledVector(sol.v, dt); sol.r += sol.vr * dt; if (sol.p.y < 0.03) { sol.p.y = 0.03; sol.v.set(0, 0, 0); sol.vr = 0; sol.r = 0; } chapeau.position.copy(sol.p); chapeau.rotation.set(sol.r * 0.6, sol.r * 0.4, sol.r); }

    // ─── jambes ───
    for (const [s, cu, ja, p, ox] of [[-1, M.cg, M.jg, pg, 0.07], [1, M.cd, M.jd, pd, -0.05]]) { han.set(-0.005, yB - 0.055, s * 0.09 + poids); pi.set(ox + plie * 0.02 - (mort >= 0 ? tombe * (s > 0 ? 0.0 : 0.05) : 0), 0.1 + (tombe * (s > 0 ? 0.13 : 0.02)), s * (0.17 + garde * 0.05 + plie * 0.05)); plier(han, pi, LC, LJ, po.set(1, 0.05, s * 0.22), gen); tendre(cu, gen, han); tendre(ja, pi, gen); p.position.copy(pi); p.position.y -= 0.035; p.position.x += 0.012; p.rotation.set(0, -s * 0.3, -tombe * 0.25); }
    // manteau : vent, balancement et geste
    const f = 0.35 + vent * 1.4; for (let i = 0; i < panP.count; i++) { const x0 = pan0[i * 3], y0 = pan0[i * 3 + 1], z0 = pan0[i * 3 + 2], v = -y0 / 0.56, w = v * v; panP.setXYZ(i, x0 + w * (Math.sin(vie * 2.4 + z0 * 9) * 0.03 * f + Math.sin(vie * 5.3 + z0 * 21) * 0.012 * f - 0.03 - choc * 0.2), y0 + w * Math.abs(Math.sin(vie * 1.9 + z0 * 6)) * 0.02 * f, z0 + w * (Math.sin(vie * 1.7 + x0 * 12) * 0.03 * f) * (gaucher ? -1 : 1)); } panP.needsUpdate = true;
  }
  // la géométrie du manteau pend du bassin : on recalcule ses ombres une seule fois
  panG.computeVertexNormals();
  const API = {
    groupe: racine, tete,
    bras(v) { if (mode === 'attente') cible = borne(v, 0, 118); }, garde(v) { gardeC = v ? 1 : 0; },
    get theta() { return theta; }, get mode() { return mode; }, get temps() { return tm; },
    // le tir est confirmé : le bras finit son geste sans attendre le réseau
    degainer() { force = true; cible = 90; }, tirer() { recul = 1; },
    bouche(out) { return arme.localToWorld(out.copy(arme.userData.bouche)); }, poitrine(out) { return torse.localToWorld(out.set(0.1, 0.3, 0)); }, visage(out) { return tete.localToWorld(out.set(0.05, 0.04, 0)); },
    repos() { mode = 'attente'; tm = 0; cible = theta = 0; force = false; recul = 0; chute = null; if (sol) { sol = null; tete.add(chapeau); chapeau.position.set(-0.006, 0.121, 0); chapeau.rotation.set(0, 0, -0.04); } },
    gagner() { mode = 'victoire'; tm = theta > 50 ? 0 : 2.6; gardeC = 0; },
    mourir(auSol) { if (mode === 'mort') return; const enMain = theta > 9 && mode === 'attente'; mode = 'mort'; tm = 0; gardeC = 0; surSol = auSol; corps.updateMatrixWorld(true); if (enMain) chute = { p: arme.position.clone(), v: V(0.4, 2.4, 0.9), r: arme.rotation.z, vr: 11 }; t1.setFromMatrixPosition(chapeau.matrixWorld); racine.worldToLocal(t1); sol = { p: t1.clone(), v: V(-0.9, 2.3, 0.35), r: 0, vr: 3.4 }; racine.add(chapeau); },
    // faux départ : l'arme lui échappe
    rater(auSol) { mode = 'honte'; tm = 0; gardeC = 0; surSol = auSol; chute = { p: arme.position.clone(), v: V(0.9, 1.1, 0.25), r: arme.rotation.z, vr: 9 }; },
    maj(dt, vent = 0) { if (mode === 'attente') theta += (cible - theta) * (1 - Math.exp(-dt * (force ? 42 : 30))); poser(dt, vent); },
    detruire() { racine.traverse((o) => o.geometry?.dispose()); jeter.forEach((m) => m.dispose()); arme.userData.m.forEach((m) => m.dispose()); racine.parent?.remove(racine); },
  };
  poser(0.001, 0); return API;
}
