// ⚔️ Le Grand Duel : les deux meilleures équipes, des questions rapides de tous les genres, et deux colonnes de lumière à remplir.
//   Bonne réponse : 2 segments pour la plus rapide, 1 pour l'autre. Une erreur ne coûte rien. Question en or (une sur cinq) : tout compte double.
//   Premier à 10. À égalité : mort subite. Les autres équipes parient sur la gagnante et font du bruit.
const { shuffle, sample } = require('../../_utils'), C = require('../banques/culture'), AIRS = require('../banques/airs'), ENREG = require('../banques/enregistrements'), PHOTOS = require('../banques/photos'), LOGIQUE = require('../banques/logique'), ESTIM = require('../banques/estimations'), Q = require('./_quiz');
const CIBLE = 10, MAX = 14, CULTURE = [...C.FACILES, ...C.DURES], FACILES = AIRS.filter((a) => a.niveau !== 'difficile'), NETTES = PHOTOS.filter((p) => p.niveau !== 'facile'), COURTES = ESTIM.filter((x) => x.r >= 20 && x.q.length < 95), PRONO = 20;
const partition = ({ m, ref, cle, mode, mes, bpm, style, h, lev }) => ({ m, ref, cle, mode, mes, bpm, style, h, lev });
const poserAir = (a) => { const [question, b, l] = a.questions[0]; return { theme: 'Musique', icone: '🎵', question, ...Q.choix(b, l), media: a.url ? { url: a.url, debut: a.debut || 0, vol: a.vol || 1 } : { air: partition(a) }, titre: a.titre }; };
const rond = (v) => { const p = v >= 1000 ? 10 ** Math.floor(Math.log10(v) - 1) : v >= 100 ? 10 : 1; return Math.round(v / p) * p; }, fr = (v) => v.toLocaleString('fr-FR');
function poserEstim(x) { const an = !!x.an, l = new Set(); while (l.size < 3) { const v = an ? x.r + Math.round((Math.random() - 0.5) * 60) : rond(x.r * (Math.random() < 0.5 ? 0.35 + Math.random() * 0.4 : 1.35 + Math.random() * 0.9)); if (v !== x.r && v > 0 && Math.abs(v - x.r) > (an ? 4 : x.r * 0.18)) l.add(v); } const f = (v) => (an ? String(v) : `${fr(v)}${x.u ? ` ${x.u}` : ''}`); return { theme: 'Estimation', icone: '🎯', question: x.q, ...Q.choix(f(x.r), [...l].map(f)) }; }
const MODELES = {
  culture: (api) => { const q = api.frais(CULTURE, 1)[0], { bonne, faux } = C.quatre(q); return { theme: 'Culture générale', icone: '💡', question: q[0], ...Q.choix(bonne, faux) }; },
  musique: (api) => poserAir(api.frais(Math.random() < 0.5 ? FACILES : ENREG, 1)[0]),
  image: (api) => { const p = api.frais(NETTES, 1)[0]; return { theme: 'Image', icone: '🔍', question: p.question || 'Qu\'est-ce que c\'est ?', ...Q.choix(p.nom, p.leurres), media: { image: p.url, x: p.x ?? 0.5, y: p.y ?? 0.5, zoom: 5, ratio: p.ratio, vite: true }, titre: p.nom }; },
  logique: (api) => { const [question, b, ...l] = api.frais(LOGIQUE, 1)[0]; return { theme: 'Logique', icone: '🧩', question, ...Q.choix(b, l) }; },
  estimation: (api) => poserEstim(api.frais(COURTES, 1)[0]),
};
const SUITE = ['culture', 'musique', 'logique', 'image', 'culture', 'estimation', 'culture', 'musique', 'logique', 'culture', 'image', 'estimation', 'culture', 'logique'];

