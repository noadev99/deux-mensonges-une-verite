// ─────────────────────────────────────────────────────────────────────────────
// 👻 Le Manoir : qui est le fantôme ? — jeu asymétrique en 3D, 1 à 8 joueurs
// Le SERVEUR fait vivre le manoir (public/manoir/regles.js) et garde les secrets : la télé ne reçoit jamais l'identité du fantôme,
// ni la position du spectre tant qu'aucune lampe ne l'éclaire. Chaque téléphone montre ce que voit son personnage : il reçoit les mêmes images publiques que la télé, et ses propres informations, au même rythme pour tous.
// ─────────────────────────────────────────────────────────────────────────────
const { awards, active, initScores, practiceReady, allReady } = require('./_utils');
const B = require('../public/manoir/regles.js');
const MAX = 8, ROLES = 9000, FIN = 8500, VOTE = 35000, VERDICT = 32000;      // durées des écrans (ms)
const ROBOTS = ['Igor', 'Wanda', 'Edgar', 'Morgane', 'Barnabé', 'Ophélie', 'Lazare'];
const TITRES = [['bougies', 'Porteur de lumière', '🕯️', 'a allumé le plus de bougies'], ['delivres', 'Ange gardien', '🤝', 'a délivré le plus de monde'], ['flair', 'Chasseur de fantômes', '🔎', 'a démasqué le plus de fantômes'], ['frousse', 'Terreur du manoir', '👻', 'a figé le plus de monde']];

function create(ctx) {
  const { scores, stats } = initScores(ctx, ['bougies', 'delivres', 'flair', 'frousse']);
  return { scores, stats, phase: 'intro', round: 0, totalRounds: ctx.rounds(Number(ctx.option('manches')) || 3), niveau: ctx.option('niveau') || 'normal', bande: Number(ctx.option('bande')) || 4, sim: null, fantome: null, votes: {}, result: null };
}

