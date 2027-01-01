// Déroulement du Manoir côté serveur : rôles, secrets, votes simultanés, changement de fantôme, départs et retours. Horloge simulée.
import test from 'node:test'; import assert from 'node:assert/strict'; import { createRequire } from 'node:module';
const J = createRequire(import.meta.url)('../games/manoir.js');
function table(n, options = {}) {
  const vraie = Date.now; let T = 1e12; Date.now = () => T; const joueurs = Array.from({ length: n }, (_, i) => ({ id: `j${i}`, connected: true })), S = { l: [], b: [], fini: null, flux: [], prive: [] };
  const ctx = { room: {}, players: () => joueurs, connected: () => joueurs.filter((p) => p.connected), player: (id) => joueurs.find((p) => p.id === id), option: (k) => options[k], rounds: (k) => k, buzz() {}, flux: (k, m) => S.flux.push(m), partout: (k, m) => S.flux.push(m), prive: (id, k, m) => S.prive.push([id, m]), destinataires: () => 1, schedule: (ms, f) => S.l.push({ t: T + ms, f }), boucle: (ms, f) => S.b.push(f), endGame: (s) => { S.fini = s; } };
  const g = J.create(ctx), agir = (id, type, v) => J.onAction(ctx, g, id, type, v, { isHost: id === 'j0' });
  const passer = (s, jusque) => { for (let k = 0; k < s * 30 && g.phase !== jusque; k++) { T += 33; for (const m of S.l.filter((m) => m.t <= T)) { S.l.splice(S.l.indexOf(m), 1); m.f(); } S.b = S.b.filter((f) => f() !== 'stop'); } };
  return { ctx, g, S, joueurs, agir, passer, etat: (id) => J.stateFor(ctx, g, id), rendre: () => { Date.now = vraie; } };
}
const jouer = (f) => () => { const l = []; try { f((...a) => { const t = table(...a); l.push(t); return t; }); } finally { l.forEach((t) => t.rendre()); } };

