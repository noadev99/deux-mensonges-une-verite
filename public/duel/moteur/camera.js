// 🤠 Le cadreur : des plans de cinéma. Pendant le tir, les deux duellistes sont toujours à l'image.
import * as THREE from '../../golf/vendor/three.js';
import { doux, melange } from './matieres.js';
export const ECART = 2.75; // distance de chacun au centre de la rue
const V = (x, y, z) => new THREE.Vector3(x, y, z), E = ECART;
// plan(t, s, o) → [position, point visé, ouverture] ; s = −1 pour le joueur de gauche, +1 pour celui de droite
const PLANS = {
  grue: (t) => { const k = doux(t / 3.4); return [V(melange(-9, -0.5, k), melange(5.6, 1.5, k), melange(10.5, 6.7, k)), V(melange(3, 0, k), melange(2.6, 1.2, k), melange(-5, 0, k)), melange(48, 40, k)]; },
  large: (t) => [V(Math.sin(t * 0.25) * 0.35, 1.32, 6.1 - Math.min(t, 8) * 0.05), V(0, 1.22, 0), 40],
  visage: (t, s) => [V(s * (E - 1.12 + t * 0.03), 1.69, 0.52), V(s * E, 1.745, 0.02), 27],
  main: (t, s) => [V(s * (E - 0.62), 1.02, 1.35 - t * 0.04), V(s * E, 0.97, 0.2), 27],
  epaule: (t, s) => [V(s * (E + 1.35), 1.72, 0.72 - t * 0.03), V(-s * E, 1.3, 0), 36],
  bottes: (t, s) => [V(s * (E + 0.75), 0.24, 0.85), V(-s * (E - 0.4), 0.95, 0), 40],
  tir: (t) => [V(0, 1.2, 5.75 - doux(t / 1.2) * 0.45), V(0, 1.18, 0), 41],
  chute: (t, s) => { const k = doux(t / 0.9); return [V(s * 1.15 * k, melange(1.2, 1.0, k), melange(5.4, 5.9, k)), V(s * 1.25 * k, melange(1.18, 0.95, k), 0), 41]; },
  gagnant: (t, s) => { const a = -0.55 + t * 0.13, r = 2.35 - Math.min(t, 5) * 0.06; return [V(s * E - s * Math.cos(a) * r, 1.05 + t * 0.03, Math.abs(Math.sin(a)) * r * 0.9 + 0.75), V(s * E, 1.32, 0), 38]; },
  resultat: (t, s, o) => [V(s * E - s * 2.5 + Math.sin(t * 0.2) * 0.1, 1.35, 2.5), V(s * E + o.decale, 1.25, 0), 42],
  deux: (t) => [V(1.6 + Math.sin(t * 0.2) * 0.4, 1.5, 9.6), V(2.6, 1.3, 0), 42],
  faute: (t, s) => [V(s * (E - 2.1) + t * 0.05, 1.42, 1.9), V(s * E, 1.32, 0.05), 40],
  // plans des feintes : on détourne l'attention
  porte: (t) => [V(-1.4, 1.5, -3.4 - t * 0.12), V(-3.5, 1.45, -8.3), 38],
  cheval: (t, s) => (s < 0 ? [V(-9.7 - t * 0.1, 1.55, 0.5), V(-13.8, 1.5, -3.8), 40] : [V(9.3 + t * 0.1, 1.55, 0.5), V(13.4, 1.5, -3.8), 40]),
  bouteille: (t, s) => [V(s * 0.35, 0.5, 2.75 - t * 0.08), V(s * 0.6, 0.24, 0.6), 38],
  sherif: (t) => [V(0.9, 1.5, -1.05 - t * 0.06), V(0, 1.38, -3.7), 38],
  essai: (t, s, o) => [V(2.6 + Math.sin(t * 0.22) * 0.6, 1.7, 3.6 + o.nb * 0.62), V(0.1, 1.1, 0), 42],
};
// Écran partagé : ces plans existent pour chacun des deux ; on montre les deux en même temps, à gauche celui de gauche, à droite celui de droite.
const DUOS = { main: 'main', visage: 'visage', bottes: 'dos', epaule: 'dos', tir: 'dos' };
PLANS.dos = (t, s) => [V(s * (E + 2.35 - Math.min(t, 4) * 0.04), 1.78, 0.82), V(s * 0.16, 1.2, 0), 38];
// Écran plus haut que large (téléphone debout) : on recule, puis on ouvre l'angle, pour garder les deux duellistes à l'image.
const LARGES = ['grue', 'large', 'tir', 'chute', 'deux', 'essai'];
function cadrer(nom, a, b, f, aspect) {
  if (aspect >= 1.7 || nom === 'dos') return f;
  let m = Math.min(1.7 / aspect, nom === 'essai' ? 2.3 : 9), recul = 1.25; if (LARGES.includes(nom)) recul = Math.max(1, Math.min(m, 10.4 / Math.max(a.z, 1))); else m = Math.min(m, 1.35);
  if (nom === 'resultat' && aspect < 1) { b.y = 0.5; m = 1.7; }                       // l'affiche occupe le bas
  a.sub(b).multiplyScalar(recul).add(b); a.y = Math.max(a.y, 0.24); return (Math.atan((Math.tan((f * Math.PI) / 360) * m) / recul) * 360) / Math.PI;
}
export function creerCamera(camera, camera2) {
  let nom = '', cote = -1, t = 0, secousse = 0, phase = 0; const p = V(0, 2, 8), r = V(0, 1, 0), o = { decale: 0, nb: 2, partage: false };
  return {
    o, get nom() { return nom; }, get deux() { return o.partage && !!DUOS[nom]; }, get temps() { return t; },
    aller(n, s = cote, souple = false) { if (n === nom && s === cote) return; nom = n; cote = s; t = 0; if (!souple) phase = 1; else phase = 0; },
    secouer(f) { secousse = Math.max(secousse, f); },
    maj(dt) {
      if (o.partage && DUOS[nom]) {                                        // deux caméras, une par cow-boy : coupe franche, mêmes réglages des deux côtés
        t += dt; phase = 1; secousse *= Math.exp(-dt * 7); const n = DUOS[nom], m = (q) => Math.sin(t * q) * 0.5 + Math.sin(t * q * 1.7 + 1) * 0.5;
        [camera, camera2].forEach((c, i) => { const [a, b, f0] = PLANS[n](t, i ? 1 : -1, o); c.fov = cadrer(n, a, b, f0, c.aspect); if (!i) { p.copy(a); r.copy(b); } c.position.copy(a); c.position.x += m(61) * secousse; c.position.y += m(1.4) * 0.006 + m(73) * secousse; c.lookAt(b); c.rotation.z += m(47) * secousse * 0.25; }); return;
      }
      t += dt; const as = camera.aspect, [a, b, f0] = (PLANS[nom] || PLANS.large)(t, cote, as < 1 ? { ...o, decale: 0 } : o), f = cadrer(nom, a, b, f0, as); if (phase >= 1) { p.copy(a); r.copy(b); camera.fov = f; } else { phase = Math.min(1, phase + dt / 1.4); const k = 1 - Math.exp(-dt * 4.5); p.lerp(a, k); r.lerp(b, k); camera.fov += (f - camera.fov) * k; }
      secousse *= Math.exp(-dt * 7); const m = (q) => Math.sin(t * q) * 0.5 + Math.sin(t * q * 1.7 + 1) * 0.5; camera.position.copy(p); camera.position.x += m(1.1) * 0.006 + m(61) * secousse; camera.position.y += m(1.4) * 0.006 + m(73) * secousse; camera.lookAt(r); camera.rotation.z += m(47) * secousse * 0.25;
    },
  };
}
