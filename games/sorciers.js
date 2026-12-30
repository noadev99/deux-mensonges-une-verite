// ─────────────────────────────────────────────────────────────────────────────
// 🔮 Le Duel des sorciers : Tournoi des Arcanes — élimination directe à 4, 8 ou 16, deux sorciers à la fois.
//   tableau : l'arbre du tournoi et l'annonce · entree : les deux sorciers descendent l'escalier, chacun se met en position avec son téléphone
//   combat  : le duel tourne ICI (public/sorciers/regles.js, le même fichier que les écrans) ; le serveur a toujours raison
//   final   : le vainqueur, les points, puis le duel suivant
// Les téléphones envoient des gestes datés à l'heure du serveur : le retard du réseau est rendu au joueur (« recul »).
// ─────────────────────────────────────────────────────────────────────────────
const { shuffle, gain, applyGains, awards, active, initScores, practiceReady, allReady } = require('./_utils');
const B = require('../public/sorciers/regles.js');

const T = { TABLEAU: 7600, ENTREE_MIN: 6600, ENTREE_MAX: 24000, FINAL_KO: 12500, FINAL: 10500, RETOUR: 20000 };
const PTS = { DUEL: 100, MANCHE: 25, PARFAIT: 10, CONTRE: 10, LUTTE: 15, CHAMPION: 150 };

function create(ctx) {
  const { scores, stats } = initScores(ctx, ['duels', 'touches', 'parfaits', 'contres', 'feintes', 'luttes']);
  return { phase: 'intro', scores, stats, players: Object.keys(scores), taille: ctx.option?.('taille') || 'auto', niveau: ctx.option?.('niveau') || 'mage', arbre: null, r: 0, m: -1, tok: 0, cb: {}, c: null, nDuel: 0 };
}
// nombre de places : celui choisi par l'hôte, ou le plus petit tableau qui contient tout le monde. Seul, on affronte trois sorciers de l'ordinateur.
const places = (g, n) => Math.min(16, Math.max(Number(g.taille) || 0, n <= 1 ? 4 : B.puissance(n)));
function preparerTournoi(ctx, g) {
  g.practice = false; const ids = shuffle(active(ctx, g).map((p) => p.id)), N = places(g, ids.length), robots = ids.length === 1 || Number(g.taille) > 0, noms = shuffle(B.MAGES.map((_, i) => i)), entrants = [...ids];
  g.cb = Object.fromEntries(ids.map((id) => [id, { ia: false }]));
  if (robots) for (let i = 0; entrants.length < N; i++) { const id = `ia-${i}`, k = noms[i]; g.cb[id] = { ia: true, nom: B.MAGES[k][0], titre: B.MAGES[k][1], couleur: B.TEINTES[k % B.TEINTES.length], graine: k }; entrants.push(id); }
  g.arbre = B.creerArbre(entrants, N); g.r = 0; g.m = -1; g.nDuel = 0; g.champion = null; suivant(ctx, g);
}
const estIa = (g, id) => !!g.cb[id]?.ia, la = (ctx, g, id) => estIa(g, id) || active(ctx, g).some((p) => p.id === id);
function suivant(ctx, g) {
  const p = B.prochain(g.arbre, g.r, g.m, { ia: (id) => estIa(g, id), la: (id) => la(ctx, g, id) }); g.duel = null; g.absent = null;
  if (!p) { g.r = g.arbre.length - 1; g.m = 0; g.champion = g.arbre[g.r][0].w; return finir(ctx, g); }
  g.r = p.r; g.m = p.m; const k = g.arbre[p.r][p.m], finale = p.r === g.arbre.length - 1; g.nDuel++;
  g.c = { a: k.a, b: k.b, but: finale ? 3 : 2, finale, prets: {}, pts: { [k.a]: 0, [k.b]: 0 }, manche: 1, k: null, vainqueur: null, raison: null, gains: null };
  const tok = ++g.tok; g.phase = 'tableau'; ctx.schedule(T.TABLEAU, () => { if (g.tok === tok && g.phase === 'tableau') entrer(ctx, g); });
}
function entrer(ctx, g) { const tok = ++g.tok; g.phase = 'entree'; g.entreeAt = Date.now(); g.c.prets = {}; ctx.schedule(T.ENTREE_MIN, () => { if (g.tok === tok) essayer(ctx, g); }); ctx.schedule(T.ENTREE_MAX, () => { if (g.tok === tok && g.phase === 'entree' && !g.absent) combattre(ctx, g); }); }
const essayer = (ctx, g) => { const c = g.c; if (g.phase === 'entree' && !g.absent && Date.now() - g.entreeAt >= T.ENTREE_MIN - 20 && [c.a, c.b].every((id) => estIa(g, id) || c.prets[id])) combattre(ctx, g); };

