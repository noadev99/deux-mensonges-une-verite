// ─────────────────────────────────────────────────────────────────────────────
// 🎾 Le Tennis : Grand Chelem — match ou tournoi (4, 8, 16), en simple ou en double, de 1 à 8 joueurs.
//   tableau : les confrontations · entree : présentation du match · service : la balle est lancée puis frappée
//   echange : la balle vole ; chaque coup est décrit par son départ (public/tennis/regles.js), tous les écrans recalculent la même trajectoire
//   point   : le résultat · finmatch : le vainqueur du match
// Le personnage court tout seul. Le téléphone n'envoie que la frappe : heure exacte, force, direction, forme et effet.
// ─────────────────────────────────────────────────────────────────────────────
const { shuffle, gain, applyGains, awards, active, initScores, practiceReady, allReady } = require('./_utils');
const B = require('../public/tennis/regles.js');

const T = { TABLEAU: 9000, ENTREE: 7500, POINT: 3600, FAUTE: 1900, LET: 2000, JEU: 5200, CHANGE: 6500, FINMATCH: 9500, SERVICE: 22000, LANCER: 950, IA_SERVICE: 1500, GRACE: 170, ABSENT: 4000, AVANCE: 140, ESSAI: 1300 };
const PTS = { MATCH: 150, JEU: 20, POINT: 4, ACE: 8, PARFAIT: 1 }, TAILLES = { match: 2, t4: 4, t8: 8, t16: 16 };
const choix = (v, l, d) => (l.includes(v) ? v : d);

function create(ctx) {
  const o = (k, d) => ctx.option?.(k) || d, { scores, stats } = initScores(ctx, ['aces', 'gagnants', 'parfaits', 'vitesse', 'echange', 'services']);
  return { phase: 'intro', scores, stats, players: Object.keys(scores), epreuve: o('epreuve', 'auto'), equipe: o('equipe', 'auto'), format: o('format', 'rapide'), surface: o('surface', 'terre'), niveau: o('niveau', 'pro'), aide: o('aide', 'large'), cb: {}, gauchers: {}, camps: [], tab: null, tour: 0, match: null, M: null, tok: 0, n: 0, sv: null, coup: null, res: null, geste: null };
}
const heure = (ctx) => (ctx.heure ? ctx.heure() : Date.now()), la = (ctx, id) => ctx.connected().some((p) => p.id === id), estIa = (g, id) => !!g.cb[id], sert = (g) => (g.sv && !g.sv.fait && ['service', 'practice'].includes(g.phase) ? g.sv : null);
function passerA(ctx, g, phase, ms, suite) { const tok = ++g.tok; g.phase = phase; g.suite = suite; if (ms) ctx.schedule(ms, () => { if (g.tok === tok) suite(); }); }
function plus(ctx, g, ms, f) { const tok = g.tok; ctx.schedule(Math.max(0, ms), () => { if (g.tok === tok) f(); }); }

