// ─────────────────────────────────────────────────────────────────────────────
// 🪵 Gare aux rondins (l'ancien « Ring savonneux ») — épreuve de survie en 3D
// Le SERVEUR fait tourner la physique et a toujours raison : positions, sauts,
// rondins, collisions, éliminations (voir _rondins.js). Les téléphones envoient
// joystick + boutons ; l'écran partagé affiche la scène. Sans écran partagé,
// chaque téléphone l'affiche lui-même. Ici : manches, classement, points.
// ─────────────────────────────────────────────────────────────────────────────
const { gain, applyGains, awards, active, initScores, practiceReady, allReady, shuffle } = require('./_utils');
const { creerPartie } = require('./_rondins');

const ARENAS = [
  { id: 'radeau', name: 'Le radeau des nuages', ciel: 'jour' },
  { id: 'pierre', name: 'Le disque de pierre', ciel: 'couchant' },
  { id: 'bascule', name: 'La plateforme bonbon', ciel: 'bonbon' },
  { id: 'carrousel', name: 'Le carrousel', ciel: 'jour' },
  { id: 'finale', name: 'La grande finale', ciel: 'nuit' },
];
const PLACE_PTS = [5, 3, 1];   // 1er, 2e, 3e de la manche
const EJECT_PTS = 1;           // par joueur poussé dans le vide
const ROBOTS = ['Bûchette', 'Copeau', 'Pomme de Pin', 'Sciure', 'Brindille', 'Écorce', 'Gland'];
const MAX = 8;

function create(ctx) {
  const { scores, stats } = initScores(ctx, ['wins', 'jumps', 'ejections', 'falls']);
  const n = Math.max(1, ctx.rounds(ARENAS.length));
  // version courte : les premières plateformes + toujours la grande finale
  const arenas = n >= ARENAS.length ? ARENAS : [...ARENAS.slice(0, n - 1), ARENAS[ARENAS.length - 1]];
  return { scores, stats, round: 0, totalRounds: arenas.length, arenas, phase: 'intro', result: null, niveau: ctx.option('niveau') || 'normal', grille: Number(ctx.option('robots')) || 0 };
}

function lancer(ctx, g, essai) {
  g.practice = essai; g.ready = []; g.result = null; g.ejections = {}; g.temps = {}; g.groupes = [];
  g.players = active(ctx, g).map((p) => p.id);
  g.robots = essai ? [] : shuffle(ROBOTS).slice(0, Math.max(0, Math.min(MAX, g.grille) - g.players.length)).map((nom, i) => ({ id: `robot-${i}`, nom, graine: Math.floor(Math.random() * 1000) }));
  g.arena = essai ? { id: 'essai', name: 'Entraînement', ciel: 'jour' } : g.arenas[g.round - 1];
  g.tous = [...g.players, ...g.robots.map((r) => r.id)]; g.alive = [...g.tous];
  g.startedAt = Date.now(); g.phase = 'play'; g.finA = 0;
  const S = g.sim = creerPartie({ arene: g.arena.id, ids: g.players, robots: g.robots.map((r) => r.id), niveau: g.niveau, manche: g.round || 1, essai });
  let avant = Date.now(), tic = 0, retard = 0;
  ctx.boucle(25, () => {
    if (g.sim !== S || g.phase !== 'play') return 'stop';
    const now = Date.now(); retard = Math.min(0.2, retard + (now - avant) / 1000); avant = now;
    const pas = 1 / 60; while (retard >= pas) { S.avancer(); retard -= pas; }
    let etat = '';
    for (const e of S.evts.splice(0)) {
      if (e.e === 'rondin') ctx.flux('rondins', { k: g.startedAt, r: e.r });
      if (e.e === 'esquive' && g.stats[e.id] && !essai) g.stats[e.id].jumps++;
      if (e.e === 'choc') for (const id of [e.a, e.b]) ctx.buzz(id, [35]);
      if (e.e === 'sorti') { sortir(ctx, g, e); etat = 'doux'; }
      if (e.e === 'fin') { g.finA = Date.now(); for (const id of g.alive) { g.temps[id] = S.t; ctx.buzz(id, [80, 60, 80, 60, 200]); } etat = 'doux'; }
    }
    if (g.finA && Date.now() - g.finA > 3800) { finishRound(ctx, g); return 'etat'; }
    // une image de la partie : 40 par seconde pour un écran partagé, 20 s'il faut l'envoyer à beaucoup de téléphones
    if (tic++ % (ctx.destinataires() > 2 ? 2 : 1) === 0) ctx.flux('rondins', { k: g.startedAt, i: S.image() }, true);
    return etat;
  });
}
function sortir(ctx, g, e) {
  if (!g.alive.includes(e.id)) return;
  g.alive = g.alive.filter((id) => id !== e.id); g.temps[e.id] = e.t;
  if (g.stats[e.id]) g.stats[e.id].falls++;
  ctx.buzz(e.id, [300, 90, 300]);
  if (e.par && g.players.includes(e.par)) { g.ejections[e.par] = (g.ejections[e.par] || 0) + 1; ctx.buzz(e.par, [70, 50, 70]); }
}
const startPractice = (ctx, g) => lancer(ctx, g, true);
const startRound = (ctx, g) => { g.round++; lancer(ctx, g, false); };

