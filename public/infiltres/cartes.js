// 🃏 Les cartes des Infiltrés : de vraies cartes en volume, dessinées par le code. Le recto n'est peint qu'au moment où le rôle devient public.
import * as THREE from '../golf/vendor/three.js';
import { toile } from '../duel/moteur/matieres.js';
export const L = 0.66, H = 0.94;
const P = '"Bagel Fat One", system-ui, sans-serif', W = 512, HH = 730, INK = '#1a0f2e';
export const ROLES = {
  ok: { nom: 'FIDÈLE', fond: ['#b9f5d3', '#2fbf83'], fort: '#06543a', lueur: 0x5dffb4 },
  inf: { nom: 'INFILTRÉ', fond: ['#ffb3c5', '#ec2f60'], fort: '#7a0a2c', lueur: 0xff4f7a },
  blank: { nom: 'SANS MOT', fond: ['#d6caff', '#7a58f0'], fort: '#33198a', lueur: 0xa58cff },
};
export function contour(r, l = L, h = H) { const s = new THREE.Shape(), x = l / 2, y = h / 2; s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.quadraticCurveTo(x, -y, x, -y + r); s.lineTo(x, y - r); s.quadraticCurveTo(x, y, x - r, y); s.lineTo(-x + r, y); s.quadraticCurveTo(-x, y, -x, y - r); s.lineTo(-x, -y + r); s.quadraticCurveTo(-x, -y, -x + r, -y); return s; }
const cadre = (k, m, r, c, e) => { k.strokeStyle = c; k.lineWidth = e; k.beginPath(); k.roundRect(m, m, W - 2 * m, HH - 2 * m, r); k.stroke(); };
// loup de carnaval, centré
function masque(k, x, y, s, c, yeux) {
  k.save(); k.translate(x, y); k.scale(s, s); k.fillStyle = c; k.beginPath(); k.moveTo(0, -26); k.bezierCurveTo(40, -58, 92, -52, 122, -66); k.bezierCurveTo(124, -6, 96, 46, 48, 44); k.bezierCurveTo(22, 42, 14, 20, 0, 18); k.bezierCurveTo(-14, 20, -22, 42, -48, 44); k.bezierCurveTo(-96, 46, -124, -6, -122, -66); k.bezierCurveTo(-92, -52, -40, -58, 0, -26); k.fill();
  k.fillStyle = yeux; for (const q of [-1, 1]) { k.beginPath(); k.ellipse(q * 53, -8, 27, 14, q * -0.22, 0, 7); k.fill(); } k.restore();
}
function dos(k) {
  const g = k.createLinearGradient(0, 0, W, HH); g.addColorStop(0, '#5b3fc4'); g.addColorStop(1, '#2c1a70'); k.fillStyle = '#fff8ea'; k.fillRect(0, 0, W, HH); k.fillStyle = g; k.beginPath(); k.roundRect(26, 26, W - 52, HH - 52, 34); k.fill(); k.save(); k.clip();
  k.strokeStyle = 'rgba(255,214,120,.2)'; k.lineWidth = 3; for (let i = -HH; i < W + HH; i += 46) { k.beginPath(); k.moveTo(i, 0); k.lineTo(i + HH, HH); k.moveTo(i, 0); k.lineTo(i - HH, HH); k.stroke(); } k.restore();
  cadre(k, 44, 24, '#ffcf5a', 6); cadre(k, 58, 18, 'rgba(255,207,90,.5)', 2.5); k.fillStyle = '#2c1a70'; k.beginPath(); k.arc(W / 2, HH / 2, 158, 0, 7); k.fill(); k.strokeStyle = '#ffcf5a'; k.lineWidth = 8; k.stroke(); k.lineWidth = 2.5; k.beginPath(); k.arc(W / 2, HH / 2, 143, 0, 7); k.stroke();
  for (let i = 0; i < 24; i++) { const a = i / 24 * 6.283; k.fillStyle = '#ffcf5a'; k.beginPath(); k.arc(W / 2 + Math.cos(a) * 174, HH / 2 + Math.sin(a) * 174, 5, 0, 7); k.fill(); } masque(k, W / 2, HH / 2 + 8, 1.02, '#ffcf5a', '#2c1a70');
  k.fillStyle = '#ffcf5a'; k.font = `400 46px ${P}`; k.textAlign = 'center'; k.textBaseline = 'middle'; k.fillText('TOP SECRET', W / 2, 112); k.save(); k.translate(W / 2, HH - 112); k.rotate(Math.PI); k.fillText('TOP SECRET', 0, 0); k.restore();
}
function face(k, role, nom, couleur) {
  const R = ROLES[role], g = k.createRadialGradient(W / 2, HH * 0.42, 40, W / 2, HH * 0.45, 460); g.addColorStop(0, R.fond[0]); g.addColorStop(1, R.fond[1]); k.fillStyle = '#fff8ea'; k.fillRect(0, 0, W, HH); k.fillStyle = g; k.beginPath(); k.roundRect(26, 26, W - 52, HH - 52, 34); k.fill(); k.save(); k.clip();
  k.translate(W / 2, HH * 0.47); k.fillStyle = 'rgba(255,255,255,.26)'; for (let i = 0; i < 14; i++) { k.rotate(6.283 / 14); k.beginPath(); k.moveTo(0, 0); k.lineTo(70, -620); k.lineTo(-70, -620); k.fill(); } k.restore();
  cadre(k, 44, 24, R.fort, 7); k.textAlign = 'center'; k.textBaseline = 'middle'; k.fillStyle = R.fort; let t = 92; do { k.font = `400 ${t}px ${P}`; t -= 3; } while (k.measureText(R.nom).width > W - 130); k.fillText(R.nom, W / 2, 128);
  k.fillStyle = '#fff'; k.beginPath(); k.arc(W / 2, HH * 0.485, 150, 0, 7); k.fill(); k.strokeStyle = R.fort; k.lineWidth = 9; k.stroke(); const y = HH * 0.485;
  if (role === 'inf') masque(k, W / 2, y + 10, 1.05, '#c51c4f', '#fff'); else if (role === 'blank') { k.fillStyle = R.fort; k.font = `400 250px ${P}`; k.fillText('?', W / 2, y + 12); }
  else { k.fillStyle = '#17a673'; k.beginPath(); k.moveTo(W / 2, y - 98); k.bezierCurveTo(W / 2 + 40, y - 70, W / 2 + 70, y - 66, W / 2 + 88, y - 66); k.bezierCurveTo(W / 2 + 92, y + 30, W / 2 + 50, y + 82, W / 2, y + 108); k.bezierCurveTo(W / 2 - 50, y + 82, W / 2 - 92, y + 30, W / 2 - 88, y - 66); k.bezierCurveTo(W / 2 - 70, y - 66, W / 2 - 40, y - 70, W / 2, y - 98); k.fill(); k.strokeStyle = '#fff'; k.lineWidth = 24; k.lineCap = k.lineJoin = 'round'; k.beginPath(); k.moveTo(W / 2 - 42, y + 4); k.lineTo(W / 2 - 10, y + 38); k.lineTo(W / 2 + 46, y - 30); k.stroke(); }
  k.fillStyle = couleur; k.strokeStyle = INK; k.lineWidth = 6; k.beginPath(); k.roundRect(70, HH - 158, W - 140, 86, 43); k.fill(); k.stroke(); k.fillStyle = INK; t = 54; do { k.font = `400 ${t}px ${P}`; t -= 2; } while (k.measureText(nom).width > W - 190 && t > 16); k.fillText(nom, W / 2, HH - 113);
}
export function creerJeuDeCartes(parent) {
  const E = 0.016, corps = new THREE.ExtrudeGeometry(contour(0.055), { depth: E, bevelEnabled: false, curveSegments: 8 }).translate(0, 0, -E / 2), plan = new THREE.ShapeGeometry(contour(0.055), 8), u = plan.attributes.uv, p = plan.attributes.position; for (let i = 0; i < u.count; i++) u.setXY(i, p.getX(i) / L + 0.5, p.getY(i) / H + 0.5);
  const tDos = toile(W, HH, dos, { boucle: false }), mat = (o) => { const m = new THREE.MeshStandardMaterial({ roughness: 0.42, ...o }); m.userData.matiere = null; return m; }, tranche = mat({ color: 0xfff4dc }), mDos = mat({ map: tDos, emissive: 0xffffff, emissiveMap: tDos, emissiveIntensity: 0.16 }), l = new Set();
  return {
    carte() {
      const g = new THREE.Group(), c = new THREE.Mesh(corps, tranche), a = new THREE.Mesh(plan, mDos), avant = mat({ color: 0xfff8ea }), b = new THREE.Mesh(plan, avant); c.castShadow = true; a.rotation.y = Math.PI; a.position.z = -E / 2 - 0.0015; b.position.z = E / 2 + 0.0015; a.receiveShadow = b.receiveShadow = true; g.add(c, a, b); parent.add(g); let t = null, cle = '';
      const o = { g, role: null, eclairer(v) { if (cle) avant.emissiveIntensity = 0.06 + v * 0.46; }, peindre(role, nom, couleur) { const k = role + nom + couleur; if (k === cle) return; cle = k; o.role = role; t?.dispose(); t = toile(W, HH, (x) => face(x, role, nom, couleur), { boucle: false }); avant.map = avant.emissiveMap = t; avant.color.set(0x7e7e7e); avant.emissive.set(0xffffff); avant.emissiveIntensity = 0.06; avant.needsUpdate = true; }, vierge() { if (!cle) return; cle = ''; o.role = null; t?.dispose(); t = avant.map = avant.emissiveMap = null; avant.color.set(0xfff8ea); avant.emissive.set(0); avant.needsUpdate = true; }, detruire() { t?.dispose(); avant.dispose(); g.removeFromParent(); l.delete(o); } }; l.add(o); return o;
    },
    detruire() { for (const o of [...l]) o.detruire(); corps.dispose(); plan.dispose(); tDos.dispose(); tranche.dispose(); mDos.dispose(); },
  };
}
