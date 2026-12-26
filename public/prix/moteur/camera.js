// 🏷️ La réalisation : chaque plan dit ce qui doit tenir dans l'image, la distance s'adapte à la forme de l'écran (télé, téléphone).
import * as THREE from '../../golf/vendor/three.js';
import { doux, melange } from '../../duel/moteur/matieres.js';
import { ECRAN } from './plateau.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z);
// plan(t, S) → { c: centre, l, h : taille à montrer, lac, tan : angle de la caméra, f : ouverture } ; S : le plateau (largeur, présentateur, produit, gagnant…)
const PLANS = {
  grue: (t, S) => { const k = doux(t / 5.2); return { c: V(melange(3, S.cx, k), melange(4.2, 2.85, k), 0), l: melange(10, S.large, k), h: melange(5, 6.7, k), lac: melange(-0.75, 0, k), tan: melange(0.32, 0.075, k), f: 38 }; },
  general: (t, S) => ({ c: V(S.cx, 2.85, 0), l: S.large, h: 6.7, lac: Math.sin(t * 0.16) * 0.13, tan: 0.075, f: 36 }),
  presentateur: (t, S) => ({ c: V(S.px + 0.1, S.py + 1.27, S.pz), l: 1.7, h: 1.5 - Math.min(t, 6) * 0.02, lac: 0.2 + Math.sin(t * 0.2) * 0.06, tan: 0.02, f: 30 }),
  duo: (t, S) => ({ c: V((S.px + S.ox) / 2, 1.42, S.pz), l: 3.3, h: 2.35 - Math.min(t, 5) * 0.05, lac: -0.12 + t * 0.03, tan: 0.05, f: 32 }),
  produit: (t, S) => ({ c: V(S.ox, 1.5, S.oz), l: 1.7, h: 1.75 - Math.min(t, 4) * 0.07, lac: 0.28 - t * 0.05, tan: 0.05, f: 28 }),
  ecran: (t, S) => ({ c: V(0, ECRAN.y - 0.62, ECRAN.z), l: 11.4 - Math.min(t, 8) * 0.05, h: 7.1, lac: Math.sin(t * 0.3) * 0.05, tan: -0.1, f: 34, y: 2.9 }),
  candidats: (t, S) => { const d = Math.max(0, S.w / 2 - 1.9), x = melange(-d, d, doux(t / 6.5)); return { c: V(x, S.rangs > 1 ? 1.9 : 1.45, S.rangs > 1 ? -0.8 : 0), l: Math.min(S.w + 0.4, 4.4), h: S.rangs > 1 ? 2.9 : 2.1, lac: -x * 0.03 + 0.12, tan: 0.04, f: 32 }; },
  pupitres: (t, S) => ({ c: V(0, S.rangs > 1 ? 1.72 : 1.28, S.rangs > 1 ? -0.7 : 0), l: S.w + 0.7, h: S.rangs > 1 ? 3.2 : 2.5, lac: 0.05 - t * 0.012, tan: 0.05, f: 34 }),
  revelation: (t, S) => { const k = doux(t / 3.4); return { c: V(melange(S.cx * 0.6, 0, k), melange(3.4, ECRAN.y - 0.1, k), melange(-3, ECRAN.z, k)), l: melange(S.large * 0.9, 11.4, k), h: melange(6.8, 5.9, k), lac: melange(-0.12, 0, k), tan: melange(0.05, -0.1, k), f: 34, y: 2.6 }; },
  gagnant: (t, S) => ({ c: V(S.gx, S.gy + 1.33, S.gz - 0.2), l: 2.3, h: 2.35 - Math.min(t, 5) * 0.05, lac: -0.38 + t * 0.13, tan: 0.02, f: 32 }),
  classement: (t, S) => ({ c: V(0, 2.5, 0), l: S.w + 0.9, h: 5.4, lac: Math.sin(t * 0.2) * 0.1 + 0.08, tan: 0.05, f: 34 }),
};
export function creerCamera(camera, S) {
  let nom = 'general', t = 0, lisse = 1, deLi = 0, panneau = 0, sec = 0; const p = V(0, 3, 14), r = V(0, 3, 0), a = V(0, 0, 0), b = V(0, 0, 0); let f = 36, pret = false;
  function viser(q) { const as = camera.aspect, fv = (q.f * Math.PI) / 180, tan = Math.tan(fv / 2), utile = as * (1 - panneau * (as > 1.2 ? 0.36 : 0)), d = Math.max(q.h / 2 / tan, q.l / 2 / (tan * utile)); b.copy(q.c); a.set(Math.sin(q.lac) * Math.cos(q.tan), Math.sin(q.tan), Math.cos(q.lac) * Math.cos(q.tan)).multiplyScalar(d).add(b); a.y = Math.max(q.y && d < 40 ? Math.min(q.y, a.y) : a.y, 0.55); if (panneau && as > 1.2) { const dx = d * tan * as * 0.36 * panneau; a.x += dx * Math.cos(q.lac); b.x += dx * Math.cos(q.lac); } return q.f; }
  return {
    S, get nom() { return nom; }, get temps() { return t; }, set panneau(v) { panneau = v; },
    // souple : la caméra glisse jusqu'au plan suivant au lieu de couper
    aller(n, souple = 0) { if (n === nom && pret) return; nom = n; t = 0; lisse = souple && pret ? 0 : 1; deLi = souple || 1; }, avancer(s) { t += s; }, secouer(k) { sec = Math.max(sec, k); },
    maj(dt) { t += dt; const fo = viser((PLANS[nom] || PLANS.general)(t, S)); if (lisse >= 1) { p.copy(a); r.copy(b); f = fo; } else { lisse = Math.min(1, lisse + dt / deLi); const k = 1 - Math.exp(-dt * (1.6 + lisse * 5)); p.lerp(a, k); r.lerp(b, k); f += (fo - f) * k; } pret = true; sec *= Math.exp(-dt * 6); const m = (q) => Math.sin(t * q) * 0.6 + Math.sin(t * q * 1.63 + 1) * 0.4; camera.position.copy(p); camera.position.x += m(0.9) * 0.012 + m(53) * sec; camera.position.y += m(1.2) * 0.01 + m(61) * sec; camera.lookAt(r); if (Math.abs(camera.fov - f) > 1e-4) { camera.fov = f; camera.updateProjectionMatrix(); } },
  };
}