function finishRound(ctx, g) {
  // classement : survivants d'abord (ex æquo si plusieurs), puis les derniers tombés ; tombés au même instant = ex æquo
  const ranking = [g.alive.slice(), ...g.sim.sortis.slice().reverse()].map((l) => l.filter((id) => g.tous.includes(id))).filter((l) => l.length);
  const gains = {}, rangs = {}; let place = 0;
  for (const group of ranking) {
    for (const id of group) {
      rangs[id] = place + 1; const pts = PLACE_PTS[place] || 0;
      if (pts && g.players.includes(id)) gain(gains, id, pts, place === 0 ? 'Dernier debout 👑' : `${place + 1}ᵉ de la manche`);
    }
    place += group.length;
  }
  for (const [id, n] of Object.entries(g.ejections)) { gain(gains, id, n * EJECT_PTS, `${n} poussé${n > 1 ? 's' : ''} dans le vide 💨`); if (g.stats[id]) g.stats[id].ejections += n; }
  const winners = ranking[0] || [];
  for (const id of winners) if (g.stats[id]) g.stats[id].wins++;
  applyGains(g.scores, gains);
  g.result = { ranking: ranking.flat(), rangs, winners, gains, ejections: g.ejections, temps: g.temps };
  g.sim = null; g.phase = 'roundEnd';
}

// commandes d'un téléphone : appliquées tout de suite
function onCtl(g, pid, c) {
  const j = g.phase === 'play' && g.sim?.J.get(pid); if (!j) return;
  const v = (x) => Math.max(-1, Math.min(1, Number(x) || 0)), n = Math.floor(Number(c?.n)) || 0;
  j.cmd.x = v(c?.x); j.cmd.y = v(c?.y); j.cmd.n = n;
  j.cmd.t = Number.isFinite(c?.t) ? c.t : null;                  // instant de l'appui, vu du téléphone (la physique le borne)
  j.cmd.h = Array.isArray(c?.h) && Number.isFinite(c.h[1]) ? c.h : null;   // « ce rondin m'a percuté » : le serveur vérifie, puis confirme
}

function onAction(ctx, g, pid, type, payload, { isHost }) {
  if (!(pid in g.scores)) return { error: 'Tu ne participes pas à cette partie' };
  if (type === 'ready') { if (practiceReady(ctx, g, pid)) startRound(ctx, g); return; }
  if (type === 'next' && isHost) {
    if (g.phase === 'intro') startPractice(ctx, g);
    else if (g.phase === 'play' && g.practice) startRound(ctx, g);
    else if (g.phase === 'play') finishRound(ctx, g);           // arrêter la manche
    else if (g.phase === 'roundEnd') {
      if (g.round >= g.totalRounds) {
        g.phase = 'end';
        g.awards = awards(g.stats, [
          ['wins', 'Roi de la plateforme', '👑', 'a gagné le plus de manches'],
          ['jumps', 'Kangourou', '🦘', 'a sauté le plus de rondins'],
          ['ejections', 'Bulldozer', '💥', 'a poussé le plus de monde dans le vide'],
          ['falls', 'Aimant à rondins', '🪵', 'a été éliminé(e) le plus souvent'],
        ]);
        ctx.endGame(g.scores);
      } else startRound(ctx, g);
    }
  }
}

function stateFor(ctx, g, pid) {
  const s = {
    phase: g.phase, round: g.round, totalRounds: g.totalRounds, scores: g.scores, participants: Object.keys(g.scores),
    arena: g.arena || null, players: g.players || [], tous: g.tous || [], robots: g.robots || [], alive: g.alive || [], temps: g.temps || {},
    startedAt: g.startedAt, practice: !!g.practice, ready: g.ready || [], fini: !!g.finA,
    rondins: g.sim ? g.sim.rondins : [],
    me: pid && g.players ? (g.players.includes(pid) ? (g.alive.includes(pid) ? 'alive' : 'out') : 'wait') : null,
  };
  if (g.phase === 'roundEnd') s.result = g.result;
  if (g.phase === 'end') s.awards = g.awards;
  return s;
}

module.exports = {
  id: 'ring',
  color: '#4fc3ff',
  name: 'Gare aux rondins',
  emoji: '🪵',
  tagline: 'Saute, saute encore, tiens bon ! Le dernier debout gagne.',
  description: 'Épreuve de survie en 3D : une plateforme suspendue au-dessus du vide, des rondins qui déboulent de partout, de plus en plus vite. Sur la télé, ou directement sur les téléphones.',
  minPlayers: 1,
  maxPlayers: MAX,
  duration: '10 min',
  realtime: true,      // les manettes envoient leurs commandes en direct
  keyboard: true,      // un joueur peut jouer au clavier sur l'ordi de la télé
  options: [{
    key: 'robots', label: 'Adversaires robots', default: '4',
    choices: [{ value: '0', label: 'Aucun', hint: 'seulement les joueurs' }, { value: '4', label: 'Jusqu\'à 4', hint: 'des robots complètent la plateforme' }, { value: '6', label: 'Jusqu\'à 6', hint: 'des robots complètent la plateforme' }, { value: '8', label: 'Jusqu\'à 8', hint: 'plateforme pleine à craquer' }],
  }, {
    key: 'niveau', label: 'Niveau des robots', default: 'normal',
    choices: [{ value: 'facile', label: 'Tranquille', hint: 'ils tombent vite' }, { value: 'normal', label: 'Normal', hint: 'ils tiennent bien' }, { value: 'difficile', label: 'Acrobates', hint: 'très peu d\'erreurs' }],
  }],
  create, onAction, onCtl,
  // quelqu'un part : pendant l'entraînement les autres sont peut-être tous prêts ; en jeu, son personnage quitte la plateforme
  onPlayersChanged(ctx, g) {
    if (g.phase !== 'play') return;
    if (g.practice) { if (allReady(ctx, g)) startRound(ctx, g); return; }
    for (const id of g.players) if (g.alive.includes(id) && !ctx.player(id)) g.sim?.retirer(id);
  },
  stateFor,
};