// ─── Le tableau ───
function reglage(g, n) { const double = g.equipe === 'double' || (g.equipe === 'auto' && n >= 3), camps = Math.ceil(n / (double ? 2 : 1)); let taille = TAILLES[g.epreuve] || (camps <= 2 ? 2 : camps <= 4 ? 4 : 8); while (taille < camps) taille *= 2; return { double, taille }; }
function preparer(ctx, g) {
  g.practice = false; g.M = g.coup = g.sv = null; g.cb = {}; const ids = shuffle(active(ctx, g).map((p) => p.id)), { double, taille } = reglage(g, ids.length), noms = shuffle(B.NOMS.map((_, i) => i)); g.double = double; g.cb = {}; g.camps = []; let k = 0;
  const robot = () => { const i = k++, id = `ia-${i}`, n = noms[i % noms.length]; g.cb[id] = { nom: B.NOMS[n], graine: n, force: 0.2 + Math.random() * 0.8, gauche: n % 7 === 3 }; return id; };
  // en double, deux joueurs présents font équipe ; un joueur seul reçoit un partenaire
  for (let i = 0; i < ids.length; i += double ? 2 : 1) g.camps.push({ joueurs: double ? [ids[i], ids[i + 1] || robot()] : [ids[i]], humain: true }); while (g.camps.length < taille) g.camps.push({ joueurs: double ? [robot(), robot()] : [robot()], humain: false });
  if (taille === 2 && ids.length === 1) g.camps[1].joueurs.forEach((id) => { g.cb[id].force = 0.6; }); g.tab = B.creerTableau(g.camps); g.tour = 0; g.vainqueur = null; g.dernier = null; suivant(ctx, g);
}
const forceCamp = (g, i) => g.camps[i].joueurs.reduce((s, id) => s + (g.cb[id]?.force ?? 0.6), 0) / g.camps[i].joueurs.length;
// prochain match à jouer ; ceux de l'ordinateur sont joués en un instant
function suivant(ctx, g) {
  for (; g.tour < g.tab.tours.length; g.tour++) {
    const l = g.tab.tours[g.tour]; l.forEach((m, k) => { if (m.g == null && !g.camps[m.a].humain && !g.camps[m.b].humain) { const r = B.simuler(g.format, forceCamp(g, m.a), forceCamp(g, m.b), Math.random); B.gagner(g.tab, g.tour, k, r.g, r.score); } });
    const k = l.findIndex((m) => m.g == null); if (k >= 0) { g.prochain = k; if (g.tab.n === 2) return entrer(ctx, g); return passerA(ctx, g, 'tableau', T.TABLEAU, () => entrer(ctx, g)); }
  }
  const f = g.tab.tours[g.tab.tours.length - 1][0]; g.vainqueur = f.g; if (g.tab.n > 2 && !g.fini) { g.fini = true; g.prochain = -1; return passerA(ctx, g, 'tableau', T.TABLEAU, () => finir(ctx, g)); } finir(ctx, g);
}
function finir(ctx, g) {
  g.phase = 'end'; g.tok++; g.coup = g.sv = null; for (const s of Object.values(g.stats)) s.vitesse = Math.round(s.vitesse);
  g.awards = awards(g.stats, [['aces', 'Canon', '🚀', 'a servi le plus d\'aces'], ['vitesse', 'Bras de feu', '⚡', 'a frappé la balle la plus rapide (km/h)'], ['parfaits', 'Métronome', '⏱️', 'a réussi le plus de timings parfaits'], ['gagnants', 'Attaquant', '🎯', 'a frappé le plus de coups gagnants']]); ctx.endGame(g.scores);
}

