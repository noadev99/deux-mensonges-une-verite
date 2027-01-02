// Déroulé commun des épreuves à questions : on pose → les réponses s'ouvrent → on verrouille → on dévoile.
// Une question : { type: 'choix' | 'nombre', question, niveau, temps, pose, media, info } + { choix, bonne } ou { reponse, unite, plafond }
// Une étape sans réponse (scène à mémoriser) : { type: 'regard', temps, … }
const { shuffle } = require('../../_utils');
const BASE = { facile: 10, moyen: 13, difficile: 16 }, VITESSE = 5, RANGS = [10, 7, 5, 3, 2], EXACT = 5;

// mélange la bonne réponse avec trois autres
function choix(bonne, autres, n = 4) { const l = shuffle([bonne, ...shuffle([...new Set(autres)].filter((x) => x !== bonne)).slice(0, n - 1)]); return { choix: l, bonne: l.indexOf(bonne) }; }

function lancer(api, e, qs, o = {}) { Object.assign(e, { qs, o, i: -1, rep: {}, res: null }); suivante(api, e); }
function suivante(api, e) {
  if (++e.i >= e.qs.length) return e.o.fini ? e.o.fini() : api.finir(); const q = e.qs[e.i]; e.rep = {}; e.res = null;
  if (q.type === 'regard') return api.etape('pret', 4200, () => api.etape('regard', q.temps, () => api.etape('noir', 1500, () => suivante(api, e))));
  api.etape('pose', q.attendre ? 90000 : q.pose ?? 3000, () => patienter(api, e));      // attendre : la personne qui anime lance la musique, puis touche « Suite »
}
// la photo ou l'extrait n'est pas encore arrivé sur la télé : on l'attend un peu ; s'il tarde trop, une question toute prête prend sa place
function patienter(api, e) {
  const cle = cleMedia(e.qs[e.i]), tard = !!e.attend; e.attend = false; if (!cle || api.pret(cle)) return ouvrir(api, e);
  if (tard) { e.pannes = Math.max(e.pannes || 0, 9); api.secours(cle); return api.etape('pose', 2600, () => ouvrir(api, e)); }
  e.attend = true; api.etape('pose', 9000, () => patienter(api, e));
}
function ouvrir(api, e) {
  const q = e.qs[e.i]; api.etape('ouvert', q.temps, () => fermer(api, e));
  for (const x of api.presentes()) { if (x.robot) api.plusTard(api.entre(0.18, 0.75) * q.temps, () => repondre(api, e, x.id, robot(q))); else api.vibrer(x.id, [40]); }
}
function robot(q) {
  if (q.an) return q.reponse + Math.round((Math.random() - 0.5) * 70); if (q.type === 'nombre') { const v = q.reponse * (1 + (Math.random() - 0.55) * 0.5), p = q.reponse > 200 ? 10 ** Math.floor(Math.log10(q.reponse) - 1) : 1; return Math.max(1, Math.round(v / p) * p); }
  return Math.random() < 0.55 ? q.bonne : Math.floor(Math.random() * q.choix.length);
}
// première réponse enregistrée, puis verrouillée : ni double réponse, ni changement d'avis
function repondre(api, e, id, v) {
  const q = e.qs[e.i]; if (e.etape !== 'ouvert' || !q || id in e.rep || !api.equipe(id)?.joue) return; v = Math.round(Number(v));
  if (!Number.isFinite(v) || v < 0 || (q.type === 'choix' ? v >= q.choix.length : v > 1e10)) return;
  e.rep[id] = { v, t: api.ecoule() }; if (api.presentes().every((x) => x.id in e.rep)) api.bientot(900);
}
function absence(api, e) { if (e.etape === 'ouvert' && Object.keys(e.rep).length && api.presentes().every((x) => x.id in e.rep)) api.bientot(900); }
function fermer(api, e) { api.etape('verrou', e.qs[e.i].verrou ?? 1900, () => devoiler(api, e)); }
function bareme(q, t) { const reste = Math.max(0, 1 - t / q.temps); return q.chute ? Math.round(q.chute[1] + (q.chute[0] - q.chute[1]) * reste) : BASE[q.niveau] + Math.round(VITESSE * reste); }
function compter(q, rep) {
  const l = Object.entries(rep).map(([id, r]) => ({ id, v: r.v, t: r.t, pts: 0 }));
  if (q.type === 'choix') for (const x of l) { x.ok = x.v === q.bonne; if (x.ok) x.pts = bareme(q, x.t); }
  else {
    for (const x of l) { x.ecart = Math.abs(x.v - q.reponse); x.trop = !!q.plafond && x.v > q.reponse; x.exact = x.ecart < 1e-9; }
    const bons = l.filter((x) => !x.trop); for (const x of bons) { x.rang = 1 + bons.filter((y) => y.ecart < x.ecart).length; x.pts = (RANGS[x.rang - 1] ?? 1) + (x.exact ? EXACT : 0); x.ok = x.rang === 1; }
    if (!bons.length && l.length) { const m = Math.min(...l.map((x) => x.ecart)); for (const x of l) if (x.ecart === m) { x.pts = 3; x.ok = true; x.rang = 1; } }      // tout le monde a dépassé : lot de consolation
  }
  return l.sort((a, b) => b.pts - a.pts || (a.ecart ?? a.t) - (b.ecart ?? b.t));
}
function devoiler(api, e) {
  const q = e.qs[e.i]; e.res = compter(q, e.rep); for (const x of e.res) { api.marquer(x.id, x.pts); api.vibrer(x.id, x.ok ? [60, 40, 120] : [180]); }
  e.o.apres?.(q, e.res); api.etape('devoile', q.devoile ?? 6500, () => suivante(api, e));
}
function vue(api, e, qui) {
  const q = e.qs?.[e.i]; if (!q) return {}; const vraies = e.qs.filter((x) => x.type !== 'regard'), fini = e.etape === 'devoile', ouvert = ['ouvert', 'verrou', 'devoile'].includes(e.etape), tele = qui === 'tele', moi = e.rep[qui];
  if (q.type === 'regard') return { type: 'regard', n: vraies.length, i: vraies.indexOf(e.qs.slice(e.i).find((x) => x.type !== 'regard')), ...(tele ? { media: q.media } : {}), manche: q.manche, objets: q.objets };
  const s = { type: q.type, i: vraies.indexOf(q), n: vraies.length, question: q.question, niveau: q.niveau, unite: q.unite, an: q.an, aide: q.aide, plafond: !!q.plafond, repondu: Object.keys(e.rep) };
  if (q.type === 'choix' && (ouvert || q.montrer)) s.choix = q.choix; if (tele) s.media = fini && q.mediaFin ? q.mediaFin : q.media; if (q.chute) s.chute = q.chute; if (tele && e.attend) s.attend = true;
  if (fini) { Object.assign(s, { res: e.res, info: q.info, titre: q.titre, source: q.source }); if (q.type === 'choix') s.bonne = q.bonne; else { s.reponse = q.reponse; if (q.media?.caddie) s.articles = q.media.caddie.length; } if (q.exact) s.exact = q.exact; }
  if (moi) s.moi = { v: moi.v, ...(fini ? e.res.find((x) => x.id === qui) : {}) };
  if (qui === 'animateur') s.prive = { reponse: q.type === 'choix' ? q.choix[q.bonne] : `${q.an ? q.reponse : q.reponse.toLocaleString('fr-FR')} ${q.unite || ''}`.trim(), note: q.titre || q.source, ...q.prive };
  return s;
}
// les médias à charger d'avance sur la télé, et le remplacement de celui qui ne charge pas (seulement tant que personne n'a pu répondre)
const cleMedia = (q) => q.media?.url || q.media?.image || (q.media?.local != null ? `local:${q.media.local}` : null);
const precharge = (e) => (e.liste || []).slice(Math.max(0, e.i ?? 0)).map(cleMedia).filter(Boolean);
function remplacer(e, cle, neuve) { const k = (e.liste || []).findIndex((q, i) => cleMedia(q) === cle && (i > (e.i ?? -1) || (i === e.i && e.etape === 'pose'))); if (k >= 0) e.liste[k] = neuve(e.liste[k]); }
const action = (api, e, id, type, v) => { if (type === 'rep') repondre(api, e, id, v); };
module.exports = { choix, lancer, repondre, vue, action, absence, compter, bareme, precharge, remplacer, cleMedia, BASE, RANGS, EXACT };
