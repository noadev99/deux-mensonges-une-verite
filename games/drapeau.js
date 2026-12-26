// ─────────────────────────────────────────────────────────────────────────────
// 🚩 La Course au drapeau — sur la plage, on SECOUE son téléphone de gauche à droite pour accélérer.
// Le personnage trottine tout seul ; plus on secoue, plus il va vite. Le téléphone mesure les secousses et envoie
// leur énergie ; le serveur calcule vitesses et positions (avec une énergie maximale, pour éviter la triche)
// et envoie 20 images par seconde à l'écran partagé, ou aux téléphones s'il n'y en a pas.
//   🏃 Le sprint     — le premier au drapeau gagne
//   🚦 Feu rouge     — on ne secoue qu'au vert ; secouer au rouge renvoie au départ
//   🧗 Le mât        — on grimpe au mât… et on glisse dès qu'on s'arrête
// ─────────────────────────────────────────────────────────────────────────────
const { gain, applyGains, awards, active, initScores, practiceReady, allReady } = require('./_utils');

// len : mètres jusqu'au drapeau · trot : vitesse sans secouer (m/s) · max : vitesse en secouant à fond
const MODES = [
  { id: 'sprint', name: 'Le sprint', emoji: '🏃', len: 140, trot: 2, max: 9.5, ciel: 'jour', hint: 'Secoue de gauche à droite, le plus vite possible !' },
  { id: 'feu', name: 'Feu rouge, feu vert', emoji: '🚦', len: 110, trot: 2, max: 9.5, ciel: 'couchant', hint: 'Secoue au vert, STOP au rouge… sinon retour au départ !' },
  { id: 'mat', name: 'Le mât savonné', emoji: '🧗', len: 14, trot: 0, max: 1.05, ciel: 'bonbon', hint: 'Secoue pour grimper… dès que tu t\'arrêtes, tu glisses !' },
];
const PRACTICE = { id: 'sprint', name: 'Entraînement', emoji: '🎯', len: 60, trot: 2, max: 9.5, ciel: 'jour', hint: 'Secoue de gauche à droite : ton perso accélère. Il repart au début à chaque drapeau.' };
const PLACE_PTS = [8, 5, 3, 2, 1];
const MAX_RATE = 32;        // énergie maximale acceptée par seconde
const PLEIN = 25;           // énergie par seconde d'une secousse très forte : vitesse maximale
const TICK = 50;            // une image de la course toutes les 50 ms
const COUNTDOWN = 5200;     // survol de la plage, puis 3, 2, 1
const LIMIT = 90000;        // manche arrêtée au bout d'une minute et demie
const FETE_MIN = 5500, FETE_MAX = 9000;   // après la victoire : le temps de fêter ça, et de laisser arriver les autres
const TOLERANCE_ROUGE = 500, CHUTE = 1300;

function create(ctx) {
  const { scores, stats } = initScores(ctx, ['wins', 'energy', 'caught', 'vmax']);
  const n = ctx.rounds(MODES.length);
  return { scores, stats, round: 0, totalRounds: n, modes: MODES.slice(0, n), phase: 'intro' };
}

// entraînement : une petite piste qui recommence à chaque drapeau, rien ne compte
function startPractice(ctx, g) {
  g.practice = true;
  g.ready = [];
  g.laps = {};
  setupRace(ctx, g, PRACTICE);
}

function startRound(ctx, g) {
  g.practice = false;
  g.ready = [];
  g.round++;
  setupRace(ctx, g, g.modes[g.round - 1]);
}

function setupRace(ctx, g, mode) {
  g.mode = mode;
  g.players = active(ctx, g).map((p) => p.id);
  // d : distance parcourue (m), v : vitesse, f : force des secousses (0 → 1), recu : énergie pas encore comptée, sol : immobilisé jusqu'à
  g.R = Object.fromEntries(g.players.map((id) => [id, { d: 0, v: 0, f: 0, recu: 0, sol: 0, budget: MAX_RATE * 0.5, vu: 0 }]));
  g.finished = [];
  g.times = {};
  g.caughtAt = {};
  g.result = null;
  g.finA = 0;
  g.phase = 'race';
  g.goAt = Date.now() + COUNTDOWN;
  g.cle = (g.cle || 0) + 1;
  g.light = 'green'; g.lightAt = g.goAt; g.lightUntil = g.goAt + 2500 + Math.random() * 1500;
  const cle = g.cle; let avant = Date.now(), ordre = '', dit = 0;
  ctx.boucle(TICK, () => {
    if (g.cle !== cle || g.phase !== 'race') return 'stop';
    const now = Date.now(), dt = Math.min(0.25, (now - avant) / 1000); avant = now;
    const change = avancer(ctx, g, now, dt);
    if (g.phase !== 'race') return 'etat';
    ctx.flux('plage', { k: cle, i: image(g, now) }, true);
    // les téléphones qui servent de manette n'ont que l'état du salon : on le renvoie quand le classement change
    const o = classement(g).join();
    if (change || (o !== ordre && now - dit > 400 && now > g.goAt)) { ordre = o; dit = now; return 'doux'; }
    return '';
  });
}

