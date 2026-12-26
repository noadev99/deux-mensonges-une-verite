// 🏎️ Le téléphone est le volant : on le tient à l'horizontale et on le penche.
// On mesure de combien le bord droit de l'écran descend : ça marche téléphone debout comme presque à plat.
import { creerCapteurs } from '../../golf/manette/capteurs.js';
const CLE = 'kart-reglages', DEG = 180 / Math.PI;
export const REGLAGES = { sens: 1, neutre: 0, doigt: false, auto: false };

// côté droit de l'écran, dans les axes du téléphone (x : vers la droite, y : vers le haut, tenu debout)
export function droiteEcran(angle, portrait) {
  if (portrait) return [0, -1, 0];                       // écran resté debout (rotation verrouillée) : la manette est dessinée couchée
  return ((angle % 360) + 360) % 360 === 270 ? [0, 1, 0] : [0, -1, 0];
}
// q : orientation du téléphone (monde : y vers le haut) → inclinaison en degrés, positive quand on tourne à droite
export function inclinaison(q, d) {
  const [x, y, z, w] = q, haut = [2 * (x * y + w * z), 1 - 2 * (x * x + z * z), 2 * (y * z - w * x)];
  return -Math.asin(Math.max(-1, Math.min(1, haut[0] * d[0] + haut[1] * d[1] + haut[2] * d[2]))) * DEG;
}
// degrés → volant (-1…1) : petite zone morte, douceur au centre, butée vers 30°
export function versVolant(deg, sens = 1) { const a = Math.abs(deg); if (a < 1.8) return 0; const v = Math.min(1, ((a - 1.8) / 28) * sens); return Math.sign(deg) * (0.65 * v + 0.35 * v * v); }

export function creerVolant(surChange) {
  const R = Object.assign({}, REGLAGES, (() => { try { return JSON.parse(localStorage.getItem(CLE) || '{}'); } catch (e) { return {}; } })()); let brut = 0, lisse = 0;
  const V = { R, x: 0, deg: 0 };
  let etat = '';
  const C = creerCapteurs((q, w, dt) => {
    if (C.etat !== etat) { etat = C.etat; surChange(); }
    if (!q) return; const portrait = innerHeight > innerWidth, angle = screen.orientation?.angle ?? window.orientation ?? 90; brut = inclinaison(q, droiteEcran(angle, portrait));
    lisse += (brut - lisse) * (1 - Math.exp(-dt / 0.045)); V.deg = lisse - R.neutre; const x = versVolant(V.deg, R.sens); if (Math.abs(x - V.x) > 0.008 || (x === 0 && V.x)) { V.x = x; surChange(); }
  });
  C.demarrer(); const garder = () => { try { localStorage.setItem(CLE, JSON.stringify(R)); } catch (e) { /* stockage bloqué */ } };
  return Object.assign(V, {
    capteurs: C, regler(k, v) { R[k] = v; garder(); surChange(); },
    calibrer() { R.neutre = Math.max(-40, Math.min(40, lisse)); garder(); V.x = 0; surChange(); }, arreter() { C.arreter(); },
  });
}
