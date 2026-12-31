// ─────────────────────────────────────────────────────────────────────────────
// ⚔️ Le Duel des samouraïs — tournoi à élimination directe, deux combattants à la fois.
//   tableau : l'arbre du tournoi et l'annonce des prochains combattants
//   entree  : les deux samouraïs avancent ; chacun se met en garde avec son téléphone
//   compte  : 3, 2, 1, DUEL !
//   combat  : l'un attaque, l'autre pare. L'attaque a deux temps : l'ARMÉ (la lame se prépare, l'attaquant peut
//             encore changer de direction ou retenir son coup), puis la FRAPPE. Le défenseur place sa GARDE du côté d'où vient la lame :
//             en haut, à sa gauche ou à sa droite. Son téléphone est suivi en continu ; seule compte sa position à l'instant du contact.
//   manche  : un coup est passé ; final : dernier coup du duel, au ralenti
// Une parade inverse les rôles, et chaque échange est plus rapide que le précédent : un duel ne peut pas s'éterniser.
// Le serveur est seul arbitre. Les gestes sont datés par le téléphone, à l'heure du serveur, pour que le réseau ne compte pas.
// Une feinte n'est jamais annoncée : tant qu'elle n'est pas retirée, elle ressemble en tout point à une vraie attaque.
// ─────────────────────────────────────────────────────────────────────────────
const { shuffle, gain, applyGains, awards, active, initScores, practiceReady, allReady } = require('./_utils');

const DIRS = ['haut', 'gauche', 'droite'];
const T = {
  TABLEAU: 7500, ENTREE_MIN: 4600, ENTREE_MAX: 22000, COMPTE: 3700, REPRISE: 1700,
  D0: 1050, D_PAS: 70, D_MIN: 640,        // durée d'une attaque, de l'armé à l'impact ; elle raccourcit à chaque échange
  ENGAGE: 0.5,                             // au-delà de cette part, la lame est partie : plus de changement possible
  DETOUR: 0.62,                            // après un changement de direction, il reste cette part avant l'impact
  SOUPLE: 60, RETARD: 90, PARFAIT: 200,    // la garde doit être en place au contact, à quelques centièmes près ; parfaite si elle vient d'y arriver
  ATTENTE: 200,                            // après l'impact, on attend un geste retardé par le réseau
  HESITE: 8000, PAREE: 1050, PARFAITE: 1900, MANCHE: 4200, FINAL: 11500, CHRONO: 90000, RETOUR: 20000,
};
const PTS = { DUEL: 100, TOUCHE: 20, PARFAITE: 10, CHAMPION: 150 };
const TOURS = { 1: 'Finale', 2: 'Demi-finale', 4: 'Quart de finale', 8: 'Huitième de finale' };
const RONINS = ['Kenshin', 'Tomoe', 'Musashi', 'Hanzō', 'Nobu', 'Akemi', 'Jūbei', 'Ayame', 'Ryōma', 'Sayuri', 'Kojirō', 'Hisame', 'Daichi', 'Yuki', 'Raiden', 'Chiyo'];
const TEINTES = ['#7d2b2b', '#2b4a7d', '#3b6b45', '#6b4a86', '#8a6a24', '#2f6f73', '#7a4530', '#555b6e'];
const CIELS = ['couchant', 'crepuscule', 'aube'];

const puissance = (n) => { let k = 2; while (k < n) k *= 2; return k; };
const suivante = (x, l) => l[Math.floor(Math.random() * l.length)] ?? x;
const autreDir = (d) => suivante(null, DIRS.filter((x) => x !== d));

function create(ctx) {
  const { scores, stats } = initScores(ctx, ['duels', 'touches', 'parades', 'parfaites', 'feintes']);
  return { phase: 'intro', scores, stats, players: Object.keys(scores), taille: ctx.option?.('taille') || 'auto', ciel: ctx.option?.('ambiance') || 'auto', arbre: null, r: 0, m: -1, tok: 0, nc: 0, cb: {}, c: null, nDuel: 0 };
}

