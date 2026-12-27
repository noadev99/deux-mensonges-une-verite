// ─────────────────────────────────────────────────────────────────────────────
// 🎪 Le Funambule — bataille en 3D au-dessus du vide
// Chacun a sa plateforme volante, sa bille et son canon. On penche le téléphone
// pour garder la bille, on tire quand le canon passe devant quelqu'un.
// Le SERVEUR calcule tout (voir _arene.js) : billes, tirs, chocs, événements,
// éliminations. L'écran partagé affiche l'arène et les téléphones sont des
// manettes ; sans écran partagé, chaque téléphone affiche l'arène lui-même.
// Ici : manches, classement, points.
// ─────────────────────────────────────────────────────────────────────────────
const { gain, applyGains, awards, active, initScores, practiceReady, allReady, shuffle } = require('./_utils');
const { creerPartie, DT } = require('./_arene');

const COUNTDOWN = 5000, FETE = 6000, MAX = 16;
const PLACE_PTS = [100, 60, 40, 20, 10];
const KO_PTS = 20;             // par adversaire dont la bille tombe après un de nos tirs
const ARENES = [{ name: 'Au-dessus des nuages', ciel: 'jour' }, { name: 'Le grand couchant', ciel: 'couchant' }, { name: 'La nuit des canons', ciel: 'nuit' }];
const ROBOTS = ['Boulon', 'Rouage', 'Bidule', 'Turbine', 'Pixel', 'Ressort', 'Écrou', 'Circuit', 'Manivelle', 'Piston', 'Voltage', 'Antenne', 'Gadget', 'Zinc', 'Bobine'];

function create(ctx) {
  const { scores, stats } = initScores(ctx, ['wins', 'time', 'push', 'tirs']);
  return { scores, stats, n: ctx.rounds(3), round: 0, phase: 'intro', players: Object.keys(scores), niveau: ctx.option('niveau') || 'normal', grille: Number(ctx.option('robots')) || 0 };
}

function lancer(ctx, g, essai) {
  g.practice = essai; g.ready = []; g.result = null; g.falls = {}; g.pushes = {}; g.finA = 0; g.phase = 'play';
  g.players = active(ctx, g).map((p) => p.id);
  g.robots = shuffle(ROBOTS).slice(0, Math.max(0, Math.min(MAX, g.grille) - g.players.length)).map((nom, i) => ({ id: `robot-${i}`, nom, graine: Math.floor(Math.random() * 1000) }));
  g.arene = essai ? { name: 'Entraînement', ciel: 'jour' } : ARENES[(g.round - 1) % ARENES.length];
  const S = g.sim = creerPartie({ ids: g.players, robots: g.robots.map((r) => r.id), niveau: g.niveau, manche: g.round || 1, essai, debut: essai ? -3 : -COUNTDOWN / 1000 });
  g.cle = `${Date.now()}`; g.ordre = S.ordre; g.armes = S.armes();
  let avant = Date.now(), reste = 0, tic = 0;
  ctx.boucle(25, () => {
    if (g.sim !== S || g.phase !== 'play') return 'stop';
    const now = Date.now(); reste = Math.min(0.2, reste + (now - avant) / 1000); avant = now; while (reste >= DT) { S.avancer(); reste -= DT; }
    let etat = ''; const evts = S.evts.splice(0);
    for (const e of evts) {
      if (e.e === 'impact') for (const id of e.touches) ctx.buzz(id, [90]);
      if (e.e === 'souffle') ctx.buzz(e.sur, [140]);
      if (e.e === 'arme') { g.armes[e.id] = [e.arme, e.n]; if (e.n) ctx.buzz(e.id, [40, 40, 40]); etat = 'doux'; }
      if (e.e === 'evt') etat = 'doux';
      if (e.e === 'retour') etat = 'doux';
      if (e.e === 'sorti') { sortir(ctx, g, e); etat = 'doux'; }
      if (e.e === 'fin') { g.finA = Date.now(); for (const id of e.gagnants) ctx.buzz(id, [80, 60, 80, 60, 200]); etat = 'doux'; }
    }
    // une image de la partie : 40 par seconde pour un écran partagé, 20 s'il faut l'envoyer à beaucoup de téléphones.
    // Elle part avant les événements : un envoi « léger » est sauté si la ligne est déjà occupée.
    if (tic++ % (ctx.destinataires() > 2 ? 2 : 1) === 0) ctx.flux('arene', { k: g.cle, i: S.image() }, true);
    if (evts.length) ctx.flux('arene', { k: g.cle, e: evts });
    if (g.finA && Date.now() - g.finA > FETE) { finishRound(ctx, g); return 'etat'; }
    return etat;
  });
}
function sortir(ctx, g, e) {
  ctx.buzz(e.id, [300, 90, 300]); if (e.par) ctx.buzz(e.par, [70, 50, 70]); if (g.practice) return;
  g.falls[e.id] = Math.max(0, Math.round(e.t * 1000)); if (e.par) g.pushes[e.par] = (g.pushes[e.par] || 0) + 1;
}
const startPractice = (ctx, g) => lancer(ctx, g, true);
const startRound = (ctx, g) => { g.round++; lancer(ctx, g, false); };