const LUMIERE = { green: 0, orange: 1, red: 2 };
// [seconde de course, feu, puis pour chaque coureur : distance, vitesse, force, état (0 court, 1 arrivé, 2 renvoyé au départ)]
const image = (g, now) => [Math.round(now - g.goAt) / 1000, LUMIERE[g.light], ...g.players.map((id) => { const r = g.R[id]; return [Math.round(r.d * 100) / 100, Math.round(r.v * 100) / 100, Math.round(r.f * 100) / 100, g.finished.includes(id) ? 1 : r.sol > now ? 2 : 0]; })];
const classement = (g) => [...g.finished, ...g.players.filter((id) => !g.finished.includes(id)).sort((a, b) => g.R[b].d - g.R[a].d)];

function changerFeu(g, now) {
  // rythme imprévisible : vert très court ou très long, orange parfois éclair, rouge plus ou moins long
  const r = Math.random();
  if (g.light === 'green') { g.light = 'orange'; g.lightUntil = now + (Math.random() < 0.3 ? 400 + Math.random() * 200 : 650 + Math.random() * 500); }
  else if (g.light === 'orange') { g.light = 'red'; g.lightUntil = now + 1200 + Math.random() * 2600; }
  else { g.light = 'green'; g.lightUntil = now + (r < 0.25 ? 900 + Math.random() * 800 : r < 0.75 ? 2000 + Math.random() * 2500 : 4500 + Math.random() * 3000); }
  g.lightAt = now;
}

// un pas de course ; renvoie true s'il s'est passé quelque chose à annoncer
function avancer(ctx, g, now, dt) {
  if (now < g.goAt) return false;
  const M = g.mode; let change = false;
  if (M.id === 'feu' && now > g.lightUntil && !g.finA) { changerFeu(g, now); change = true; }
  const arrivent = [];
  for (const id of g.players) {
    const r = g.R[id]; if (g.finished.includes(id)) continue;
    const taux = r.recu / Math.max(dt, 0.001); r.recu = 0;
    r.f += (taux / PLEIN - r.f) * Math.min(1, dt * (M.id === 'mat' && now - (r.vu || 0) > 300 ? 7 : 3.2));   // les paquets arrivent par à-coups : on lisse avant de plafonner
    if (r.sol > now) { r.v = 0; r.f = 0; continue; }
    const f = Math.min(1, r.f), rouge = M.id === 'feu' && g.light === 'red';
    if (M.id === 'mat') { const vise = f > 0.2 ? M.max * f : -1.5 * (1 - f / 0.2); r.v += (vise - r.v) * Math.min(1, dt * 3.5); }
    else { const vise = rouge ? 0 : M.trot + (M.max - M.trot) * f; r.v += (vise - r.v) * Math.min(1, dt * (rouge ? 7 : vise > r.v ? 1.1 : 2)); }   // on prend de la vitesse peu à peu
    const d0 = r.d; r.d = Math.max(0, r.d + r.v * dt); if (!r.d && r.v < 0) r.v = 0;
    if (!g.practice) g.stats[id].vmax = Math.max(g.stats[id].vmax, M.id === 'mat' ? 0 : Math.round(r.v * 3.6));
    if (r.d >= M.len) arrivent.push([id, now - ((r.d - M.len) / Math.max(0.01, r.d - d0)) * dt * 1000]);   // heure exacte du passage, entre deux images
  }
  for (const [id, quand] of arrivent.sort((a, b) => a[1] - b[1])) {
    if (g.practice) { Object.assign(g.R[id], { d: 0, v: 0 }); g.laps[id] = (g.laps[id] || 0) + 1; ctx.buzz(id, [80, 50, 80]); continue; }
    g.finished.push(id); g.times[id] = Math.round(quand - g.goAt); g.R[id].d = M.len; change = true;
    ctx.buzz(id, g.finished.length === 1 ? [80, 50, 80, 50, 80, 50, 300] : [80, 50, 120]); if (!g.finA) g.finA = now;
  }
  if (g.practice) return change;
  const la = active(ctx, g).filter((p) => g.players.includes(p.id)), tous = la.every((p) => g.finished.includes(p.id));
  if (now - g.goAt > LIMIT && !g.finA) finishRound(ctx, g);
  else if (g.finA && (now - g.finA > FETE_MAX || (tous && now - g.finA > FETE_MIN))) finishRound(ctx, g);
  return change;
}