// ─── Tournoi ───
// nombre de places : celui choisi par l'hôte, ou le plus petit tableau qui contient tout le monde. Seul, on affronte trois rōnins.
function places(g, n) {
  const voulu = Number(g.taille) || 0;
  return Math.min(16, Math.max(voulu, n <= 1 ? 4 : puissance(n)));
}
function preparerTournoi(ctx, g) {
  g.practice = false;
  const ids = shuffle(active(ctx, g).map((p) => p.id)), N = places(g, ids.length), nM = N / 2;
  const robots = ids.length === 1 || Number(g.taille) > 0;     // sinon, les places vides sont des exemptions
  g.cb = Object.fromEntries(ids.map((id) => [id, { ia: false }]));
  const noms = shuffle(RONINS), entrants = [...ids];
  if (robots) for (let i = 0; entrants.length < N; i++) { const id = `ia-${i}`; g.cb[id] = { ia: true, nom: noms[i], couleur: TEINTES[i % TEINTES.length], graine: 20 + i }; entrants.push(id); }
  // un joueur par match tant que c'est possible, et les premiers loin les uns des autres
  const bits = Math.log2(nM), ordre = Array.from({ length: nM }, (_, i) => { let v = 0; for (let b = 0; b < bits; b++) if (i & (1 << b)) v |= 1 << (bits - 1 - b); return v; });
  const premier = Array.from({ length: nM }, () => ({ a: null, b: null, w: null, pts: null }));
  entrants.forEach((id, i) => { const k = premier[ordre[i % nM]]; if (i < nM) k.a = id; else k.b = id; });
  g.arbre = [premier]; for (let n = nM / 2; n >= 1; n /= 2) g.arbre.push(Array.from({ length: n }, () => ({ a: null, b: null, w: null, pts: null })));
  g.r = 0; g.m = -1; g.nDuel = 0; g.champion = null;
  g.total = g.arbre.flat().length;
  prochain(ctx, g);
}
const estIa = (g, id) => !!g.cb[id]?.ia;
const la = (ctx, g, id) => estIa(g, id) || active(ctx, g).some((p) => p.id === id);
function avancer(g, r, m, id) { const s = g.arbre[r + 1]?.[m >> 1]; if (s) s[m % 2 ? 'b' : 'a'] = id; else g.champion = id; }
function gagneMatch(g, k, r, m, id, pts) { k.w = id; k.pts = pts || null; avancer(g, r, m, id); }

// cherche le prochain duel à jouer ; règle au passage les exemptions, les absents et les duels entre rōnins
function prochain(ctx, g) {
  for (;;) {
    g.m++;
    if (g.m >= g.arbre[g.r].length) { g.r++; g.m = 0; }
    if (g.r >= g.arbre.length) return finir(ctx, g);
    const k = g.arbre[g.r][g.m]; if (k.w) continue;
    if (!k.a && !k.b) { k.w = null; continue; }
    if (!k.a || !k.b) { gagneMatch(g, k, g.r, g.m, k.a || k.b); continue; }
    if (estIa(g, k.a) && estIa(g, k.b)) { const w = Math.random() < 0.5 ? k.a : k.b, x = Math.random() < 0.5 ? 0 : 1; gagneMatch(g, k, g.r, g.m, w, { [k.a]: w === k.a ? 2 : x, [k.b]: w === k.b ? 2 : x }); continue; }
    const A = la(ctx, g, k.a), B = la(ctx, g, k.b);
    if (!A && !B) { gagneMatch(g, k, g.r, g.m, Math.random() < 0.5 ? k.a : k.b); k.forfait = true; continue; }
    if (!A || !B) { gagneMatch(g, k, g.r, g.m, A ? k.a : k.b); k.forfait = true; continue; }
    break;
  }
  const k = g.arbre[g.r][g.m], finale = g.r === g.arbre.length - 1;
  g.nDuel++;
  g.c = { a: k.a, b: k.b, pts: { [k.a]: 0, [k.b]: 0 }, but: finale ? 3 : 2, finale, manche: 1, att: null, def: null, echange: 0, vite: 1, etape: 'garde', coup: null, parade: null, tenues: {}, issue: null, vainqueur: null, prets: {}, reste: T.CHRONO, subite: false, gains: null };
  const tok = ++g.tok; g.phase = 'tableau';
  ctx.schedule(T.TABLEAU, () => { if (g.tok === tok && g.phase === 'tableau') entrer(ctx, g); });
}

