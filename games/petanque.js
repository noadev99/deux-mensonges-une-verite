// ─────────────────────────────────────────────────────────────────────────────
// ⚪ La Pétanque : le Choc des boules — tête-à-tête, doublette, triplette ou partie libre, de 1 à 8.
//   equipes : présentation · cochonnet : le but est lancé entre 6 et 10 m · viser : un joueur, une boule, son téléphone
//   roule   : le lancer, calculé UNE fois ici (public/petanque/regles.js, le même fichier que les écrans) et rejoué partout à l'identique
//   mesure  : deux boules trop proches, on sort le mètre · mene : le décompte des points
// ─────────────────────────────────────────────────────────────────────────────
const { shuffle, gain, applyGains, awards, active, initScores, practiceReady, allReady } = require('./_utils');
const B = require('../public/petanque/regles.js');

const T = { EQUIPES: 7500, TOUR: 50000, IA: 3400, MESURE: 9500, MENE: 8000, FIN: 11000, ABSENT: 12000, RATE: 2600 };
const PTS = { VICTOIRE: 200, BOULE: 20, TIR: 10, CARREAU: 30 };
const MODES = ['auto', 'tete', 'doublette', 'triplette', 'libre', 'equipes'], PLACES = { tete: 2, doublette: 4, triplette: 6 };

function create(ctx) {
  const { scores, stats } = initScores(ctx, ['boules', 'tirs', 'carreaux', 'fers', 'proche']);
  return { phase: 'intro', scores, stats, players: Object.keys(scores), mode: ctx.option?.('mode') || 'auto', but: Number(ctx.option?.('but')) || 13, niveau: ctx.option?.('niveau') || 'habitue', cb: {}, P: null, tok: 0, n: 0, tour: null, coup: null, mesure: null, res: null, prets: {} };
}
// le format choisi, ou celui qui convient au nombre de joueurs ; un format trop petit pour le groupe est remplacé
function formatPour(g, n) { let m = g.mode; if (m === 'auto' || (PLACES[m] && n > PLACES[m])) m = n <= 2 ? 'tete' : n === 3 ? 'libre' : n === 4 ? 'doublette' : n === 6 ? 'triplette' : 'equipes'; return m; }
function preparer(ctx, g) {
  g.practice = false; const ids = shuffle(active(ctx, g).map((p) => p.id)), format = formatPour(g, ids.length), noms = shuffle(B.NOMS.map((_, i) => i)), l = [...ids], places = PLACES[format] || (format === 'libre' ? Math.max(3, l.length) : Math.max(2, l.length)); g.cb = {};
  for (let i = 0; l.length < places; i++) { const id = `ia-${i}`; g.cb[id] = { ia: true, nom: B.NOMS[noms[i]], graine: noms[i] }; l.push(id); }
  // les joueurs de l'ordinateur sont répartis entre les équipes
  const camps = format === 'libre' ? l.map((id) => [id]) : [[], []]; if (format !== 'libre') l.forEach((id, i) => camps[i % 2].push(id));
  g.format = format; g.P = B.creerPartie({ camps, mode: format, but: g.but, graine: 1 + Math.floor(Math.random() * 1e6) }); g.P.main = Math.floor(Math.random() * camps.length); g.n = 0; g.coup = g.mesure = g.res = g.tour = null; g.vainqueur = null; g.mesures = {};
  passerA(ctx, g, 'equipes', T.EQUIPES, () => mener(ctx, g));
}
function passerA(ctx, g, phase, ms, suite) { const tok = ++g.tok; g.phase = phase; g.suite = suite; if (ms) ctx.schedule(ms, () => { if (g.tok === tok) suite(); }); }
const estIa = (g, id) => !!g.cb[id], la = (ctx, id) => ctx.connected().some((p) => p.id === id);

