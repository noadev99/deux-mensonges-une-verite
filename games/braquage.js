// ─────────────────────────────────────────────────────────────────────────────
// 🚂 L'Attaque du train : le grand braquage — jeu coopératif en 3D, 1 à 8 joueurs
// Le SERVEUR fait tourner le braquage (public/braquage/regles.js, le même fichier que les écrans) et a toujours raison.
// Les téléphones envoient joystick + boutons ; l'écran partagé affiche la scène. Sans écran partagé, chaque téléphone l'affiche lui-même.
// ─────────────────────────────────────────────────────────────────────────────
const { awards, active, initScores, practiceReady, allReady } = require('./_utils');
const B = require('../public/braquage/regles.js');
const MAX = 8, DEPART = 7, FINALE = 60000;                 // compte à rebours filmé (s) ; durée maximale du bilan (ms)
const ROBOTS = ['Billy', 'Calamity', 'Dalton', 'Dynamite', 'Mesquite', 'Cactus', 'Pépite'];
const DUREES = { court: 240, normal: 360, long: 480 };

function create(ctx) {
  const { scores, stats } = initScores(ctx, ['butin', 'coffres', 'gardes', 'releves']);
  return { scores, stats, phase: 'intro', niveau: ctx.option('niveau') || 'normal', bande: Number(ctx.option('bande')) || 2, duree: DUREES[ctx.option('duree')] || DUREES.normal, result: null };
}

