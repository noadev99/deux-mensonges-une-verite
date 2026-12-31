// Déroulement du Casse côté serveur : rôles, secrets du gardien, rotation, départs et retours. Horloge simulée.
import test from 'node:test'; import assert from 'node:assert/strict'; import { createRequire } from 'node:module';
const J = createRequire(import.meta.url)('../games/casse.js');
function table(n, options = {}) {
  const vraie = Date.now; let T = 1e12; Date.now = () => T; const joueurs = Array.from({ length: n }, (_, i) => ({ id: `j${i}`, connected: true })), S = { l: [], b: [], fini: null, flux: [], prive: [] };
  const ctx = { room: {}, players: () => joueurs, connected: () => joueurs.filter((p) => p.connected), player: (id) => joueurs.find((p) => p.id === id), option: (k) => options[k], rounds: (k) => k, buzz() {}, flux: (k, m, l, sauf) => S.flux.push({ m, sauf }), prive: (id, k, m) => S.prive.push([id, m]), destinataires: () => 1, schedule: (ms, f) => S.l.push({ t: T + ms, f }), boucle: (ms, f) => S.b.push(f), endGame: (s) => { S.fini = s; } };
  const g = J.create(ctx), agir = (id, type, v) => J.onAction(ctx, g, id, type, v, { isHost: id === 'j0' });
  const passer = (s, jusque) => { for (let k = 0; k < s * 30 && g.phase !== jusque; k++) { T += 33; for (const m of S.l.filter((m) => m.t <= T)) { S.l.splice(S.l.indexOf(m), 1); m.f(); } S.b = S.b.filter((f) => f() !== 'stop'); } };
  return { ctx, g, S, joueurs, agir, passer, etat: (id) => J.stateFor(ctx, g, id), rendre: () => { Date.now = vraie; } };
}
const jouer = (f) => () => { const l = []; try { f((...a) => { const t = table(...a); l.push(t); return t; }); } finally { l.forEach((t) => t.rendre()); } };

test('intro → entraînement → rôles → casse → fin → bilan → casse suivant → fin de partie', jouer((T) => {
  const t = T(4, { manches: '2', niveau: 'facile' }); t.agir('j0', 'next'); assert.ok(t.g.practice && t.g.phase === 'play'); assert.equal(t.etat('j1').role, 'c'); t.passer(5); t.agir('j1', 'poste', 1); assert.equal(t.etat('j1').role, 'g'); t.passer(1); assert.equal(t.S.prive.filter(([id]) => id === 'j1').at(-1)[1].r, 'g'); t.agir('j1', 'poste', 0); t.passer(1); assert.equal(t.S.prive.filter(([id]) => id === 'j1').at(-1)[1].r, 'c');
  for (const j of t.joueurs) t.agir(j.id, 'ready'); assert.equal(t.g.phase, 'roles'); assert.equal(t.joueurs.filter((j) => t.etat(j.id).role === 'g').length, 1); assert.equal(t.etat(null).role, null); t.passer(14, 'play'); t.passer(5); t.agir('j0', 'next'); assert.equal(t.g.phase, 'fin'); assert.equal(t.g.result.gagnant, 'gardien'); for (const k of ['temps', 'alertes', 'lasers', 'bruit', 'arrets', 'sortis', 'vol']) assert.ok(k in t.g.result, k);
  t.passer(12, 'bilan'); assert.deepEqual(new Set(Object.values(t.etat(null).scores)), new Set([0]), 'scores cachés'); t.passer(40, 'roles'); assert.equal(t.g.round, 2); t.agir('j0', 'next'); t.agir('j0', 'next'); t.agir('j0', 'next'); t.agir('j0', 'next'); assert.equal(t.g.phase, 'end'); assert.ok(t.S.fini && Array.isArray(t.g.awards));
}));
test('le téléphone du gardien ne reçoit jamais l\'image complète, ni la position des voleurs hors caméra', jouer((T) => {
  const t = T(3, { manches: '1' }); t.agir('j0', 'next'); t.agir('j0', 'next'); t.agir('j0', 'next'); assert.equal(t.g.phase, 'play'); t.S.flux.length = 0; t.S.prive.length = 0; t.passer(12, 'fin'); const d = t.g.gardien; assert.ok(t.S.flux.length > 200); for (const f of t.S.flux) assert.deepEqual(f.sauf, [d]);
  for (const [id, m] of t.S.prive) { assert.equal(m.r, id === d ? 'g' : 'c'); if (id === d) for (const k of ['amis', 'd', 'c', 'x']) assert.ok(!(k in m), k); }
}));
test('le gardien change à chaque casse ; seul, on affronte l\'ordinateur', jouer((T) => {
  for (const n of [2, 3, 5]) { const t = T(n, { manches: '8' }); t.agir('j0', 'next'); t.agir('j0', 'next'); const vus = []; for (let k = 0; k < n * 2; k++) { assert.notEqual(t.g.gardien, vus.at(-1)); vus.push(t.g.gardien); if (k === n * 2 - 1) break; for (const p of ['play', 'fin', 'bilan', 'roles']) { t.agir('j0', 'next'); if (t.g.phase === 'end') break; assert.equal(t.g.phase, p); } if (t.g.phase === 'end') break; } assert.equal(new Set(vus.slice(0, n)).size, n, vus.join()); assert.ok(t.g.tous.length >= 3 && !t.g.tous.includes(t.g.gardien)); }
  const s = T(1); s.agir('j0', 'next'); s.agir('j0', 'next'); assert.equal(s.g.gardien, 'robot-gardien'); assert.equal(s.etat('j0').role, 'c'); assert.equal(s.g.tous.length, 3); s.agir('j0', 'next'); s.passer(20, 'fin'); assert.ok(s.g.sim.G[0].cam >= 0);
}));
test('téléphone coupé : l\'ordinateur prend le relais, voleur ou gardien, puis rend la main', jouer((T) => {
  const t = T(3); t.agir('j0', 'next'); t.agir('j0', 'next'); t.agir('j0', 'next'); for (const id of [t.g.gardien, t.g.players.find((p) => p !== t.g.gardien)]) { const p = t.joueurs.find((x) => x.id === id); p.connected = false; J.onPlayersChanged(t.ctx, t.g); assert.ok(t.g.sim.estRobot(id)); t.passer(1); p.connected = true; J.onPlayersChanged(t.ctx, t.g); assert.ok(!t.g.sim.estRobot(id)); }
}));
test('fluidité : environ 30 images par seconde vers la télé, et des messages légers', jouer((T) => {
  const t = T(8, { manches: '1' }); t.agir('j0', 'next'); t.agir('j0', 'next'); t.agir('j0', 'next'); t.S.flux.length = 0; t.passer(4, 'fin'); const l = t.S.flux.filter((x) => x.m.i).map((x) => x.m); assert.ok(l.length >= 112 && l.length <= 121, `${l.length}`); for (let i = 1; i < l.length; i++) assert.ok(l[i].i.t > l[i - 1].i.t); assert.ok(JSON.stringify(l.at(-1)).length < 900, `${JSON.stringify(l.at(-1)).length}`);
}));
