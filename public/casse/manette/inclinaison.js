// 🎮 Avancer en penchant le téléphone : la position de repos est celle du début (ou du dernier « Recentrer »). De petits mouvements suffisent.
// Dressé, couché ou à plat : seul l'écart avec la position de repos compte. À l'arrêt, tourner le téléphone fait pivoter le personnage.
import { creerCapteurs } from '../../golf/manette/capteurs.js';
import '../plan.js';
import { creerLampe, capDe } from '../../manoir/manette/lampe.js';
const RAD = Math.PI / 180, MORT = 4 * RAD, PLEIN = 21 * RAD, tour = (a) => Math.atan2(Math.sin(a), Math.cos(a));
// le ciel vu depuis le téléphone (x à droite de l'écran, y vers son haut, z vers le visage), écran tourné ou non
export function ciel(q, angle = 0) { const [x, y, z, w] = q, u = [2 * (x * y + w * z), 1 - 2 * (x * x + z * z), 2 * (y * z - w * x)]; const a = ((angle % 360) + 360) % 360; return a === 90 ? [-u[1], u[0], u[2]] : a === 270 ? [u[1], -u[0], u[2]] : a === 180 ? [-u[0], -u[1], u[2]] : u; }
export const angles = (u) => [Math.atan2(u[1], u[2]), Math.asin(Math.max(-1, Math.min(1, u[0])))];
// écart avec le repos → vitesse demandée : x à droite, y vers soi
export function pencher(a, repos) { const dy = tour(a[0] - repos[0]), dx = -(a[1] - repos[1]), d = Math.hypot(dx, dy); if (d < MORT) return { x: 0, y: 0 }; const f = Math.min(1, (d - MORT) / (PLEIN - MORT)) / d; return { x: dx * f, y: dy * f }; }
export function creerInclinaison({ surChange, surAngle, ou, bloque = () => false }) {
  const I = { x: 0, y: 0, actif: false, calme: 0 }; let repos = null, a = null, somme = [0, 0], n = 0, tN = 0;
  const tourner = creerLampe({ surAngle, ou, marche: () => bloque() || Math.hypot(I.x, I.y) > 0.08 });
  I.mesurer = (q, w, dt = 1 / 60) => {
    const b = angles(ciel(q, screen.orientation?.angle ?? window.orientation ?? 0)); if (!a) a = b; const k = 1 - Math.exp(-dt * 16); a = [a[0] + tour(b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]; I.actif = true;
    // repos : moyenne d'une demi-seconde pendant laquelle le téléphone ne bouge presque pas
    if (!repos) { if (Math.hypot(...(w || [0, 0, 0])) > 0.7) { somme = [0, 0]; n = tN = 0; I.calme = 0; return; } somme[0] += Math.sin(b[0]); somme[1] += Math.cos(b[0]); I.roulis = (I.roulis || 0) + b[1]; n++; tN += dt; I.calme = Math.min(1, tN / 0.5); if (tN < 0.5) return; repos = [Math.atan2(somme[0], somme[1]), I.roulis / n]; a = [...repos]; }
    const p = pencher(a, repos); if (Math.hypot(p.x - I.x, p.y - I.y) > 0.015 || (!p.x && !p.y && (I.x || I.y))) { I.x = p.x; I.y = p.y; surChange(); } tourner.bouger(capDe(q));
  };
  I.recentrer = () => { repos = null; somme = [0, 0]; n = tN = 0; I.roulis = 0; I.calme = 0; I.x = I.y = 0; surChange(); };
  I.pret = () => !!repos; I.capteurs = creerCapteurs(I.mesurer); I.arreter = () => { I.capteurs.arreter(); tourner.arreter(); repos = a = null; I.actif = false; I.x = I.y = 0; }; return I;
}