function peupler(ctx, g, essai) {
  g.players = active(ctx, g).map((p) => p.id).slice(0, MAX);
  // jamais moins de trois personnages : à deux, on saurait tout de suite qui est le fantôme
  const n = essai ? 1 : Math.max(0, Math.min(MAX, Math.max(3, g.bande)) - g.players.length); g.robots = ROBOTS.slice(0, n).map((nom, i) => ({ id: `robot-${i}`, nom, graine: 29 + i * 83 }));
  g.tous = [...g.players, ...g.robots.map((r) => r.id)];
}
// le fantôme change à chaque manche, même d'une partie à l'autre dans le même salon ; à partir de quatre personnes, c'est toujours l'une d'elles
function designer(ctx, g) {
  const avant = ctx.room?.dernierFantome, seuls = g.players.length >= 4, urne = []; for (const id of seuls ? g.players : g.tous) if (id !== avant) for (let k = g.players.includes(id) ? 3 : 1; k > 0; k--) urne.push(id);
  g.fantome = urne[Math.floor(Math.random() * urne.length)]; if (ctx.room) ctx.room.dernierFantome = g.fantome; g.suspects = seuls ? [...g.players] : [...g.tous];
}
function lancer(ctx, g, essai) {
  g.practice = essai; g.ready = []; g.result = null; g.votes = {}; g.fantome = null; g.phase = 'play'; g.startedAt = Date.now(); peupler(ctx, g, essai);
  if (!essai) { g.round++; designer(ctx, g); g.phase = 'roles'; g.jusqua = Date.now() + ROLES; const m = g.round; ctx.schedule(ROLES, () => { if (g.phase === 'roles' && g.round === m) nuit(ctx, g); }); return; }
  tourner(ctx, g, B.creerManoir({ ids: g.players, robots: g.robots.map((r) => r.id), essai: true }));
}
function nuit(ctx, g) {
  g.phase = 'play'; g.startedAt = Date.now(); g.jusqua = 0; tourner(ctx, g, B.creerManoir({ ids: g.players, robots: g.robots.map((r) => r.id), fantome: g.fantome, niveau: g.niveau })); presences(ctx, g);
}
function tourner(ctx, g, S) {
  g.sim = S; g.lieux = S.bougies.map((q) => ({ x: q.x, z: q.z, y: q.y, p: q.p })); let avant = Date.now(), retard = 0, tic = 0;
  ctx.boucle(33, () => {
    if (g.sim !== S || g.phase !== 'play') return 'stop';
    const now = Date.now(); retard = Math.min(0.25, retard + (now - avant) / 1000); avant = now; let pas = 0; while (retard >= B.DT) { S.avancer(); retard -= B.DT; pas++; }
    const e = S.S.evts.splice(0); if (e.length) { ctx.partout('manoir', { k: g.startedAt, e }); for (const x of e) if (x.e === 'gele' || x.e === 'delivre') ctx.buzz(g.tous[x.i], x.e === 'gele' ? [120, 60, 120] : [60, 40, 60]); }
    if (S.S.fini) { aube(ctx, g); return 'etat'; }
    // une image du manoir à chaque pas (30 par seconde) : les gestes se voient tout de suite. Les messages privés partent tous en même temps, pour ne rien trahir.
    if (pas) ctx.partout('manoir', { k: g.startedAt, i: S.image() }, true); if (pas && tic++ % 2 === 0) { for (const id of g.players) ctx.prive(id, 'manoir-moi', { k: g.startedAt, ...S.prive(id) }); }
    return '';
  });
}
function aube(ctx, g) {
  const f = g.sim.S.fini; g.derniere = g.sim.image(); for (const j of g.sim.J) if (g.stats[j.id]) { g.stats[j.id].bougies += j.id === g.fantome ? 0 : j.bougies; g.stats[j.id].delivres += j.id === g.fantome ? 0 : j.delivres; }
  if (g.stats[g.fantome]) g.stats[g.fantome].frousse += g.sim.F.geles; g.bilans = Object.fromEntries(g.sim.J.map((j) => [j.id, { bougies: j.bougies, delivres: j.delivres }]));
  g.result = { ...f }; g.phase = 'fin'; g.jusqua = Date.now() + FIN; const m = g.round; ctx.schedule(FIN, () => { if (g.phase === 'fin' && g.round === m) voter(ctx, g); });
}
function voter(ctx, g) { g.sim = null; g.phase = 'vote'; g.votes = {}; g.jusqua = Date.now() + VOTE; const m = g.round; ctx.schedule(VOTE, () => { if (g.phase === 'vote' && g.round === m) devoiler(ctx, g); }); }
const votants = (ctx, g) => active(ctx, g).filter((p) => g.players.includes(p.id)).map((p) => p.id), tousOntVote = (ctx, g) => { const v = votants(ctx, g); return v.length > 0 && v.every((id) => g.votes[id]); };
// les votes sont dévoilés tous ensemble, puis le fantôme
function devoiler(ctx, g) {
  const r = g.result, recus = {}; for (const v of Object.values(g.votes)) recus[v] = (recus[v] || 0) + 1; const justes = Object.keys(g.votes).filter((id) => id !== g.fantome && g.votes[id] === g.fantome), autres = Object.keys(g.votes).filter((id) => id !== g.fantome).length;
  Object.assign(r, { votes: { ...g.votes }, recus, fantome: g.fantome, justes, demasque: justes.length * 2 > autres });
  for (const id of g.players) {
    if (!(id in g.scores)) continue; let s = 0;
    if (id === g.fantome) s = (r.gagnant === 'fantome' ? 6 : 0) + Math.min(3, Math.floor(r.geles / 3)) + (r.demasque ? 0 : 3);
    else s = (r.gagnant === 'explorateurs' ? 3 : 0) + Math.min(2, g.bilans[id]?.bougies || 0) + Math.min(2, g.bilans[id]?.delivres || 0) + (justes.includes(id) ? 3 : 0);
    g.scores[id] += s; if (justes.includes(id)) g.stats[id].flair++;
  }
  g.phase = 'verdict'; g.revele = Date.now(); g.jusqua = g.revele + VERDICT; const m = g.round; ctx.schedule(VERDICT, () => { if (g.phase === 'verdict' && g.round === m) suite(ctx, g); });
}
function suite(ctx, g) { if (g.round < g.totalRounds && active(ctx, g).length) lancer(ctx, g, false); else { g.phase = 'end'; g.awards = awards(g.stats, TITRES); ctx.endGame(g.scores); } }
// un téléphone se coupe : l'ordinateur prend le relais (personnage et spectre), et rend la main au retour
function presences(ctx, g) { for (const id of g.players) { const j = g.sim?.parId.get(id), la = !!ctx.player(id)?.connected; if (j && !la && !j.robot) g.sim.retirer(id); else if (j && la && j.robot) g.sim.rendre(id); } }

