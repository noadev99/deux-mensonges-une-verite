// ⚔️ Le katana : lame courbe à tranchant, ligne de trempe, garde ajourée, poignée tressée. Il s'étend vers +X depuis la garde, tranchant vers −Y.
import * as THREE from '../../golf/vendor/three.js';
import { boite, creerLot, cylindre, hasard, pose, toile, volume } from '../../duel/moteur/matieres.js';
export const LAME = 0.76, POIGNEE = 0.27;
export const courbure = (x) => 0.034 * (x / LAME) ** 2;        // la lame remonte vers la pointe
let tex = null;
function acier() {
  if (tex) return tex; const R = hasard(6), f = (rel) => toile(1024, 64, (k, l, h) => {
    k.fillStyle = rel ? '#4a4a4a' : '#aab0b8'; k.fillRect(0, 0, l, h); for (let i = 0; i < 260; i++) { k.fillStyle = `rgba(${rel ? '90,90,90' : '70,78,90'},${R() * 0.16})`; k.fillRect(R() * l, R() * h * 0.6, 60 + R() * 260, 0.8); }
    k.beginPath(); k.moveTo(0, h); for (let x = 0; x <= l; x += 6) k.lineTo(x, h * 0.8 + Math.sin(x * 0.16) * 1.6 + Math.sin(x * 0.37 + 1) * 1.1 + Math.sin(x * 0.05) * 1.4); k.lineTo(l, h); k.closePath(); k.fillStyle = rel ? '#5c5c5c' : '#c2c8d0'; k.fill(); k.strokeStyle = rel ? '#666' : 'rgba(255,255,255,.35)'; k.lineWidth = 1.2; k.stroke();
  }, { couleur: !rel }); return (tex = { map: f(false), rug: f(true) });
}
export function oublierAcier() { tex?.map.dispose(); tex?.rug.dispose(); tex = null; }
export function creerKatana(couleur = '#7a1f1f') {
  const g = new THREE.Group(), T = acier(), lame = new THREE.MeshStandardMaterial({ map: T.map, roughnessMap: T.rug, roughness: 0.6, metalness: 0.62, envMapIntensity: 1.15, color: '#dbe8ff', emissive: '#8fb0dc', emissiveIntensity: 0.1 })   // acier froid : un métal pur deviendrait tout orange au couchant
   , metal = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.85, roughness: 0.36 }), tresse = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86 }); lame.userData.matiere = null; tresse.userData.matiere = { matiere: 'tissu', echelle: 0.5 };
  // section : tranchant, arêtes, dos ; affinée vers la pointe
  const n = 36, pos = [], uv = [], idx = [], S = [[-0.0155, 0, 1], [0.004, 0.0036, 0.4], [0.0135, 0.0024, 0.05], [0.0135, -0.0024, 0.05], [0.004, -0.0036, 0.4], [-0.0155, 0, 1]];
  for (let i = 0; i <= n; i++) { const x = (i / n) * LAME, p = Math.max(0, (x - LAME + 0.055) / 0.055), e = 1 - 0.18 * (i / n); for (const [y, z, v] of S) { const b = 0.0135 * e, yy = y * e; pos.push(x, courbure(x) + (yy < b ? b - (b - yy) * Math.sqrt(Math.max(0, 1 - p * p)) : yy), z * e * (1 - p * 0.8)); uv.push(x / LAME, 1 - v); } if (i) for (let j = 0; j < 5; j++) { const a = (i - 1) * 6 + j, c = a + 6; idx.push(a, a + 1, c, c, a + 1, c + 1); } }
  const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); G.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); G.setIndex(idx); const G2 = G.toNonIndexed(); G2.computeVertexNormals(); G.dispose(); lame.side = THREE.DoubleSide;
  const L = new THREE.Mesh(G2, lame); L.castShadow = true; g.add(L);
  const l = creerLot(), or = '#c79a45', fer = '#2a2727'; l.mettre(metal, boite(0.03, 0.034, 0.011, 0.012, 0, 0), or);
  l.mettre(metal, cylindre(0.04, 0.04, 0.006, -0.004, 0, 0, 0, 0, Math.PI / 2, 28), fer); l.mettre(metal, new THREE.TorusGeometry(0.04, 0.0042, 8, 32).rotateY(Math.PI / 2).translate(-0.004, 0, 0), or); for (let i = 0; i < 6; i++) l.mettre(metal, new THREE.SphereGeometry(0.0055, 8, 6).translate(-0.0005, Math.sin(i * 1.047) * 0.026, Math.cos(i * 1.047) * 0.026), or);
  l.mettre(tresse, volume([[0.012, 0.0165, 0.0125], [0.14, 0.0148, 0.0112], [0.262, 0.0168, 0.0125]], { n: 16 }).rotateZ(Math.PI / 2), '#e6dcc6'); for (let i = 0; i < 13; i++) for (const s of [-1, 1]) for (const f of [-1, 1]) l.mettre(tresse, pose(new THREE.BoxGeometry(0.0085, 0.033, 0.0032), -0.03 - i * 0.0182, 0, f * 0.0122, 0, 0, s * 0.62), couleur);
  l.mettre(metal, volume([[0.258, 0.018, 0.0135], [0.272, 0.0185, 0.014], [0.281, 0.012, 0.009]], { n: 16 }).rotateZ(Math.PI / 2), or); l.mettre(metal, volume([[0.004, 0.0185, 0.0142], [0.018, 0.018, 0.0138]], { n: 16 }).rotateZ(Math.PI / 2), or); l.fondre(g);
  g.userData.m = [lame, metal, tresse]; return g;
}
