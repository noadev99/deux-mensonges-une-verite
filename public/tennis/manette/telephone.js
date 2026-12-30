// 📱 La manette : capteurs du téléphone → raquette. Le suivi part en continu vers l'écran ; la main et le décalage de chacun sont gardés d'une partie à l'autre.
import { creerCapteurs } from '../../golf/manette/capteurs.js';
import { creerRaquette } from './geste.js';
const CLE = 'tennis-raquette', lire = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }, ecrire = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* stockage bloqué */ } }, borne = (v, a, b) => Math.max(a, Math.min(b, v)), r3 = (v) => Math.round(v * 1000) / 1000;
export function creerManette({ surFrappe, surRefus = () => {}, surLever = () => {}, surChange = () => {}, surDirect = () => {} }) {
  const M = { doigt: false, decalage: 0 }; let cle = CLE, erreurs = [], tP = 0, tD = 0;
  const raq = creerRaquette({ surFrappe: (c) => { if (!M.doigt) surFrappe(c); }, surRefus: (r) => { if (!M.doigt) surRefus(r); }, surLever: () => { if (!M.doigt) surLever(); }, surEtat: () => surChange() }), garder = () => ecrire(cle, { ...raq.memoire(), decalage: M.decalage, mode: C.axes.mode });
  const C = creerCapteurs((q, w, dt, quand, haut) => {
    if (M.doigt) return; raq.maj(q, w, dt, quand ?? performance.now(), haut); const n = performance.now(); if (n - tP > 60) { tP = n; surChange(); }
    if (n - tD > 26) { tD = n; const d = raq.direct; surDirect({ q: d.q.map(r3), h: d.h.map(r3), v: r3(d.v) }); }
  });
  const charger = () => { const o = lire(cle), ok = !!o && raq.charger(o); if (ok) { M.decalage = borne(Number(o.decalage) || 0, -0.16, 0.16); if (['xyz', 'zxy'].includes(o.mode)) C.axes.mode = o.mode; } erreurs = []; return ok; }; charger(); C.demarrer();
  Object.assign(M, { capteurs: C, raq, garder, centrer() { raq.recentrer(); garder(); surChange(); }, etalonner() { raq.oublier(); surChange(); }, auDoigt(v) { M.doigt = v; surChange(); }, arreter: () => C.arreter(), regler(o) { raq.regler(o); if (raq.centre) garder(); surChange(); },
    // chacun frappe toujours un peu en avance ou un peu en retard, et chaque télé affiche avec du retard : le téléphone l'apprend et le compense en grande partie
    apprendre(e) { if (M.doigt || !Number.isFinite(e)) return; erreurs.push(e + M.decalage); if (erreurs.length > 7) erreurs.shift(); if (erreurs.length < 3) return; const m = [...erreurs].sort((a, b) => a - b)[Math.floor(erreurs.length / 2)]; M.decalage = borne(m * 0.85, -0.16, 0.16); garder(); },
    profil(id) { const k = id ? `${CLE}-${id}` : CLE; if (k === cle) return; cle = k; M.decalage = 0; if (!charger()) { raq.regler({ sens: 1, gain: 1, gauche: false }); raq.oublier(); } surChange(); } });
  Object.defineProperty(M, 'pret', { get: () => M.doigt || (raq.centre && C.etat === 'ok') }); return M;
}
