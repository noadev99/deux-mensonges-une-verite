// ─────────────────────────────────────────────────────────────────────────────
// 💎 Le Casse du musée — jeu asymétrique en 3D, 1 à 8 joueurs : des cambrioleurs contre un gardien
// Le SERVEUR fait vivre le musée (public/casse/regles.js). La télé reçoit l'image complète ; le téléphone du gardien ne reçoit que
// ce que ses caméras, ses micros et ses lasers lui apprennent.
// ─────────────────────────────────────────────────────────────────────────────
const { awards, active, initScores, practiceReady, allReady } = require('./_utils');
const B = require('../public/casse/regles.js');
const MAX = 8, ROLES = 12000, FIN = 9000, BILAN = 26000;      // durées des écrans (ms)
const ROBOTS = ['Lulu', 'Marcel', 'Ginette', 'Zoé', 'Raoul', 'Colette', 'Fifi'], GARDIEN = { id: 'robot-gardien', nom: 'Gardien Bob' };
const TITRES = [['diamants', 'Mains de velours', '💎', 'est sorti avec le diamant le plus souvent'], ['liberes', 'Ange gardien', '🤝', 'a libéré le plus de complices'], ['arrets', 'Œil de lynx', '📹', 'a fait le plus d\'arrestations'], ['discret', 'Ombre parfaite', '🌙', 'a touché le moins de lasers']];

