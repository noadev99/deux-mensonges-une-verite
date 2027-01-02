// 🔴 Le Buzzer : la première équipe qui appuie a la main. Reprend les questions du jeu Buzzer.
//   · quelqu'un anime : on répond à voix haute, l'animation valide ;
//   · personne n'anime : les quatre réponses n'apparaissent que sur le téléphone de l'équipe qui a la main.
const { shuffle } = require('../../_utils'), C = require('../banques/culture'), Q = require('./_quiz');
// une question qui renvoie à sa liste (« lequel de ces… ») ne se joue pas à voix haute
const SEULE = (q) => !/\b(de ces|parmi|lequel|laquelle|lesquels|lesquelles|ci-dessous|n'est pas|n'existe pas|n'a pas|ne fait pas)\b/i.test(q[0]) && q[0].length < 120, tri = ({ FACILES, DURES }) => [FACILES.filter(SEULE), DURES.filter(SEULE)];
// à voix haute, toutes les questions conviennent ; sur les téléphones, seulement celles qui ont quatre réponses crédibles
const ORALES = tri(C.TOUTES), ECRITES = tri(C);
const N = 8, MAIN = 10000, OUVERT = 16000;
function suivante(api, e) { if (++e.i >= e.qs.length) return api.finir(); Object.assign(e, { main: null, bloques: [], resultat: null, passe: 0 }); api.etape('pose', 2600, () => ouvrir(api, e, OUVERT)); }
function ouvrir(api, e, ms) {
  e.main = null; e.ouvertA = ms; api.etape('ouvert', ms, () => devoiler(api, e)); for (const x of api.presentes()) if (x.robot && !e.bloques.includes(x.id) && Math.random() < 0.7) api.plusTard(api.entre(1800, 9000), () => buzz(api, e, x.id));
}
function buzz(api, e, id) {
  if (e.etape !== 'ouvert' || e.bloques.includes(id)) return; e.main = id; e.reste = Math.max(6000, e.ouvertA - api.ecoule()); api.vibrer(id, [150]); const robot = api.equipe(id).robot; e.oral = api.oral() && !robot;
  api.etape('main', e.oral ? 20000 : MAIN, () => juger(api, e, false)); if (robot) api.plusTard(2600, () => juger(api, e, Math.random() < 0.6));
}
function juger(api, e, ok) {
  if (e.etape !== 'main') return; const id = e.main; api.vibrer(id, ok ? [60, 40, 160] : [260]);
  if (ok) { api.marquer(id, 10); e.resultat = { id, ok: true }; return devoiler(api, e); }
  e.bloques.push(id); e.resultat = { id, ok: false }; const reste = api.presentes().filter((x) => !e.bloques.includes(x.id)); api.etape('rate', 1900, () => { if (!reste.length) { e.resultat = null; devoiler(api, e); } else ouvrir(api, e, e.reste); });
}
function devoiler(api, e) { if (!e.resultat?.ok) e.resultat = null; api.etape('devoile', 5200, () => suivante(api, e)); }
module.exports = {
  id: 'buzzer', nom: 'Le Buzzer', icone: '🔴', couleur: '#ff3344', minutes: 4, accroche: 'Le plus rapide a la main… mais il faut avoir raison',
  regles: (oral) => ['Vous savez ? Appuyez sur le gros bouton rouge.', oral ? 'La première équipe répond à voix haute.' : 'La première équipe a 10 secondes pour choisir la réponse.', 'Une erreur, et ce sont les autres qui peuvent buzzer.'], consigne: 'Appuyez dès que vous savez !',
  creer(api, e) { const [faciles, dures] = api.oral() ? ORALES : ECRITES; e.qs = shuffle([...api.frais(faciles, 5), ...api.frais(dures, N - 5)]).map((q) => { const { bonne, faux } = C.quatre(q); return { question: q[0], ...Q.choix(bonne, faux) }; }); e.i = -1; e.bloques = []; },
  demarrer: suivante,
  action(api, e, id, type, v) { if (type === 'buzz') buzz(api, e, id); if (type === 'rep' && e.etape === 'main' && id === e.main && !e.oral && Number.isInteger(v) && v >= 0 && v < 4) { e.choisi = v; juger(api, e, v === e.qs[e.i].bonne); } },
  animer(api, e, type) { if (type === 'juste') juger(api, e, true); if (type === 'faux') juger(api, e, false); },
  absence(api, e) { if (e.etape === 'main' && !api.la(api.equipe(e.main))) juger(api, e, false); },
  vue(api, e, qui) {
    const q = e.qs[e.i]; if (!q) return {}; const s = { type: 'buzzer', i: e.i, n: e.qs.length, question: q.question, main: e.main, bloques: e.bloques, oral: e.etape === 'main' ? !!e.oral : api.oral(), resultat: ['rate', 'devoile'].includes(e.etape) ? e.resultat : null };
    if (e.etape === 'devoile') s.reponse = q.choix[q.bonne]; if (e.etape === 'main' && !e.oral && qui === e.main) s.choix = q.choix; if (qui === 'animateur') s.prive = { reponse: q.choix[q.bonne] }; return s;
  },
};