function finishRound(ctx, g) {
  if (g.phase !== 'play') return;
  const S = g.sim, left = S.vivants(), duree = Math.max(0, Math.round(S.t * 1000) - (g.finA ? Date.now() - g.finA : 0));
  // encore en jeu d'abord (ex æquo si plusieurs), puis les derniers tombés ; tombés au même instant = ex æquo
  const groupes = left.length ? [left] : []; let t = null;
  for (const s of S.sortis.slice().reverse()) { if (s.t === t) groupes[groupes.length - 1].push(s.id); else groupes.push([s.id]); t = s.t; }
  const ranking = [], rangs = {}, gains = {};
  for (const l of groupes) { const place = ranking.length; for (const id of l) { rangs[id] = place + 1; if (PLACE_PTS[place] && id in g.scores) gain(gains, id, PLACE_PTS[place], left.includes(id) ? 'Encore en jeu à la fin 🎪' : `${place + 1 === 1 ? '1er' : `${place + 1}ᵉ`} (bille tombée à ${((g.falls[id] || 0) / 1000).toFixed(1).replace('.', ',')} s)`); } ranking.push(...l); }
  for (const [id, n] of Object.entries(g.pushes)) if (id in g.scores) { gain(gains, id, n * KO_PTS, `${n} bille${n > 1 ? 's' : ''} éjectée${n > 1 ? 's' : ''} 💥`); g.stats[id].push += n; }
  for (const id of left) g.falls[id] = duree;
  for (const id of groupes[0] || []) if (g.stats[id]) g.stats[id].wins++;
  for (const id of g.players) if (g.stats[id]) { g.stats[id].time += Math.round((g.falls[id] || 0) / 1000); g.stats[id].tirs += S.J.get(id)?.reussis || 0; }
  applyGains(g.scores, gains);
  g.result = { ranking, rangs, left, winners: groupes[0] || [], falls: { ...g.falls }, gains, pushes: { ...g.pushes } }; g.sim = null; g.phase = 'roundEnd';
}

// commandes d'un téléphone : x, y (déjà tournés dans le repère de l'arène), n = nombre d'appuis sur TIRER, r = retard de l'image vue par le joueur
function onCtl(g, pid, c) { if (g.phase === 'play' && g.sim && c) g.sim.commander(pid, c.x, c.y, c.n, Number.isFinite(c.r) ? c.r : undefined); }