function create(ctx) {
  const { scores, stats } = initScores(ctx, ['diamants', 'liberes', 'arrets', 'lasers', 'casses', 'discret']);
  return { scores, stats, phase: 'intro', round: 0, totalRounds: ctx.rounds(Number(ctx.option('manches')) || 2), niveau: ctx.option('niveau') || 'normal', equipe: Number(ctx.option('equipe')) || 3, sim: null, gardien: null, dejaGardien: [], result: null };
}
// le gardien change à chaque manche : chacun y passe avant que quelqu'un recommence. Seul, on affronte un gardien tenu par l'ordinateur.
function designer(ctx, g) {
  g.players = active(ctx, g).map((p) => p.id).slice(0, MAX); if (g.players.length < 2) { g.gardien = GARDIEN.id; return; }
  let l = g.players.filter((id) => !g.dejaGardien.includes(id)); if (!l.length) { const der = g.dejaGardien.at(-1); g.dejaGardien = []; l = g.players.filter((id) => id !== der); } const avant = ctx.room?.dernierGardien, m = l.filter((id) => id !== avant); if (m.length) l = m;
  g.gardien = l[Math.floor(Math.random() * l.length)]; g.dejaGardien.push(g.gardien); if (ctx.room) ctx.room.dernierGardien = g.gardien;
}
function completer(g, n) { const v = g.players.filter((id) => id !== g.gardien); g.robots = ROBOTS.slice(0, Math.max(0, Math.min(7, n) - v.length)).map((nom, i) => ({ id: `robot-${i}`, nom, graine: 41 + i * 67 })); g.tous = [...v, ...g.robots.map((r) => r.id)]; }
function entrainer(ctx, g) { g.practice = true; g.ready = []; g.result = null; g.gardien = null; g.postes = []; g.phase = 'play'; g.startedAt = Date.now(); g.jusqua = 0; g.players = active(ctx, g).map((p) => p.id).slice(0, MAX); g.robots = []; g.tous = [...g.players]; tourner(ctx, g, B.creerCasse({ ids: g.players, niveau: g.niveau, essai: true })); presences(ctx, g); }
function manche(ctx, g) {
  g.practice = false; g.ready = []; g.result = null; g.sim = null; g.round++; designer(ctx, g); completer(g, g.equipe); g.phase = 'roles'; g.jusqua = Date.now() + ROLES; const m = g.round; ctx.schedule(ROLES, () => { if (g.phase === 'roles' && g.round === m) ouvrir(ctx, g); });
}
function ouvrir(ctx, g) {
  g.phase = 'play'; g.startedAt = Date.now(); g.jusqua = 0; tourner(ctx, g, B.creerCasse({ ids: g.players, robots: g.robots.map((r) => r.id), gardien: g.gardien, gardienRobot: g.gardien === GARDIEN.id, niveau: g.niveau })); presences(ctx, g);
}
const VIBRE = { pris: [160, 60, 160], laser: [220], libre: [60, 40, 60], chute: [90, 40, 40], choc: [40] };
function tourner(ctx, g, S) {
  g.sim = S; let avant = Date.now(), retard = 0, tic = 0; const sauf = () => (S.S.essai ? S.G.map((q) => q.id) : [g.gardien]);
  ctx.boucle(33, () => {
    if (g.sim !== S || g.phase !== 'play') return 'stop';
    const now = Date.now(); retard = Math.min(0.25, retard + (now - avant) / 1000); avant = now; let pas = 0; while (retard >= B.DT) { S.avancer(); retard -= B.DT; pas++; }
    const e = S.S.evts.splice(0); if (e.length) { ctx.flux('casse', { k: g.startedAt, e }, false, sauf()); for (const x of e) if (VIBRE[x.e] && S.J[x.i]) ctx.buzz(S.J[x.i].id, VIBRE[x.e]); if (e.some((x) => x.e === 'laser' || x.e === 'vole')) for (const id of sauf()) ctx.buzz(id, [80, 40, 80]); }
    if (S.S.fini) { fin(ctx, g); return 'etat'; }
    if (pas) ctx.flux('casse', { k: g.startedAt, i: S.image() }, true, sauf()); if (tic++ % 2 === 0) for (const id of g.players) { const p = S.prive(id); if (p) ctx.prive(id, 'casse-moi', { k: g.startedAt, ...p }); }
    return '';
  });
}
function fin(ctx, g) {
  const f = g.sim.S.fini, J = g.sim.J, noms = {}; g.derniere = g.sim.image(); for (const j of J) { const s = g.stats[j.id], q = j.stats; noms[j.id] = { lasers: q.lasers, liberes: q.liberes, pris: q.pris, bruit: Math.round(q.bruit / 10), sorti: j.sorti }; if (!s) continue; s.liberes += q.liberes; s.lasers += q.lasers; s.casses++; if (j.i === f.par) s.diamants++; }
  if (g.stats[g.gardien]) g.stats[g.gardien].arrets += f.arrets; const gagne = f.gagnant === 'voleurs';
  for (const id of g.players) {
    if (!(id in g.scores)) continue; const b = noms[id];
    if (id === g.gardien) g.scores[id] += (gagne ? 0 : 6) + Math.min(4, f.arrets); else if (b) g.scores[id] += (gagne ? 3 : 0) + (gagne && J[f.par]?.id === id ? 2 : 0) + (b.sorti ? 1 : 0) + Math.min(3, b.liberes) + (f.vol && !gagne ? 1 : 0);
  }
  g.sim = null; g.result = { ...f, par: J[f.par]?.id || null, gardien: g.gardien, joueurs: noms }; g.phase = 'fin'; g.jusqua = Date.now() + FIN; const m = g.round; ctx.schedule(FIN, () => { if (g.phase === 'fin' && g.round === m) bilan(ctx, g); });
}
function bilan(ctx, g) { g.phase = 'bilan'; g.jusqua = Date.now() + BILAN; const m = g.round; ctx.schedule(BILAN, () => { if (g.phase === 'bilan' && g.round === m) suite(ctx, g); }); }
function suite(ctx, g) {
  if (g.round < g.totalRounds && active(ctx, g).length) { manche(ctx, g); return; } for (const s of Object.values(g.stats)) s.discret = s.casses ? Math.max(0, 20 - Math.round((s.lasers / s.casses) * 4)) : 0;
  g.phase = 'end'; g.awards = awards(g.stats, TITRES); ctx.endGame(g.scores);
}
// un téléphone se coupe : l'ordinateur prend le relais (voleur ou gardien), et rend la main au retour
function presences(ctx, g) { if (!g.sim) return; for (const id of g.players) { const la = !!ctx.player(id)?.connected, r = g.sim.estRobot(id); if (!la && !r) g.sim.retirer(id); else if (la && r) g.sim.rendre(id); } }