// ─── départage : une estimation entre les équipes à égalité ───
function departager(api, e) {
  const d = e.departage, x = api.frais(ESTIM.filter((y) => y.niveau === 'moyen'), 1)[0]; e.q = { type: 'nombre', question: x.q, reponse: x.r, unite: x.u, an: x.an, source: x.src, temps: 30000 }; e.rep = {};
  api.etape('d-pose', 3800, () => { api.etape('d-ouvert', 30000, () => api.etape('d-verrou', 1600, () => trancher(api, e))); for (const id of d.egaux) { const y = api.equipe(id); if (y.robot) api.plusTard(api.entre(4000, 14000), () => estimer(api, e, id, x.an ? x.r + Math.round((Math.random() - 0.5) * 60) : Math.round(x.r * (0.7 + Math.random() * 0.7)))); } });
}
function estimer(api, e, id, v) { v = Math.round(Number(v)); if (e.etape !== 'd-ouvert' || !e.departage.egaux.includes(id) || id in e.rep || !(v >= 0 && v <= 1e10)) return; e.rep[id] = { v, t: api.ecoule() }; if (e.departage.egaux.every((x) => x in e.rep || !api.la(api.equipe(x)))) api.bientot(900); }
function trancher(api, e) {
  const d = e.departage, l = d.egaux.map((id) => ({ id, v: e.rep[id]?.v ?? null, t: e.rep[id]?.t ?? 1e9, ecart: id in e.rep ? Math.abs(e.rep[id].v - e.q.reponse) : Infinity })).sort((a, b) => a.ecart - b.ecart || a.t - b.t);
  e.res = l.map((x, i) => ({ ...x, ecart: undefined, ok: i < d.places })); e.duel = [...d.surs, ...l.slice(0, d.places).map((x) => x.id)]; api.etape('d-devoile', 9000, () => parier(api, e));
}
// ─── le duel ───
function parier(api, e) {
  const [a, b] = e.duel.map((id) => api.equipe(id)); e.score = { [a.id]: 0, [b.id]: 0 }; e.avantage = a.points > b.points ? a.id : b.points > a.points ? b.id : null; if (e.avantage) e.score[e.avantage] = 1; e.pronos = {};
  const autres = api.equipes().filter((x) => !e.duel.includes(x.id)); for (const x of autres) if (x.robot) api.ctx.schedule(3000 + Math.random() * 3000, () => pronostiquer(api, e, x.id, e.duel[Math.random() < 0.5 ? 0 : 1]));
  api.etape('prono', autres.length ? 14000 : 7000, () => suivante(api, e));
}
function pronostiquer(api, e, id, v) { if (e.etape !== 'prono' || e.duel.includes(id) || !e.duel.includes(v)) return; e.pronos[id] = v; }
// les questions sont tirées d'avance : la télé a le temps de charger les images et les musiques
const piocher = (api, i, genre = SUITE[i % SUITE.length]) => ({ genre, temps: genre === 'musique' ? 15000 : 12000, ...MODELES[genre](api) });
const tendu = (e) => Math.max(...Object.values(e.score)) >= CIBLE - 2;
function suivante(api, e) {
  const [a, b] = e.duel, max = Math.max(e.score[a], e.score[b]), egal = e.score[a] === e.score[b]; if (!egal && (max >= CIBLE || e.i + 1 >= MAX)) return victoire(api, e, e.score[a] > e.score[b] ? a : b);
  if (e.i > 40) return victoire(api, e, api.equipe(a).points >= api.equipe(b).points ? a : b);
  e.i++; while (e.file.length <= e.i) e.file.push(piocher(api, e.file.length)); e.mort = egal && (max >= CIBLE || e.i >= MAX); e.q = { or: !e.mort && e.i % 5 === 4, ...e.file[e.i] }; e.rep = {}; e.res = null;
  api.etape('pose', e.q.or || e.mort ? 4200 : 2700, () => { api.etape('ouvert', e.q.temps, () => devoiler(api, e)); for (const id of e.duel) { const x = api.equipe(id); if (x.robot) api.plusTard(api.entre(2500, 8000), () => repondre(api, e, id, Math.random() < 0.6 ? e.q.bonne : Math.floor(Math.random() * 4))); else api.vibrer(id, [40]); } });
}
function repondre(api, e, id, v) {
  v = Number(v); if (e.etape !== 'ouvert' || !e.duel.includes(id) || id in e.rep || !Number.isInteger(v) || v < 0 || v >= e.q.choix.length) return;
  e.rep[id] = { v, t: api.ecoule() }; const tous = e.duel.every((x) => x in e.rep || !api.la(api.equipe(x))); if (tous) api.bientot(500); else if (v === e.q.bonne) api.bientot(4500);      // la plus rapide a trouvé : l'autre n'a plus que quelques secondes
}
function devoiler(api, e) {
  const justes = e.duel.filter((id) => e.rep[id]?.v === e.q.bonne).sort((x, y) => e.rep[x].t - e.rep[y].t), fois = e.q.or ? 2 : 1;
  e.res = e.duel.map((id) => { const r = justes.indexOf(id), pts = r < 0 ? 0 : (r === 0 ? 2 : 1) * fois; e.score[id] = Math.min(CIBLE + 2, e.score[id] + pts); api.vibrer(id, pts ? [60, 40, 160] : [220]); return { id, v: e.rep[id]?.v ?? null, ok: r >= 0, pts }; });
  api.etape('devoile', tendu(e) ? 5200 : 4400, () => suivante(api, e));
}
function victoire(api, e, id) { e.vainqueur = id; for (const [x, v] of Object.entries(e.pronos)) if (v === id) { api.equipe(x).points += PRONO; } api.etape('victoire', 5200, () => api.couronner(id, e.duel)); }
module.exports = {
  id: 'finale', nom: 'Le Grand Duel', icone: '⚔️', couleur: '#ffc933', minutes: 5, accroche: 'Deux équipes. Une seule couronne.',
  regles: ['Bonne réponse : 2 segments pour la plus rapide, 1 pour l\'autre.', 'Une erreur ne coûte rien.', 'La première colonne remplie gagne l\'émission.'], consigne: 'Soyez les plus rapides !',
  creer(api, e) { e.i = -1; e.score = {}; e.pronos = {}; e.cris = {}; e.file = SUITE.map((_, i) => piocher(api, i)); },
  precharge: (e) => e.file.slice(Math.max(0, e.i), Math.max(0, e.i) + 7).map(Q.cleMedia).filter(Boolean),
  remplacer(api, e, cle) { const k = e.file.findIndex((q, i) => i >= e.i && Q.cleMedia(q) === cle); if (k < 0 || (k === e.i && e.etape !== 'pose')) return; e.file[k] = piocher(api, k, 'culture'); if (k === e.i) e.q = { or: e.q.or, ...e.file[k] }; },
  demarrer(api, e) { if (e.departage) departager(api, e); else parier(api, e); },
  action(api, e, id, type, v) { if (type === 'rep') { if (e.etape === 'd-ouvert') estimer(api, e, id, v); else repondre(api, e, id, v); } else if (type === 'prono') pronostiquer(api, e, id, v); else if (type === 'bravo' && !e.duel?.includes(id) && Date.now() - (e.cris[id] || 0) > 2200) { e.cris[id] = Date.now(); api.evt('bravo', { equipe: id }); } },
  absence(api, e) { if (e.etape === 'ouvert' && e.duel.every((x) => x in e.rep || !api.la(api.equipe(x)))) api.bientot(900); },
  vue(api, e, qui) {
    const q = e.q || {}, fini = ['devoile', 'd-devoile'].includes(e.etape), s = { type: 'finale', duel: e.duel, departage: e.departage, score: e.score, cible: CIBLE, avantage: e.avantage, i: e.i, pronos: e.pronos, vainqueur: e.vainqueur };
    if (e.etape?.startsWith('d-')) { Object.assign(s, { question: q.question, unite: q.unite, an: q.an, repondu: Object.keys(e.rep) }); if (fini) { s.reponse = q.reponse; s.res = e.res; s.source = q.source; } if (e.rep[qui]) s.moi = { v: e.rep[qui].v }; if (qui === 'animateur') s.prive = { reponse: q.an ? String(q.reponse) : `${fr(q.reponse)} ${q.unite || ''}`.trim() }; return s; }
    if (['pose', 'ouvert', 'devoile'].includes(e.etape)) {
      Object.assign(s, { theme: q.theme, icone: q.icone, or: q.or, mort: e.mort, question: q.question, repondu: Object.keys(e.rep), tendu: tendu(e) }); if (e.etape !== 'pose') s.choix = q.choix; if (qui === 'tele') s.media = q.media; if (fini) { s.bonne = q.bonne; s.res = e.res; s.titre = q.titre; }
      if (e.rep[qui]) s.moi = { v: e.rep[qui].v, ...(fini ? e.res.find((x) => x.id === qui) : {}) }; if (qui === 'animateur') s.prive = { reponse: q.choix[q.bonne] };
    }
    if (qui in e.pronos) s.monProno = e.pronos[qui]; return s;
  }, _test: { poserEstim, MODELES, SUITE, CIBLE, MAX, shuffle, sample },
};