function onAction(ctx, g, pid, type, payload, { isHost }) {
  if (!(pid in g.scores)) return { error: 'Tu ne participes pas à cette partie' };
  if (type === 'ready') { if (practiceReady(ctx, g, pid)) startRound(ctx, g); return; }
  if (type === 'next' && isHost) {
    if (g.phase === 'intro') return startPractice(ctx, g);
    if (g.phase === 'play' && g.practice) return startRound(ctx, g);
    if (g.phase === 'play') return finishRound(ctx, g);           // arrêter la manche
    if (g.phase === 'roundEnd') {
      if (g.round < g.n) return startRound(ctx, g);
      g.phase = 'end';
      g.awards = awards(g.stats, [
        ['wins', 'Équilibriste', '🎪', 'a gagné le plus de manches'],
        ['time', 'Nerfs d\'acier', '🧘', 'a tenu le plus longtemps au total (secondes)'],
        ['push', 'Terreur des billes', '💥', 'a fait tomber le plus de billes adverses'],
        ['tirs', 'Œil de lynx', '🎯', 'a touché le plus de fois'],
      ]);
      ctx.endGame(g.scores);
    }
  }
}

function stateFor(ctx, g, pid) {
  const S = g.phase === 'play' ? g.sim : null, falls = g.falls || {};
  const s = {
    phase: g.phase, round: g.round, totalRounds: g.n, scores: g.scores, participants: Object.keys(g.scores),
    players: g.players || [], robots: g.robots || [], ordre: g.ordre || [], practice: !!g.practice, ready: g.ready || [], arene: g.arene || null, cle: g.cle || null,
    fallen: Object.keys(falls), pushes: g.pushes || {}, armes: g.armes || {}, fini: !!g.finA,
    me: g.players?.includes(pid) ? (pid in falls ? 'out' : S && g.practice && S.J.get(pid)?.mort ? 'chute' : 'play') : 'wait',
  };
  if (S) { s.goIn = Math.max(0, Math.round(-S.t * 1000)); s.monde = { ...S.M, evts: S.M.evts.filter((e) => e.fin > S.t) }; s.image = S.image(); }
  if (g.phase === 'roundEnd') s.result = g.result;
  if (g.phase === 'end') s.awards = g.awards;
  return s;
}

module.exports = {
  id: 'funambule', color: '#9c6bff', name: 'Le Funambule', emoji: '🎪',
  tagline: 'Garde ta bille en équilibre… et dégomme celles des autres au canon !',
  description: 'Bataille en 3D au-dessus du vide : penche ton téléphone pour garder ta bille sur ta plateforme, tire au canon pour faire tomber celles des autres. Le dernier en jeu gagne. Sur la télé, ou directement sur les téléphones.',
  minPlayers: 1, maxPlayers: MAX, duration: '8 min',
  realtime: true,      // les téléphones envoient leur inclinaison et leurs tirs en direct
  keyboard: true,      // un joueur peut jouer au clavier sur l'ordi de la télé
  options: [{
    key: 'robots', label: 'Adversaires robots', default: '6',
    choices: [{ value: '0', label: 'Aucun', hint: 'seulement les joueurs' }, { value: '6', label: 'Jusqu\'à 6', hint: 'des robots complètent l\'arène' }, { value: '10', label: 'Jusqu\'à 10', hint: 'des robots complètent l\'arène' }, { value: '16', label: 'Jusqu\'à 16', hint: 'l\'arène est pleine' }],
  }, {
    key: 'niveau', label: 'Niveau des robots', default: 'normal',
    choices: [{ value: 'facile', label: 'Tranquille', hint: 'ils tombent vite' }, { value: 'normal', label: 'Normal', hint: 'ils tiennent bien' }, { value: 'difficile', label: 'Équilibristes', hint: 'très peu d\'erreurs' }],
  }],
  create, onAction, onCtl, stateFor,
  // quelqu'un part : à l'entraînement les autres sont peut-être tous prêts ; en jeu, sa bille tombe
  onPlayersChanged(ctx, g) {
    if (g.phase !== 'play') return;
    if (g.practice) { if (allReady(ctx, g)) startRound(ctx, g); return; }
    for (const id of g.players) if (!(id in g.falls) && !ctx.player(id)) g.sim?.retirer(id);
  },
};
