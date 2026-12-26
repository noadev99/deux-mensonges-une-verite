// Règles du duel (serveur), sans réseau.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const D = createRequire(import.meta.url)('../games/duel.js'), T = D._test;
function partie(n = 3) {
  let t = 1000, file = []; Date.now = () => t; const ids = [...'abcdef'].slice(0, n), J = ids.map((id) => ({ id })), etat = { fin: false };
  const ctx = { players: () => J, connected: () => J, rounds: (x) => x, buzz() {}, option: () => 'auto', schedule: (ms, f) => file.push([t + ms, f]), endGame: () => { etat.fin = true; } }, g = D.create(ctx);
  const avance = (ms) => { const fin = t + ms; for (;;) { file.sort((a, b) => a[0] - b[0]); if (!file.length || file[0][0] > fin) break; const [q, f] = file.shift(); t = q; f(); } t = fin; };
  const act = (id, type, p) => D.onAction(ctx, g, id, type, p, { isHost: id === 'a' }); act('a', 'next'); act('a', 'next');
  const viser = () => { g.cur.pair.forEach((id) => act(id, 'pose', true)); avance(T.POSE_MIN + 10); }, feu = () => { while (g.phase === 'aim') avance(20); };
  return { g, act, avance, viser, feu, ctx, etat, J };
}
test('le duel attend que les deux bras soient en position', () => { const p = partie(), [a, b] = p.g.cur.pair; assert.equal(p.g.phase, 'place'); p.act(a, 'pose', true); p.avance(6000); assert.equal(p.g.phase, 'place'); p.act(b, 'pose', true); assert.equal(p.g.phase, 'aim'); });
test('le premier à 90° gagne, même si son message arrive en second', () => { const p = partie(); p.viser(); p.feu(); const [a, b] = p.g.cur.pair; p.act(a, 'draw', { rt: 520, depart: 300 }); assert.equal(p.g.phase, 'fire'); p.avance(200); p.act(b, 'draw', { rt: 470, depart: 280 }); assert.equal(p.g.phase, 'result'); assert.equal(p.g.cur.winner, b); });
test('l\'autre ne tire pas : résultat en moins d\'une demi-seconde', () => { const p = partie(); p.viser(); p.feu(); const [a] = p.g.cur.pair; p.act(a, 'draw', { rt: 500, depart: 250 }); p.avance(T.GRACE_MS + 1); assert.equal(p.g.phase, 'result'); assert.equal(p.g.cur.winner, a); assert.equal(p.g.histo.length, 1); });
test('faux départ après la préparation : duel perdu', () => { const p = partie(); p.viser(); p.avance(T.READY_MS + 100); const [a, b] = p.g.cur.pair; p.act(a, 'early'); assert.equal(p.g.phase, 'result'); assert.equal(p.g.cur.winner, b); assert.deepEqual(p.g.cur.early, [a]); });
test('geste commencé avant le signal ou anticipé : faux départ', () => { for (const d of [-40, 50]) { const p = partie(); p.viser(); p.feu(); const [a, b] = p.g.cur.pair; p.act(a, 'draw', { rt: 300, depart: d }); assert.equal(p.g.cur.winner, b); } });
test('bouger pendant la préparation : on reprend place sans punition', () => { const p = partie(); p.viser(); const [a] = p.g.cur.pair; p.act(a, 'early'); assert.equal(p.g.phase, 'place'); assert.deepEqual(p.g.cur.early, []); p.act(a, 'pose', true); p.avance(5000); assert.notEqual(p.g.phase, 'place'); });
test('le signal n\'est jamais annoncé d\'avance aux téléphones', () => { const p = partie(); p.viser(); const s = JSON.stringify(D.stateFor(p.ctx, p.g, 'a')); assert.ok(!/fireAt|wait/.test(s)); });
test('un duelliste part : un autre duel commence, puis la partie se finit seule', () => { const p = partie(3), parti = p.g.cur.pair[0]; p.J.splice(p.J.findIndex((j) => j.id === parti), 1); D.onPlayersChanged(p.ctx, p.g); assert.equal(p.g.phase, 'place'); assert.ok(!p.g.cur.pair.includes(parti)); assert.equal(p.g.round, 1); });
test('à deux, une coupure ne termine pas la partie : on attend le retour', () => { const p = partie(2); p.viser(); const j = p.J.pop(); D.onPlayersChanged(p.ctx, p.g); p.avance(8000); assert.ok(!p.etat.fin); p.J.push(j); D.onPlayersChanged(p.ctx, p.g); assert.equal(p.g.phase, 'place'); assert.equal(p.g.round, 1); p.viser(); assert.equal(p.g.phase, 'aim'); p.J.pop(); D.onPlayersChanged(p.ctx, p.g); p.avance(T.RETOUR_MS + 10); assert.ok(p.etat.fin); });
test('partie entière jusqu\'au podium', () => { const p = partie(4); let n = 0; while (!p.etat.fin && n++ < 30) { p.viser(); p.feu(); p.act(p.g.cur.pair[0], 'draw', { rt: 400, depart: 200 }); p.avance(1000); p.act('a', 'next'); } assert.ok(p.etat.fin); assert.equal(p.g.histo.length, p.g.n); });
