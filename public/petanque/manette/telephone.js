// 📱 La manette : capteurs du téléphone → bras du joueur. L'étalonnage est gardé sur le téléphone d'une partie à l'autre.
import { creerCapteurs } from '../../golf/manette/capteurs.js';
import { creerBras } from './geste.js';
const CLE = 'petanque-bras', lire = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } }, ecrire = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* stockage bloqué */ } };
export function creerManette({ surLancer, surEssai = () => {}, surEtalon = () => {}, surChange = () => {} }) {
  const M = { doigt: false }; let tP = 0;
  const bras = creerBras({ surLancer: (c) => { if (!M.doigt) surLancer(c); }, surEssai: (c) => { if (!M.doigt) surEssai(c); }, surEtat: () => surChange(true), surEtalon: (r) => { if (r.ok && r.n === 2) ecrire(cle, JSON.stringify(bras.memoire())); surEtalon(r); surChange(true); } });
  try { bras.charger(JSON.parse(lire(CLE))); } catch (e) { /* mémoire illisible : on refait l'étalonnage */ } if (!bras.axe) bras.etalonner();
  const C = creerCapteurs((q, w, dt, quand) => { if (M.doigt) return; bras.maj(q, w, dt, quand ?? performance.now()); const t = performance.now(); if (t - tP > 45) { tP = t; surChange(false); } });
  M.capteurs = C; M.bras = bras; C.demarrer(); M.auDoigt = (v) => { M.doigt = v; bras.tenir(false); surChange(true); }; M.etalonner = () => { bras.etalonner(); surChange(true); }; M.arreter = () => C.arreter();
  // plusieurs joueurs sur le même téléphone : chacun retrouve son propre réglage
  let cle = CLE; M.profil = (id) => { const k = id ? `${CLE}-${id}` : CLE; if (k === cle) return; cle = k; let ok = false; try { ok = bras.charger(JSON.parse(lire(k))); } catch (e) { /* aucun réglage */ } if (ok) bras.apres(); else bras.etalonner(); surChange(true); };
  Object.defineProperty(M, 'pret', { get: () => M.doigt || (!!bras.axe && C.etat === 'ok') });
  return M;
}
