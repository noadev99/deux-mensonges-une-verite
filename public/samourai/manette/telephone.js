// ⚔️ La manette : capteurs du téléphone (ou doigt, sans capteur) → coups, position de la lame, garde.
// En attaque, on donne un coup. En défense, on place son sabre : en haut, à gauche ou à droite.
import { creerCapteurs } from '../../golf/manette/capteurs.js';
import { creerGeste, REGLAGES } from './geste.js';
export { REGLAGES };
// surCoup({ dir, t, force }) — t en performance.now() · surZone({ dir, t }) : la garde a changé (dir null : au repos) · emettre({ x, y, g, z, d }) : position de la lame, une trentaine de fois par seconde
export function creerManette({ emettre, surCoup, surGarde, surZone = () => {}, surChange }) {
  const M = { doigt: false, get garde() { return M.doigt || G.garde; }, get x() { return M.doigt ? pouce.x : G.defense ? G.zx : G.x; }, get y() { return M.doigt ? pouce.y : G.defense ? G.zy : G.y; }, get zone() { return M.doigt ? pouce.zone : G.zone; }, get defense() { return G.defense; }, set defense(v) { if (G.defense === !!v) return; G.defense = !!v; if (M.doigt) M.lacher(); }, get seuil() { return G.seuil; } };
  let tE = 0, cleE = '', tP = 0;
  const G = creerGeste({ surCoup: (c) => { if (!M.doigt) coup(c); }, surGarde: (g) => { if (!M.doigt) surGarde(g); }, surZone: (z) => { if (!M.doigt) zone(z); } });
  try { const s = Number(localStorage.getItem('samourai-seuil')); if (s >= REGLAGES.min && s <= REGLAGES.max) G.seuil = s; } catch (e) { /* stockage bloqué */ }
  function zone(z) { envoyer(null, true); surZone(z); surChange(); }
  function coup(c) { if (G.defense) return; envoyer(c.dir); surCoup(c); surChange(); }
  function envoyer(g = null, vite = false) { const t = performance.now(), x = Math.round(M.x * 50) / 50, y = Math.round(M.y * 50) / 50, k = `${x}|${y}|${M.zone}|${G.defense}`; if (!g && !vite && (t - tE < 33 || (k === cleE && t - tE < 500))) return; tE = t; cleE = k; emettre({ x, y, g, z: M.zone, d: G.defense }); }
  const C = creerCapteurs((q, w, dt, quand, acc) => { G.maj(q, w, dt, quand ?? performance.now(), acc); if (M.doigt) return; envoyer(); const t = performance.now(); if (t - tP > 50) { tP = t; surChange(); } });
  M.capteurs = C; C.demarrer(); setInterval(() => { if (M.doigt) envoyer(); }, 60);
  M.regler = (s) => { G.seuil = Math.max(REGLAGES.min, Math.min(REGLAGES.max, Math.round(s))); try { localStorage.setItem('samourai-seuil', String(G.seuil)); } catch (e) { /* stockage bloqué */ } };
  M.recalibrer = () => { G.remise(); G.recentrer(); };

  // ─── Au doigt : glisser dans une direction. Repartir ailleurs sans lever le doigt change la direction du coup, comme avec le sabre. ───
  const pouce = { x: 0, y: 0, ax: 0, ay: 0, dir: null, pose: false, zone: null }, PAS = 34; let tZ = 0, relache = 0;
  // en défense : glisser vers le haut, la gauche ou la droite, et rester appuyé. Une simple touche garde la position un court instant.
  const placer = (z) => { clearTimeout(relache); if (pouce.zone === z) return; pouce.zone = z; tZ = performance.now(); pouce.x = z === 'gauche' ? -1 : z === 'droite' ? 1 : 0; pouce.y = z === 'haut' ? 1 : 0; zone({ dir: z, t: tZ }); };
  M.poser = (x, y) => { Object.assign(pouce, { ax: x, ay: y, dir: null, pose: true }); };
  M.glisser = (x, y) => {
    if (!pouce.pose) return; const dx = x - pouce.ax, dy = y - pouce.ay;
    if (G.defense) { const d = Math.max(Math.abs(dx), -dy); if (d < PAS * 0.8) { if (pouce.zone && d < PAS * 0.4 && dy < PAS) placer(null); return; } return placer(Math.abs(dx) > -dy ? (dx < 0 ? 'gauche' : 'droite') : 'haut'); }
    pouce.x = Math.max(-1, Math.min(1, -dx / 90)); pouce.y = dy < 0 ? Math.min(1, -dy / 90) : 0; surChange();
    const dir = Math.abs(dx) > Math.abs(dy) * 1.15 ? (dx < 0 ? 'gauche' : 'droite') : dy > 0 ? 'haut' : null, d = Math.max(Math.abs(dx), Math.abs(dy)); if (d < PAS) return; pouce.ax = x; pouce.ay = y; if (!dir || dir === pouce.dir) return; pouce.dir = dir; coup({ dir, t: performance.now(), force: 0.7 });
  };
  M.lacher = () => { pouce.pose = false; pouce.dir = null; if (pouce.zone) { clearTimeout(relache); relache = setTimeout(() => placer(null), Math.max(0, 420 - (performance.now() - tZ))); } else pouce.x = pouce.y = 0; surChange(); };
  M.taper = (dir) => (G.defense ? placer(dir) : coup({ dir, t: performance.now(), force: 0.7 }));
  M.auDoigt = (v) => { M.doigt = v; M.lacher(); G.remise(); surGarde(M.garde); surChange(); };
  return M;
}