function entrer(ctx, g) {
  const c = g.c; g.phase = 'entree'; g.entreeAt = Date.now(); c.prets = {};
  const tok = ++g.tok;
  ctx.schedule(T.ENTREE_MIN, () => { if (g.tok === tok) essayer(ctx, g); });
  ctx.schedule(T.ENTREE_MAX, () => { if (g.tok === tok && g.phase === 'entree') compter(ctx, g); });
}
const essayer = (ctx, g) => { const c = g.c; if (g.phase === 'entree' && !g.absent && Date.now() - g.entreeAt >= T.ENTREE_MIN - 20 && [c.a, c.b].every((id) => estIa(g, id) || c.prets[id])) compter(ctx, g); };
function compter(ctx, g) {
  const c = g.c; g.phase = 'compte'; g.compteAt = Date.now();
  if (!c.att) roles(c, Math.random() < 0.5 ? c.a : c.b);
  const tok = ++g.tok;
  ctx.schedule(T.COMPTE, () => { if (g.tok === tok) garde(ctx, g, 0); });
}
const roles = (c, att) => { c.att = att; c.def = att === c.a ? c.b : c.a; };

// ─── Combat ───
// en mort subite, chaque échange va encore plus vite : une bonne garde ne peut pas durer toujours
const duree = (c) => Math.round(Math.max(T.D_MIN - (c.subite ? Math.min(220, c.echange * 20) : 0), T.D0 - T.D_PAS * c.echange) * c.vite * (c.finale ? 0.95 : 1) * (c.subite ? 0.9 : 1));
const pause = (c) => { if (c.tourne) { c.reste = Math.max(0, c.reste - (Date.now() - c.tourne)); c.tourne = 0; } };
function garde(ctx, g, delai) {
  const c = g.c; g.phase = 'combat'; c.etape = 'garde'; c.coup = null; c.issue = null; c.pretAt = Date.now() + delai; baisser(g);
  if (!c.tourne) c.tourne = Date.now() + delai;
  const tok = ++g.tok;
  // le temps est écoulé : le meneur gagne ; à égalité, le prochain coup décide
  const reste = c.reste - (Date.now() - c.tourne);
  if (!c.subite) { if (reste <= 0) return tempsEcoule(ctx, g); ctx.schedule(reste, () => { if (g.tok === tok) tempsEcoule(ctx, g); }); }
  ctx.schedule(delai + T.HESITE, () => { if (g.tok === tok) { c.issue = { type: 'hesite', qui: c.att, n: ++g.nc }; c.etape = 'impact'; const t2 = ++g.tok; ctx.schedule(1100, () => { if (g.tok === t2) { roles(c, c.def); garde(ctx, g, 250); } }); } });
  if (estIa(g, c.att)) iaAttaque(ctx, g, tok, delai);
}
function tempsEcoule(ctx, g) {
  const c = g.c, d = c.pts[c.a] - c.pts[c.b]; c.reste = 0; pause(c); c.reste = 0;
  if (d) { c.issue = { type: 'temps', n: ++g.nc }; return gagner(ctx, g, d > 0 ? c.a : c.b, 'temps'); }
  c.subite = true; c.but = c.pts[c.a] + 1; garde(ctx, g, 1500);
}

function attaquer(ctx, g, dir, feinte) {
  const c = g.c, D = duree(c), t = Date.now();
  c.etape = 'coup'; c.coup = { n: ++g.nc, dir, at: t, d: D, impact: t + D, engage: t + D * T.ENGAGE, avant: null, arret: null, secret: !!feinte };
  programmer(ctx, g);
  if (estIa(g, c.def)) iaDefend(ctx, g);
}
// changement de direction pendant l'armé : l'impact est repoussé, le défenseur a juste le temps de corriger s'il regarde la lame
function detourner(ctx, g, dir, feinte) {
  const c = g.c, k = c.coup, t = Date.now();
  k.avant = k.dir; k.dir = dir; k.detour = t; k.impact = t + Math.round(k.d * T.DETOUR); k.engage = t; k.secret = !!feinte; k.n2 = ++g.nc;
  programmer(ctx, g);
  if (estIa(g, c.def)) iaDefend(ctx, g);
}
function programmer(ctx, g) {
  const c = g.c, k = c.coup, tok = ++g.tok, t = Date.now();
  if (k.secret) return void ctx.schedule(Math.max(0, k.avant ? k.d * 0.28 : k.engage - t), () => { if (g.tok === tok) retirer(ctx, g); });
  ctx.schedule(k.impact - t, () => { if (g.tok !== tok) return; if (bonneParade(c)) return impact(ctx, g); ctx.schedule(T.ATTENTE, () => { if (g.tok === tok) impact(ctx, g); }); });
}
// la feinte est retenue : l'attaquant garde la main et peut repartir presque aussitôt, pendant que l'autre a peut-être paré dans le vide
function retirer(ctx, g) {
  const c = g.c, k = c.coup; k.arret = Date.now(); c.feintes = (c.feintes || 0) + 1; c.derniereFeinte = k.arret;
  c.etape = 'garde'; c.pretAt = Date.now() + 160;
  const tok = ++g.tok;
  ctx.schedule(T.HESITE, () => { if (g.tok === tok) { c.issue = { type: 'hesite', qui: c.att, n: ++g.nc }; c.etape = 'impact'; const t2 = ++g.tok; ctx.schedule(1100, () => { if (g.tok === t2) { roles(c, c.def); garde(ctx, g, 250); } }); } });
  if (estIa(g, c.att)) iaAttaque(ctx, g, tok, 120, true);
}

