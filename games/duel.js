// ─────────────────────────────────────────────────────────────────────────────
// 🤠 Le Duel de cowboys
// Deux duellistes face à face, bras le long du corps, haut du téléphone vers le sol.
//   place : chacun prend position (le téléphone vérifie le bras et mémorise son angle)
//   aim   : préparation, puis silence de durée imprévisible. Bouger = faux départ
//   fire  : « FEU ! » → le premier qui lève le bras jusqu'à l'horizontale (90°) tire
//   result: victoire, défaite, paris, historique
// Le temps est mesuré PAR LE TÉLÉPHONE (depuis l'affichage du signal), pour que la
// qualité du réseau ne compte pas. Les spectateurs parient sur le gagnant.
// ─────────────────────────────────────────────────────────────────────────────
const { shuffle, gain, applyGains, awards, active, initScores, practiceReady, allReady } = require('./_utils');

const POSE_MIN = 4200, POSE_MAX = 25000; // entrée en scène, puis on attend que les deux bras soient en position
const READY_MS = 2400;            // « Préparez-vous… » : lever le bras ici fait seulement recommencer la mise en place
const WAIT_MIN = 2000, WAIT_MAX = 6500;
const RETOUR_MS = 25000;          // délai laissé à un adversaire déconnecté
const FIRE_MS = 4000;             // temps max pour dégainer après le signal
const MIN_RT = 90;                // geste commencé plus tôt que ça après le signal = anticipation = faux départ
const GRACE_MS = 450;             // après le premier tir, on attend si l'autre a tiré avant (réseau plus lent)
const CIELS = ['couchant', 'midi', 'orage'];
const PTS = { WIN: 100, BET: 30 };

function create(ctx) {
  const { scores, stats } = initScores(ctx, ['wins', 'early', 'bets']);
  const ids = Object.keys(scores);
  const n = ctx.rounds(ids.length <= 2 ? 5 : Math.min(12, Math.max(6, ids.length)));
  return { scores, stats, n, round: 0, tok: 0, duels: Object.fromEntries(ids.map((id) => [id, 0])), best: {}, histo: [], ciel: ctx.option?.('ambiance') || 'auto', phase: 'intro', players: ids };
}

function startPractice(ctx, g) {
  g.practice = true;
  g.ready = [];
  g.players = active(ctx, g).map((p) => p.id);
  g.phase = 'practice';
}

// les deux joueurs présents qui ont fait le moins de duels (au hasard en cas d'égalité)
function pickPair(ctx, g) {
  const ids = shuffle(active(ctx, g).map((p) => p.id)).sort((a, b) => g.duels[a] - g.duels[b]);
  return ids.slice(0, 2);
}

function nextDuel(ctx, g) {
  g.practice = false;
  const pair = pickPair(ctx, g);
  if (pair.length < 2) return endGame(ctx, g);
  g.round++;
  pair.forEach((id) => g.duels[id]++);
  g.cur = { pair, bets: {}, rt: {}, depart: {}, early: [], poses: {}, reprises: 0, winner: null, result: null };
  prendrePlace(ctx, g);
}

// chacun met le bras le long du corps ; le duel ne commence que quand les deux sont prêts
function prendrePlace(ctx, g) {
  g.phase = 'place';
  const tok = ++g.tok;
  g.placeAt = Date.now();
  ctx.schedule(POSE_MIN, () => { if (g.tok === tok) essayerViser(ctx, g); });
  ctx.schedule(POSE_MAX, () => { if (g.tok === tok && g.phase === 'place') viser(ctx, g); });
}
const essayerViser = (ctx, g) => {
  if (g.phase === 'place' && Date.now() - g.placeAt >= (g.cur.reprises ? 900 : POSE_MIN) - 20 && g.cur.pair.every((id) => g.cur.poses[id])) viser(ctx, g);
};

function viser(ctx, g) {
  g.phase = 'aim';
  const tok = ++g.tok;
  const wait = READY_MS + WAIT_MIN + Math.random() * (WAIT_MAX - WAIT_MIN);
  g.armedAt = Date.now() + READY_MS;
  ctx.schedule(wait, () => {
    if (g.tok !== tok || g.phase !== 'aim') return;
    g.phase = 'fire';
    g.fireAt = Date.now();
    ctx.schedule(FIRE_MS, () => { if (g.tok === tok && g.phase === 'fire') resolve(ctx, g); });
  });
}

function fauxDepart(ctx, g, pid) {
  g.cur.early.push(pid);
  g.stats[pid].early++;
  ctx.buzz(pid, [300]);
  resolve(ctx, g);
}

