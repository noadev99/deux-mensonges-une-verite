// ─────────────────────────────────────────────────────────────────────────────
// ⛳ Le Golf — parcours en 3D, le téléphone est le club.
// Le TÉLÉPHONE détecte la frappe (puissance, direction, hauteur) et l'envoie ici.
// L'ÉCRAN calcule la trajectoire (public/golf/) et annonce où la balle s'arrête.
// Ici : le tour de jeu, les coups, les pénalités et les scores.
// ─────────────────────────────────────────────────────────────────────────────
const { gain, applyGains, awards, active, initScores, practiceReady, allReady } = require('./_utils');
const DONNEES = require('../public/golf/parcours/trous.json');
const CLUBS = require('../public/golf/clubs.json');

const PARCOURS = DONNEES.parcours;             // chaque parcours a 3 trous et son monde (public/golf/parcours/mondes.js)
const MAX_DESSUS = 5;                          // on relève sa balle à par + 5
const PAUSE = 1600;                            // le temps de voir où la balle s'est arrêtée
const borne = (v, a, b) => Math.max(a, Math.min(b, Number(v) || 0));
const distance = (T, x, z) => Math.hypot(T.trou[0] - x, T.trou[1] - z);

function create(ctx) {
  const { scores, stats } = initScores(ctx, ['birdies', 'onePutt', 'eau', 'long', 'ace']);
  // « surprise » : un parcours pas encore joué dans ce salon
  const P = PARCOURS.find((p) => p.id === ctx.option('parcours')) || ctx.fresh(PARCOURS, 1)[0];
  const n = Math.max(1, Math.min(P.trous.length, ctx.rounds(P.trous.length)));
  return { parcours: P.id, scores, stats, round: 0, totalRounds: n, phase: 'intro', cartes: {}, balles: {}, vols: {}, volId: 0, vent: { x: 0, z: 0 }, tour: null, aide: ctx.option('aide'), repere: ctx.option('repere') === 'oui' };
}

const parcours = (g) => PARCOURS.find((p) => p.id === g.parcours);
const trou = (g) => (g.practice ? DONNEES.essai : parcours(g).trous[g.round - 1]);
const maxCoups = (g) => trou(g).par + MAX_DESSUS;

function poserDepart(g, pid, i = 0) {
  const T = trou(g), [x, z] = T.tees ? T.tees[i % T.tees.length] : T.depart;
  g.balles[pid] = { x, z, sol: 'depart', dist: distance(T, x, z), coups: 0, fini: false, dernier: null };
}

function startPractice(ctx, g) {
  g.practice = true; g.ready = []; g.players = active(ctx, g).map((p) => p.id);
  g.balles = {}; g.vols = {}; g.vent = { x: 0, z: 0 }; g.tour = null; g.debut = Date.now();
  g.players.forEach((id, i) => poserDepart(g, id, i));
  g.phase = 'play';
}

function startRound(ctx, g) {
  g.practice = false; g.ready = []; g.round++;
  g.players = Object.keys(g.scores).filter((id) => ctx.player(id));
  g.balles = {}; g.vols = {}; g.result = null; g.debut = Date.now();
  g.players.forEach((id) => poserDepart(g, id));
  const T = trou(g), a = Math.random() * Math.PI * 2, f = T.vent * (0.4 + Math.random() * 0.6);
  g.vent = { x: Math.round(Math.sin(a) * f * 10) / 10, z: Math.round(-Math.cos(a) * f * 10) / 10 };
  g.phase = 'play';
  g.tour = null; suivant(ctx, g);
}

// À qui le tour ? Au départ dans l'ordre, puis la balle la plus loin du trou joue d'abord.
function suivant(ctx, g) {
  const la = active(ctx, g).map((p) => p.id).filter((id) => g.players.includes(id));
  const reste = la.filter((id) => !g.balles[id].fini);
  if (!reste.length) {
    if (la.length) return finTrou(ctx, g);
    g.tour = null; return;                     // plus personne : on attend un retour
  }
  const depart = reste.filter((id) => g.balles[id].coups === 0);
  g.tour = depart.length
    ? depart.sort((a, b) => ordre(g, a) - ordre(g, b))[0]
    : reste.sort((a, b) => g.balles[b].dist - g.balles[a].dist)[0];
  ctx.buzz(g.tour, [60, 50, 60]);
}
// le premier à jouer change à chaque trou
const ordre = (g, id) => (g.players.indexOf(id) - (g.round - 1) + g.players.length * 9) % g.players.length;

