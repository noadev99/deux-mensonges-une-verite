// 🪵 Textures dessinées par le code (aucun fichier à charger).
import * as THREE from '../../golf/vendor/three.js';
import { toile, hasard } from '../../duel/moteur/matieres.js';
const etoile = (k, x, y, r, n = 5, creux = 0.45) => { k.beginPath(); for (let i = 0; i < n * 2; i++) { const a = (i / (n * 2)) * Math.PI * 2 - Math.PI / 2, q = i % 2 ? r * creux : r; k.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } k.closePath(); k.fill(); };
let T = null;
export function textures() {
  if (T) return T;
  // écorce : crevasses dans le sens du tronc (l'image va le long du rondin en largeur)
  const ecorce = (rel) => toile(512, 512, (k, l) => {
    const R = hasard(11); k.fillStyle = rel ? '#8c8c8c' : '#a8693a'; k.fillRect(0, 0, l, l);
    for (let i = 0; i < 520; i++) { const y = R() * l, x = R() * l, L = 40 + R() * 190, e = 2 + R() * 9; for (const o of [0, l, -l]) { k.fillStyle = rel ? (i % 2 ? `rgba(20,20,20,${0.2 + R() * 0.3})` : `rgba(235,235,235,${0.1 + R() * 0.25})`) : [`rgba(96,52,26,.35)`, `rgba(206,142,84,.32)`, `rgba(70,36,18,.38)`, `rgba(226,166,104,.25)`][i % 4]; k.beginPath(); k.ellipse(x + o, y, L / 2, e / 2, (R() - 0.5) * 0.09, 0, 7); k.fill(); } }
    for (let i = 0; i < 46; i++) { const y = R() * l; let x = R() * l; k.strokeStyle = rel ? '#1c1c1c' : 'rgba(52,26,12,.8)'; k.lineWidth = 2 + R() * 3; k.beginPath(); k.moveTo(x, y); for (let j = 0; j < 5; j++) { x += 14 + R() * 26; k.lineTo(x, y + (R() - 0.5) * 12); } k.stroke(); }
  }, { couleur: !rel });
  const bout = toile(256, 256, (k, l) => { const R = hasard(4), c = l / 2; k.fillStyle = '#8a5230'; k.fillRect(0, 0, l, l); k.fillStyle = '#f0c88c'; k.beginPath(); k.arc(c, c, c * 0.9, 0, 7); k.fill(); for (let i = 1; i < 11; i++) { k.strokeStyle = i % 2 ? '#c98d52' : '#ddab6c'; k.lineWidth = 3.4; k.beginPath(); for (let a = 0; a <= 6.4; a += 0.2) { const r = i * c * 0.082 + Math.sin(a * 3 + i) * 1.6 + R(); k.lineTo(c + 5 + Math.cos(a) * r, c - 3 + Math.sin(a) * r); } k.stroke(); } k.strokeStyle = '#9a6136'; k.lineWidth = 3; for (const a of [0.5, 2.9, 4.6]) { k.beginPath(); k.moveTo(c + Math.cos(a) * 26, c + Math.sin(a) * 26); k.lineTo(c + Math.cos(a) * c * 0.86, c + Math.sin(a) * c * 0.86); k.stroke(); } }, { boucle: false });
  // dalle : grain clair, la couleur vient de chaque dalle
  const bois = toile(256, 256, (k, l) => { const R = hasard(8); k.fillStyle = '#efe9e0'; k.fillRect(0, 0, l, l); for (let i = 0; i < 90; i++) { const y = R() * l; k.strokeStyle = `rgba(110,64,30,${0.05 + R() * 0.16})`; k.lineWidth = 1 + R() * 3; k.beginPath(); k.moveTo(0, y); k.bezierCurveTo(l / 3, y + (R() - 0.5) * 14, (2 * l) / 3, y + (R() - 0.5) * 14, l, y); k.stroke(); } k.fillStyle = 'rgba(70,36,16,.42)'; for (const y of [0, 85, 170]) k.fillRect(0, y, l, 5); });
  const pierre = toile(256, 256, (k, l) => { const R = hasard(9); k.fillStyle = '#e9e9ee'; k.fillRect(0, 0, l, l); for (let i = 0; i < 900; i++) { k.fillStyle = `rgba(${R() > 0.5 ? '255,255,255' : '84,84,110'},${R() * 0.16})`; const r = 1 + R() * 9; k.beginPath(); k.arc(R() * l, R() * l, r, 0, 7); k.fill(); } });
  const glace = toile(256, 256, (k, l) => { const R = hasard(3); k.fillStyle = '#eef8ff'; k.fillRect(0, 0, l, l); for (let i = 0; i < 26; i++) { k.strokeStyle = `rgba(255,255,255,${0.4 + R() * 0.5})`; k.lineWidth = 1 + R() * 3; k.beginPath(); let x = R() * l, y = R() * l; k.moveTo(x, y); for (let j = 0; j < 3; j++) { x += (R() - 0.5) * 90; y += (R() - 0.5) * 90; k.lineTo(x, y); } k.stroke(); } for (let i = 0; i < 60; i++) { k.fillStyle = 'rgba(120,180,230,.13)'; k.beginPath(); k.arc(R() * l, R() * l, 4 + R() * 20, 0, 7); k.fill(); } });
  const rond = toile(128, 128, (k) => { const g = k.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.55, 'rgba(255,255,255,.75)'); g.addColorStop(1, 'rgba(255,255,255,0)'); k.fillStyle = g; k.fillRect(0, 0, 128, 128); }, { boucle: false });
  const star = toile(128, 128, (k) => { k.fillStyle = '#fff'; etoile(k, 64, 66, 60); }, { boucle: false });
  const pof = toile(256, 256, (k) => { k.fillStyle = '#1a0f2e'; etoile(k, 128, 128, 126, 11, 0.62); k.fillStyle = '#ffc23d'; etoile(k, 128, 128, 112, 11, 0.62); k.fillStyle = '#fff'; etoile(k, 128, 128, 74, 11, 0.62); }, { boucle: false });
  // panneaux au sol : flèche vers le haut = saute, vers le bas = baisse-toi
  const signe = (haut) => toile(128, 128, (k) => { k.fillStyle = 'rgba(255,255,255,.3)'; k.fillRect(0, 0, 128, 128); k.strokeStyle = '#2a1a40'; k.lineWidth = 9; k.lineJoin = 'round'; k.fillStyle = '#fff'; k.beginPath(); const y = (v) => (haut ? v : 128 - v); k.moveTo(64, y(18)); k.lineTo(108, y(66)); k.lineTo(82, y(66)); k.lineTo(82, y(110)); k.lineTo(46, y(110)); k.lineTo(46, y(66)); k.lineTo(20, y(66)); k.closePath(); k.stroke(); k.fill(); });
  return (T = { ecorce: ecorce(false), ecorceR: ecorce(true), bout, bois, pierre, glace, rond, star, pof, saute: signe(true), baisse: signe(false) });
}
export function oublier() { if (T) for (const t of Object.values(T)) t.dispose(); T = null; }
export { THREE, hasard };