function onCtl(g, pid, c) { if (g.phase === 'play' && g.players.includes(pid)) g.sim?.commander(pid, c); }
function onAction(ctx, g, pid, type, payload, { isHost }) {
  if (!(pid in g.scores)) return { error: 'Tu ne participes pas à cette partie' };
  if (type === 'ready') { if (g.phase === 'play' && practiceReady(ctx, g, pid)) manche(ctx, g); return; }
  if (g.phase === 'play' && g.sim && g.players.includes(pid)) {
    if (type === 'camera') return g.sim.camera(pid, payload) || undefined;
    if (type === 'pouvoir') return g.sim.pouvoir(pid, String(payload?.k), payload?.sur) || undefined;
    if (type === 'poste' && g.practice) { const garde = !!payload; g.postes = g.postes.filter((x) => x !== pid); if (garde) g.postes.push(pid); g.sim.essayer(pid, garde); return; }
  }
  if (type !== 'next' || !isHost) return;
  if (g.phase === 'intro') entrainer(ctx, g); else if (g.phase === 'play' && g.practice) manche(ctx, g); else if (g.phase === 'roles') ouvrir(ctx, g); else if (g.phase === 'fin') bilan(ctx, g); else if (g.phase === 'bilan') suite(ctx, g); else if (g.phase === 'play' && g.sim) { g.sim.finir('gardien', 'arret'); fin(ctx, g); }
}
function stateFor(ctx, g, pid) {
  const joue = pid && (g.players || []).includes(pid), devoile = ['bilan', 'end'].includes(g.phase);
  return { phase: g.phase, round: g.round, totalRounds: g.totalRounds, niveau: g.niveau, scores: g.phase === 'end' ? g.scores : Object.fromEntries(Object.keys(g.scores).map((id) => [id, 0])), participants: Object.keys(g.scores), players: g.players || [], tous: g.tous || [], robots: g.robots || [], gardien: g.gardien, gardienRobot: g.gardien === GARDIEN.id ? GARDIEN.nom : null, postes: g.practice ? g.postes : [],
    startedAt: g.startedAt, duree: B.REGLES.duree, reste: g.jusqua ? Math.max(0, g.jusqua - Date.now()) : 0, practice: !!g.practice, ready: g.ready || [], me: pid && g.players ? (joue ? 'alive' : 'wait') : null, derniere: ['fin', 'bilan'].includes(g.phase) ? g.derniere : null,
    role: !joue ? null : g.practice ? (g.postes.includes(pid) ? 'g' : 'c') : g.gardien ? (pid === g.gardien ? 'g' : 'c') : null, result: devoile || g.phase === 'fin' ? g.result : null, awards: g.phase === 'end' ? g.awards : undefined };
}
module.exports = {
  id: 'casse', color: '#e8b84a', name: 'Le Casse du musée', emoji: '💎', tagline: 'Penchez vos téléphones pour glisser entre les lasers. Quelqu\'un vous regarde.',
  description: 'Jeu en 3D : de nuit, une équipe de cambrioleurs entre dans un musée pour voler un diamant. On penche son téléphone pour avancer, on évite les lasers et on fait le moins de bruit possible. L\'un de vous est le gardien : depuis son téléphone, il surveille les caméras et ferme les portes. À jouer avec une télé ou un ordinateur.',
  minPlayers: 1, maxPlayers: MAX, duration: '15 min', realtime: true,
  options: [
    { key: 'manches', label: 'Casses', default: '2', choices: [{ value: '1', label: '1 casse', hint: 'Une seule nuit, environ 7 minutes.' }, { value: '2', label: '2 casses', hint: 'Le gardien change à chaque casse.' }, { value: '4', label: '4 casses', hint: 'Quatre gardiens différents.' }, { value: '8', label: '8 casses', hint: 'Pour que tout le monde soit gardien.' }] },
    { key: 'equipe', label: 'Cambrioleurs', default: '3', choices: [{ value: '1', label: 'Juste nous', hint: 'Aucun complice tenu par l\'ordinateur. Difficile à une ou deux personnes.' }, { value: '3', label: 'Au moins 3', hint: 'L\'ordinateur complète l\'équipe si vous êtes peu nombreux.' }, { value: '5', label: 'Au moins 5', hint: 'Une grande équipe, avec des complices tenus par l\'ordinateur.' }] },
    { key: 'niveau', label: 'Sécurité', default: 'normal', choices: [{ value: 'facile', label: 'Assoupie', hint: 'Peu de lasers, et ils sont lents.' }, { value: 'normal', label: 'Sérieuse', hint: 'Comme il faut.' }, { value: 'difficile', label: 'Paranoïaque', hint: 'Des lasers partout, plus rapides, et un gardien mieux équipé.' }] },
  ],
  create, onAction, onCtl, stateFor,
  onPlayersChanged(ctx, g) {
    if (g.phase !== 'play' || !g.sim) return; if (g.practice && allReady(ctx, g)) { manche(ctx, g); return; } presences(ctx, g);
  },
};