// ─── La garde : pour chaque combattant, les dernières positions de son sabre et l'heure où il y est arrivé (dir null : au repos) ───
const tenir = (c, id, dir, at) => { const l = (c.tenues[id] = c.tenues[id] || []), d = l[l.length - 1]; if (d && d.dir === dir) return; l.push({ dir, at: d ? Math.max(d.at, at) : at }); if (l.length > 8) l.shift(); };
const tenue = (c, id, t = Date.now()) => { const l = c.tenues[id] || []; for (let i = l.length - 1; i >= 0; i--) if (l[i].at <= t) return l[i].dir; return null; };
// les rōnins baissent leur garde entre deux échanges
const baisser = (g) => { for (const id of [g.c.a, g.c.b]) if (estIa(g, id)) tenir(g.c, id, null, Date.now()); };
// la garde du défenseur couvrait-elle le bon côté au moment du contact ?
function bonneParade(c) {
  const k = c.coup, l = c.tenues[c.def] || []; if (!k) return null;
  return l.find((x, i) => x.dir === k.dir && x.at <= k.impact + T.RETARD && (l[i + 1]?.at ?? Infinity) >= k.impact - T.SOUPLE) || null;
}
function defendre(ctx, g, dir, at) {
  const c = g.c; tenir(c, c.def, dir, at); c.parade = { n: ++g.nc, dir, at };
  if (c.etape === 'coup' && !c.coup.secret && Date.now() >= c.coup.impact && bonneParade(c)) { impact(ctx, g); return; }
  if (!estIa(g, c.def)) return { quiet: true };                          // la position d'une personne arrive déjà aux écrans en direct
}
function impact(ctx, g) {
  const c = g.c, k = c.coup, p = bonneParade(c), st = g.stats; if (g.phase !== 'combat' || c.etape !== 'coup') return;
  c.etape = 'impact'; const tok = ++g.tok;
  if (p) {
    const parfaite = p.at >= k.impact - T.PARFAIT;
    c.issue = { type: parfaite ? 'parfaite' : 'paree', dir: k.dir, qui: c.def, n: ++g.nc, ecart: Math.round(k.impact - p.at) };
    if (st[c.def]) { st[c.def].parades++; if (parfaite) st[c.def].parfaites++; }
    c.parfaites = c.parfaites || {}; if (parfaite) c.parfaites[c.def] = (c.parfaites[c.def] || 0) + 1;
    c.echange++; c.vite = parfaite ? 0.84 : 1;                           // parade parfaite : la riposte part plus vite
    ctx.schedule(parfaite ? T.PARFAITE : T.PAREE, () => { if (g.tok === tok) { roles(c, c.def); garde(ctx, g, 200); } });
    return;
  }
  c.pts[c.att]++; pause(c);
  const g0 = tenue(c, c.def, k.impact), tard = (c.tenues[c.def] || []).some((x) => x.dir === k.dir && x.at > k.at), rate = tard ? 'temps' : g0 ? 'direction' : 'rien';
  const feinte = !!k.avant || (c.derniereFeinte && k.at - c.derniereFeinte < 1500);
  if (st[c.att]) { st[c.att].touches++; if (feinte) st[c.att].feintes++; }
  c.issue = { type: 'touche', dir: k.dir, qui: c.att, n: ++g.nc, rate, feinte: !!feinte };
  if (c.pts[c.att] >= c.but) return gagner(ctx, g, c.att, 'touche');
  g.phase = 'manche';
  ctx.schedule(T.MANCHE, () => { if (g.tok === tok) reprendre(ctx, g); });
}
// manche suivante : celui qui vient d'être touché attaque
function reprendre(ctx, g) { const c = g.c; c.manche++; c.echange = 0; c.vite = 1; c.parade = null; roles(c, c.def); garde(ctx, g, T.REPRISE); }

