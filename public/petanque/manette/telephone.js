// 📱 La manette : capteurs du téléphone → bras du joueur. L'étalonnage et la sensibilité sont gardés sur le téléphone d'une partie à l'autre.
import { creerCapteurs } from '../../golf/manette/capteurs.js';
import { creerBras } from './geste.js';
const CLE = 'petanque-bras2', lire = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }, ecrire = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* stockage bloqué */ } };
export function creerManette({ surLancer, surEssai = () => {}, surEtalon = () => {}, surRefus = () => {}, surChange = () => {} }) {
  const M = { doigt: false, brut: null, surBrut: null }; let tP = 0, cle = CLE;
  const garder = () => ecrire(cle, { ...bras.memoire(), mode: C.axes.mode });
  const bras = creerBras({ surLancer: (c) => { if (!M.doigt) surLancer(c); }, surEssai: (c) => { if (!M.doigt) surEssai(c); }, surRefus: (r) => { if (!M.doigt) surRefus(r); }, surEtat: () => surChange(true), surEtalon: (r) => { if (r.fini) garder(); surEtalon(r); surChange(true); } });
  const C = creerCapteurs((q, w, dt, quand, haut) => {
    // l'ordre des axes du gyroscope change d'un téléphone à l'autre : s'il vient d'être corrigé, l'étalonnage fait avec l'ancien ordre est converti
    if (C.axes.mode !== mode) { const a = bras.axe; if (a && C.gyro) { bras.charger({ ...bras.memoire(), axe: C.axes.mode === 'zxy' ? [a[1], a[2], a[0]] : [a[2], a[0], a[1]] }); garder(); } mode = C.axes.mode; }
    const t = quand ?? performance.now(); M.brut = { w, haut, dt, t }; M.surBrut?.(M.brut); if (M.doigt) return; bras.maj(q, w, dt, t, haut); const n = performance.now(); if (n - tP > 45) { tP = n; surChange(false); }
  });
  let mode = C.axes.mode; const charger = () => { const o = lire(cle), ok = !!o?.aplomb && bras.charger(o); if (ok && ['xyz', 'zxy'].includes(o.mode)) mode = C.axes.mode = o.mode; return ok; };
  if (!charger()) bras.etalonner();
  Object.defineProperty(M, 'cle', { get: () => cle }); M.capteurs = C; M.bras = bras; C.demarrer(); M.auDoigt = (v) => { M.doigt = v; bras.tenir(false); surChange(true); }; M.etalonner = () => { bras.etalonner(); surChange(true); }; M.arreter = () => C.arreter();
  M.regler = (o) => { bras.regler(o); if (bras.axe) garder(); surChange(true); };
  // plusieurs joueurs sur le même téléphone : chacun retrouve son propre réglage
  M.profil = (id) => { const k = id ? `${CLE}-${id}` : CLE; if (k === cle) return; cle = k; if (charger()) bras.apres(); else { bras.regler({ sens: 1, gain: 1 }); bras.etalonner(); } surChange(true); };
  Object.defineProperty(M, 'pret', { get: () => M.doigt || (!!bras.axe && C.etat === 'ok') });
  return M;
}