// ─── Un match ───
function entrer(ctx, g) { const m = g.tab.tours[g.tour][g.prochain]; g.match = { a: m.a, b: m.b, tour: B.nomTour(g.tab, g.tour) }; g.M = B.creerMatch({ format: g.format, camps: [g.camps[m.a].joueurs, g.camps[m.b].joueurs], premier: Math.random() < 0.5 ? 0 : 1 }); g.res = g.coup = g.sv = null; g.pos = null; passerA(ctx, g, 'entree', T.ENTREE, () => servir(ctx, g, 1)); }
const campDe = (g, id) => (g.M?.camps[0].includes(id) ? 0 : g.M?.camps[1].includes(id) ? 1 : -1), coteDe = (g, id) => (campDe(g, id) ? -g.M.cote() : g.M.cote()), jouant = (g) => (g.M ? [...g.M.camps[0], ...g.M.camps[1]] : []);
// les jambes fatiguent après une dizaine de coups : un long échange finit par se gagner en faisant courir l'autre
const corpsDe = (ctx, g, id) => { const c = estIa(g, id) ? B.NIVEAUX[g.niveau] : la(ctx, id) ? B.HUMAIN : B.NIVEAUX.pro, k = Math.max(0.55, 1 - 0.028 * Math.max(0, g.frappes - 7)); return k === 1 ? c : { ...c, v: c.v * k, a: c.a * k, reac: c.reac + (1 - k) * 0.3 }; };
const gaucher = (g, id) => !!(g.cb[id]?.gauche || g.gauchers[id]);
// places au moment du service
function placer(g) {
  const s = g.M.serveur(), r = g.M.receveur(), c = g.M.coteService(), pos = {}, W = g.double ? 3.1 : 1; for (const id of jouant(g)) { const q = coteDe(g, id); let x, z; if (id === s.j) { x = q * c * W; z = q * (B.L + 0.42); } else if (id === r) { x = q * c * 3.35; z = q * (B.L + 1.05); } else if (campDe(g, id) === s.camp) { x = -q * c * 2.1; z = q * 3.3; } else { x = -q * c * 2.2; z = q * 6.3; } pos[id] = { x, z, vx: 0, vz: 0 }; } g.pos = pos;
}
function servir(ctx, g, essai) {
  const M = g.M, s = M.serveur(); placer(g); g.res = null; g.coup = null; g.frappes = 0; g.lance = 0; g.sv = { n: ++g.n, j: s.j, camp: s.camp, r: M.receveur(), cote: M.coteService(), essai, toss: null, fin: 0 }; const ia = estIa(g, s.j) || !la(ctx, s.j), t = heure(ctx); g.sv.fin = t + T.SERVICE; g.sv.ia = ia;
  passerA(ctx, g, 'service', 0, () => lancerBalle(ctx, g)); if (ia) plus(ctx, g, (estIa(g, s.j) ? T.IA_SERVICE : T.ABSENT) + Math.random() * 700, () => lancerBalle(ctx, g, true)); else { ctx.buzz(s.j, [40, 60, 40]); plus(ctx, g, T.SERVICE, () => { if (!g.sv.toss) lancerBalle(ctx, g, true); }); }
}
// la balle monte ; elle est idéalement frappée T.LANCER ms plus tard
function lancerBalle(ctx, g, auto = false) {
  const s = sert(g); if (!s || s.toss) return; s.toss = heure(ctx); s.tc = s.toss + T.LANCER; g.lance++; const n = g.lance; g.geste = null;
  if (auto || s.ia) { const d = B.decider(estIa(g, s.j) ? g.niveau : 'amateur', { ...ctxIa(g, s.j), service: { cote: s.cote }, essai: estIa(g, s.j) ? s.essai : 2 }); return plus(ctx, g, T.LANCER - T.AVANCE, () => frapper(ctx, g, s.j, d.geste, d.e, s.tc + Math.max(0, d.e) * 1000)); }
  // pas de frappe : la balle retombe, on peut la relancer (c'est permis) ; au troisième essai l'ordinateur sert
  plus(ctx, g, T.LANCER + 420 + T.GRACE, () => { if (g.sv !== s || g.lance !== n || !s.toss) return; s.toss = null; s.rate = (s.rate || 0) + 1; if (s.rate >= 3) lancerBalle(ctx, g, true); });
}
const pointService = (g) => { const s = g.sv, q = coteDe(g, s.j), p = g.pos[s.j]; return [p.x + q * 0.25 * (gaucher(g, s.j) ? -1 : 1), 2.64, p.z - q * 0.42]; };
const ctxIa = (g, id) => { const s = coteDe(g, id), adv = g.M.camps[1 - campDe(g, id)].map((q) => ({ x: g.pos[q].x, z: g.pos[q].z })); return { p: [g.pos[id].x, 1, g.pos[id].z], s, adv, double: g.double, gene: 0, entrant: 20, rnd: Math.random }; };

