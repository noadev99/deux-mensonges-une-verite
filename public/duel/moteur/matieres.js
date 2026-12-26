// 🤠 Textures dessinées par le code (aucun fichier à charger) et outils de géométrie.
import * as THREE from '../../golf/vendor/three.js';
export const hasard = (g) => () => { g |= 0; g = (g + 0x6d2b79f5) | 0; let t = Math.imul(g ^ (g >>> 15), 1 | g); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
export const borne = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const doux = (t) => { t = borne(t); return t * t * (3 - 2 * t); };
export const melange = (a, b, t) => a + (b - a) * t;
export function toile(l, h, f, { boucle = true, couleur = true } = {}) {
  const c = document.createElement('canvas'); c.width = l; c.height = h; f(c.getContext('2d'), l, h);
  const t = new THREE.CanvasTexture(c); if (couleur) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; if (boucle) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
// Planches usées : presque blanches, la couleur vient de chaque pièce. 1 image = 2 m.
function planches(k, l, relief) {
  const R = hasard(7), n = 9, p = l / n; k.fillStyle = relief ? '#999' : '#d8d2c8'; k.fillRect(0, 0, l, l);
  for (let i = 0; i < n; i++) {
    const y = i * p, g = 218 + R() * 32; if (!relief) { k.fillStyle = `rgb(${g},${g * 0.96},${g * 0.9})`; k.fillRect(0, y, l, p); }
    for (let j = 0; j < 60; j++) {                                              // veines du bois
      const yy = y + 3 + R() * (p - 6), o = R() * 0.22; k.strokeStyle = relief ? `rgba(40,40,40,${o})` : `rgba(70,45,25,${o})`; k.lineWidth = 0.6 + R() * 1.6; k.beginPath(); const x0 = R() * l, L = 60 + R() * 300; k.moveTo(x0, yy); k.bezierCurveTo(x0 + L * 0.3, yy + (R() - 0.5) * 5, x0 + L * 0.6, yy + (R() - 0.5) * 5, x0 + L, yy); k.stroke();
    }
    for (let j = 0; j < 2; j++) { const x = R() * l, yy = y + p * (0.3 + R() * 0.4), r = 2 + R() * 5; k.fillStyle = relief ? '#444' : 'rgba(60,35,18,.55)'; k.beginPath(); k.ellipse(x, yy, r * 1.7, r, 0, 0, 7); k.fill(); }   // nœuds
    k.fillStyle = relief ? '#111' : 'rgba(28,16,8,.85)'; k.fillRect(0, y, l, 3); k.fillStyle = relief ? '#ddd' : 'rgba(255,250,235,.35)'; k.fillRect(0, y + 3, l, 2);
    const jx = R() * l; k.fillStyle = relief ? '#111' : 'rgba(28,16,8,.8)'; k.fillRect(jx, y, 3, p); for (const d of [-9, 10]) for (const q of [0.25, 0.75]) { k.fillStyle = relief ? '#222' : 'rgba(35,25,20,.8)'; k.beginPath(); k.arc(jx + d, y + p * q, 2, 0, 7); k.fill(); }
  }
}
function taches(k, l, R, n, couleurs, r0, r1, al) { for (let i = 0; i < n; i++) { const x = R() * l, y = R() * l, r = r0 + R() * (r1 - r0); k.globalAlpha = al * (0.3 + R() * 0.7); k.fillStyle = couleurs[Math.floor(R() * couleurs.length)]; for (const a of [0, l, -l]) for (const b of [0, l, -l]) { if (x + a < -r || x + a > l + r || y + b < -r || y + b > l + r) continue; k.beginPath(); k.ellipse(x + a, y + b, r, r * (0.6 + 0.4 * Math.sin(i)), i, 0, 7); k.fill(); } } k.globalAlpha = 1; }
let T = null;
export function textures() {
  if (T) return T;
  const bois = (rel) => toile(1024, 1024, (k, l) => planches(k, l, rel), { couleur: !rel });
  const terre = (rel) => toile(1024, 1024, (k, l) => {
    const R = hasard(21); k.fillStyle = rel ? '#808080' : '#b98a5c'; k.fillRect(0, 0, l, l);
    taches(k, l, R, 170, rel ? ['#6e6e6e', '#949494'] : ['#a5754a', '#c89b6b', '#94683f', '#d3aa7c'], 30, 130, 0.2);
    taches(k, l, R, 7000, rel ? ['#555', '#aaa', '#999'] : ['#8d6239', '#d9b185', '#7c5532', '#c4935f'], 0.8, 2.6, 0.5);
    for (let i = 0; i < 260; i++) { const x = R() * l, y = R() * l, r = 2 + R() * 5; k.fillStyle = rel ? '#333' : 'rgba(60,38,20,.45)'; k.beginPath(); k.ellipse(x + 1.5, y + 2, r, r * 0.7, 0, 0, 7); k.fill(); k.fillStyle = rel ? '#eee' : ['#c9ab86', '#a98561', '#d8c0a0'][i % 3]; k.beginPath(); k.ellipse(x, y, r, r * 0.7, 0, 0, 7); k.fill(); }
  }, { couleur: !rel });
  const cuir = toile(256, 256, (k, l) => { const R = hasard(5); k.fillStyle = '#8a8a8a'; k.fillRect(0, 0, l, l); taches(k, l, R, 1500, ['#666', '#a5a5a5', '#777'], 1, 4, 0.5); k.strokeStyle = 'rgba(40,40,40,.35)'; for (let i = 0; i < 50; i++) { k.beginPath(); const x = R() * l, y = R() * l; k.moveTo(x, y); k.lineTo(x + (R() - 0.5) * 50, y + (R() - 0.5) * 50); k.stroke(); } }, { couleur: false });
  const tissu = toile(128, 128, (k, l) => { k.fillStyle = '#888'; k.fillRect(0, 0, l, l); for (let i = 0; i < l; i += 4) { k.fillStyle = 'rgba(0,0,0,.28)'; k.fillRect(i, 0, 1.6, l); k.fillStyle = 'rgba(255,255,255,.22)'; k.fillRect(0, i, l, 1.6); } }, { couleur: false });
  const rond = toile(128, 128, (k) => { const g = k.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.4, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); k.fillStyle = g; k.fillRect(0, 0, 128, 128); }, { boucle: false });
  const fumee = toile(256, 256, (k) => { const R = hasard(3); for (let i = 0; i < 46; i++) { const a = R() * 7, d = R() * 62, x = 128 + Math.cos(a) * d, y = 128 + Math.sin(a) * d, r = 24 + R() * 38, g = k.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(255,255,255,.17)'); g.addColorStop(1, 'rgba(255,255,255,0)'); k.fillStyle = g; k.fillRect(0, 0, 256, 256); } }, { boucle: false });
  return (T = { bois: bois(false), boisR: bois(true), terre: terre(false), terreR: terre(true), cuir, tissu, rond, fumee });
}
export const pose = (g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { if (rx) g.rotateX(rx); if (rz) g.rotateZ(rz); if (ry) g.rotateY(ry); g.translate(x, y, z); return g; };
export const boite = (l, h, p, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => pose(new THREE.BoxGeometry(l, h, p), x, y, z, rx, ry, rz);
export const cylindre = (r1, r2, h, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, n = 12) => pose(new THREE.CylinderGeometry(r1, r2, h, n), x, y, z, rx, ry, rz);
// image posée à l'échelle réelle, quelle que soit la taille de la pièce ; debout : planches verticales
export function uvMonde(g, m = 2, debout = false) {
  const p = g.attributes.position, n = g.attributes.normal, u = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) { const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i)); let a, b; if (ay > ax && ay > az) { a = p.getX(i); b = p.getZ(i); } else if (ax > az) { a = p.getZ(i); b = p.getY(i); } else { a = p.getX(i); b = p.getY(i); } if (debout) [a, b] = [b, a]; u[i * 2] = a / m; u[i * 2 + 1] = b / m; }
  g.setAttribute('uv', new THREE.BufferAttribute(u, 2)); return g;
}
const C = new THREE.Color();
export function teinte(g, couleur, variation = 0) {
  const n = g.index ? g.toNonIndexed() : g; for (const a of Object.keys(n.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(a)) n.deleteAttribute(a);
  if (typeof couleur === 'function' || !n.attributes.color || couleur != null) { const p = n.attributes.position, c = new Float32Array(p.count * 3); if (typeof couleur !== 'function') { C.set(couleur); if (variation) C.multiplyScalar(1 + variation); } for (let i = 0; i < p.count; i++) { if (typeof couleur === 'function') couleur(C, p.getX(i), p.getY(i), p.getZ(i)); C.toArray(c, i * 3); } n.setAttribute('color', new THREE.BufferAttribute(c, 3)); }
  return n;
}
// rassemble les pièces d'une même matière en un seul objet : bien moins de travail pour la carte graphique
export function creerLot() {
  const l = new Map();
  return {
    mettre(mat, g, couleur = '#ffffff', variation = 0) { if (!l.has(mat)) l.set(mat, []); l.get(mat).push(teinte(g, couleur, variation)); return g; },
    transformer(f) { for (const a of l.values()) a.forEach(f); },
    verser(autre) { for (const [m, a] of l) for (const g of a) autre.brut(m, g); },
    brut(m, g) { if (!l.has(m)) l.set(m, []); l.get(m).push(g); },
    fondre(parent, { ombre = true } = {}) { const s = []; for (const [m, a] of l) { const g = THREE.mergeGeometries(a); if (!g) { console.error('pièces incompatibles', m.name); continue; } const o = new THREE.Mesh(g, m); o.castShadow = ombre; o.receiveShadow = true; parent.add(o); s.push(o); } l.clear(); return s; },
  };
}
// volume passant par des coupes [y, rayon avant-arrière, rayon latéral, décalage x, décalage z] ; ouverture : morceau d'angle laissé libre devant
export function volume(coupes, { n = 24, carre = 1, ouvert = 0, bouche = true } = {}) {
  const pos = [], uv = [], idx = [], m = n + 1;
  coupes.forEach(([y, rx, rz, ox = 0, oz = 0], j) => { for (let i = 0; i <= n; i++) { const a = ouvert / 2 + (i / n) * (Math.PI * 2 - ouvert), c = Math.cos(a), s = Math.sin(a); pos.push(ox + Math.sign(c) * Math.abs(c) ** carre * rx, y, oz - Math.sign(s) * Math.abs(s) ** carre * rz); uv.push((i / n) * 6, y * 6); } if (j) for (let i = 0; i < n; i++) { const a = (j - 1) * m + i, b = a + m; idx.push(a, a + 1, b, b, a + 1, b + 1); } });
  if (bouche && !ouvert) for (const [j, s] of [[0, 1], [coupes.length - 1, 0]]) { const [y, , , ox = 0, oz = 0] = coupes[j], c = pos.length / 3; pos.push(ox, y, oz); uv.push(0, 0); for (let i = 0; i < n; i++) { const a = j * m + i; s ? idx.push(c, a + 1, a) : idx.push(c, a, a + 1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const N = g.attributes.normal; if (!ouvert) for (let j = 0; j < coupes.length; j++) { const a = j * m, b = a + n, x = N.getX(a) + N.getX(b), y = N.getY(a) + N.getY(b), z = N.getZ(a) + N.getZ(b), l = Math.hypot(x, y, z) || 1; N.setXYZ(a, x / l, y / l, z / l); N.setXYZ(b, x / l, y / l, z / l); }
  return g;
}
