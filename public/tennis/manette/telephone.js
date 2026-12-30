// 📱 La manette : capteurs du téléphone → raquette. L'étalonnage et le décalage de chacun sont gardés sur le téléphone d'une partie à l'autre.
import { creerCapteurs } from '../../golf/manette/capteurs.js';
import { creerRaquette } from './geste.js';
const CLE = 'tennis-raquette', lire = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }, ecrire = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* stockage bloqué */ } }, borne = (v, a, b) => Math.max(a, Math.min(b, v));
export function creerManette({ surFrappe, surEtalon = () => {}, surRefus = () => {}, surChange = () => {} }) {
  const M = { doigt: false, decalage: 0 }; let cle = CLE, erreurs = [], tP = 0;
  const raq = creerRaquette({ surFrappe: (c) => { if (!M.doigt) surFrappe(c); }, surRefus: (r) => { if (!M.doigt) surRefus(r); }, surEtat: () => surChange(), surEtalon: (r) => { if (r.fini) { erreurs = []; M.decalage = 0; garder(); } surEtalon(r); surChange(); } }), garder = () => ecrire(cle, { ...raq.memoire(), decalage: M.decalage, mode: C.axes.mode });
  const C = creerCapteurs((q, w, dt, quand, haut) => { if (M.doigt) return; raq.maj(q, w, dt, quand ?? performance.now(), haut); const n = performance.now(); if (n - tP > 60) { tP = n; surChange(); } });
  const charger = () => { const o = lire(cle), ok = !!o && raq.charger(o); if (ok) { M.decalage = borne(Number(o.decalage) || 0, -0.15, 0.15); if (['xyz', 'zxy'].includes(o.mode)) C.axes.mode = o.mode; } erreurs = []; return ok; }; if (!charger()) raq.etalonner(); C.demarrer();
  Object.assign(M, { capteurs: C, raq, etalonner() { raq.etalonner(); surChange(); }, auDoigt(v) { M.doigt = v; surChange(); }, arreter: () => C.arreter(), regler(o) { raq.regler(o); if (raq.ref) garder(); surChange(); },
    // chacun frappe toujours un peu en avance ou un peu en retard : le téléphone l'apprend et le compense, en partie seulement
    apprendre(e) { if (M.doigt || !Number.isFinite(e)) return; erreurs.push(e + M.decalage); if (erreurs.length > 7) erreurs.shift(); if (erreurs.length < 4) return; const m = [...erreurs].sort((a, b) => a - b)[Math.floor(erreurs.length / 2)]; M.decalage = borne(m * 0.85, -0.15, 0.15); garder(); },
    profil(id) { const k = id ? `${CLE}-${id}` : CLE; if (k === cle) return; cle = k; M.decalage = 0; if (!charger()) { raq.regler({ sens: 1, gain: 1, gauche: false }); raq.etalonner(); } surChange(); } });
  Object.defineProperty(M, 'pret', { get: () => M.doigt || (!!raq.ref && C.etat === 'ok') }); return M;
}
