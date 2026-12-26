// Règles de L'Étiquette (serveur), sans réseau.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const D = createRequire(import.meta.url)('../games/etiquette.js'), T = D._test;
function partie(n = 3, manches = 2) {
  let t = 1000, file = []; Date.now = () => t; const J = [...'abcdefghijklmnop'].slice(0, n).map((id) => ({ id })), etat = { fin: false };
  const ctx = { players: () => J, connected: () => J, rounds: () => manches, fresh: () => [['Un vélo', 100, '€', '🚲', 'note'], ['Un café', 2.5, '€', '☕', 'note']], schedule: (ms, f) => file.push([t + ms, f]), endGame: () => { etat.fin = true; } }, g = D.create(ctx);
  const avance = (ms) => { const fin = t + ms; for (;;) { file.sort((a, b) => a[0] - b[0]); if (!file.length || file[0][0] > fin) break; const [q, f] = file.shift(); t = q; f(); } t = fin; };
  const act = (id, type, p) => D.onAction(ctx, g, id, type, p, { isHost: id === 'a' }), vu = (id) => D.stateFor(ctx, g, id); act('a', 'next');
  return { g, act, avance, vu, etat, J, ctx };
}
test('tous ont répondu : verrouillage, puis le prix', () => { const p = partie(); p.act('a', 'price', '90'); p.act('b', 'price', '99,5'); assert.equal(p.g.phase, 'guess'); p.act('c', 'price', '101'); assert.equal(p.g.phase, 'lock'); p.avance(T.LOCK_MS); assert.equal(p.g.phase, 'reveal'); assert.deepEqual(p.g.scores, { a: 0, b: 100, c: 0 }); });
test('le vrai prix ne part jamais avant la révélation', () => { const p = partie(); p.act('a', 'price', 90); p.act('b', 'price', 110); const secret = (s) => !('price' in s.cur) && !('list' in s.cur) && !('note' in s.cur) && !('gains' in s.cur); assert.ok(secret(p.vu('a'))); assert.equal(p.vu('a').cur.props, undefined); assert.equal(p.vu('a').cur.mine, 90); assert.equal(p.vu(null).cur.mine, null); p.act('c', 'price', 1); assert.ok(secret(p.vu(null))); assert.deepEqual(p.vu(null).cur.props, { a: 90, b: 110, c: 1 }); });
test('réponses verrouillées : on ne peut plus changer son prix', () => { const p = partie(2); p.act('a', 'price', 10); p.act('b', 'price', 20); p.act('a', 'price', 100); p.avance(T.LOCK_MS); assert.equal(p.g.scores.a, 0); assert.equal(p.g.scores.b, 100); });
test('prix exact : bonus ; tout le monde dépasse : 50 au plus proche', () => { const p = partie(2); p.act('a', 'price', 100); p.act('b', 'price', 20); p.avance(T.LOCK_MS); assert.equal(p.g.scores.a, 150); p.act('a', 'next'); p.act('a', 'price', 3); p.act('b', 'price', 9); p.avance(T.LOCK_MS); assert.deepEqual(p.g.scores, { a: 200, b: 0 }); });
test('temps écoulé, sans réponse ou à moitié', () => { const p = partie(); p.avance(T.GUESS_MS); assert.equal(p.g.phase, 'reveal'); assert.deepEqual(p.g.cur.list, []); p.act('a', 'next'); p.act('b', 'price', 1); p.avance(T.GUESS_MS); assert.equal(p.g.phase, 'lock'); p.avance(T.LOCK_MS); assert.equal(p.g.scores.b, 100); });
test('l\'hôte peut passer le suspense, sans révéler deux fois', () => { const p = partie(2); p.act('a', 'price', 10); p.act('a', 'next'); assert.equal(p.g.phase, 'lock'); p.act('a', 'next'); assert.equal(p.g.phase, 'reveal'); p.avance(T.LOCK_MS * 2); assert.equal(p.g.phase, 'reveal'); assert.equal(p.g.scores.a, 100); p.act('a', 'next'); assert.equal(p.g.phase, 'guess'); p.avance(500); assert.equal(p.vu('a').age, 500); });
test('le dernier joueur attendu s\'en va : la manche continue', () => { const p = partie(); p.act('a', 'price', 1); p.act('b', 'price', 2); p.J.pop(); D.onPlayersChanged(p.ctx, p.g); assert.equal(p.g.phase, 'lock'); });
test('partie entière jusqu\'au podium', () => { const p = partie(16); for (let r = 0; r < 2; r++) { for (const j of p.J) p.act(j.id, 'price', 1); p.avance(T.LOCK_MS); p.act('a', 'next'); } assert.ok(p.etat.fin); assert.equal(p.vu(null).phase, 'end'); });