// ─── Le combat : 30 calculs et 20 à 30 images par seconde ───
function combattre(ctx, g) {
  const c = g.c, ia = (id) => (estIa(g, id) ? B.force(g.niveau, g.r, g.arbre.length) : null); g.tok++; g.phase = 'combat';
  if (!g.duel) { g.duel = B.creerDuel({ a: { id: c.a, ia: ia(c.a) }, b: { id: c.b, ia: ia(c.b) }, but: c.but, finale: c.finale }); c.k = `${g.nDuel}-${Date.now()}`; }
  const D = g.duel, tok = g.tok; let avant = Date.now(), retard = 0, tic = 0; const vus = {};
  ctx.boucle(33, () => {
    if (g.duel !== D || g.phase !== 'combat' || g.tok !== tok) return 'stop'; const now = Date.now(); retard = Math.min(0.25, retard + (now - avant) / 1000); avant = now; if (g.absent) { retard = 0; return ''; }
    while (retard >= B.DT) { D.avancer(); retard -= B.DT; }
    const e = D.S.evts.splice(0); let etat = ''; for (const x of e) { vibrer(ctx, g, x); if (x.e === 'manche' || x.e === 'victoire' || x.e === 'reprise') { c.pts = { [c.a]: D.W[0].pts, [c.b]: D.W[1].pts }; c.manche = D.S.manche; etat = 'etat'; } }
    if (e.length) ctx.flux('sorts', { k: c.k, i: D.image(), e });
    else if (tic % (ctx.destinataires() > 2 ? 2 : 1) === 0) ctx.flux('sorts', { k: c.k, i: D.image() }, true);
    if (tic++ % 3 === 0 || e.length) D.W.forEach((w) => prevenir(ctx, g, w, vus, now));
    if (D.S.phase === 'fini') { gagner(ctx, g, D.S.vainqueur, D.S.raison); return 'etat'; } return etat;
  });
}
// ce que le téléphone du duelliste doit savoir, envoyé seulement quand ça change
function prevenir(ctx, g, w, vus, now) { if (estIa(g, w.id)) return; const S = g.duel.S, m = { v: Math.round(w.vie), e: Math.round(w.en / 5) * 5, s: w.sort, b: !!w.bouclier, x: w.etourdi > S.t, l: !!S.lutte, h: S.phase }, k = JSON.stringify(m), v = vus[w.id]; if (v && v.k === k && now - v.t < 1500) return; vus[w.id] = { k, t: now }; ctx.prive(w.id, 'sorcier-moi', m); }
function vibrer(ctx, g, x) {
  const ids = [g.c.a, g.c.b], V = { touche: [90 + Math.round((x.p || 0) * 120)], brise: [60, 40, 160], bloque: [40], parfait: [30, 30, 80], perturbe: [40, 30, 40, 30, 40] }[x.e]; if (V && x.sur != null && !estIa(g, ids[x.sur])) ctx.buzz(ids[x.sur], V);
  if (x.e === 'lance' && !estIa(g, ids[x.de])) ctx.buzz(ids[x.de], 30); if (x.e === 'lutte' || x.e === 'explosion') for (const id of ids) if (!estIa(g, id)) ctx.buzz(id, x.e === 'lutte' ? [50, 50, 50, 50, 50] : [220]);
}
function gagner(ctx, g, id, raison) {
  const c = g.c, D = g.duel, k = g.arbre[g.r][g.m]; g.phase = 'final'; g.absent = null; c.vainqueur = id; c.raison = raison; c.gains = {}; if (raison === 'forfait') k.forfait = true; if (D) c.pts = { [c.a]: D.W[0].pts, [c.b]: D.W[1].pts };
  B.noter(g.arbre, g.r, g.m, id, { ...c.pts });
  for (const [i, x] of [c.a, c.b].entries()) {
    if (estIa(g, x)) continue; const s = D?.W[i].stats, st = g.stats[x]; if (c.pts[x]) gain(c.gains, x, c.pts[x] * PTS.MANCHE, `Manches gagnées × ${c.pts[x]}`);
    if (s) { for (const [n, p, t] of [['parfaits', PTS.PARFAIT, 'Boucliers parfaits'], ['contres', PTS.CONTRE, 'Contres'], ['luttes', PTS.LUTTE, 'Affrontements gagnés']]) if (s[n]) gain(c.gains, x, s[n] * p, `${t} × ${s[n]}`); if (st) for (const n of ['touches', 'parfaits', 'contres', 'feintes', 'luttes']) st[n] += s[n]; }
    if (x === id) { gain(c.gains, x, PTS.DUEL, 'Duel gagné'); st.duels++; if (c.finale) gain(c.gains, x, PTS.CHAMPION, 'Archimage du tournoi 🔮'); }
  }
  applyGains(g.scores, c.gains); const tok = ++g.tok; ctx.schedule((raison === 'ko' || raison === 'subite' ? T.FINAL_KO : T.FINAL) + (c.finale ? 1500 : 0), () => { if (g.tok === tok) suivant(ctx, g); });
}
function finir(ctx, g) {
  g.phase = 'end'; g.tok++; g.awards = awards(g.stats, [['contres', 'Maître des contres', '❄️', 'a le mieux répondu aux sorts adverses'], ['parfaits', 'Gardien des runes', '🛡️', 'a levé le plus de boucliers parfaits'], ['feintes', 'Illusionniste', '🎭', 'a fait le plus de feintes'], ['luttes', 'Volonté de fer', '💥', 'a gagné le plus d\'affrontements'], ['touches', 'Baguette rapide', '⚡', 'a touché le plus souvent']]); ctx.endGame(g.scores);
}