function onCtl(g, pid, c) { if (g.phase === 'play' && g.players.includes(pid)) g.sim?.commander(pid, c); }
function onAction(ctx, g, pid, type, payload, { isHost }) {
  if (!(pid in g.scores)) return { error: 'Tu ne participes pas à cette partie' };
  if (type === 'ready') { if (g.phase === 'play' && practiceReady(ctx, g, pid)) lancer(ctx, g, false); return; }
  if (type === 'vote') {
    if (g.phase !== 'vote' || !g.players.includes(pid)) return; const v = String(payload?.pour ?? payload); if (v === pid || !g.suspects.includes(v)) return { error: 'Choisis une autre personne' }; if (g.votes[pid]) return { error: 'Ton vote est déjà verrouillé' };
    g.votes[pid] = v; if (tousOntVote(ctx, g)) devoiler(ctx, g); return;
  }
  if (type !== 'next' || !isHost) return;
  if (g.phase === 'intro') lancer(ctx, g, true); else if (g.phase === 'play' && g.practice) lancer(ctx, g, false); else if (g.phase === 'vote') devoiler(ctx, g); else if (g.phase === 'verdict') suite(ctx, g);
  else if (g.phase === 'play') { const S = g.sim.S; g.sim.F && (S.fini = { gagnant: 'explorateurs', raison: 'arret', bougies: g.sim.bougies.filter((q) => q.etat === 2).length, delivres: S.delivres, chasses: S.chasses, soufflees: S.soufflees, geles: S.geles, temps: Math.round(S.t), libres: g.sim.explorateurs().filter((j) => !j.gele).length }); aube(ctx, g); }
}
// pid nul : l'écran partagé, qui ne reçoit que ce que tout le monde peut voir
function stateFor(ctx, g, pid) {
  const devoile = g.phase === 'verdict' || g.phase === 'end', joue = pid && (g.players || []).includes(pid);
  return { phase: g.phase, round: g.round, totalRounds: g.totalRounds, scores: g.phase === 'end' ? g.scores : Object.fromEntries(Object.keys(g.scores).map((id) => [id, 0])), participants: Object.keys(g.scores), players: g.players || [], tous: g.tous || [], robots: g.robots || [], suspects: g.phase === 'intro' ? [] : g.suspects || [], lieux: g.lieux || [],
    startedAt: g.startedAt, duree: B.REGLES.duree, reste: g.jusqua ? Math.max(0, g.jusqua - Date.now()) : 0, practice: !!g.practice, ready: g.ready || [], me: pid && g.players ? (joue ? 'alive' : 'wait') : null, derniere: ['fin', 'vote', 'verdict'].includes(g.phase) ? g.derniere : null, ecoule: devoile ? Date.now() - g.revele : 0,
    role: joue && g.fantome && !g.practice ? (pid === g.fantome ? 'f' : 'e') : null, monVote: joue ? g.votes[pid] || null : null, ontVote: Object.keys(g.votes), votants: g.phase === 'vote' ? votants(ctx, g) : [],
    result: devoile ? g.result : ['fin', 'vote'].includes(g.phase) ? { gagnant: g.result.gagnant, raison: g.result.raison, bougies: g.result.bougies } : null, awards: g.phase === 'end' ? g.awards : undefined };
}
module.exports = {
  id: 'manoir', color: '#8fa6ea', name: 'Le Manoir', emoji: '👻', tagline: 'Votre téléphone, ce sont vos yeux. L\'un de vous est le fantôme. Qui ?',
  description: 'Jeu d\'horreur en 3D, à la première personne : tourne ton téléphone, tu regardes autour de toi. Dans un manoir plongé dans le noir, allumez cinq bougies avant l\'aube et délivrez ceux que le fantôme a figés. Mais une personne de la bande dirige le fantôme en secret. À la fin, on vote. Avec ou sans télé.',
  minPlayers: 1, maxPlayers: MAX, duration: '8 min', realtime: true,
  options: [
    { key: 'manches', label: 'Nuits', default: '3', choices: [{ value: '1', label: '1 nuit', hint: 'Une seule nuit, environ 6 minutes.' }, { value: '3', label: '3 nuits', hint: 'Le fantôme change à chaque nuit.' }, { value: '5', label: '5 nuits', hint: 'Pour que presque tout le monde soit le fantôme.' }] },
    { key: 'bande', label: 'Dans le manoir', default: '4', choices: [{ value: '3', label: 'Juste nous', hint: 'Au moins trois personnages : l\'ordinateur complète si vous êtes un ou deux.' }, { value: '4', label: 'Au moins 4', hint: 'Des personnages tenus par l\'ordinateur complètent la bande.' }, { value: '6', label: 'Au moins 6', hint: 'Des personnages tenus par l\'ordinateur complètent la bande.' }, { value: '8', label: '8', hint: 'Manoir plein : beaucoup de suspects dans le noir.' }] },
    { key: 'niveau', label: 'Fantôme', default: 'normal', choices: [{ value: 'discret', label: 'Timide', hint: 'Plus lent, ses pouvoirs reviennent moins vite.' }, { value: 'normal', label: 'Affamé', hint: 'Comme il faut.' }, { value: 'redoutable', label: 'Redoutable', hint: 'Rapide, avec des pouvoirs presque toujours prêts.' }] },
  ],
  create, onAction, onCtl, stateFor,
  onPlayersChanged(ctx, g) {
    if (g.phase === 'vote' && tousOntVote(ctx, g)) { devoiler(ctx, g); return; } if (g.phase !== 'play' || !g.sim) return;
    if (g.practice && allReady(ctx, g)) { lancer(ctx, g, false); return; } presences(ctx, g);
  },
};