function resolve(ctx, g) {
  if (!['place', 'aim', 'fire'].includes(g.phase)) return;
  g.tok++;
  const c = g.cur, [a, b] = c.pair;
  let winner = null, why = '';
  if (c.early.length === 2) why = 'Deux faux départs : personne ne gagne 🤦';
  else if (c.early.length === 1) { winner = c.pair.find((id) => id !== c.early[0]); why = 'early'; }
  else {
    const ra = c.rt[a], rb = c.rt[b];
    if (ra == null && rb == null) why = 'Personne n\'a dégainé 😴';
    else if (rb == null || (ra != null && ra < rb)) winner = a;
    else if (ra == null || rb < ra) winner = b;
    else why = 'Égalité parfaite !';
  }
  const gains = {};
  if (winner) {
    gain(gains, winner, PTS.WIN, c.early.length ? 'Duel gagné (faux départ de l\'adversaire)' : `Plus rapide : ${c.rt[winner]} ms ⚡`);
    g.stats[winner].wins++;
    for (const [id, pick] of Object.entries(c.bets)) if (pick === winner) { gain(gains, id, PTS.BET, 'Bon pari 💰'); g.stats[id].bets++; }
  }
  for (const id of c.pair) if (c.rt[id] != null && !c.early.includes(id)) g.best[id] = Math.min(g.best[id] ?? Infinity, c.rt[id]);
  applyGains(g.scores, gains);
  c.winner = winner;
  c.why = why;
  c.gains = gains;
  g.histo.push({ pair: c.pair, winner, rt: c.early.length ? null : c.rt[winner] ?? null, early: c.early.length > 0 });
  g.phase = 'result';
}

function endGame(ctx, g) {
  g.phase = 'end';
  g.tok++;
  const fast = Object.entries(g.best).sort((x, y) => x[1] - y[1])[0];
  g.awards = [
    ...awards(g.stats, [
      ['wins', 'La gâchette la plus rapide', '🤠', 'a gagné le plus de duels'],
      ['bets', 'Parieur avisé', '💰', 'a fait le plus de bons paris'],
      ['early', 'Doigt nerveux', '😬', 'a fait le plus de faux départs'],
    ]),
    ...(fast ? [{ title: 'Réflexe record', emoji: '⚡', desc: 'meilleur temps de réaction (ms)', value: fast[1], winners: [fast[0]] }] : []),
  ];
  ctx.endGame(g.scores);
}

function onAction(ctx, g, pid, type, payload, { isHost }) {
  if (!(pid in g.scores)) return { error: 'Tu ne participes pas à cette partie' };
  if (type === 'ready') { if (practiceReady(ctx, g, pid)) nextDuel(ctx, g); return; }
  const c = g.cur;
  if (type === 'bet' && (g.phase === 'place' || g.phase === 'aim')) {
    if (c.pair.includes(pid) || !c.pair.includes(payload)) return { quiet: true };
    c.bets[pid] = payload;
    return;
  }
  if (!c?.pair.includes(pid) && type !== 'next') return { quiet: true };
  // bras le long du corps et immobile (ou plus en position)
  if (type === 'pose' && g.phase === 'place') {
    c.poses[pid] = !!payload;
    essayerViser(ctx, g);
    return;
  }
  // le bras s'est levé avant le signal (vu par le téléphone)
  // at : début du geste à l'heure du serveur. L'écran a pu afficher « FEU ! » avant que ce téléphone soit prévenu : ce n'est pas un faux départ.
  if (type === 'early' && (g.phase === 'aim' || g.phase === 'fire')) {
    if (c.early.includes(pid) || pid in c.rt) return { quiet: true };
    const now = Date.now(), at = Number.isFinite(payload?.at) ? Math.max(now - 2000, Math.min(now, payload.at)) : now;
    if (g.phase === 'fire' && at >= g.fireAt + MIN_RT) return { quiet: true };
    if (g.phase === 'aim' && at < g.armedAt) {       // encore la préparation : on reprend place, sans punir
      if (c.reprises >= 3) return { quiet: true };
      c.reprises++; c.poses[pid] = false;
      return prendrePlace(ctx, g);
    }
    return fauxDepart(ctx, g, pid);
  }
  // tir : { rt : bras à 90°, depart : début du geste } en ms depuis le signal
  if (type === 'draw' && (g.phase === 'aim' || g.phase === 'fire')) {
    if (c.early.includes(pid) || pid in c.rt) return { quiet: true };
    if (g.phase === 'aim') return Date.now() < g.armedAt ? { quiet: true } : fauxDepart(ctx, g, pid);
    const rt = Math.round(Number(payload?.rt ?? payload)), depart = Math.round(Number(payload?.depart ?? rt));
    if (!Number.isFinite(rt) || !(depart >= MIN_RT) || rt < depart) return fauxDepart(ctx, g, pid); // il avait anticipé
    c.rt[pid] = Math.min(rt, FIRE_MS);
    c.depart[pid] = depart;
    if (c.pair.every((id) => id in c.rt)) return resolve(ctx, g);
    const tok = g.tok;
    ctx.schedule(GRACE_MS, () => { if (g.tok === tok && g.phase === 'fire') resolve(ctx, g); });
    return;
  }
  if (type === 'next' && isHost) {
    if (g.phase === 'intro') return startPractice(ctx, g);
    if (g.phase === 'practice') return nextDuel(ctx, g);
    if (g.phase === 'place') return g.attente ? endGame(ctx, g) : viser(ctx, g);
    if (g.phase === 'aim' || g.phase === 'fire') return resolve(ctx, g);
    if (g.phase === 'result') return g.round >= g.n ? endGame(ctx, g) : nextDuel(ctx, g);
  }
}