function finishRound(ctx, g) {
  if (g.phase !== 'race') return;
  const ranking = classement(g), pos = Object.fromEntries(g.players.map((id) => [id, g.R[id].d]));
  const gains = {};
  // points aux premiers arrivés, puis aux plus avancés
  ranking.forEach((id, i) => {
    if (!PLACE_PTS[i] || !(pos[id] > 0)) return;
    const done = g.finished.includes(id);
    gain(gains, id, PLACE_PTS[i], done ? (i === 0 ? `Attrape le drapeau ${g.mode.emoji}` : `${i + 1}ᵉ au drapeau`) : `${i + 1}ᵉ (en chemin)`);
  });
  if (g.finished[0]) g.stats[g.finished[0]].wins++;
  applyGains(g.scores, gains);
  g.result = { ranking, finished: g.finished.slice(), times: { ...g.times }, pos, gains };
  g.phase = 'roundEnd';
  g.cle++;
}

function onAction(ctx, g, pid, type, payload, { isHost }) {
  if (!(pid in g.scores)) return { error: 'Tu ne participes pas à cette partie' };
  if (type === 'shake') {
    if (g.phase !== 'race' || !g.players.includes(pid) || g.finished.includes(pid)) return { quiet: true };
    const now = Date.now(), r = g.R[pid];
    if (now < g.goAt || r.sol > now) return { quiet: true };
    // budget : MAX_RATE par seconde écoulée, avec une petite réserve
    r.budget = Math.min(MAX_RATE * 0.6, r.budget + Math.min(1, (now - (r.vu || g.goAt)) / 1000) * MAX_RATE); r.vu = now;
    const e = Math.max(0, Math.min(Number(payload) || 0, r.budget));
    r.budget -= e; r.recu += e;
    if (!g.practice) g.stats[pid].energy += e;
    if (g.mode.id === 'feu' && g.light === 'red' && now - g.lightAt > TOLERANCE_ROUGE && e > 0.9 && !g.finA) {
      // pris en train de secouer au rouge : retour à la case départ !
      Object.assign(r, { d: 0, v: 0, f: 0, recu: 0, sol: now + CHUTE });
      g.caughtAt[pid] = now; g.stats[pid].caught++; ctx.buzz(pid, [250]);
      return {};
    }
    return { quiet: true };
  }
  if (type === 'ready') { if (practiceReady(ctx, g, pid)) startRound(ctx, g); return; }
  if (type === 'next' && isHost) {
    if (g.phase === 'intro') startPractice(ctx, g);
    else if (g.phase === 'race' && g.practice) startRound(ctx, g);
    else if (g.phase === 'race') finishRound(ctx, g);
    else if (g.phase === 'roundEnd') {
      if (g.round >= g.totalRounds) {
        g.phase = 'end';
        g.awards = awards(g.stats, [
          ['wins', 'Champion du drapeau', '🚩', 'a gagné le plus de manches'],
          ['vmax', 'Fusée des sables', '🚀', 'a atteint la plus grande vitesse (km/h)'],
          ['energy', 'Shaker humain', '📳', 'a secoué le plus fort'],
          ['caught', 'Daltonien', '🚨', 's\'est fait prendre au feu rouge le plus souvent'],
        ]);
        ctx.endGame(g.scores);
      } else startRound(ctx, g);
    }
  }
}

function stateFor(ctx, g, pid) {
  const now = Date.now();
  const s = {
    phase: g.phase, round: g.round, totalRounds: g.totalRounds, scores: g.scores,
    participants: Object.keys(g.scores), modes: g.modes,
    mode: g.mode || g.modes[0], players: g.players || [], cle: g.cle || 0,
    goIn: g.goAt ? Math.max(0, g.goAt - now) : 0,
    finished: g.finished || [], times: g.times || {}, ordre: g.R ? classement(g) : [],
    light: g.mode?.id === 'feu' && g.phase === 'race' ? g.light : null,
    caught: g.caughtAt ? Object.keys(g.caughtAt).filter((id) => now - g.caughtAt[id] < CHUTE) : [],
    me: pid && g.players ? (g.players.includes(pid) ? (g.finished.includes(pid) ? 'done' : 'race') : 'wait') : null,
    practice: !!g.practice, ready: g.ready || [], laps: g.practice ? g.laps : {},
  };
  if (g.phase === 'race') s.image = image(g, now);
  if (g.phase === 'roundEnd') s.result = g.result;
  if (g.phase === 'end') s.awards = g.awards;
  return s;
}

module.exports = {
  id: 'drapeau',
  color: '#3fbf8f',
  name: 'La Course au drapeau',
  emoji: '🚩',
  tagline: 'Sur la plage, secoue ton téléphone de gauche à droite et attrape le drapeau en premier !',
  description: 'Course en 3D sur la plage : ton personnage court tout seul, et plus tu secoues ton téléphone de gauche à droite, plus il accélère. Trois manches : sprint, feu rouge / feu vert et mât savonné. Sur la télé, ou directement sur les téléphones.',
  minPlayers: 2,
  maxPlayers: 12,
  duration: '5 min',
  create,
  onAction,
  onPlayersChanged(ctx, g) { if (g.practice && g.phase === 'race' && allReady(ctx, g)) startRound(ctx, g); },
  stateFor,
  _test: { MODES, MAX_RATE, PLEIN, COUNTDOWN, FETE_MIN, FETE_MAX, LIMIT, CHUTE, TICK, classement },
};