function gagner(ctx, g, id, raison) {
  const c = g.c; g.phase = 'final'; c.etape = 'impact'; c.vainqueur = id; c.raison = raison; c.gains = {}; pause(c);
  const k = g.arbre[g.r][g.m]; if (raison === 'forfait') k.forfait = true;
  gagneMatch(g, k, g.r, g.m, id, { ...c.pts });
  for (const x of [c.a, c.b]) {
    if (estIa(g, x)) continue;
    if (c.pts[x]) gain(c.gains, x, c.pts[x] * PTS.TOUCHE, `Coups portés × ${c.pts[x]}`);
    if (c.parfaites?.[x]) gain(c.gains, x, c.parfaites[x] * PTS.PARFAITE, `Parades parfaites × ${c.parfaites[x]}`);
    if (x === id) { gain(c.gains, x, PTS.DUEL, 'Duel gagné'); g.stats[x].duels++; if (c.finale) gain(c.gains, x, PTS.CHAMPION, 'Champion du tournoi 🏯'); }
  }
  applyGains(g.scores, c.gains);
  const tok = ++g.tok;
  ctx.schedule(raison === 'touche' ? T.FINAL : 5500, () => { if (g.tok === tok) prochain(ctx, g); });
}
function finir(ctx, g) {
  g.phase = 'end'; g.tok++;
  g.awards = awards(g.stats, [
    ['parfaites', 'Lame parfaite', '✨', 'a réussi le plus de parades parfaites'],
    ['feintes', 'Maître des feintes', '🎭', 'a trompé le plus souvent son adversaire'],
    ['parades', 'Mur d\'acier', '🛡️', 'a paré le plus de coups'],
    ['touches', 'Sabre rapide', '⚔️', 'a porté le plus de coups'],
  ]);
  ctx.endGame(g.scores);
}

// ─── Rōnins : joueurs du serveur, de plus en plus adroits au fil du tournoi ───
const force = (g) => Math.min(1, 0.35 + g.r * 0.18 + (g.arbre.length < 3 ? 0.1 : 0));
function iaAttaque(ctx, g, tok, delai, suite = false) {
  const f = force(g), t = delai + (suite ? 120 + Math.random() * 500 : 900 + Math.random() * 2600);
  ctx.schedule(t, () => { if (g.tok !== tok || g.phase !== 'combat' || g.c.etape !== 'garde') return; const d = tenue(g.c, g.c.def); attaquer(ctx, g, d && Math.random() < 0.35 + f * 0.4 ? autreDir(d) : suivante(null, DIRS), !suite && Math.random() < 0.18 + f * 0.25); const k = g.c.coup, t2 = g.tok; if (!k.secret && Math.random() < 0.1 + f * 0.22) ctx.schedule(k.d * 0.36, () => { if (g.tok === t2 && !k.avant) detourner(ctx, g, autreDir(k.dir), false); }); });
}
function iaDefend(ctx, g) {
  const c = g.c, k = c.coup, f = force(g), n = k.n2 || k.n, t = Date.now(), trompe = k.avant ? 0.5 : 1;
  if (k.secret && Math.random() > 0.55 - f * 0.25) return;                                      // il n'a pas mordu à la feinte
  const juste = Math.random() < (0.5 + f * 0.42 - c.echange * 0.05) * trompe, dir = juste ? k.dir : Math.random() < 0.6 ? autreDir(k.dir) : null;
  if (!dir) return;
  const quand = k.secret ? k.d * (0.36 + Math.random() * 0.1) : k.impact - t - (juste ? 60 + Math.random() * 330 : 120 + Math.random() * 300);
  ctx.schedule(Math.max(60, quand), () => { if (g.phase === 'combat' && c.coup === k && (k.n2 || k.n) === n && c.def && estIa(g, c.def)) defendre(ctx, g, dir, Date.now()); });
}