function onPlayersChanged(ctx, g) {
  if (g.phase === 'practice' && allReady(ctx, g)) return nextDuel(ctx, g);
  // l'adversaire est revenu (page rechargée, téléphone réveillé) : on refait le duel
  if (g.attente && active(ctx, g).length >= 2) { g.attente = false; return nextDuel(ctx, g); }
  if (g.attente) return;
  // un duelliste s'en va pendant le duel : on l'annule et on en relance un autre
  if (['place', 'aim', 'fire'].includes(g.phase) && !g.cur.pair.every((id) => active(ctx, g).some((p) => p.id === id))) {
    g.cur.pair.forEach((id) => { g.duels[id] = Math.max(0, g.duels[id] - 1); });
    g.round--;
    if (active(ctx, g).length >= 2) return nextDuel(ctx, g);
    // plus qu'un seul joueur : on lui laisse le temps de revenir avant d'arrêter la partie
    g.attente = true; g.phase = 'place'; g.cur.poses = {};
    const tok = ++g.tok;
    ctx.schedule(RETOUR_MS, () => { if (g.tok === tok && g.attente) endGame(ctx, g); });
  }
}

function stateFor(ctx, g, pid) {
  const s = {
    phase: g.phase, round: g.round, totalRounds: g.n, scores: g.scores, participants: Object.keys(g.scores),
    practice: !!g.practice, ready: g.ready || [], players: g.players || [],
    histo: g.histo, ciel: g.ciel !== 'auto' ? g.ciel : CIELS[Math.max(0, g.round - 1) % CIELS.length],
  };
  if (g.cur && g.phase !== 'practice') {
    const c = g.cur;
    s.cur = { pair: c.pair, bets: Object.keys(c.bets).length, myBet: c.bets[pid] ?? null, me: c.pair.includes(pid) ? 'duel' : 'watch', drew: pid in c.rt || c.early.includes(pid), poses: c.pair.filter((id) => c.poses[id]), tirs: Object.keys(c.rt), reprises: c.reprises };
    // pendant « aim », on n'envoie PAS l'heure du signal (sinon on pourrait tricher)
    if (g.phase === 'aim') s.cur.armIn = Math.max(0, g.armedAt - Date.now());
    if (g.phase === 'fire') s.cur.fireAt = g.fireAt;          // seulement une fois le signal donné
    if (g.phase === 'result') Object.assign(s.cur, { winner: c.winner, why: c.why, rt: c.rt, depart: c.depart, early: c.early, betsList: c.bets, gains: c.gains });
  }
  if (g.phase === 'end') { s.awards = g.awards; s.best = g.best; }
  return s;
}

module.exports = {
  id: 'duel',
  color: '#d98a3a',
  name: 'Le Duel de cowboys',
  emoji: '🤠',
  tagline: 'Face à face dans une rue du Far West : au signal « FEU ! », lève le bras à l’horizontale. Pas avant !',
  description: 'Duels de réflexes en 3D : bras le long du corps, on attend le signal, le premier dont le bras arrive à 90° tire. Ton cow-boy suit ton bras. Les spectateurs parient.',
  minPlayers: 2,
  maxPlayers: 12,
  duration: '6 min',
  options: [{
    key: 'ambiance', label: 'Ambiance', default: 'auto',
    choices: [
      { value: 'auto', label: 'Variée 🎲', hint: 'La lumière change à chaque duel.' },
      { value: 'couchant', label: 'Coucher de soleil 🌅', hint: 'Lumière rasante et longues ombres.' },
      { value: 'midi', label: 'Plein midi ☀️', hint: 'Le désert écrasé de soleil.' },
      { value: 'orage', label: 'Nuit d\'orage 🌩️', hint: 'Lune, lanternes et éclairs au loin.' },
    ],
  }],
  create,
  onAction,
  onPlayersChanged,
  stateFor,
  _test: { MIN_RT, FIRE_MS, READY_MS, POSE_MIN, GRACE_MS, RETOUR_MS },
};
