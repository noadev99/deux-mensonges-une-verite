// ⚔️ La manette : capteurs du téléphone (ou doigt, sans capteur) → coups, position de la lame, garde.
import { creerCapteurs } from '../../golf/manette/capteurs.js';
import { creerGeste, REGLAGES } from './geste.js';
export { REGLAGES };
// surCoup({ dir, t, force }) — t en performance.now() · emettre({ x, y, g }) : position de la lame, une trentaine de fois par seconde
export function creerManette({ emettre, surCoup, surGarde, surChange }) {
  const M = { doigt: false, get garde() { return M.doigt || G.garde; }, get x() { return M.doigt ? pouce.x : G.x; }, get y() { return M.doigt ? pouce.y : G.y; }, get seuil() { return G.seuil; } };
  let tE = 0, cleE = '', tP = 0;
  const G = creerGeste({ surCoup: (c) => { if (!M.doigt) coup(c); }, surGarde: (g) => { if (!M.doigt) surGarde(g); } });
  try { const s = Number(localStorage.getItem('samourai-seuil')); if (s >= REGLAGES.min && s <= REGLAGES.max) G.seuil = s; } catch (e) { /* stockage bloqué */ }
  function coup(c) { envoyer(c.dir); surCoup(c); surChange(); }
  function envoyer(g = null) { const t = performance.now(), x = Math.round(M.x * 50) / 50, y = Math.round(M.y * 50) / 50, k = `${x}|${y}`; if (!g && (t - tE < 33 || (k === cleE && t - tE < 500))) return; tE = t; cleE = k; emettre({ x, y, g }); }
  const C = creerCapteurs((q, w, dt, quand) => { G.maj(q, w, dt, quand ?? performance.now()); if (M.doigt) return; envoyer(); const t = performance.now(); if (t - tP > 50) { tP = t; surChange(); } });
  M.capteurs = C; C.demarrer(); setInterval(() => { if (M.doigt) envoyer(); }, 60);
  M.regler = (s) => { G.seuil = Math.max(REGLAGES.min, Math.min(REGLAGES.max, Math.round(s))); try { localStorage.setItem('samourai-seuil', String(G.seuil)); } catch (e) { /* stockage bloqué */ } };
  M.recalibrer = () => G.remise();

  // ─── Au doigt : glisser dans une direction. Repartir ailleurs sans lever le doigt change la direction du coup, comme avec le sabre. ───
  const pouce = { x: 0, y: 0, ax: 0, ay: 0, dir: null, pose: false }, PAS = 34;
  M.poser = (x, y) => { Object.assign(pouce, { ax: x, ay: y, dir: null, pose: true }); };
  M.glisser = (x, y) => {
    if (!pouce.pose) return; const dx = x - pouce.ax, dy = y - pouce.ay; pouce.x = Math.max(-1, Math.min(1, -dx / 90)); pouce.y = dy < 0 ? Math.min(1, -dy / 90) : 0; surChange();
    const dir = Math.abs(dx) > Math.abs(dy) * 1.15 ? (dx < 0 ? 'gauche' : 'droite') : dy > 0 ? 'haut' : null, d = Math.max(Math.abs(dx), Math.abs(dy)); if (d < PAS) return; pouce.ax = x; pouce.ay = y; if (!dir || dir === pouce.dir) return; pouce.dir = dir; coup({ dir, t: performance.now(), force: 0.7 });
  };
  M.lacher = () => { pouce.pose = false; pouce.x = pouce.y = 0; pouce.dir = null; surChange(); };
  M.taper = (dir) => coup({ dir, t: performance.now(), force: 0.7 });
  M.auDoigt = (v) => { M.doigt = v; M.lacher(); G.remise(); surGarde(M.garde); surChange(); };
  return M;
}