// ─── Actions ───
function onAction(ctx, g, pid, type, payload, { isHost }) {
  if (!(pid in g.scores)) return { error: 'Tu ne participes pas à cette partie' };
  if (type === 'ready') { if (practiceReady(ctx, g, pid)) preparerTournoi(ctx, g); return; }
  if (type === 'taille' && isHost && ['intro', 'practice'].includes(g.phase)) { if (['auto', '4', '8', '16'].includes(String(payload))) g.taille = String(payload); return; }
  if (type === 'tournoi' && isHost && ['intro', 'practice'].includes(g.phase)) return preparerTournoi(ctx, g);
  if (type === 'next' && isHost) {
    if (g.phase === 'intro') { g.practice = true; g.ready = []; g.players = active(ctx, g).map((p) => p.id); g.phase = 'practice'; return; }
    if (g.phase === 'practice') return preparerTournoi(ctx, g);
    if (g.phase === 'tableau') return entrer(ctx, g);
    if (g.absent) return forfait(ctx, g);
    if (g.phase === 'entree') return compter(ctx, g);
    if (g.phase === 'final') return prochain(ctx, g);
    return { quiet: true };
  }
  const c = g.c; if (!c || (pid !== c.a && pid !== c.b)) return { quiet: true };
  if (type === 'pret' && g.phase === 'entree') { if (!!c.prets[pid] === !!payload) return { quiet: true }; c.prets[pid] = !!payload; essayer(ctx, g); return; }
  // position de la garde, envoyée à chaque changement ; elle compte même avant d'être défenseur, car on peut déjà être au bon endroit
  if (type === 'garde') {
    const dir = payload?.dir ?? null, now = Date.now(); if (dir !== null && !DIRS.includes(dir)) return { quiet: true };
    const at = Number.isFinite(payload?.at) ? Math.max(now - 400, Math.min(now, payload.at)) : now;
    if (g.phase === 'combat' && !g.absent && pid === c.def && c.etape !== 'impact') return defendre(ctx, g, dir, at);
    tenir(c, pid, dir, at); return { quiet: true };
  }
  if (type === 'geste') {
    if (g.phase !== 'combat' || g.absent) return { quiet: true };
    const dir = payload?.dir, now = Date.now(); if (!DIRS.includes(dir)) return { quiet: true };
    const at = Number.isFinite(payload.at) ? Math.max(now - 400, Math.min(now, payload.at)) : now;
    if (pid === c.def) return { quiet: true };
    if (c.etape === 'garde') { if (now < c.pretAt) return { quiet: true }; return attaquer(ctx, g, dir, payload.feinte); }
    if (c.etape === 'coup' && !c.coup.avant && dir !== c.coup.dir && at <= c.coup.engage + 40) return detourner(ctx, g, dir, payload.feinte);
    return { quiet: true };
  }
  return { quiet: true };
}

const EN_DUEL = ['entree', 'compte', 'combat', 'manche'];
function forfait(ctx, g) {
  const c = g.c, A = la(ctx, g, c.a), B = la(ctx, g, c.b); g.absent = null;
  gagner(ctx, g, A || !B ? c.a : c.b, 'forfait');
}
function onPlayersChanged(ctx, g) {
  if (g.phase === 'practice' && allReady(ctx, g)) return preparerTournoi(ctx, g);
  const c = g.c; if (!c || !EN_DUEL.includes(g.phase)) return;
  const parti = [c.a, c.b].find((id) => !la(ctx, g, id));
  if (parti && !g.absent) {                                   // téléphone endormi ou page rechargée : on arrête le combat et on lui laisse le temps de revenir
    g.absent = parti; pause(c); c.coup = null; c.etape = 'garde'; const tok = ++g.tok;
    ctx.schedule(T.RETOUR, () => { if (g.tok === tok && g.absent) forfait(ctx, g); });
  } else if (!parti && g.absent) { g.absent = null; c.tenues = {}; c.parade = null; c.echange = 0; entrer(ctx, g); }
}