function onAction(ctx, g, pid, type, payload, { isHost }) {
  if (!(pid in g.scores)) return { error: 'Tu ne participes pas à cette partie' };
  if (type === 'ready') { if (practiceReady(ctx, g, pid)) preparerTournoi(ctx, g); return; }
  if (['intro', 'practice'].includes(g.phase) && isHost) { if (type === 'taille') { if (['auto', '4', '8', '16'].includes(String(payload))) g.taille = String(payload); return; } if (type === 'niveau') { if (payload in B.NIVEAUX) g.niveau = payload; return; } if (type === 'tournoi') return preparerTournoi(ctx, g); }
  if (type === 'next' && isHost) {
    if (g.phase === 'intro') { g.practice = true; g.ready = []; g.players = active(ctx, g).map((p) => p.id); g.phase = 'practice'; return; }
    if (g.phase === 'practice') return preparerTournoi(ctx, g); if (g.phase === 'tableau') return entrer(ctx, g); if (g.absent) return forfait(ctx, g); if (g.phase === 'entree') return combattre(ctx, g); if (g.phase === 'final') return suivant(ctx, g); return { quiet: true };
  }
  const c = g.c; if (!c || (pid !== c.a && pid !== c.b)) return { quiet: true };
  if (type === 'pret' && g.phase === 'entree') { if (!!c.prets[pid] === !!payload) return { quiet: true }; c.prets[pid] = !!payload; essayer(ctx, g); return; }
  const D = g.phase === 'combat' && !g.absent && g.duel; if (!D) return { quiet: true };
  if (type === 'sort' && B.SORTS[payload?.s]) { const at = Number(payload.at), recul = Number.isFinite(at) ? Math.max(0, Math.min(0.4, (Date.now() - at) / 1000)) : 0; D.geste(pid, payload.s, { recul, force: Math.max(0, Math.min(1, Number(payload.f) || 0.5)) }); }
  else if (type === 'tenir') D.tenir(pid, !!payload); else if (type === 'esquive') D.esquiver(pid, Number(payload) || 0); else if (type === 'pousser') D.pousser(pid, Math.max(0, Math.min(1.2, Number(payload) || 0)));
  return { quiet: true };
}
function forfait(ctx, g) { const c = g.c, A = la(ctx, g, c.a), Bb = la(ctx, g, c.b), id = A || !Bb ? c.a : c.b; g.absent = null; if (g.duel) { g.duel.abandon(id === c.a ? c.b : c.a); const e = g.duel.S.evts.splice(0); ctx.flux('sorts', { k: c.k, i: g.duel.image(), e }); } gagner(ctx, g, id, 'forfait'); }
function onPlayersChanged(ctx, g) {
  if (g.phase === 'practice' && allReady(ctx, g)) return preparerTournoi(ctx, g); const c = g.c; if (!c || !['entree', 'combat'].includes(g.phase)) return; const parti = [c.a, c.b].find((id) => !la(ctx, g, id));
  if (parti && !g.absent) { g.absent = parti; g.duel?.tenir(parti, false); const n = g.nAbs = (g.nAbs || 0) + 1; ctx.schedule(T.RETOUR, () => { if (g.nAbs === n && g.absent) forfait(ctx, g); }); }      // téléphone endormi ou page rechargée : le duel se fige et l'attend
  else if (!parti && g.absent) { g.absent = null; g.nAbs++; if (g.phase === 'entree') entrer(ctx, g); }
}
function stateFor(ctx, g, pid) {
  const cb = {}; for (const [id, x] of Object.entries(g.cb)) if (x.ia) cb[id] = x;
  const s = { phase: g.phase, t: Date.now(), scores: g.scores, participants: Object.keys(g.scores), practice: !!g.practice, ready: g.ready || [], players: g.players, taille: g.taille, niveau: g.niveau, places: g.arbre ? g.arbre[0].length * 2 : places(g, active(ctx, g).length), cb, round: g.nDuel };
  if (g.arbre) { s.arbre = g.arbre.map((l) => l.map((k) => ({ a: k.a, b: k.b, w: k.w, pts: k.pts, forfait: !!k.forfait }))); s.r = g.r; s.m = g.m; s.tour = B.TOURS[g.arbre[g.r]?.length] || ''; s.champion = g.champion; }
  if (g.c && !['intro', 'practice', 'end'].includes(g.phase)) { const c = g.c; s.c = { a: c.a, b: c.b, pts: c.pts, but: c.but, finale: c.finale, manche: c.manche, k: c.k, prets: [c.a, c.b].filter((id) => estIa(g, id) || c.prets[id]), vainqueur: c.vainqueur, raison: c.raison, gains: g.phase === 'final' ? c.gains : null, me: pid === c.a || pid === c.b ? 'duel' : 'watch' }; s.absent = g.absent || null; }
  if (g.phase === 'end') s.awards = g.awards; return s;
}
const robots = 'Les places libres sont prises par des sorciers de l\'ordinateur.';
module.exports = {
  id: 'sorciers', color: '#a98bff', name: 'Le Duel des sorciers', emoji: '🔮', tagline: 'Ton téléphone est une baguette magique : lance, feinte et contre, jusqu\'à la finale du Tournoi des Arcanes.',
  description: 'Tournoi de magie en 3D dans une académie gothique : six sorts, six vrais gestes. La glace éteint le feu, le bouclier levé au dernier moment renvoie les sorts, la télékinésie interrompt, la tornade avale tout. Feintes, sorts chargés et affrontements spectaculaires. Seul, tu affrontes l\'ordinateur.',
  minPlayers: 1, maxPlayers: 16, duration: '10 à 20 min',
  options: [
    { key: 'taille', label: 'Tournoi', default: 'auto', choices: [{ value: 'auto', label: 'Juste nous', hint: 'Le tableau s\'adapte au nombre de joueurs. Seul, tu affrontes trois sorciers de l\'ordinateur.' }, { value: '4', label: '4 sorciers', hint: robots }, { value: '8', label: '8 sorciers', hint: robots }, { value: '16', label: '16 sorciers', hint: robots }] },
    { key: 'niveau', label: 'Ordinateur', default: 'mage', choices: [{ value: 'apprenti', label: 'Apprenti', hint: 'Lent à réagir, idéal pour découvrir les sorts.' }, { value: 'mage', label: 'Mage', hint: 'Il contre et feinte de plus en plus au fil du tournoi.' }, { value: 'archimage', label: 'Archimage', hint: 'Réflexes vifs et bons contres dès le premier duel.' }] },
  ],
  create, onAction, onPlayersChanged, stateFor, _test: { T, PTS, places },
};