// ─── Une mène ───
function mener(ctx, g) { const P = g.P; P.nouvelleMene(); g.essais = 0; g.res = g.mesure = g.coup = null; g.mesures = {}; tourDe(ctx, g, P.main, 'cochonnet'); }
function tourDe(ctx, g, camp, phase) {
  const P = g.P, l = P.camps[camp].joueurs, j = phase === 'cochonnet' ? l[P.tours[camp] % l.length] : P.joueurSuivant(camp); g.tour = { j, camp, n: ++g.n, fin: Date.now() + T.TOUR }; attendre(ctx, g, phase);
}
// l'ordinateur joue pour lui-même, pour un joueur parti, ou si le temps est écoulé
function attendre(ctx, g, phase) {
  const j = g.tour.j, ia = estIa(g, j), ms = ia ? T.IA + Math.random() * 1600 : la(ctx, j) ? T.TOUR : T.ABSENT; g.tour.fin = Date.now() + ms; g.tour.ia = ia;
  passerA(ctx, g, phase, ms, () => jouer(ctx, g, j, B.jouerIa(g.P, j, g.niveau), true));
  if (ia) { const l = g.tour.prevu = B.jouerIa(g.P, j, g.niveau); g.suite = () => jouer(ctx, g, j, l, true); const tok = ++g.tok; ctx.schedule(ms, () => { if (g.tok === tok) g.suite(); }); } else if (la(ctx, j)) ctx.buzz(j, [40, 60, 40]);
}
function jouer(ctx, g, j, l, auto = false) {
  const P = g.P, coch = g.phase === 'cochonnet'; if (coch) l.s = 'cochonnet'; else if (l.s === 'cochonnet') l.s = 'demi'; const b = coch ? null : P.boule(j), r = P.lancer(j, l); if (!r) return suivre(ctx, g);
  const elan = auto ? 0.75 : 0.06, R = B.rejeu(r, elan), st = g.stats[j], G = {}; g.coup = { n: g.tour.n, j, s: l.s, camp: g.tour.camp, id: coch ? 'c' : b.id, elan, r: { duree: r.duree, b: r.b, e: r.e, coup: r.coup }, valable: r.valable, cochSorti: !!r.cochSorti, prend: !coch && r.apres != null && r.apres !== r.avant && r.apres === g.tour.camp, d: !coch && P.coch && !b.mort ? B.ecart(b.p, P.coch) : null, mort: b?.mort };
  if (st && !coch) { st.boules++; if (r.coup && P.campDe(j) !== P.boules.find((x) => x.id === r.coup.sur)?.camp && B.STYLES[l.s].famille === 'tirer') { if (r.coup.chasse) { st.tirs++; gain(G, j, PTS.TIR, 'Boule tirée'); } if (r.coup.fer) st.fers++; if (r.coup.carreau) { st.carreaux++; gain(G, j, PTS.CARREAU, 'Carreau'); } } if (g.coup.d != null && g.coup.d < 0.2) st.proche++; applyGains(g.scores, G); }
  if (!estIa(g, j) && r.coup) { const tok = g.tok + 1; let t = 0; while (R.temps(t) < r.coup.t && t < 20) t += 0.02; ctx.schedule(t * 1000, () => { if (g.tok === tok) ctx.buzz(j, r.coup.f > 3 ? [120] : [40]); }); }
  passerA(ctx, g, 'roule', R.total * 1000, () => apres(ctx, g, coch));
}
function apres(ctx, g, coch) {
  const P = g.P; if (coch) {
    if (P.coch) return suivre(ctx, g); g.essais++; if (g.essais < 2) return tourDe(ctx, g, (P.main + g.essais) % P.camps.length, 'cochonnet');
    P.poserCochonnet(P.cercle[0] + P.sens * 7.5, P.cercle[1] * 0.3); g.coup = { ...g.coup, place: true }; return suivre(ctx, g);
  }
  // on sort le mètre quand l'œil ne suffit plus : à la dernière boule, ou en cours de mène si c'est vraiment serré
  const fin = P.meneFinie(), m = P.coch && B.aMesurer(P, fin ? 0.13 : 0.055), k = m && [m.a.id, m.b.id].sort().join() + Math.round((m.a.d + m.b.d) * 500); if (m && !g.mesures[k]) { g.mesures[k] = 1; g.mesure = { ...m, fin }; return passerA(ctx, g, 'mesure', T.MESURE, () => suivre(ctx, g)); }
  suivre(ctx, g);
}
function suivre(ctx, g) { const P = g.P; if (P.meneFinie()) return compter(ctx, g); const i = P.campSuivant(); if (i == null) return compter(ctx, g); tourDe(ctx, g, i, 'viser'); }
function compter(ctx, g) {
  const P = g.P, r = g.res = P.compter(), G = {}; g.tour = null; if (r.camp != null) { for (const id of r.boules) { const j = P.boules.find((b) => b.id === id)?.j; if (j in g.scores) gain(G, j, PTS.BOULE, 'Boule gagnante'); } }
  if (P.fini != null) { g.vainqueur = P.fini; for (const j of P.camps[P.fini].joueurs) if (j in g.scores) gain(G, j, PTS.VICTOIRE, 'Partie gagnée 🏆'); } r.gains = G; applyGains(g.scores, G);
  passerA(ctx, g, 'mene', P.fini != null ? T.FIN : T.MENE, () => (P.fini != null ? finir(ctx, g) : mener(ctx, g)));
}
function finir(ctx, g) { g.phase = 'end'; g.tok++; g.awards = awards(g.stats, [['carreaux', 'Roi du carreau', '💥', 'a remplacé le plus de boules adverses'], ['fers', 'Bras de fer', '🧲', 'a frappé le plus de boules sans toucher le sol'], ['tirs', 'Tireur d\'élite', '🎯', 'a chassé le plus de boules'], ['proche', 'Pointeur en or', '📏', 'a mis le plus de boules tout près du cochonnet']]); ctx.endGame(g.scores); }