// ─── Un coup ─── tc : heure exacte du contact
function frapper(ctx, g, j, geste, e, tc) {
  const M = g.M, s = coteDe(g, j), camp = campDe(g, j), sv = sert(g), c0 = g.coup, rec = c0?.rec; let p, type = 'coup', main = 1, gene = 0, entrant = 20;
  if (sv) p = pointService(g); else { if (!rec) return; const dt = (tc - c0.t0) / 1000; p = B.position(g.vol, dt); type = rec.type; main = rec.main; gene = rec.gene; entrant = rec.entrant; p[1] = Math.max(0.12, p[1]); for (const id of jouant(g)) { const q = B.course(c0.m[id], dt, g.surface); g.pos[id] = q; } }
  const humain = !estIa(g, j) && la(ctx, j), fen = humain ? B.FENETRES[g.aide] : 1, f = B.frapper({ p, s, geste, e, fen, gene, main: main * (gaucher(g, j) ? -1 : 1), double: g.double, type, service: sv ? { cote: sv.cote } : null, entrant, frappes: g.frappes, tient: humain });
  g.frappes++; const o = g.vol = B.vol(f.b, g.surface), k = g.issue = B.issue(o, s, { double: g.double, service: sv ? { cote: sv.cote } : null }), adv = M.camps[1 - camp], st = g.stats[j]; if (st) { if (f.q === 'parfait') { st.parfaits++; } if (k.bon) st.vitesse = Math.max(st.vitesse, f.v); }
  const nom = B.nomCoup({ g: f.g, type, main, service: !!sv, l: geste.l }, p, k.p, s), auFilet = !sv && (Math.abs(p[2]) < 6.4 || type === 'volee' || type === 'smash' && Math.abs(p[2]) < 8 || (estIa(g, j) && Math.abs(p[2]) < 9.5 && Math.random() < B.NIVEAUX[g.niveau].filet * 2.5));
  const reac = (id) => corpsDe(ctx, g, id).reac * (estIa(g, id) ? 1 - 0.5 * (B.NIVEAUX[g.niveau].anticipe || 0) : 1) * (sv ? 0.5 : 1);       // au retour, on est déjà en alerte
  // où chacun court : le receveur vers la balle, les autres se replacent
  const m = {}, zones = {}; for (const id of jouant(g)) { const c = campDe(g, id), q = coteDe(g, id), H = corpsDe(ctx, g, id), x = g.pos[id], par = M.camps[c].find((y) => y !== id), zone = g.double ? ((x.x > g.pos[par].x ? 1 : -1)) : 0, filet = id === j ? auFilet : Math.abs(x.z) < 5.2 && !(sv && id === sv.j); zones[id] = zone; if (id === 'machine') { m[id] = { x: x.x, z: x.z, vx: 0, vz: 0, but: [x.x, x.z], reac: 9, c: { v: 1, a: 1 } }; continue; } const but = B.placement(q, { filet, vers: k.p[0], zone, double: g.double }); m[id] = { x: x.x, z: x.z, vx: x.vx || 0, vz: x.vz || 0, but, reac: id === j ? (sv ? 0.3 : 0.18) : H.reac, c: { v: H.v, a: H.a } }; }
  let r = null; if (k.bon && !k.let && !(g.practice && j !== 'machine')) { r = B.interception(o, -s, adv.map((id) => { const H = corpsDe(ctx, g, id), x = m[id]; return { id, x: x.x, z: x.z, vx: x.vx, vz: x.vz, c: x.c, reac: reac(id), gauche: gaucher(g, id), zone: zones[id] }; }), g.surface, { service: !!sv }); if (r) { m[r.j].but = r.but; m[r.j].reac = reac(r.j); } }
  else if (!k.let && k.raison === 'dehors') { const id = adv[0], x = m[id]; x.but = [B.borne((x.x + k.p[0]) / 2, -5, 5), x.z]; }                     // la balle sort : on la regarde filer
  const h = r && !estIa(g, r.j) && la(ctx, r.j); g.coup = { n: ++g.n, t0: tc, j, camp, s, b: f.b, service: !!sv, essai: sv?.essai, type, main, nom, q: f.q, e: Math.round(e * 1000) / 1000, v: f.v, f: Math.round(geste.f * 100) / 100, l: geste.l || 0, c: geste.c || 0, effet: B.nomEffet({ l: geste.l || 0, c: geste.c || 0 }), g: f.g, frappes: g.frappes, auto: !humain, m, rec: r && { j: r.j, t: r.t, p: r.p, type: r.type, main: r.main, gene: r.gene, manque: r.manque, entrant: r.entrant, h: !!h }, issue: { bon: k.bon, let: k.let || undefined, raison: k.raison, t: k.t, t2: k.t2, p: k.p } }; g.geste = null; if (sv) g.sv = { ...sv, fait: true };
  passerA(ctx, g, g.practice ? 'practice' : 'echange', 0, () => {}); const dans = (t) => tc + t * 1000 - heure(ctx), perdu = 1 - camp; if (g.practice && !h) return plus(ctx, g, dans(k.t) + T.ESSAI, () => essai(ctx, g));
  if (k.let) return plus(ctx, g, dans(k.t), () => { g.res = { let: true, raison: 'Let' }; passerA(ctx, g, 'point', T.LET, () => servir(ctx, g, sv.essai)); });
  if (!k.bon) return plus(ctx, g, dans(k.t), () => { if (sv && sv.essai === 1) { g.res = { faute: true, raison: k.raison === 'filet' ? 'Filet' : 'Faute' }; return passerA(ctx, g, 'point', T.FAUTE, () => servir(ctx, g, 2)); } marquer(ctx, g, perdu, sv ? 'Double faute' : k.raison === 'filet' ? 'Dans le filet' : 'Dehors', null); });
  const gagne = () => plus(ctx, g, dans(Math.min(k.t2, k.t + 1.6)), () => { const ace = sv && !g.touche; marquer(ctx, g, camp, ace ? 'Ace !' : 'Coup gagnant', j, ace); });
  if (!r || r.manque) return gagne();
  if (!h) { const d = B.decider(g.niveau, { p: r.p, s: -s, type: r.type, adv: M.camps[camp].map((id) => { const q = B.course(m[id], r.t, g.surface); return { x: q.x, z: q.z }; }), double: g.double, gene: r.gene, entrant: r.entrant, frappes: g.frappes, rnd: Math.random }); const t = r.t + Math.max(0, d.e) * 0.5; return plus(ctx, g, dans(t) - T.AVANCE, () => frapper(ctx, g, r.j, d.geste, d.e, tc + t * 1000)); }
  // un humain doit frapper : on attend son geste jusqu'à la fin de la fenêtre, plus le temps du réseau
  const limite = r.t + B.TIMING.tard * B.FENETRES[g.aide] + T.GRACE / 1000, n = g.coup.n; plus(ctx, g, dans(limite), () => { if (g.coup?.n !== n || g.geste) return; g.coup = { ...g.coup, rate: true }; if (g.practice) return plus(ctx, g, T.ESSAI, () => essai(ctx, g)); gagne(); });
}
// le geste d'un joueur : e = avance (−) ou retard (+), en secondes, sur le contact idéal
function geste(ctx, g, pid, p) {
  const t = Number(p.at), now = heure(ctx), nb = (v, a, b) => { v = Number(v); return Number.isFinite(v) ? Math.max(a, Math.min(b, v)) : 0; }, x = { f: nb(p.f, 0.05, 1.2), d: nb(p.d, -1, 1), g: choix(p.g, ['coup', 'lob', 'amorti'], 'coup'), l: nb(p.l, -1, 1), c: nb(p.c, -1, 1) }, fen = B.FENETRES[g.aide]; if (!Number.isFinite(t) || Math.abs(t - now) > 1500) return { quiet: true };
  const S = sert(g), sv = S?.j === pid && S.toss && !S.ia ? S : null, r = !S && ['echange', 'practice'].includes(g.phase) && g.coup?.rec?.h && g.coup.rec.j === pid && !g.coup.rate ? g.coup.rec : null; if ((!sv && !r) || g.geste) return { quiet: true };
  // la direction du geste est celle de l'image : on la ramène à celle du joueur
  if (p.vue && Math.sign(p.vue) !== coteDe(g, pid)) { x.d = -x.d; x.c = -x.c; } const tc = sv ? sv.tc : g.coup.t0 + r.t * 1000, e = (t - tc) / 1000; if (B.juger(e, fen) == null) return { quiet: true };
  g.muets = 0; g.geste = { j: pid, n: sv ? sv.n : g.coup.n }; const reel = tc + Math.max(0, Math.min(0.2, e)) * 1000, f = () => frapper(ctx, g, pid, x, e, reel); if (sv) { const n = ++g.tok; ctx.schedule(Math.max(0, reel - now - T.AVANCE), () => { if (g.tok === n) f(); }); } else plus(ctx, g, reel - now - T.AVANCE, f); return { quiet: true };
}

