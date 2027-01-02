// 📊 La Réponse populaire : de vrais sondages (banques/sondages.js), avec leur source à l'écran.
//   · quelqu'un anime : les équipes proposent à voix haute, chacune son tour, et l'animation retourne la bonne case ;
//   · personne n'anime : chaque équipe mise, sur son téléphone, sur la réponse qu'elle croit la plus citée.
const { shuffle } = require('../../_utils'), SONDAGES = require('../banques/sondages');
const CASES = 8, CHOIX = 6, TOUR = 20000, PAS = 1100;
const valeur = (rang, n) => Math.round(10 - (7 * rang) / Math.max(1, n - 1));                              // de 10 points (la plus citée) à 3
function suivante(api, e) {
  if (++e.i >= e.qs.length) return api.finir(); const q = e.qs[e.i]; Object.assign(e, { trouves: {}, croix: {}, tours: {}, rep: {}, dernier: null, res: null });
  e.cases = q.r.slice(0, e.oral ? CASES : 10).map(([t, v]) => ({ t, v })); if (!e.oral) { const k = shuffle(e.cases.map((_, i) => i).slice(1)).slice(0, CHOIX - 1); e.cases = e.cases.filter((_, i) => i === 0 || k.includes(i)); e.ordre = shuffle(e.cases.map((_, i) => i)); }
  api.etape('pose', e.oral ? 4600 : 3400, () => (e.oral ? donner(api, e) : ouvrir(api, e)));
}
// ─── à voix haute ───
function donner(api, e) {
  const l = api.presentes().filter((x) => (e.tours[x.id] || 0) < 2), fini = Object.keys(e.trouves).length >= e.cases.length; if (!l.length || fini) return reste(api, e);
  const min = Math.min(...l.map((x) => e.tours[x.id] || 0)), rang = (x) => (e.ordreEq.indexOf(x.id) - e.i + 99) % 99; const x = l.filter((y) => (e.tours[y.id] || 0) === min).sort((a, b) => rang(a) - rang(b))[0];
  e.tour = x.id; e.tours[x.id] = min + 1; api.vibrer(x.id, [120, 60, 120]); api.etape('tour', TOUR, () => croix(api, e)); if (x.robot) api.plusTard(3200, () => { const libres = e.cases.map((_, i) => i).filter((i) => !(i in e.trouves)); if (Math.random() < 0.65) trouver(api, e, libres[Math.floor(Math.random() * Math.min(4, libres.length))]); else croix(api, e); });
}
function trouver(api, e, i) { i = Number(i); if (e.etape !== 'tour' || !e.cases[i] || i in e.trouves) return; e.trouves[i] = e.tour; const pts = valeur(i, e.cases.length); api.marquer(e.tour, pts); e.dernier = { i, id: e.tour, pts }; api.vibrer(e.tour, [60, 40, 160]); api.etape('retourne', 3400, () => donner(api, e)); }
function croix(api, e) { if (e.etape !== 'tour') return; e.croix[e.tour] = (e.croix[e.tour] || 0) + 1; e.dernier = { id: e.tour, rate: true }; api.vibrer(e.tour, [260]); api.etape('croix', 2000, () => donner(api, e)); }
function reste(api, e) { const n = e.cases.length - Object.keys(e.trouves).length; e.tour = null; api.etape('reste', n * PAS + 5200, () => suivante(api, e)); }
// ─── sur les téléphones ───
function ouvrir(api, e) { api.etape('ouvert', 18000, () => api.etape('verrou', 1400, () => devoiler(api, e))); for (const x of api.presentes()) if (x.robot) api.plusTard(api.entre(3000, 12000), () => miser(api, e, x.id, Math.random() < 0.4 ? 0 : Math.floor(Math.random() * e.cases.length))); else api.vibrer(x.id, [40]); }
function miser(api, e, id, v) { v = Number(v); if (e.etape !== 'ouvert' || id in e.rep || !e.cases[v]) return; e.rep[id] = { v }; if (api.presentes().every((x) => x.id in e.rep)) api.bientot(900); }
const BAREME = [12, 8, 6, 4, 3, 2];
function devoiler(api, e) { e.res = Object.entries(e.rep).map(([id, r]) => ({ id, v: r.v, pts: BAREME[r.v], ok: r.v === 0 })).sort((a, b) => a.v - b.v); for (const x of e.res) api.marquer(x.id, x.pts); api.etape('devoile', e.cases.length * PAS + 6000, () => suivante(api, e)); }
module.exports = {
  id: 'populaire', nom: 'La Réponse populaire', icone: '📊', couleur: '#7c5cff', minutes: 5.5, accroche: 'De vrais sondages : qu\'ont répondu les Français ?',
  regles: (oral) => (oral ? ['On a vraiment posé la question aux Français.', 'Chacun son tour, une équipe propose une réponse à voix haute.', 'Plus la réponse est citée, plus elle rapporte.'] : ['On a vraiment posé la question aux Français.', 'Misez sur la réponse que vous croyez la plus citée.', 'Plus elle est citée, plus elle rapporte.']), consigne: 'Quelle réponse est la plus citée ?',
  creer(api, e) { e.i = -1; },
  demarrer(api, e) { e.oral = api.oral(); e.ordreEq = [...api.equipes()].sort((a, b) => a.points - b.points).map((x) => x.id); e.qs = api.frais(SONDAGES, e.oral ? 2 : 4); suivante(api, e); },
  action(api, e, id, type, v) { if (type === 'rep' && !e.oral) miser(api, e, id, v); },
  animer(api, e, type, v) { if (type === 'trouve') trouver(api, e, v); if (type === 'faux') croix(api, e); },
  absence(api, e) { if (e.etape === 'tour' && !api.la(api.equipe(e.tour))) croix(api, e); },
  vue(api, e, qui) {
    const q = e.qs?.[e.i]; if (!q) return {}; const tout = ['reste', 'devoile'].includes(e.etape), tele = qui === 'tele', s = { type: 'populaire', oral: e.oral, i: e.i, n: e.qs.length, question: q.q, theme: q.theme, unite: q.u || '%', nb: e.cases.length, pas: PAS, tour: e.tour, croix: e.croix, dernier: ['retourne', 'croix'].includes(e.etape) ? e.dernier : null, source: q.src };
    if (tele || qui === 'animateur') s.cases = e.cases.map((c, i) => (tout || i in e.trouves ? { ...c, par: e.trouves[i] ?? null, pts: e.oral ? valeur(i, e.cases.length) : BAREME[i] } : null));
    if (qui === 'animateur' && e.oral) s.prive = { cases: e.cases.map((c, i) => ({ i, t: c.t, v: c.v, pris: i in e.trouves })) };
    if (!e.oral) { s.repondu = Object.keys(e.rep); if (['ouvert', 'verrou', 'devoile'].includes(e.etape)) s.choix = e.ordre.map((i) => ({ i, t: e.cases[i].t })); if (e.rep[qui]) s.moi = { v: e.rep[qui].v, ...(tout ? e.res.find((x) => x.id === qui) : {}) }; if (tout) s.res = e.res; }
    return s;
  }, _test: { valeur, BAREME },
};
