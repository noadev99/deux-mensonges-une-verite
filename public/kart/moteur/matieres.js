// 🏎️ Textures dessinées par le code (aucun fichier à charger) et petits outils de géométrie.
import * as THREE from '../../golf/vendor/three.js';
import { hasard } from '../parcours/piste.js';
export const toile = (l, h, f) => { const c = document.createElement('canvas'); c.width = l; c.height = h; f(c.getContext('2d'), l, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
const enBoucle = (t) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
function grain(k, l, h, R, n, couleurs, r0, r1, al = 0.5) { for (let i = 0; i < n; i++) { const x = R() * l, y = R() * h, r = r0 + R() * (r1 - r0); k.globalAlpha = al * (0.4 + R() * 0.6); k.fillStyle = couleurs[Math.floor(R() * couleurs.length)]; for (const [a, b] of [[0, 0], [l, 0], [-l, 0], [0, h], [0, -h]]) { if (x + a < -r || x + a > l + r || y + b < -r || y + b > h + r) continue; k.beginPath(); k.arc(x + a, y + b, r, 0, 7); k.fill(); } } k.globalAlpha = 1; }
const FONDS = {
  herbe: ['#62a83a', ['#4f9030', '#79c04a', '#8ccf58', '#437f2a']], sable: ['#e3bd78', ['#d3a75f', '#f0d093', '#c99a55']], neige: ['#eef4fb', ['#dfe9f5', '#ffffff', '#d4e2f2']],
  terre: ['#a8713f', ['#8f5c30', '#bd8650', '#7d4f2a', '#c99864']], glace: ['#a9e2f7', ['#8fd2ef', '#cdf2ff', '#7fc6e8']],
};
export function sol(nom) {
  if (nom === 'bois') return enBoucle(toile(512, 512, (k, l) => { const R = hasard(4); k.fillStyle = '#b98550'; k.fillRect(0, 0, l, l); for (let i = 0; i < 8; i++) { k.fillStyle = ['#c08c56', '#b37d48', '#c99660', '#a97442'][Math.floor(R() * 4)]; k.fillRect(0, i * 64, l, 60); k.fillStyle = 'rgba(50,25,10,.55)'; k.fillRect(0, i * 64 + 60, l, 4); k.strokeStyle = 'rgba(70,35,15,.18)'; for (let j = 0; j < 7; j++) { k.beginPath(); const y = i * 64 + R() * 58; k.moveTo(0, y); k.bezierCurveTo(170, y + 5, 340, y - 5, l, y); k.stroke(); } } }));
  const [f, c] = FONDS[nom] || FONDS.herbe; return enBoucle(toile(512, 512, (k, l) => { const R = hasard(nom.length * 7); k.fillStyle = f; k.fillRect(0, 0, l, l); grain(k, l, l, R, 260, c, 14, 60, 0.14); grain(k, l, l, R, 5200, c, 0.8, 2.8, 0.55); if (nom === 'glace') { k.strokeStyle = 'rgba(255,255,255,.6)'; for (let i = 0; i < 14; i++) { k.lineWidth = 1 + R() * 2; k.beginPath(); let x = R() * l, y = R() * l; k.moveTo(x, y); for (let j = 0; j < 5; j++) k.lineTo(x += (R() - 0.5) * 130, y += (R() - 0.5) * 130); k.stroke(); } } }));
}
// la route : toute la largeur sur l'image, avec ses lignes et ses traces de pneus
export function route(nom) {
  return enBoucle(toile(1024, 1024, (k, l) => {
    const R = hasard(nom.length + 3), A = nom === 'asphalte';
    if (A) { k.fillStyle = '#62656f'; k.fillRect(0, 0, l, l); grain(k, l, l, R, 90, ['#565963', '#6d707b'], 40, 120, 0.16); grain(k, l, l, R, 16000, ['#4c4f58', '#7d808b', '#8f929c', '#3e4048'], 0.7, 2, 0.5); }
    else { k.fillStyle = FONDS[nom][0]; k.fillRect(0, 0, l, l); grain(k, l, l, R, 200, FONDS[nom][1], 20, 90, 0.18); grain(k, l, l, R, 9000, FONDS[nom][1], 1, 4, 0.5); }
    const g = k.createLinearGradient(0, 0, l, 0), o = nom === 'glace' ? 'rgba(40,120,170,' : 'rgba(20,18,30,'; for (const [p, a] of [[0, 0.28], [0.1, 0], [0.24, 0.02], [0.32, 0.17], [0.4, 0.02], [0.6, 0.02], [0.68, 0.17], [0.76, 0.02], [0.9, 0], [1, 0.28]]) g.addColorStop(p, `${o}${a})`); k.fillStyle = g; k.fillRect(0, 0, l, l);
    if (A) { k.fillStyle = 'rgba(255,255,255,.88)'; k.fillRect(26, 0, 13, l); k.fillRect(l - 39, 0, 13, l); k.fillStyle = 'rgba(255,255,255,.75)'; k.fillRect(l / 2 - 6, 0, 12, l * 0.42); }
  }));
}
export const rayures = (a, b) => enBoucle(toile(64, 256, (k, l, h) => { k.fillStyle = a; k.fillRect(0, 0, l, h / 2); k.fillStyle = b; k.fillRect(0, h / 2, l, h / 2); k.fillStyle = 'rgba(0,0,0,.12)'; k.fillRect(0, 0, 10, h); k.fillRect(l - 10, 0, 10, h); }));
export const std = (o) => new THREE.MeshStandardMaterial({ roughness: 0.8, envMapIntensity: 0.8, ...o });
// colle plusieurs formes d'une même matière en un seul objet (bien moins de travail pour la carte graphique)
export const nu = (g) => { const n = g.index ? g.toNonIndexed() : g; for (const a of Object.keys(n.attributes)) if (!['position', 'normal', 'color'].includes(a)) n.deleteAttribute(a); return n; };
export const pose = (g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) => { if (s !== 1) Array.isArray(s) ? g.scale(...s) : g.scale(s, s, s); if (rx) g.rotateX(rx); if (rz) g.rotateZ(rz); if (ry) g.rotateY(ry); g.translate(x, y, z); return g; };
const C = new THREE.Color();
export const teinte = (g, couleur) => { const n = nu(g), c = new Float32Array(n.attributes.position.count * 3); C.set(couleur); for (let i = 0; i < c.length; i += 3) { c[i] = C.r; c[i + 1] = C.g; c[i + 2] = C.b; } n.setAttribute('color', new THREE.BufferAttribute(c, 3)); return n; };
export const colle = (l) => THREE.mergeGeometries(l.map(nu));
export function bosseler(geo, force, graine) {
  const p = geo.attributes.position, v = new THREE.Vector3(), r = hasard(graine), k = [r() * 9, r() * 9, r() * 9];
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const n = Math.sin(v.x * 3.1 + k[0]) * Math.sin(v.y * 3.7 + k[1]) * Math.sin(v.z * 3.3 + k[2]) + 0.5 * Math.sin(v.x * 7 + k[1]) * Math.sin(v.z * 6 + k[0]); v.multiplyScalar(1 + n * force); p.setXYZ(i, v.x, v.y, v.z); }
  geo.computeVertexNormals(); return geo;
}
// clair en haut, sombre en bas
export function degrade(geo, bas, haut) {
  geo = nu(geo); geo.computeBoundingBox(); const { min, max } = geo.boundingBox, p = geo.attributes.position, c = new Float32Array(p.count * 3), a = new THREE.Color(bas), b = new THREE.Color(haut), t = new THREE.Color();
  for (let i = 0; i < p.count; i++) { t.copy(a).lerp(b, Math.pow((p.getY(i) - min.y) / (max.y - min.y || 1), 0.8)); c.set([t.r, t.g, t.b], i * 3); } geo.setAttribute('color', new THREE.BufferAttribute(c, 3)); return geo;
}