// ─── Le point ───
function marquer(ctx, g, camp, raison, j, ace = false) {
  g.muets = (g.muets || 0) + 1; const M = g.M, enjeu = M.enjeu(), r = M.point(camp), G = {}, st = g.stats[j]; if (st && j) { if (ace) { st.aces++; gain(G, j, PTS.ACE, 'Ace'); } else st.gagnants++; } for (const id of jouant(g)) { if (g.stats[id]) g.stats[id].echange = Math.max(g.stats[id].echange, g.frappes); if (id in g.scores && campDe(g, id) === camp) { gain(G, id, PTS.POINT, 'Point'); if (r.jeu) gain(G, id, PTS.JEU, 'Jeu'); if (r.match) gain(G, id, PTS.MATCH, 'Match gagné 🏆'); } } applyGains(g.scores, G);
  g.res = { camp, raison, j, ace, frappes: g.frappes, jeu: r.jeu, set: r.set, match: r.match, tb: r.tb, brk: r.brk, change: r.change, enjeu: enjeu?.quoi, annonce: r.jeu ? '' : M.annonce((c) => nomCamp(ctx, g, c)) }; for (const id of jouant(g)) if (!estIa(g, id) && campDe(g, id) === camp) ctx.buzz(id, r.jeu ? [60, 50, 60, 50, 140] : [50, 40, 50]);
  if (!r.match) { const p = g.pos; placer(g); g.res.pos = g.pos; g.pos = p; }
  passerA(ctx, g, 'point', r.match ? T.POINT + 1200 : r.change ? T.CHANGE : r.jeu ? T.JEU : T.POINT, () => {
    // plus personne ne touche son téléphone depuis douze points : le camp en tête gagne, sinon un tie-break sans relance ne finirait jamais
    if (!r.match && g.muets >= 12 && !jouant(g).some((id) => estIa(g, id))) { const v = [M.gagnes, M.jeux, M.pts].map((x) => x[0] - x[1]).find(Boolean) || (camp ? -1 : 1); while (M.fini == null) M.point(v > 0 ? 0 : 1); }
    return M.fini != null ? finMatch(ctx, g) : servir(ctx, g, 1);
  });
}
const nomCamp = (ctx, g, c) => g.M.camps[c].map((id) => g.cb[id]?.nom.split(' ').pop() || ctx.player?.(id)?.name || '').join(' et ');
function finMatch(ctx, g) { const c = g.M.fini; B.gagner(g.tab, g.tour, g.prochain, c, g.M.texte()); g.dernier = { camp: c ? g.match.b : g.match.a, score: g.M.texte() }; passerA(ctx, g, 'finmatch', T.FINMATCH, () => suivant(ctx, g)); }

