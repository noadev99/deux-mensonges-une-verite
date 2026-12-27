// Le Démineur : les règles restent sur le serveur ; le journal des gestes (rejoué en 3D) doit les suivre exactement.
import test from 'node:test'; import assert from 'node:assert/strict'; import { createRequire } from 'module';
const D = createRequire(import.meta.url)('../games/demineur.js'), { GLYPHS } = D._test;
function salon(n, opts = {}) {
  const pl = Array.from({ length: n }, (_, i) => ({ id: 'j' + i, name: 'J' + i })), flux = [], off = new Set(), ctx = { connected: () => pl.filter((p) => !off.has(p.id)), players: () => pl, player: (id) => pl.find((p) => p.id === id), option: (k) => opts[k], rounds: (d) => d, schedule: () => {}, broadcast: () => {}, buzz: () => {}, flux: (...a) => flux.push(a), endGame: () => {} };
  const g = D.create(ctx), faire = (pid, type, p) => D.onAction(ctx, g, pid, type, p, { isHost: pid === 'j0' }); faire('j0', 'next'); return { ctx, g, faire, flux, off };
}
// la suite d'actions qui désamorce un module
const solution = (m) => { const l = { m: m.label }, s = m.sol; switch (m.type) {
  case 'wires': return (s.order || [s.target]).map((i) => ['cut', { ...l, i }]); case 'dial': return [...Array(s.code).fill(['dial', { ...l, d: 1 }]), ['ok', l]]; case 'symbols': return (s.set || s.order).map((k) => ['sym', { ...l, i: m.pub.glyphs.indexOf(GLYPHS[k][0]) }]);
  case 'switches': return [...s.target.map((v, i) => (v !== m.pub.state[i] ? ['sw', { ...l, i }] : null)).filter(Boolean), ['ok', l]]; case 'code': return [...[...s.code].map((d) => ['key', { ...l, d: +d }]), ['ok', l]]; case 'arrows': return [...s.seq.map((d) => ['arrow', { ...l, d }]), ['ok', l]]; case 'button': return s.n ? [...Array(s.n).fill(['press', l]), ['ok', l]] : null; default: return null; } };
const faux = (g) => { for (const m of g.modules) { if (m.solved) continue; if (m.type === 'dial' && m.pub.value !== m.sol.code || m.type === 'code' || m.type === 'arrows') return ['ok', { m: m.label }]; if (m.type === 'wires' && !m.sol.order) return ['cut', { m: m.label, i: m.pub.list.findIndex((w, i) => !w.cut && i !== m.sol.target) }]; } return null; };
const etat = (x, pid = 'j1') => JSON.parse(JSON.stringify(D.stateFor(x.ctx, x.g, pid)));

test('chaque action acceptée donne un geste, et rejouer les gestes redonne l\'état du serveur', () => {
  let vus = new Set(); for (let k = 0; k < 60; k++) { const x = salon(2 + (k % 9), { trio: 'off', level: k % 2 ? 'expert' : 'normal' }), vue = Object.fromEntries(etat(x).bomb.modules.map((m) => [m.label, m.pub])); let n = 0;
    for (const m of x.g.modules) { const l = solution(m); if (!l) continue; vus.add(m.type); for (const [t, p] of l) { x.faire('j' + (n % 2), t, p); const G = x.g.gestes.at(-1); assert.equal(G.n, ++n); assert.equal(G.pid, 'j' + ((n - 1) % 2)); assert.equal(G.type, t); assert.equal(G.m, m.label); Object.assign(vue, JSON.parse(JSON.stringify(G.mods))); } assert.equal(m.solved, true); assert.equal(x.g.gestes.at(-1).ok, true); }
    for (const m of etat(x).bomb.modules) { delete m.pub.seq; const v = vue[m.label]; delete v.seq; assert.deepEqual(v, m.pub); } assert.equal(x.g.strikes, 0); } assert.ok(vus.size >= 7, [...vus].join());
});
test('une action refusée ou sans effet ne fait bouger personne', () => {
  for (let k = 0; k < 20; k++) { const x = salon(4, { trio: 'off' }), m = x.g.modules.find((y) => y.type === 'wires'); x.faire('inconnu', 'cut', { m: 'A', i: 0 }); x.faire('j1', 'cut', { m: 'Z', i: 0 }); x.faire('j1', 'cut'); x.faire('j1', 'bidon', { m: 'A' }); assert.equal(x.g.gestes.length, 0); if (!m) continue; x.faire('j1', 'cut', { m: m.label, i: m.sol.order?.[0] ?? m.sol.target }); const n = x.g.gestes.length; x.faire('j2', 'cut', { m: m.label, i: m.sol.order?.[0] ?? m.sol.target }); assert.equal(x.g.gestes.length, n, 'câble déjà coupé'); }
  const x = salon(3, { trio: 'capitaine' }), autre = x.g.players.find((p) => p !== x.g.captain); if (x.g.trio === 'capitaine') { for (const m of x.g.modules) assert.ok(x.faire(autre, 'ok', { m: m.label })?.error); assert.equal(x.g.gestes.length, 0); }
});
test('une erreur est marquée, et la fin garde le dernier geste', () => {
  let faits = 0; for (let k = 0; k < 40 && faits < 8; k++) { const x = salon(4, { trio: 'off' }); let e = 0; while (x.g.phase === 'bomb') { const f = faux(x.g); if (!f) break; x.faire('j1', ...f); e++; assert.equal(x.g.gestes.at(-1).ok, false); assert.equal(x.g.gestes.at(-1).strikes, e); } if (x.g.phase !== 'boom') continue; faits++; const s = etat(x); assert.equal(s.gestes.at(-1).n, e); assert.equal(s.result.why, 'strikes'); assert.ok(s.depuis >= 0 && s.depuis < 1000); const c = s.cle; x.faire('j0', 'next'); assert.notEqual(x.g.cle, c); assert.equal(x.g.gestes.length, 0); } assert.ok(faits >= 4);
});
test('les solutions et les fiches des autres ne partent jamais pendant la partie', () => { const x = salon(5, { trio: 'off' }), s = etat(x); assert.equal(s.solutions, undefined); assert.ok(!('sol' in s.bomb.modules[0])); assert.ok(!JSON.stringify(s.gestes).includes('"sol"')); const autres = x.g.players.filter((p) => p !== 'j1').flatMap((p) => x.g.hands[p]), moi = s.hand.map((c) => JSON.stringify(c)); for (const c of autres) if (!moi.includes(JSON.stringify(c))) assert.ok(!JSON.stringify(s).includes(JSON.stringify(c.lines))); });
test('la visée d\'un câble est montrée sans rien changer au jeu', () => {
  let ok = 0; for (let k = 0; k < 20; k++) { const x = salon(4, { trio: 'off' }), m = x.g.modules.find((y) => y.type === 'wires'), n = x.flux.length; if (!m) continue; const avant = JSON.stringify(x.g.modules); D.onCtl(x.g, 'j1', { m: m.label, i: 1 }); assert.deepEqual(x.flux.at(-1), ['demineur', { k: x.g.cle, v: ['j1', m.label, 1] }, true]); assert.equal(JSON.stringify(x.g.modules), avant); D.onCtl(x.g, 'j1', { m: m.label, i: 0 }); for (const c of [null, {}, { m: 5 }, { m: m.label, i: 99 }, { m: m.label, i: 'x' }, { m: '__proto__', i: 0 }]) D.onCtl(x.g, 'j2', c); D.onCtl(x.g, 'inconnu', { m: m.label, i: 0 }); assert.equal(x.flux.length, n + 1); ok++; } assert.ok(ok > 3);
});
