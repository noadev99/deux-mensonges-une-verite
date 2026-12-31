// ⚔️ Le cadreur. Pendant un échange, chacun voit le duel DERRIÈRE SON samouraï (plan « dos ») : sa gauche est la gauche de l'image,
// et la lame adverse arrive du côté où il doit placer sa garde. À deux joueurs sur la télé, il y a donc deux caméras, une par moitié d'écran.
import * as THREE from '../../golf/vendor/three.js';
import { doux, melange } from '../../duel/moteur/matieres.js';
export const ECART = 1.12;                     // distance de chacun au centre de la cour
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), E = ECART;
// plan(t, s, o) → [position, point visé, ouverture] ; s = −1 pour le combattant de gauche, +1 pour celui de droite
const PLANS = {
  seuil: (t) => [V(-6.2 + Math.sin(t * 0.09) * 1.1, 1.7 + Math.sin(t * 0.07) * 0.25, 1.5 + Math.cos(t * 0.08) * 0.7), V(6, 2.5, -0.4), 46],
  jardin: (t) => { const k = t * 0.045; return [V(-7.5 + t * 0.32, 2.5 - Math.sin(k) * 0.5, 3.6 - t * 0.12), V(6, 2.1, -0.6), 46]; },
  entree: (t, s) => { const k = Math.min(t, 3); return [V(s * (E - 1.5 - k * 0.12), 0.72 + k * 0.2, -s * (1.25 - k * 0.1)), V(s * (E + 1.6 - k * 0.45), 1.15, 0), 38]; },
  deux: (t) => [V(Math.sin(t * 0.2) * 0.3, 1.35, 4.5 - Math.min(t, 6) * 0.05), V(0, 1.12, 0), 40],
  compte: (t, s) => { const k = doux(t / 3.4), a = melange(1.57, Math.atan2(1.55, 3.35), k), r = melange(4.4, 3.69, k); return [V(s * Math.cos(a) * r, melange(1.15, 1.95, k), -s * Math.sin(a) * r * (s < 0 ? 1 : 1)), V(-s * 0.45 * k, 1.2, 0), melange(40, 43, k)]; },
  dos: (t, s) => [V(s * 3.2, 1.86, -s * 1.36), V(-s * 0.5, 1.22, 0), 38],
  garde: (t, s) => [V(s * (3.35 - Math.min(t, 8) * 0.02), 1.95, -s * 1.55), V(-s * 0.45, 1.2, 0), 43],
  coup: (t, s) => { const k = doux(t / 0.8); return [V(s * (3.35 - k * 0.25), 1.95 - k * 0.12, -s * 1.55), V(-s * 0.5, 1.22, 0), 43 - k * 2]; },
  paree: (t, s) => [V(s * 2.3, 1.62, -s * 2.15), V(-s * 0.1, 1.25, 0), 41],
  parfaite: (t, s, o) => { const a = 0.5 + t * 0.5; return [V(o.p.x + s * Math.sin(a) * 1.25, o.p.y + 0.12, o.p.z - s * Math.cos(a) * 1.45), o.p.clone(), 33]; },
  touche: (t, s) => { const k = doux(t / 2.2); return [V(s * melange(0.5, -0.4, k), melange(1.15, 0.95, k), -s * melange(3.3, 3.7, k)), V(-s * 0.55, 1.0, 0), 41]; },
  lames: (t, s, o) => [V(o.p.x + s * (0.55 - t * 0.12), o.p.y + 0.1, o.p.z - s * (0.95 - t * 0.05)), o.p.clone(), 34],
  silhouettes: (t, s) => { const k = doux(t / 2.6); return [V(-2.9 - k * 0.8, 0.62 + k * 0.25, 3.0 + k * 0.5), V(0.25, 1.02, 0), 40]; },
  chute: (t, s) => { const k = doux(t / 2.4); return [V(s * (0.4 + k * 0.5), 0.55 + k * 0.3, -s * (3.4 + k * 0.4)), V(-s * 0.35, 0.85 - k * 0.1, 0), 42]; },
  vainqueur: (t, s, o) => { const a = -1.2 + t * 0.12, r = 2.35, x = s * E - s * o.av; return [V(x - s * Math.cos(a) * r, 0.95 + t * 0.03, -s * Math.sin(a) * r + 0.1), V(x, 1.28, 0), 36]; },
  resultat: (t, s, o) => { const x = s * E - s * o.av; return [V(x - s * 2.5, 1.3, 1.9 + Math.sin(t * 0.2) * 0.12), V(x + o.decale, 1.22, 0), 42]; },
  essai: (t, s, o) => [V(-(3.2 + o.nb * 0.52), 2.0 + o.nb * 0.06, Math.sin(t * 0.18) * 0.5), V(1, 1.1, 0), 43],
};
export function creerCamera(camera) {
  let nom = '', cote = -1, t = 0, choc = 0, fin = 1, dur = 1, T = 0; const p = V(0, 2, 8), r = V(0, 1, 0), p0 = V(), r0 = V(), o = { decale: 0, nb: 2, p: V(0, 1.3, 0), av: 0 }; let f0 = 40, fov = 40;
  const pol = (v) => [Math.atan2(v.z, v.x), Math.hypot(v.x, v.z), v.y];
  return {
    o, get nom() { return nom; }, get temps() { return t; }, get cote() { return cote; },
    // duree = 0 : coupe franche ; sinon la caméra tourne autour des combattants jusqu'au nouveau cadre
    aller(n, s = cote, duree = 0) { if (n === nom && s === cote) return; nom = n; cote = s; t = 0; if (duree) { p0.copy(p); r0.copy(r); f0 = fov; fin = 0; dur = duree; } else fin = 1; },
    secouer(f) { choc = Math.max(choc, f); },
    maj(dt) {
      t += dt; T += dt; const as = camera.aspect, [a, b, f] = (PLANS[nom] || PLANS.deux)(t, cote, as < 1 ? { ...o, decale: 0 } : o); let F = f;
      if (as < 1.6) { const m = Math.min(1.6 / as, nom === 'essai' ? 2 : 1.75), rec = nom === 'essai' ? 1.25 : as < 1 && nom !== 'dos' ? 1.22 : 1; if (nom === 'resultat' && as < 1) b.y = 0.5; a.sub(b).multiplyScalar(rec).add(b); a.y = Math.max(0.35, a.y); F = (Math.atan((Math.tan((f * Math.PI) / 360) * m) / rec) * 360) / Math.PI; }
      if (fin < 1) { fin = Math.min(1, fin + dt / dur); const k = doux(fin), [a0, d0, y0] = pol(p0), [a1, d1, y1] = pol(a); let da = a1 - a0; while (da > Math.PI) da -= 6.28318; while (da < -Math.PI) da += 6.28318; if (Math.abs(da) > 2.6 && Math.sin(a0 + da / 2) < 0) da -= Math.sign(da) * 6.28318; const an = a0 + da * k, d = melange(d0, d1, k) + Math.sin(k * Math.PI) * Math.abs(da) * 0.16; p.set(Math.cos(an) * d, melange(y0, y1, k), Math.sin(an) * d); r.lerpVectors(r0, b, k); fov = melange(f0, F, k); } else { p.copy(a); r.copy(b); fov = F; }
      choc *= Math.exp(-dt * 8); const m = (q) => Math.sin(T * q) * 0.5 + Math.sin(T * q * 1.7 + 1) * 0.5; camera.position.copy(p); camera.position.x += m(1.1) * 0.008 + m(63) * choc; camera.position.y += m(1.4) * 0.008 + m(71) * choc; camera.fov = fov; camera.lookAt(r); camera.rotation.z += m(47) * choc * 0.3;
    },
  };
}