// ─── L'entraînement ─── une machine envoie des balles, chacun à son tour ; une fois sur quatre, on travaille le service. Rien ne compte.
function essai(ctx, g, attente = 0) {
  const l = g.players.filter((id) => la(ctx, id)); if (!l.length) return passerA(ctx, g, 'practice', 3000, () => essai(ctx, g)); g.nEssai = (g.nEssai || 0) + 1; const j = l[Math.floor((g.nEssai - 1) / (l.length > 1 ? 2 : 4)) % l.length], service = l.length > 1 ? Math.floor((g.nEssai - 1) / 2 / l.length) % 3 === 2 : g.nEssai % 4 === 0;
  g.double = false; g.cb = { machine: { nom: 'La machine', graine: 0, machine: true } }; g.M = { camps: [[j], ['machine']], cote: () => 1 }; g.geste = null; g.frappes = 0; g.lance = 0; g.pos = { [j]: { x: service ? 1 : 0, z: B.L + (service ? 0.42 : 0.7), vx: 0, vz: 0 }, machine: { x: 0, z: -B.L + 1, vx: 0, vz: 0 } };
  if (service) { g.coup = null; g.sv = { n: ++g.n, j, camp: 0, r: 'machine', cote: 1, essai: 1, toss: null, fin: heure(ctx) + 9000 }; passerA(ctx, g, 'practice', 0, () => {}); return plus(ctx, g, 9000, () => { if (!g.sv?.toss && sert(g)) essai(ctx, g); }); }
  g.sv = null; const k = g.nEssai, f = { f: 0.2 + Math.min(0.2, k * 0.01), d: k < 4 ? 0.2 : (Math.random() - 0.5) * 1.1, g: 'coup', l: 0.35 }; passerA(ctx, g, 'practice', 0, () => {}); plus(ctx, g, attente + 500, () => { const tc = heure(ctx) + 300; g.coup = { rec: { type: 'coup', main: 1, gene: 0, entrant: 20 }, t0: tc, m: {} }; g.vol = { P: [[0, 1, -B.L + 1.3], [0, 1, -B.L + 1.3]], V: [], E: [] }; const pos = g.pos; g.coup.m = Object.fromEntries(Object.entries(pos).map(([id, p]) => [id, { ...p, but: [p.x, p.z], reac: 9, c: { v: 1, a: 1 } }])); frapper(ctx, g, 'machine', f, 0, tc); });
}

