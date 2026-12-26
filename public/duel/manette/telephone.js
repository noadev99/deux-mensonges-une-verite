// 🤠 La manette du duel : capteurs du téléphone (ou doigt, sans capteur) → angle du bras, position, tir.
import { creerCapteurs } from '../../golf/manette/capteurs.js';
import { creerDegaine, ANGLE_TIR, ANGLE_LEVE, ANGLE_DEBUT } from './degaine.js';

// surEvenement(type, d) : 'etat' | 'leve' | 'tir' — les instants sont en performance.now()
export function creerManette({ emettre, surEvenement, surChange }) {
  const M = { doigt: false, get theta() { return M.doigt ? pouce.theta : D.theta; }, get etat() { return M.doigt ? pouce.etat : D.etat; }, get message() { return M.doigt ? '' : D.message; } };
  let peint = 0, envoye = -1, tEnvoi = 0;
  const evt = (qui) => (type, d) => { if ((qui === 'doigt') !== M.doigt) return; surEvenement(type, d); if (type !== 'etat') envoyer(true); surChange(); };
  const D = creerDegaine({ surEvenement: evt('capteur') });
  function envoyer(force) {
    const t = performance.now(), th = Math.round(M.theta * 10) / 10, k = `${th}|${M.etat}`;
    if (!force && (t - tEnvoi < 30 || (k === envoye && t - tEnvoi < 400))) return;
    envoye = k; tEnvoi = t; emettre({ th, e: M.etat });
  }
  const C = creerCapteurs((q, w, dt, quand) => {
    const t = performance.now(); D.maj(q, w, dt, quand ?? t); if (M.doigt) return;
    envoyer(); if (t - peint > 60) { peint = t; surChange(); }
  });
  M.capteurs = C;
  C.demarrer();
  setInterval(() => { if (M.doigt) envoyer(); }, 60);

  // ─── Sans capteur : le pouce monte de l'étui jusqu'à la cible, avec les mêmes règles que le bras ───
  const pouce = { theta: 0, etat: 'libre', y0: 0, h: 1, debut: 0, minuteur: 0 };
  const etat = (e) => { if (pouce.etat !== e) { pouce.etat = e; evt('doigt')('etat', { etat: e }); } };
  M.poser = (y, hauteur) => { pouce.y0 = y; pouce.h = hauteur * 0.55; pouce.theta = 0; clearTimeout(pouce.minuteur); pouce.minuteur = setTimeout(() => etat('pret'), 250); };
  M.glisser = (y) => {
    if (pouce.etat === 'libre' || pouce.etat === 'tire') { if (pouce.etat === 'libre') pouce.y0 = y; return; }
    const avant = pouce.theta, t = performance.now(); pouce.theta = Math.max(0, Math.min(100, ((pouce.y0 - y) / pouce.h) * 90));
    if (avant < ANGLE_DEBUT && pouce.theta >= ANGLE_DEBUT) pouce.debut = t;
    if (pouce.etat === 'pret' && pouce.theta >= ANGLE_LEVE) { etat('leve'); evt('doigt')('leve', { t: pouce.debut }); }
    if (pouce.etat === 'leve') { if (pouce.theta >= ANGLE_TIR) { etat('tire'); evt('doigt')('tir', { t, depart: pouce.debut, angle: 90 }); } else if (pouce.theta < ANGLE_DEBUT) etat('pret'); }
    surChange();
  };
  M.lacher = () => { clearTimeout(pouce.minuteur); pouce.theta = 0; etat('libre'); surChange(); };
  M.auDoigt = (v) => { M.doigt = v; pouce.etat = 'libre'; pouce.theta = 0; D.remise(); surChange(); };
  M.recalibrer = () => { if (!M.doigt) D.remise(); };
  return M;
}