const NOMS = { '-4': 'Condor', '-3': 'Albatros', '-2': 'Eagle', '-1': 'Birdie', 0: 'Par', 1: 'Bogey', 2: 'Double bogey', 3: 'Triple bogey' };
const nomScore = (coups, par) => (coups === 1 ? 'Trou en un' : NOMS[coups - par] || `${coups - par > 0 ? '+' : ''}${coups - par}`);

function finTrou(ctx, g) {
  const T = trou(g), gains = {}, lignes = [];
  for (const id of g.players) {
    const b = g.balles[id];
    if (!b.fini) { b.coups = maxCoups(g); b.abandon = true; }
    // 10 points pour le par, 2 de plus ou de moins par coup : le classement suit exactement le nombre de coups
    const pts = 10 - 2 * (b.coups - T.par);
    if (pts) gain(gains, id, pts, b.abandon ? 'Balle relevée' : `${nomScore(b.coups, T.par)} (${b.coups} coup${b.coups > 1 ? 's' : ''})`);
    if (!b.abandon && b.coups < T.par) g.stats[id].birdies++;
    if (!b.abandon && b.coups === 1) g.stats[id].ace++;
    (g.cartes[id] = g.cartes[id] || [])[g.round - 1] = b.coups;
    lignes.push({ id, coups: b.coups, nom: b.abandon ? 'Balle relevée' : nomScore(b.coups, T.par), ecart: b.coups - T.par });
  }
  applyGains(g.scores, gains);
  lignes.sort((a, b) => a.coups - b.coups);
  g.result = { lignes, gains, nom: T.nom, par: T.par };
  g.vols = {}; g.tour = null; g.phase = 'roundEnd';
}

// L'écran annonce la fin de la trajectoire
function onScreenEvent(ctx, g, type, p = {}) {
  if (g.phase !== 'play' || type !== 'arret') return false;
  const vol = g.vols[p?.pid], b = g.balles[p?.pid];
  if (!vol || vol.id !== p.id || vol.fini) return false;
  const T = trou(g), pid = p.pid;
  vol.fini = true;
  const eau = !!p.eau, dehors = !!p.dehors, dedans = !!p.dedans;
  const d = Math.round(borne(p.distance, 0, 600) * 10) / 10;
  b.dernier = { club: vol.coup.club, distance: d, dedans, eau, dehors, avant: b.dist };
  if (g.practice) {                            // la balle revient sur le tee, rien ne compte
    b.record = Math.max(b.record || 0, eau || dehors ? 0 : d);
    ctx.schedule(1200, () => { delete g.vols[pid]; }, () => true);
    return true;
  }
  if (eau || dehors) { b.coups++; g.stats[pid].eau += eau ? 1 : 0; }
  else g.stats[pid].long = Math.max(g.stats[pid].long, Math.round(d));
  if (dedans && vol.coup.club === 'putter' && b.dist > 4) g.stats[pid].onePutt++;
  b.x = borne(p.x, -900, 900); b.z = borne(p.z, -900, 900);
  b.sol = CLUBS.sols[p.sol] ? p.sol : 'rough';
  b.dist = dedans ? 0 : Math.round(distance(T, b.x, b.z) * 10) / 10;
  if (dedans) b.fini = true;
  else if (b.coups >= maxCoups(g)) { b.coups = maxCoups(g); b.fini = true; b.abandon = true; }
  ctx.buzz(pid, dedans ? [80, 60, 80, 60, 250] : [40]);
  const round = g.round;
  ctx.schedule(dedans ? 3200 : PAUSE, () => { if (g.phase === 'play' && g.round === round && !g.practice && g.vols[pid] === vol) { delete g.vols[pid]; suivant(ctx, g); } });
  return true;
}

function frapper(ctx, g, pid, p) {
  if (g.phase !== 'play' || !g.players.includes(pid)) return { quiet: true };
  if (g.vols[pid] || (!g.practice && (g.tour !== pid || g.balles[pid].fini))) return { quiet: true };
  const club = CLUBS.ordre.includes(p?.club) ? p.club : 'fer';
  const coup = { club, power: borne(p.power, 0.03, 1.1), face: borne(p.face, -14, 14), loft: borne(p.loft, -4, 4), aim: borne(p.aim, -90, 90) };
  if (!g.practice) g.balles[pid].coups++;
  g.vols[pid] = { id: ++g.volId, coup, fini: false };
}