function lancer(ctx, g, essai) {
  g.practice = essai; g.ready = []; g.result = null; g.finA = 0; g.players = active(ctx, g).map((p) => p.id).slice(0, MAX);
  // jamais moins de deux : il faut un complice pour les coffres et les leviers
  const n = essai ? 0 : Math.max(0, Math.min(MAX, Math.max(2, g.bande)) - g.players.length); g.robots = ROBOTS.slice(0, n).map((nom, i) => ({ id: `robot-${i}`, nom, graine: 13 + i * 97 }));
  g.tous = [...g.players, ...g.robots.map((r) => r.id)]; g.startedAt = Date.now(); g.phase = 'play';
  const S = g.sim = B.creerBraquage({ ids: g.players, robots: g.robots.map((r) => r.id), duree: g.duree, niveau: g.niveau, essai, depart: essai ? 0 : DEPART });
  g.coffres = S.coffres.map((c) => ({ id: c.id, w: c.w, x: c.x, z: c.z, type: c.type, duo: c.duo })); g.total = S.S.total;
  let avant = Date.now(), retard = 0, tic = 0; const vus = {};
  ctx.boucle(33, () => {
    if (g.sim !== S || g.phase !== 'play') return 'stop';
    const now = Date.now(); retard = Math.min(0.25, retard + (now - avant) / 1000); avant = now;
    if (g.finA) { if (now - g.finA > FINALE) { terminer(ctx, g); return 'etat'; } return ''; }
    while (retard >= B.DT) { S.avancer(); retard -= B.DT; }
    const e = S.S.evts.splice(0); for (const x of e) vibrer(ctx, g, x);
    if (S.S.fini) {
      if (essai) { lancer(ctx, g, true); return 'etat'; }
      g.finA = now; g.result = S.S.fini; compter(g); ctx.flux('braquage', { k: g.startedAt, i: S.image(), e, f: S.S.fini }); for (const id of g.players) ctx.buzz(id, g.result.ok ? [80, 60, 80, 60, 220] : [400]); return 'doux';
    }
    if (e.length) ctx.flux('braquage', { k: g.startedAt, e });
    // une image de la partie : 20 par seconde pour un écran partagé, 15 s'il faut l'envoyer à beaucoup de téléphones
    if (tic++ % (ctx.destinataires() > 2 ? 2 : 1) === 0) { const i = S.image(); ctx.flux('braquage', { k: g.startedAt, i }, true); if (tic % 2) boutons(ctx, g, i, vus, now); }
    return '';
  });
}
// ce que fait le bouton d'action du téléphone, envoyé seulement quand ça change
function boutons(ctx, g, i, vus, now) {
  g.players.forEach((id, k) => { const s = i.J[k], m = { a: s[6], p: s[4], v: s[5], s: s[8] }, c = JSON.stringify(m), v = vus[id]; if (v && v.c === c && now - v.t < 1500) return; vus[id] = { c, t: now }; ctx.prive(id, 'braquage-moi', m); });
}
function vibrer(ctx, g, e) {
  const V = { touche: [90], terre: [300, 90, 300], releve: [60, 40, 60], butin: [25], coffre: [30], tombe: [250], capture: [350], monte: [70, 50, 150] }[e.e]; if (V && g.players.includes(e.id)) ctx.buzz(e.id, V);
  if (['explose', 'collision', 'detache', 'secousse'].includes(e.e)) for (const id of g.players) ctx.buzz(id, [120]);
}
// un braquage se gagne ensemble : tout le monde marque la même chose
function compter(g) { const r = g.result, pts = Math.round((r.ok ? r.prime : r.butin * 0.25) / 100); for (const id of g.players) { g.scores[id] = pts; const b = r.bilans[id]; if (b && g.stats[id]) Object.assign(g.stats[id], b); } }
function terminer(ctx, g) {
  if (!g.result) { const s = g.sim.S; g.result = { ok: false, raison: 'Braquage interrompu', butin: s.butin, coffres: s.stats.coffres, gardes: s.stats.gardes, releves: s.stats.releves, temps: Math.max(0, Math.round(s.t)), evades: 0, nb: g.tous.length, prime: 0, rang: 'Partie arrêtée', bilans: Object.fromEntries([...g.sim.J.values()].map((j) => [j.id, j.bilan])) }; compter(g); }
  g.sim = null; g.phase = 'end';
  g.awards = awards(g.stats, [['butin', 'Doigts d\'or', '💰', 'a ramassé le plus de dollars'], ['coffres', 'Perceur de coffres', '🧰', 'a ouvert le plus de coffres'], ['gardes', 'Gâchette du convoi', '⭐', 'a neutralisé le plus de gardes'], ['releves', 'Ange gardien', '🤝', 'a relevé le plus de complices']]);
  ctx.endGame(g.scores);
}
const startPractice = (ctx, g) => lancer(ctx, g, true), startRound = (ctx, g) => lancer(ctx, g, false);
function onCtl(g, pid, c) { if (g.phase === 'play' && !g.finA && g.players.includes(pid)) g.sim?.commander(pid, c); }
function onAction(ctx, g, pid, type, payload, { isHost }) {
  if (!(pid in g.scores)) return { error: 'Tu ne participes pas à cette partie' };
  if (type === 'ready') { if (g.phase === 'play' && practiceReady(ctx, g, pid)) startRound(ctx, g); return; }
  if (type !== 'next' || !isHost) return;
  if (g.phase === 'intro') startPractice(ctx, g); else if (g.phase === 'play' && g.practice) startRound(ctx, g); else if (g.phase === 'play') terminer(ctx, g);
}
function stateFor(ctx, g, pid) {
  return { phase: g.phase, round: 1, totalRounds: 1, scores: g.scores, participants: Object.keys(g.scores), players: g.players || [], tous: g.tous || [], robots: g.robots || [], coffres: g.coffres || [], total: g.total || 1, depart: g.practice ? 0 : DEPART, minutes: Math.round(g.duree / 60),
    startedAt: g.startedAt, practice: !!g.practice, ready: g.ready || [], fini: !!g.finA, me: pid && g.players ? (g.players.includes(pid) ? 'alive' : 'wait') : null, result: g.finA || g.phase === 'end' ? g.result : null, awards: g.phase === 'end' ? g.awards : undefined };
}
module.exports = {
  id: 'braquage', color: '#c4622d', name: 'L\'Attaque du train', emoji: '🚂', tagline: 'Toute la bande contre un train lancé à pleine vitesse : videz les coffres et filez à cheval !',
  description: 'Grand braquage coopératif en 3D : courez sur les toits, forcez les coffres à deux, tenez les leviers, relevez vos complices et survivez aux tunnels, aux ponts et aux renforts. Puis sautez sur les chevaux avant la gare. Sur la télé, ou directement sur les téléphones.',
  minPlayers: 1, maxPlayers: MAX, duration: '8 min', realtime: true, keyboard: true,
  options: [
    { key: 'bande', label: 'La bande', default: '2', choices: [{ value: '2', label: 'Juste nous', hint: 'Seul, un complice robot t\'accompagne : certains coffres s\'ouvrent à deux.' }, { value: '4', label: 'Au moins 4', hint: 'Des complices robots complètent la bande.' }, { value: '6', label: 'Au moins 6', hint: 'Des complices robots complètent la bande.' }, { value: '8', label: 'Bande de 8', hint: 'Des complices robots complètent la bande. Beaucoup plus de gardes !' }] },
    { key: 'duree', label: 'Trajet', default: 'normal', choices: [{ value: 'court', label: '4 minutes', hint: 'Il faudra choisir ses coffres.' }, { value: 'normal', label: '6 minutes', hint: 'Le temps de vider tout le train.' }, { value: 'long', label: '8 minutes', hint: 'Plus d\'événements, plus de risques.' }] },
    { key: 'niveau', label: 'Gardes', default: 'normal', choices: [{ value: 'facile', label: 'Endormis', hint: 'Peu nombreux et lents à tirer.' }, { value: 'normal', label: 'Attentifs', hint: 'Comme il faut.' }, { value: 'difficile', label: 'Impitoyables', hint: 'Nombreux, rapides et précis.' }] },
  ],
  create, onAction, onCtl, stateFor,
  onPlayersChanged(ctx, g) {
    if (g.phase !== 'play' || !g.sim) return; if (g.practice && allReady(ctx, g)) { startRound(ctx, g); return; }
    // quelqu'un part : un robot prend sa place dans la bande ; il la retrouve en revenant
    for (const id of g.players) { const j = g.sim.J.get(id), la = !!ctx.player(id)?.connected; if (j && !la && !j.robot) g.sim.retirer(id); else if (j && la && j.robot) g.sim.rendre(id); }
  },
};