const nb = (v, a, b) => { v = Number(v); return Number.isFinite(v) ? Math.max(a, Math.min(b, v)) : 0; };
function onAction(ctx, g, pid, type, payload, { isHost }) {
  if (!(pid in g.scores)) return { error: 'Tu ne participes pas à cette partie' };
  if (type === 'ready') { if (practiceReady(ctx, g, pid)) preparer(ctx, g); return; }
  if (['intro', 'practice'].includes(g.phase) && isHost) { if (type === 'mode') { if (MODES.includes(payload)) g.mode = payload; return; } if (type === 'but') { if ([7, 13].includes(Number(payload))) g.but = Number(payload); return; } if (type === 'niveau') { if (payload in B.NIVEAUX) g.niveau = payload; return; } if (type === 'partie') return preparer(ctx, g); }
  if (type === 'next' && isHost) { if (g.phase === 'intro') { g.practice = true; g.ready = []; g.players = active(ctx, g).map((p) => p.id); g.phase = 'practice'; return; } if (g.phase === 'practice') return preparer(ctx, g); if (['equipes', 'mesure', 'mene'].includes(g.phase)) return g.suite(); if (['viser', 'cochonnet'].includes(g.phase) && !la(ctx, g.tour.j)) return g.suite(); return { quiet: true }; }
  const t = g.tour; if (!t || !['viser', 'cochonnet'].includes(g.phase)) return { quiet: true };
  // un partenaire peut prendre la main tant que la boule n'est pas partie (« Je la prends ! »)
  if (type === 'prendre') { if (g.phase !== 'viser' || t.j === pid || g.P.campDe(pid) !== t.camp || !g.P.reste(pid)) return { quiet: true }; g.tour = { ...t, j: pid, n: ++g.n }; attendre(ctx, g, 'viser'); return; }
  if (type !== 'lancer' || pid !== t.j || !payload || payload.n !== t.n) return { quiet: true };
  const P = g.P, s = g.phase === 'cochonnet' ? 'cochonnet' : B.STYLES[payload.s] && payload.s !== 'cochonnet' ? payload.s : 'demi', tir = B.STYLES[s].famille === 'tirer', v = tir && P.boules.find((b) => b.id === payload.cible && b.p && !b.mort), cible = v ? [v.p[0], v.p[2]] : P.cible(), G = B.gauss, doigt = !payload.r;
  // au doigt, la main tremble un peu : le même réglage ne redonne pas exactement le même lancer
  jouer(ctx, g, pid, B.lancerDe({ s, j: payload.j ? nb(payload.j, 0.02, 1) : 0, v: nb(payload.v, 1, 14) * (doigt ? 1 + G(Math.random) * 0.009 : 1), d: (nb(payload.d, -0.35, 0.35) + (doigt ? G(Math.random) * 0.0044 : 0)) * P.sens, e: nb(payload.e, -1, 1), l: nb(payload.l, -7, 7) }, { cercle: P.cercle, sens: P.sens, cible }));
}
function onPlayersChanged(ctx, g) {
  if (g.phase === 'practice' && allReady(ctx, g)) return preparer(ctx, g); const t = g.tour; if (!t || t.ia || !['viser', 'cochonnet'].includes(g.phase)) return;
  if (!la(ctx, t.j)) { if (!t.absent) { t.absent = true; attendre(ctx, g, g.phase); t.absent = true; } } else if (t.absent) { t.absent = false; attendre(ctx, g, g.phase); }       // téléphone endormi : on l'attend un peu, puis l'ordinateur joue sa boule
}
function stateFor(ctx, g) {
  const n = active(ctx, g).length, s = { phase: g.phase, t: Date.now(), scores: g.scores, participants: Object.keys(g.scores), practice: !!g.practice, ready: g.ready || [], players: g.players, mode: g.mode, but: g.but, niveau: g.niveau, format: g.P ? g.format : formatPour(g, n), cb: g.cb, round: g.P?.mene || 0 }, P = g.P;
  if (P && g.phase !== 'end') Object.assign(s, { graine: P.graine, camps: P.camps.map((c) => ({ joueurs: c.joueurs, points: c.points })), mene: P.mene, limite: P.limite, cercle: P.cercle, sens: P.sens, coch: P.coch, boules: P.boules.map((b) => ({ id: b.id, camp: b.camp, j: b.j, p: b.p, mort: b.mort || undefined, jouee: b.jouee || undefined })), tour: g.tour && { j: g.tour.j, camp: g.tour.camp, n: g.tour.n, fin: g.tour.fin, ia: g.tour.ia, absent: g.tour.absent, prevu: g.tour.prevu }, coup: g.phase === 'roule' ? g.coup : null, mesure: g.phase === 'mesure' ? g.mesure : null, res: g.phase === 'mene' ? { ...g.res, fini: P.fini } : null, score: P.score });
  if (g.phase === 'end') { s.awards = g.awards; s.vainqueur = g.vainqueur; s.camps = P?.camps.map((c) => ({ joueurs: c.joueurs, points: c.points })); } return s;
}
const robots = 'Les places libres sont prises par l\'ordinateur.';
module.exports = {
  id: 'petanque', color: '#e0a24a', name: 'La Pétanque', emoji: '⚪', tagline: 'Ton bras lance, ton téléphone est la boule : pointe, tire au fer et sors le mètre.',
  description: 'Une vraie partie de pétanque en 3D sur une place de village en Provence : on recule le bras, on lance, et la boule part à la vitesse du geste. Pointer ou tirer, carreaux, cochonnet chassé, et une mesure au millimètre quand c\'est trop serré. Tête-à-tête, doublette, triplette ou chacun pour soi. Seul, tu joues contre l\'ordinateur.',
  minPlayers: 1, maxPlayers: 8, duration: '10 à 40 min',
  options: [
    { key: 'mode', label: 'Partie', default: 'auto', choices: [{ value: 'auto', label: 'Automatique', hint: 'Le format s\'adapte au nombre de joueurs. Seul, tu joues contre l\'ordinateur.' }, { value: 'tete', label: 'Tête-à-tête', hint: `Un contre un, 3 boules chacun. ${robots}` }, { value: 'doublette', label: 'Doublette', hint: `Deux contre deux, 3 boules chacun. ${robots}` }, { value: 'triplette', label: 'Triplette', hint: `Trois contre trois, 2 boules chacun. ${robots}` }, { value: 'libre', label: 'Chacun pour soi', hint: 'De 3 à 8 joueurs. Le nombre de mènes est limité ; en cas d\'égalité, deux mènes de plus.' }, { value: 'equipes', label: 'Deux équipes', hint: 'N\'importe quel nombre de joueurs, 6 boules par équipe.' }] },
    { key: 'but', label: 'Longueur', default: '13', choices: [{ value: '13', label: '13 points', hint: 'La règle officielle, 20 à 40 minutes.' }, { value: '7', label: '7 points', hint: 'Partie courte, 10 à 20 minutes.' }] },
    { key: 'niveau', label: 'Ordinateur', default: 'habitue', choices: [{ value: 'debutant', label: 'Débutant', hint: 'Il pointe à peu près et tire rarement.' }, { value: 'habitue', label: 'Habitué', hint: 'Il joue tous les dimanches sur la place.' }, { value: 'champion', label: 'Champion', hint: 'Il colle au cochonnet et tire presque tout.' }] },
  ],
  create, onAction, onPlayersChanged, stateFor, _test: { T, PTS, formatPour },
};