function onAction(ctx, g, pid, type, payload, { isHost }) {
  if (!(pid in g.scores)) return { error: 'Tu ne participes pas à cette partie' };
  if (type === 'swing') return frapper(ctx, g, pid, payload);
  if (type === 'ready') { if (practiceReady(ctx, g, pid)) startRound(ctx, g); return; }
  if (type === 'relever' && !g.practice && g.phase === 'play' && g.tour && (g.tour === pid || isHost) && !g.vols[g.tour]) {
    const b = g.balles[g.tour]; b.coups = maxCoups(g); b.fini = true; b.abandon = true; suivant(ctx, g); return;
  }
  if (type === 'next' && isHost) {
    if (g.phase === 'intro') startPractice(ctx, g);
    else if (g.phase === 'play' && g.practice) startRound(ctx, g);
    else if (g.phase === 'play') finTrou(ctx, g);
    else if (g.phase === 'roundEnd') {
      if (g.round < g.totalRounds) return void startRound(ctx, g);
      g.phase = 'end';
      g.awards = awards(g.stats, [
        ['ace', 'Trou en un', '🤯', 'a rentré la balle du premier coup'],
        ['birdies', 'Chasseur de birdies', '🐦', 'est passé le plus souvent sous le par'],
        ['long', 'Gros frappeur', '💪', 'a envoyé la balle le plus loin (en mètres)'],
        ['onePutt', 'Main de velours', '🎯', 'a rentré le plus de longs putts'],
        ['eau', 'Ami des canards', '🦆', 'a mis le plus de balles à l\'eau'],
      ]);
      ctx.endGame(g.scores);
    }
  }
}

function stateFor(ctx, g, pid) {
  const { trous, ...P } = parcours(g);
  const s = {
    phase: g.phase, round: g.round, totalRounds: g.totalRounds, scores: g.scores, participants: Object.keys(g.scores),
    practice: !!g.practice, ready: g.ready || [], players: g.players || [], aide: g.aide, repere: !!g.repere,
    balles: g.balles, vols: g.vols, vent: g.vent, tour: g.tour, debut: g.debut, cartes: g.cartes,
    parcours: P, pars: trous.slice(0, g.totalRounds).map((t) => t.par),
  };
  if (g.phase === 'play') { const T = trou(g); s.trou = { nom: T.nom, par: T.par, i: g.practice ? -1 : g.round - 1, max: maxCoups(g) }; }
  if (pid) s.moi = g.phase === 'play' && g.players.includes(pid) ? (g.practice || g.tour === pid ? 'joue' : 'attend') : 'attend';
  if (g.phase === 'roundEnd') s.result = g.result;
  if (g.phase === 'end') s.awards = g.awards;
  return s;
}

function onPlayersChanged(ctx, g) {
  if (g.phase !== 'play') return;
  if (g.practice) { if (allReady(ctx, g)) startRound(ctx, g); return; }
  const present = (id) => ctx.player(id)?.connected;
  if (!g.tour) return void suivant(ctx, g);
  if (present(g.tour) || g.vols[g.tour]) return;
  const parti = g.tour, round = g.round;      // téléphone en veille : 10 s pour revenir avant de passer son tour
  ctx.schedule(10000, () => { if (g.phase === 'play' && g.round === round && g.tour === parti && !present(parti) && !g.vols[parti]) suivant(ctx, g); });
}

module.exports = {
  id: 'golf',
  color: '#4cc46a',
  name: 'Le Golf',
  emoji: '⛳',
  tagline: 'Ton téléphone est le club : fais un vrai swing !',
  description: 'Onze parcours en 3D sur l\'ordinateur, de la campagne à la Lune. Tu tiens ton téléphone comme un club, tu prends ton élan et tu frappes : ton personnage fait le même geste.',
  minPlayers: 1,
  maxPlayers: 4,
  duration: '10–20 min',
  realtime: true,
  requiresTv: true,
  options: [{
    key: 'parcours', label: 'Parcours', default: 'surprise',
    choices: [{ value: 'surprise', label: '🎲 Surprise', hint: 'Un parcours tiré au sort, si possible jamais joué' }, ...PARCOURS.map((p) => ({ value: p.id, label: `${p.emoji} ${p.nom}`, hint: p.desc }))],
  }, {
    key: 'aide', label: 'Précision du swing', default: 'normal',
    choices: [
      { value: 'facile', label: 'Facile', hint: 'La balle part presque toujours droit' },
      { value: 'normal', label: 'Normal', hint: 'Le poignet compte un peu' },
      { value: 'pro', label: 'Pro', hint: 'Le poignet compte beaucoup : slices garantis' },
    ],
  }, {
    key: 'repere', label: 'Repère de force', default: 'non',
    choices: [
      { value: 'non', label: 'Sans', hint: 'À toi de doser' },
      { value: 'oui', label: 'Avec', hint: 'Un trait jaune sur la barre montre la force à mettre' },
    ],
  }],
  create, onAction, onScreenEvent, onPlayersChanged, stateFor,
};