test('intro → entraînement → rôles → nuit → fin → vote → verdict → suite', jouer((T) => {
  const t = T(4, { manches: '1' }); t.agir('j0', 'next'); assert.ok(t.g.practice && t.g.phase === 'play'); assert.equal(t.etat('j1').role, null); for (const j of t.joueurs) t.agir(j.id, 'ready'); assert.equal(t.g.phase, 'roles'); t.passer(12, 'play'); assert.equal(t.g.phase, 'play'); t.passer(300, 'fin'); assert.equal(t.g.phase, 'fin'); t.passer(12, 'vote'); assert.equal(t.g.phase, 'vote');
  t.agir('j0', 'vote', { pour: 'j1' }); assert.equal(t.g.phase, 'vote'); assert.deepEqual(t.etat(null).ontVote, ['j0']); assert.ok(!JSON.stringify(t.etat(null)).includes('"monVote":"')); assert.ok(t.agir('j0', 'vote', { pour: 'j2' }).error, 'verrouillé'); assert.ok(t.agir('j1', 'vote', { pour: 'j1' }).error, 'pas pour soi');
  for (const id of ['j1', 'j2', 'j3']) t.agir(id, 'vote', { pour: 'j0' }); assert.equal(t.g.phase, 'verdict'); const r = t.etat(null).result; assert.equal(r.recus.j0, 3); assert.ok(t.g.players.includes(r.fantome)); for (const k of ['bougies', 'delivres', 'temps', 'gagnant']) assert.ok(k in r); t.passer(40, 'end'); assert.ok(t.S.fini);
}));
test('l\'écran partagé et les autres téléphones n\'apprennent jamais qui est le fantôme avant le verdict', jouer((T) => {
  const t = T(5, { manches: '1' }); t.agir('j0', 'next'); t.agir('j0', 'next'); const f = t.g.fantome; const cherche = () => { const tv = t.etat(null); assert.equal(tv.role, null); assert.ok(!('fantome' in (tv.result || {}))); for (const j of t.joueurs) assert.equal(t.etat(j.id).role, j.id === f ? 'f' : 'e'); const { you, ...x } = { ...t.etat('j1'), role: 0, me: 0, monVote: 0 }, { you: y2, ...y } = { ...t.etat('j2'), role: 0, me: 0, monVote: 0 }; assert.deepEqual(x, y); };
  cherche(); t.passer(12, 'play'); t.passer(20, 'fin'); cherche(); for (const m of t.S.flux) { const s = JSON.stringify(m); assert.ok(!s.includes(f) && !s.includes('fantome')); } for (const [id, m] of t.S.prive.filter(([, m]) => m.k === t.g.startedAt)) assert.equal(m.r, id === f ? 1 : 0);
  const n = {}; for (const [id, m] of t.S.prive.filter(([, m]) => m.k === t.g.startedAt)) n[id] = (n[id] || 0) + 1; assert.equal(new Set(Object.values(n)).size, 1, 'même nombre de messages pour tous');
}));
test('le fantôme change à chaque nuit', jouer((T) => { for (const n of [1, 2, 3, 4, 8]) { const t = T(n, { manches: '5' }); t.agir('j0', 'next'); t.agir('j0', 'next'); let a = null; for (let k = 0; k < 5; k++) { assert.notEqual(t.g.fantome, a); a = t.g.fantome; if (n >= 4) assert.ok(t.g.players.includes(a)); t.passer(12, 'play'); t.agir('j0', 'next'); t.passer(12, 'vote'); t.agir('j0', 'next'); assert.equal(t.g.phase, 'verdict'); t.agir('j0', 'next'); } assert.equal(t.g.phase, 'end'); t.rendre(); } }));
test('téléphone coupé : l\'ordinateur prend le relais, puis rend la main ; le vote n\'attend pas les absents', jouer((T) => {
  const t = T(3, { manches: '1' }); t.agir('j0', 'next'); t.agir('j0', 'next'); t.passer(12, 'play'); const f = t.g.players.includes(t.g.fantome) ? t.g.fantome : 'j1', p = t.joueurs.find((x) => x.id === f); p.connected = false; J.onPlayersChanged(t.ctx, t.g); assert.ok(t.g.sim.parId.get(f).robot); t.passer(3, 'fin'); p.connected = true; J.onPlayersChanged(t.ctx, t.g); if (t.g.sim) assert.ok(!t.g.sim.parId.get(f).robot);
  if (t.g.phase === 'play') t.agir('j0', 'next'); t.passer(12, 'vote'); p.connected = false; for (const j of t.joueurs) if (j.connected) t.agir(j.id, 'vote', { pour: t.g.suspects.find((s) => s !== j.id) }); assert.equal(t.g.phase, 'verdict');
}));
test('entraînement : un spectre inoffensif et un mannequin figé à délivrer', jouer((T) => { const t = T(1); t.agir('j0', 'next'); t.passer(40, 'fin'); assert.equal(t.g.phase, 'play'); const S = t.g.sim; assert.equal(S.parId.get('j0').gele, 0); const o = S.parId.get('robot-0'); assert.equal(o.gele, 1); assert.ok(!S.S.fini); }));
test('fluidité : environ 30 images par seconde vers la télé, jamais deux fois la même, et des messages légers', jouer((T) => {
  const t = T(8, { manches: '1' }); t.agir('j0', 'next'); t.agir('j0', 'next'); t.passer(12, 'play'); t.S.flux.length = 0; t.passer(4, 'fin'); const l = t.S.flux.filter((m) => m.i); assert.ok(l.length >= 112 && l.length <= 121, `${l.length} images en 4 s`);
  for (let i = 1; i < l.length; i++) assert.ok(l[i].i.t > l[i - 1].i.t && l[i].i.t - l[i - 1].i.t < 0.07); assert.ok(JSON.stringify(l.at(-1)).length < 900, 'message léger');
}));
