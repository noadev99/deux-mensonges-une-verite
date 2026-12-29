// 📦 Lit les pièces modélisées dans Blender (modeles.js) et les range par matière.
import * as THREE from '../golf/vendor/three.js';
import { PLAN, DONNEES } from './modeles.js';
export const NOIR = 0, ACIER = 1, LAITON = 2, PEINT = 3, BOIS = 4, TISSU = 5, VERRE = 6, LAMPE = 7;
let P = null; const LIN = Float32Array.from({ length: 256 }, (_, i) => { const c = i / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
function lire() {
  if (P) return P; P = new Map(); const s = atob(DONNEES), o = new Uint8Array(s.length); for (let i = 0; i < o.length; i++) o[i] = s.charCodeAt(i); const v = new DataView(o.buffer); let d = 0;
  for (const [nom, mat, n, ni] of PLAN) {
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3), idx = new Uint16Array(ni);
    for (let i = 0; i < n; i++, d += 12) for (let k = 0; k < 3; k++) { pos[i * 3 + k] = v.getInt16(d + k * 2, true) / 1000; nor[i * 3 + k] = v.getInt8(d + 6 + k) / 127; col[i * 3 + k] = LIN[o[d + 9 + k]]; }
    for (let i = 0; i < ni; i++, d += 2) idx[i] = v.getUint16(d, true);
    if (!P.has(nom)) P.set(nom, new Map()); P.get(nom).set(mat, { pos, nor, col, idx });
  } return P;
}
// geo(noms, m) → Map matière → géométrie ; chaque nom peut être [nom, Matrix4, teinte] pour poser et recolorer une pièce
const N3 = new THREE.Matrix3(), W = new THREE.Vector3();
export function assembler(liste) {
  const L = new Map(); for (const e of liste) { const [nom, m, teinte] = Array.isArray(e) ? e : [e]; const p = lire().get(nom); if (!p) throw new Error(`pièce inconnue : ${nom}`); for (const [mat, g] of p) { if (!L.has(mat)) L.set(mat, []); L.get(mat).push([g, m, teinte?.[mat] ?? teinte?.tout]); } }
  const S = new Map(); for (const [mat, l] of L) {
    let n = 0, ni = 0; for (const [g] of l) { n += g.pos.length; ni += g.idx.length; } const pos = new Float32Array(n), nor = new Float32Array(n), col = new Float32Array(n), idx = new Uint32Array(ni); let a = 0, b = 0;
    for (const [g, m, t] of l) { const T = t && (Array.isArray(t) ? t : new THREE.Color(t).toArray()); if (m) N3.getNormalMatrix(m); for (let i = 0; i < g.pos.length; i += 3) { W.set(g.pos[i], g.pos[i + 1], g.pos[i + 2]); if (m) W.applyMatrix4(m); W.toArray(pos, a + i); W.set(g.nor[i], g.nor[i + 1], g.nor[i + 2]); if (m) W.applyMatrix3(N3).normalize(); W.toArray(nor, a + i); for (let k = 0; k < 3; k++) col[a + i + k] = g.col[i + k] * (T ? T[k] : 1); } for (let i = 0; i < g.idx.length; i++) idx[b + i] = g.idx[i] + a / 3; a += g.pos.length; b += g.idx.length; }
    const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.BufferAttribute(pos, 3)); q.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); q.setAttribute('color', new THREE.BufferAttribute(col, 3)); q.setIndex(new THREE.BufferAttribute(idx, 1)); S.set(mat, q);
  } return S;
}
export function creerMatieres() {
  const m = (o, d) => { const x = new THREE.MeshStandardMaterial({ vertexColors: true, ...o }); x.userData.matiere = d; return x; };
  return [m({ metalness: 0.55, roughness: 0.4, envMapIntensity: 1.25 }, { matiere: 'metal', relief: 0.6, usure: 0.45 }), m({ metalness: 0.95, roughness: 0.27, envMapIntensity: 1.6 }, { matiere: 'metal', relief: 0.4, usure: 0.5 }), m({ metalness: 1, roughness: 0.22, envMapIntensity: 1.7 }, { matiere: 'metal', relief: 0.3, usure: 0.45 }), m({ roughness: 0.62 }, { matiere: 'bois', relief: 0.7, usure: 0.7 }), m({ roughness: 0.84 }, { matiere: 'bois', relief: 1.15, usure: 1.2 }), m({ roughness: 0.93 }, { matiere: 'tissu' }), new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: 0.3, roughness: 0.05, metalness: 0.4, envMapIntensity: 2, depthWrite: false }), new THREE.MeshStandardMaterial({ vertexColors: true, emissive: 0xffa04a, emissiveIntensity: 3.2, roughness: 0.4 })];
}
// range un assemblage dans un groupe ; mats : creerMatieres() ou une copie
export function poser(groupe, liste, mats, { ombre = true } = {}) { const s = []; for (const [i, g] of assembler(liste)) { const o = new THREE.Mesh(g, mats[i]); o.castShadow = ombre && i !== VERRE && i !== LAMPE; o.receiveShadow = i !== VERRE && i !== LAMPE; o.userData.m = i; groupe.add(o); s.push(o); } return s; }
export const oublierModeles = () => { P = null; };