function stateFor(ctx, g, pid) {
  const cb = {}; for (const [id, x] of Object.entries(g.cb)) if (x.ia) cb[id] = x;
  const s = { phase: g.phase, t: Date.now(), scores: g.scores, participants: Object.keys(g.scores), practice: !!g.practice, ready: g.ready || [], players: g.players, taille: g.taille, places: g.arbre ? g.arbre[0].length * 2 : places(g, active(ctx, g).length), cb, round: g.nDuel, ciel: g.ciel !== 'auto' ? g.ciel : CIELS[Math.max(0, g.nDuel - 1) % CIELS.length] };
  if (g.arbre) { s.arbre = g.arbre.map((l) => l.map((k) => ({ a: k.a, b: k.b, w: k.w, pts: k.pts, forfait: !!k.forfait }))); s.r = g.r; s.m = g.m; s.tour = TOURS[g.arbre[g.r]?.length] || ''; s.champion = g.champion; }
  if (g.c && !['intro', 'practice', 'end'].includes(g.phase)) {
    const c = g.c, k = c.coup;
    s.c = { a: c.a, b: c.b, pts: c.pts, but: c.but, finale: c.finale, manche: c.manche, att: c.att, def: c.def, etape: c.etape, echange: c.echange, prets: [c.a, c.b].filter((id) => estIa(g, id) || c.prets[id]), subite: c.subite, reste: c.reste, tourne: g.phase === 'combat' ? c.tourne || 0 : 0, pretAt: c.pretAt, parade: c.parade, issue: c.issue, vainqueur: c.vainqueur, raison: c.raison, me: pid === c.a || pid === c.b ? 'duel' : 'watch', role: pid === c.att ? 'attaque' : pid === c.def ? 'defense' : null };
    // jamais « secret » : une feinte ne se reconnaît qu'une fois retenue
    if (k) s.c.coup = { n: k.n, dir: k.dir, at: k.at, d: k.d, impact: k.impact, avant: k.avant, detour: k.detour || null, arret: k.arret };
    if (g.phase === 'compte') s.c.compteAt = g.compteAt;
    if (g.phase === 'final') s.c.gains = c.gains;
    s.absent = g.absent || null;
  }
  if (g.phase === 'end') s.awards = g.awards;
  return s;
}

module.exports = {
  id: 'samourai', color: '#b3362b', name: 'Le Duel des samouraïs', emoji: '⚔️',
  tagline: 'Sous les cerisiers en fleurs, ton téléphone est un katana : frappe, feinte, et pare du bon côté.',
  description: 'Tournoi de sabre en 3D : l\'attaquant frappe de haut en bas, à gauche ou à droite avec un vrai geste, l\'autre place son sabre du côté d\'où vient la lame. À deux joueurs, l\'écran se partage : chacun voit le duel derrière son samouraï. Feintes, parades parfaites, élimination directe jusqu\'à la finale. Seul, tu affrontes des rōnins.',
  minPlayers: 1, maxPlayers: 16, duration: '10 min',
  options: [
    { key: 'taille', label: 'Tournoi', default: 'auto', choices: [
      { value: 'auto', label: 'Juste nous', hint: 'Le tableau s\'adapte au nombre de joueurs. Seul, tu affrontes trois rōnins.' },
      { value: '4', label: '4 combattants', hint: 'Les places libres sont prises par des rōnins, joués par l\'ordinateur.' },
      { value: '8', label: '8 combattants', hint: 'Les places libres sont prises par des rōnins, joués par l\'ordinateur.' },
      { value: '16', label: '16 combattants', hint: 'Les places libres sont prises par des rōnins, joués par l\'ordinateur.' }] },
    { key: 'ambiance', label: 'Lumière', default: 'auto', choices: [
      { value: 'auto', label: 'Variée 🎲', hint: 'La lumière change à chaque duel.' },
      { value: 'couchant', label: 'Couchant 🌇', hint: 'Fin de journée, rouge et orangée.' },
      { value: 'crepuscule', label: 'Crépuscule 🏮', hint: 'Le soleil a disparu, les lanternes éclairent la cour.' },
      { value: 'aube', label: 'Brume 🌫️', hint: 'Lumière dorée dans une brume épaisse.' }] },
  ],
  create, onAction, onPlayersChanged, stateFor,
  _test: { T, PTS, DIRS, places, bonneParade, duree, tenue },
};