function onAction(ctx, g, pid, type, payload, { isHost }) {
  if (!(pid in g.scores)) return { error: 'Tu ne participes pas à cette partie' };
  if (type === 'ready') { if (practiceReady(ctx, g, pid)) preparer(ctx, g); return; }
  if (type === 'main') { g.gauchers[pid] = payload === 'gauche'; return; }
  if (['intro', 'practice'].includes(g.phase) && isHost) { const R = { epreuve: ['auto', ...Object.keys(TAILLES)], equipe: ['auto', 'simple', 'double'], format: Object.keys(B.FORMATS), surface: Object.keys(B.SURFACES), niveau: Object.keys(B.NIVEAUX), aide: Object.keys(B.FENETRES) }; if (R[type]) { if (R[type].includes(payload)) g[type] = payload; return; } if (type === 'partie') return preparer(ctx, g); }
  if (type === 'next' && isHost) { if (g.phase === 'intro') { g.practice = true; g.ready = []; g.players = active(ctx, g).map((p) => p.id); essai(ctx, g, 2600); return; } if (g.phase === 'practice') return preparer(ctx, g); if (['tableau', 'entree', 'finmatch'].includes(g.phase)) return g.suite(); return { quiet: true }; }
  if (type === 'lancer') { const s = sert(g); if (!s || s.j !== pid || s.toss || s.ia) return { quiet: true }; return lancerBalle(ctx, g); }
  if (type === 'frappe' && payload) return geste(ctx, g, pid, payload); return { quiet: true };
}
function onPlayersChanged(ctx, g) {
  if (g.phase === 'practice' && allReady(ctx, g)) return preparer(ctx, g);
  if (g.phase === 'service' && g.sv && !g.sv.ia && !g.sv.toss && !la(ctx, g.sv.j)) { const n = g.sv.n; plus(ctx, g, T.ABSENT, () => { if (g.sv?.n === n && !la(ctx, g.sv.j)) lancerBalle(ctx, g, true); }); }
}
function stateFor(ctx, g) {
  const s = { phase: g.phase, t: heure(ctx), scores: g.scores, participants: Object.keys(g.scores), practice: !!g.practice, ready: g.ready || [], players: g.players, epreuve: g.epreuve, equipe: g.equipe, format: g.format, surface: g.surface, niveau: g.niveau, aide: g.aide, cb: g.cb, gauchers: g.gauchers, prevu: reglage(g, Math.max(1, active(ctx, g).length)), round: g.tour };
  if (g.tab) { s.camps = g.camps; s.double = g.double; s.tab = g.phase === 'echange' ? undefined : g.tab; s.tour = g.tour; s.prochain = g.prochain; s.vainqueur = g.vainqueur; s.dernier = g.dernier; }
  if (g.M && !['end', 'tableau', 'intro'].includes(g.phase)) Object.assign(s, { match: g.practice ? null : g.match, joueurs: g.M.camps, score: g.M.vue?.(), cote: g.M.cote(), pos: g.pos, sv: g.sv, coup: g.coup, res: g.phase === 'point' ? g.res : null }); if (g.phase === 'end') s.awards = g.awards; return s;
}
module.exports = {
  id: 'tennis', color: '#c8553d', name: 'Le Tennis', emoji: '🎾', tagline: 'Ton téléphone est la raquette : tout est dans le timing.',
  description: 'Un vrai match de tennis en 3D, sur terre battue, gazon, court dur ou en nocturne. Ton joueur court tout seul : toi, tu frappes en balançant le téléphone. Le moment, la vitesse et le poignet font le coup : lift, amorti, lob, smash, passing. Simple, double ou tournoi jusqu\'à 16.',
  minPlayers: 1, maxPlayers: 8, duration: '5 à 40 min',
  options: [
    { key: 'epreuve', label: 'Épreuve', default: 'auto', choices: [{ value: 'auto', label: 'Automatique', hint: 'Un match, ou un tournoi si vous êtes nombreux.' }, { value: 'match', label: 'Un match', hint: 'Une seule rencontre.' }, { value: 't4', label: 'Tournoi à 4', hint: 'Demi-finales et finale.' }, { value: 't8', label: 'Tournoi à 8', hint: 'Trois tours.' }, { value: 't16', label: 'Tournoi à 16', hint: 'Quatre tours, comme un grand.' }] },
    { key: 'equipe', label: 'Équipes', default: 'auto', choices: [{ value: 'auto', label: 'Automatique', hint: 'Simple à un ou deux joueurs, double à partir de trois.' }, { value: 'simple', label: 'Simple', hint: 'Un contre un.' }, { value: 'double', label: 'Double', hint: 'Deux contre deux. L\'ordinateur complète.' }] },
    { key: 'format', label: 'Durée', default: 'rapide', choices: [{ value: 'eclair', label: 'Tie-break', hint: 'Premier à 7 points : 3 minutes.' }, { value: 'rapide', label: 'Set court', hint: 'Premier à 3 jeux : 5 à 10 minutes.' }, { value: 'set', label: 'Un set', hint: 'Premier à 6 jeux.' }, { value: 'officiel', label: 'Officiel', hint: 'Deux sets gagnants.' }] },
    { key: 'surface', label: 'Court', default: 'terre', choices: [{ value: 'terre', label: 'Terre battue', hint: 'Lent, avec des rebonds hauts.' }, { value: 'gazon', label: 'Gazon', hint: 'Rapide, avec des rebonds bas.' }, { value: 'dur', label: 'Court dur', hint: 'Équilibré.' }, { value: 'nuit', label: 'Nocturne', hint: 'Court dur sous les projecteurs.' }] },
    { key: 'niveau', label: 'Ordinateur', default: 'pro', choices: [{ value: 'amateur', label: 'Amateur', hint: 'Il court moins vite et fait des fautes.' }, { value: 'pro', label: 'Pro', hint: 'Il varie ses coups.' }, { value: 'legende', label: 'Légende', hint: 'Il anticipe et monte au filet.' }] },
    { key: 'aide', label: 'Timing', default: 'large', choices: [{ value: 'large', label: 'Tolérant', hint: 'Pour découvrir le jeu.' }, { value: 'normale', label: 'Normal', hint: 'Il faut frapper au bon moment.' }, { value: 'serree', label: 'Exigeant', hint: 'Au centième près.' }] },
  ],
  create, onAction, onPlayersChanged, stateFor, _test: { T, PTS, reglage },
};
