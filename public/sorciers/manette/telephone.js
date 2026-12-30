// 🪄 La manette : capteurs du téléphone (ou doigt, sans capteur) → sorts, charge, esquive, position de la baguette.
import { creerCapteurs } from '../../golf/manette/capteurs.js';
import { creerGeste, REGLAGES } from './geste.js';
export { REGLAGES };
const lire = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } }, ecrire = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* stockage bloqué */ } };
// surSort({ sort, t, force }) — t en performance.now() · emettre({ x, y, a }) : position et agitation de la baguette, une trentaine de fois par seconde
export function creerManette({ emettre, surSort, surCalibre = () => {}, surChange = () => {} }) {
  const M = { doigt: false, get x() { return M.doigt ? pouce.x : G.x; }, get y() { return M.doigt ? pouce.y : G.y; }, get seuil() { return G.seuil; }, get calibre() { return M.doigt || G.calibre; }, get progres() { return G.progres; }, get agite() { return M.doigt ? pouce.a : G.agite; }, get dernier() { return G.dernier; } }, pouce = { x: 0, y: 0, a: 0, pts: null };
  let tE = 0, cle = '', tP = 0; const G = creerGeste({ surSort: (c) => { if (!M.doigt) surSort(c); }, surCalibre: (c) => { surCalibre(c); surChange(); } }), s0 = Number(lire('sorciers-seuil')); if (s0 >= REGLAGES.min && s0 <= REGLAGES.max) G.seuil = s0;
  const envoyer = () => { const t = performance.now(), x = Math.round(M.x * 50) / 50, y = Math.round(M.y * 50) / 50, a = Math.round(M.agite * 10) / 10, k = `${x}|${y}|${a}`; if (t - tE < 33 || (k === cle && t - tE < 500)) return; tE = t; cle = k; emettre({ x, y, a }); };
  const C = creerCapteurs((q, w, dt, quand) => { const c = G.calibre; G.maj(q, w, dt, quand ?? performance.now()); if (M.doigt) return; envoyer(); const t = performance.now(); if (t - tP > 50 || c !== G.calibre) { tP = t; surChange(); } });
  M.capteurs = C; C.demarrer(); const tic = setInterval(() => { if (M.doigt) { pouce.a *= 0.8; envoyer(); } }, 60);
  M.regler = (s) => { G.seuil = Math.max(REGLAGES.min, Math.min(REGLAGES.max, Math.round(s))); ecrire('sorciers-seuil', String(G.seuil)); };
  M.calibrer = () => { G.calibrer(); surChange(); };

  // ─── Au doigt : les mêmes gestes, dessinés sur l'écran. Coup sec dans une direction, cercle = bouclier, aller-retour vif = tornade (ou les boutons). ───
  M.poser = (x, y) => { pouce.pts = [[x, y]]; pouce.fait = false; };
  M.glisser = (x, y) => {
    const p = pouce.pts; if (!p) return; const [a, b] = p[p.length - 1], d = Math.hypot(x - a, y - b); if (d < 5) return; p.push([x, y]); pouce.a = Math.min(1, pouce.a + d / 160); pouce.x = Math.max(-1, Math.min(1, (x - p[0][0]) / 90)); pouce.y = Math.max(-1, Math.min(1, -(y - p[0][1]) / 90)); surChange(); if (pouce.fait) return;
    let tour = 0, long = 0; for (let i = 1; i < p.length; i++) { long += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); if (i > 1) { const k = Math.atan2(p[i][1] - p[i - 1][1], p[i][0] - p[i - 1][0]) - Math.atan2(p[i - 1][1] - p[i - 2][1], p[i - 1][0] - p[i - 2][0]); const v = Math.atan2(Math.sin(k), Math.cos(k)); if (Math.abs(v) < 2) tour += v; } }
    if (Math.abs(tour) > 4.7 && long > 110) { pouce.fait = true; surSort({ sort: 'bouclier', t: performance.now(), force: 0.6 }); }
  };
  M.lacher = () => { const p = pouce.pts; pouce.pts = null; if (p && !pouce.fait && p.length > 1) { const [x0, y0] = p[0], [x1, y1] = p[p.length - 1], dx = x1 - x0, dy = y1 - y0; let long = 0; for (let i = 1; i < p.length; i++) long += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); if (long > 130 && Math.hypot(dx, dy) < long * 0.4) surSort({ sort: 'tornade', t: performance.now(), force: 0.7 }); else if (Math.hypot(dx, dy) > 36) surSort({ sort: Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'glace' : 'telekinesie') : dy < 0 ? 'feu' : 'eclair', t: performance.now(), force: 0.6 }); } pouce.x = pouce.y = 0; surChange(); };
  M.taper = (sort) => surSort({ sort, t: performance.now(), force: 0.6 });
  M.auDoigt = (v) => { M.doigt = v; pouce.pts = null; pouce.x = pouce.y = 0; if (!v) G.calibrer(); surChange(); };
  M.arreter = () => { clearInterval(tic); C.arreter(); };
  return M;
}
