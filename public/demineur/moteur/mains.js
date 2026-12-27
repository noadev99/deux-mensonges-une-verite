// 🧤 Mains gantées et bras souples : doigt tendu, prise à pleine main, ou pince coupante. L'origine d'une main est le point qu'elle touche.
import { THREE } from '../../rondins/moteur/matieres.js';
import { creerLot, boite, cylindre, pose } from '../../duel/moteur/matieres.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z); let G = null;
const doigt = (pts, r = 0.036) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => V(...p))), 10, r, 9), bout = (x, y, z, r = 0.037) => pose(new THREE.SphereGeometry(r, 12, 9), x, y, z);
function pieces() {
  if (G) return G; const gant = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 }), acier = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.28, metalness: 0.4 }), B = '#fffaf2', geo = (f, m = gant) => { const l = creerLot(), g = new THREE.Group(); f(l, m); l.fondre(g); return g.children[0].geometry; };
  const paume = (l, m, y, z) => { l.mettre(m, pose(new THREE.SphereGeometry(0.125, 18, 14).scale(1, 0.72, 1.05), 0, y, z), B); l.mettre(m, pose(new THREE.TorusGeometry(0.075, 0.035, 8, 18), 0, y + 0.06, z + 0.1, 0.9), '#ffc23d'); };
  G = { gant, acier,
    index: geo((l, m) => { paume(l, m, 0.25, 0.2); l.mettre(m, doigt([[0, 0.035, 0], [0, 0.11, 0.03], [0, 0.2, 0.12]], 0.035), B); l.mettre(m, bout(0, 0.034, 0), B); for (const x of [-0.075, 0.07]) { l.mettre(m, doigt([[x, 0.24, 0.12], [x * 1.1, 0.17, 0.09], [x, 0.14, 0.16]], 0.036), B); l.mettre(m, bout(x, 0.14, 0.16), B); } l.mettre(m, doigt([[0.1, 0.26, 0.17], [0.13, 0.19, 0.11], [0.08, 0.16, 0.08]], 0.034), B); l.mettre(m, bout(0.08, 0.16, 0.08, 0.035), B); }),
    dessus: geo((l, m) => { paume(l, m, 0.17, 0.1); for (const x of [-0.06, 0, 0.06]) { l.mettre(m, doigt([[x, 0.19, 0.05], [x * 1.1, 0.16, -0.05], [x, 0.03, -0.07]], 0.034), B); l.mettre(m, bout(x, 0.03, -0.07, 0.035), B); } }), pouce: geo((l, m) => { l.mettre(m, doigt([[0, 0.14, 0.1], [0, 0.08, 0.1], [0, 0.02, 0.065]], 0.037), B); l.mettre(m, bout(0, 0.02, 0.065), B); }),
    poing: geo((l, m) => { paume(l, m, 0.46, 0); for (const x of [-0.07, 0, 0.07]) { l.mettre(m, doigt([[x, 0.5, -0.06], [x, 0.43, -0.13], [x, 0.36, -0.08]], 0.036), B); l.mettre(m, bout(x, 0.36, -0.08), B); } l.mettre(m, doigt([[0.06, 0.48, 0.08], [0.02, 0.41, 0.12], [-0.02, 0.36, 0.08]], 0.036), B); }),
    machoire: geo((l, m) => { l.mettre(m, pose(new THREE.ConeGeometry(0.045, 0.17, 4).rotateX(Math.PI).scale(0.7, 1, 0.75), 0, 0.07, 0.022), '#dfe6f2'); l.mettre(m, cylindre(0.042, 0.042, 0.04, 0, 0.17, 0, 0, 0, Math.PI / 2, 14), '#8f9ab5'); l.mettre(m, new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(0, 0.18, -0.01), V(0, 0.26, -0.05), V(0, 0.38, -0.075), V(0, 0.5, -0.05)]), 12, 0.026, 8), '#ff4d5e'); }, acier),
  }; return G;
}
export function oublierMains() { if (G) for (const g of Object.values(G)) g.dispose(); G = null; }
export function creerMain(parent, peau) {
  const g = pieces(), racine = new THREE.Group(), mk = (geo, m = g.gant, p = racine) => { const o = new THREE.Mesh(geo, m); o.castShadow = true; p.add(o); return o; };
  const index = mk(g.index), prise = new THREE.Group(), dessus = mk(g.dessus, g.gant, prise), pouce = mk(g.pouce, g.gant, prise), pince = new THREE.Group(); mk(g.poing, g.gant, pince); const m1 = mk(g.machoire, g.acier, pince), m2 = new THREE.Group(); mk(g.machoire, g.acier, m2).rotation.y = Math.PI; pince.add(m2); racine.add(prise, pince); parent.add(racine);
  // bras souple : un tube recalculé à chaque image entre l'épaule et le poignet
  const N = 14, K = 9, pos = new Float32Array((N + 1) * (K + 1) * 3), nor = new Float32Array(pos.length), idx = [], geo = new THREE.BufferGeometry(); for (let i = 0; i < N; i++) for (let j = 0; j < K; j++) { const a = i * (K + 1) + j, b = a + K + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); } geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); geo.setIndex(idx); const bras = new THREE.Mesh(geo, peau); bras.frustumCulled = false; bras.castShadow = true; parent.add(bras);
  const A = V(), B = V(), P = V(), D = V(), U = V(), W = V(), poignet = V(); let mode = '';
  return {
    racine, bras, montrer(v) { racine.visible = bras.visible = v; },
    outil(o) { if (o === mode) return; mode = o; index.visible = o === 'index'; prise.visible = o === 'prise'; pince.visible = o === 'pince'; },
    // ouvert : 0 = serré, 1 = grand ouvert
    serrer(ouvert) { m1.rotation.x = -0.32 * ouvert; m2.rotation.x = 0.32 * ouvert; dessus.rotation.x = -0.35 * ouvert; pouce.rotation.x = 0.45 * ouvert; pouce.position.z = 0.03 * ouvert; },
    // p : point touché · lacet : direction du joueur · epaule : départ du bras · t : échelle
    placer(p, lacet, epaule, t = 1, tourne = 0) {
      racine.position.copy(p); racine.scale.setScalar(t); racine.rotation.set(0, mode === 'pince' ? 0 : lacet + tourne, 0); racine.updateWorldMatrix(true, false); poignet.set(0, mode === 'pince' ? 0.52 : mode === 'prise' ? 0.23 : 0.3, mode === 'pince' ? 0 : mode === 'prise' ? 0.19 : 0.29); racine.localToWorld(poignet);
      A.copy(epaule).lerp(poignet, 0.3); A.y += 0.16; B.copy(epaule).lerp(poignet, 0.75); B.y += 0.24; const r0 = 0.08, r1 = 0.055; for (let i = 0; i <= N; i++) { const k = i / N, q = 1 - k; const a = q * q * q, b = 3 * q * q * k, c = 3 * q * k * k, d = k * k * k; P.set(0, 0, 0).addScaledVector(epaule, a).addScaledVector(A, b).addScaledVector(B, c).addScaledVector(poignet, d); D.set(0, 0, 0).addScaledVector(epaule, -3 * q * q).addScaledVector(A, 3 * q * q - 6 * q * k).addScaledVector(B, 6 * q * k - 3 * k * k).addScaledVector(poignet, 3 * k * k).normalize(); U.set(D.z, 0, -D.x); if (U.lengthSq() < 1e-4) U.set(1, 0, 0); U.normalize(); W.crossVectors(D, U); const r = r0 + (r1 - r0) * k; for (let j = 0; j <= K; j++) { const w = (j / K) * 6.2832, x = Math.cos(w), y = Math.sin(w), n = (i * (K + 1) + j) * 3; nor[n] = U.x * x + W.x * y; nor[n + 1] = U.y * x + W.y * y; nor[n + 2] = U.z * x + W.z * y; pos[n] = P.x + nor[n] * r; pos[n + 1] = P.y + nor[n + 1] * r; pos[n + 2] = P.z + nor[n + 2] * r; } }
      geo.attributes.position.needsUpdate = geo.attributes.normal.needsUpdate = true;
    },
    detruire() { racine.removeFromParent(); bras.removeFromParent(); geo.dispose(); },
  };
}
