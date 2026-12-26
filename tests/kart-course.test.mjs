// 🏎️ Karting : circuits, physique, volant du téléphone et règles du serveur (sans navigateur).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import RAPIER from '../public/golf/vendor/rapier.js';
import { CIRCUITS } from '../public/kart/parcours/circuits.js';
import { creerPiste } from '../public/kart/parcours/piste.js';
import { creerCourse, VMAX, HAUT } from '../public/kart/physique/monde.js';
import { droiteEcran, inclinaison, versVolant } from '../public/kart/manette/volant.js';
await RAPIER.init();
const modeles = JSON.parse(readFileSync(new URL('../public/kart/modeles.json', import.meta.url))), noms = Object.keys(modeles);
const course = (id, coureurs, plus = {}) => { const vus = {}, piste = creerPiste(id), C = creerCourse({ RAPIER, piste, modeles, coureurs, tours: 2, graine: 7, niveau: 'normal', dire: (t) => { vus[t] = (vus[t] || 0) + 1; }, ...plus }); return { C, piste, vus }; };
const seul = (id = 'parc', plus = {}) => { const r = course(id, [{ id: 'moi', modele: 'classique' }], plus); return { ...r, k: r.C.karts[0], roule: (s, cmd = {}) => { for (let i = 0; i < s * 60; i++) r.C.pas({ moi: { x: 0, ...(typeof cmd === 'function' ? cmd(r.C.karts[0], r.piste) : cmd) } }); } }; };
// suit la route : sert aux essais de conduite
const suivre = (plus = {}) => (k, P) => { const p = P.en(k.i + Math.round(5 + k.v * 0.2)), a = Math.atan2(p.z - k.z, p.x - k.x) - k.cap; return { x: Math.max(-1, Math.min(1, Math.atan2(Math.sin(a), Math.cos(a)) * 2.6)), gaz: true, ...plus }; };

for (const id of Object.keys(CIRCUITS)) test(`${id} : huit robots terminent la course`, () => {
  const { C, vus } = course(id, Array.from({ length: 8 }, (_, i) => ({ id: `r${i}`, robot: true, modele: noms[i % 4] })));
  for (let i = 0; i < 60 * 170 && !C.karts.every((k) => k.fini); i++) { C.pas({}); for (const k of C.karts) assert.ok(Number.isFinite(k.x + k.y + k.z + k.v)); }
  assert.ok(C.karts.every((k) => k.fini), 'tous arrivés'); assert.deepEqual(C.karts.map((k) => k.place).sort(), [1, 2, 3, 4, 5, 6, 7, 8]); assert.equal(vus.arrivee, 8); assert.ok(vus.saute && vus.derape && vus.caisse);
});
test('au départ, le kart attend posé sur la route', () => { const { C, k, piste, roule } = seul(); roule(3.8, { gaz: true }); assert.ok(C.t < 0 && k.v === 0); assert.ok(Math.abs(k.y - piste.en(k.i).y - HAUT) < 0.03); });
test('départ canon au bon moment, moteur calé si on appuie trop tôt', () => { const a = seul(); a.roule(3.5); a.roule(0.7, { a: true, gaz: true }); assert.ok(a.vus.canon && !a.vus.cale); const b = seul(); b.roule(4.2, { a: true, gaz: true }); assert.ok(b.vus.cale && !b.vus.canon); });
test('gaz, frein, marche arrière', () => { const { k, roule } = seul(); roule(4.1); roule(2, suivre()); assert.ok(k.v > VMAX * 0.7); roule(1.2, { frein: true }); assert.ok(k.v < 1); roule(0.6, { frein: true }); assert.ok(k.v < -3); });
test('le volant vers la droite fait tourner à droite', () => { const { k, roule } = seul(); roule(4.1); roule(1, suivre()); const c = k.cap; roule(0.3, { x: 1, gaz: true }); assert.ok(Math.sin(k.cap - c) > 0.15); });
test('dérapage tenu puis relâché : un turbo, qui retombe ensuite', () => {
  const { k, vus, roule } = seul('epingles'); let sens = 0; roule(4.1);
  // on tient le dérapage tant que la route tourne du même côté, puis on relâche
  const virage = (q, P) => { const c = suivre()(q, P); if (!sens && Math.abs(c.x) > 0.4 && q.v > 16) sens = Math.sign(c.x); else if (sens && (c.x * sens < -0.6 || (q.drift?.niv || 0) >= 1)) sens = 0; return { ...c, a: !!sens }; };
  for (let n = 0; n < 60 && !vus.boost; n++) roule(1, virage);
  assert.ok(vus.etincelles && vus.boost, JSON.stringify(vus)); roule(0.1, suivre()); while (k.turbo > 0) roule(0.1, suivre()); roule(1.4, suivre()); assert.ok(k.turbo > 0 || k.v < VMAX * 1.12, `vitesse ${k.v}`);
});
test('hors de la route on ralentit, et « replacer » remet au milieu', () => { const { k, piste, roule } = seul(); roule(4.1); roule(2, suivre()); const p = piste.en(k.i); void p; k.x += 1; roule(0.05, { c: true }); assert.ok(k.depose > 0); roule(2.5); assert.ok(k.depose <= 0 && Math.abs(k.cote) < 1); });
test('téléphone coupé : un robot conduit, puis rend le volant', () => { const { k, roule } = seul(); roule(4.1); k.auto = true; roule(4); const p = k.progres; assert.ok(p > 40); k.auto = false; roule(5, { frein: false }); assert.ok(Math.abs(k.v) < 6); });

test('volant : même sens dans toutes les positions du téléphone', () => {
  // q tel que « haut » vaille u dans les axes du téléphone
  const q = (u) => { const [x, y, z] = u, w = 1 + y, n = Math.hypot(-(-z), 0, -x, w); return [z / n * -1, 0, x / n, w / n]; }, haut = (r, s) => [Math.cos(r) * s * 0.8, Math.sin(r), Math.cos(r) * 0.6];
  for (const deg of [-25, 25]) { const r = (deg * Math.PI) / 180, u = haut(r, 1), v = [-u[0], -u[1], u[2]];
    assert.ok(Math.abs(inclinaison(q(u), droiteEcran(90, false)) - deg) < 0.01); assert.ok(Math.abs(inclinaison(q(v), droiteEcran(270, false)) - deg) < 0.01); assert.ok(Math.abs(inclinaison(q(u), droiteEcran(0, true)) - deg) < 0.01); }
  assert.equal(versVolant(1), 0); assert.equal(versVolant(60), 1); assert.equal(versVolant(-60), -1); assert.ok(versVolant(12, 1.5) > versVolant(12, 1));
});
test('serveur : robots sur la grille, points, meilleur tour, karts choisis', () => {
  const jeu = createRequire(import.meta.url)('../games/bolides.js'), ids = ['a', 'b'], opt = { circuit: 'parc', grille: '6', niveau: 'normal' }, js = ids.map((id) => ({ id, name: id, connected: true }));
  const ctx = { players: () => js, connected: () => js, option: (k) => opt[k], rounds: (n) => n, buzz() {}, player: (id) => js.find((p) => p.id === id), hostId: () => 'a', isHost: (id) => id === 'a', after() {}, update() {}, toast() {} };
  const g = jeu.create(ctx); assert.equal(g.totalRounds, 1); jeu.onAction(ctx, g, 'a', 'kart', { modele: 'fusee', couleur: 'rouge' }, { isHost: true }); assert.equal(g.karts.a.modele, 'fusee'); assert.match(g.karts.a.couleur, /^#/); jeu.onAction(ctx, g, 'a', 'kart', { modele: 'char' }, { isHost: true }); assert.equal(g.karts.a.modele, 'fusee');
  jeu.onAction(ctx, g, 'a', 'next', undefined, { isHost: true }); assert.ok(g.practice); jeu.onAction(ctx, g, 'a', 'next', undefined, { isHost: true }); assert.ok(!g.practice && g.phase === 'play'); assert.equal(g.robots.length, 4);
  const ev = (t, p) => jeu.onScreenEvent(ctx, g, t, p); ev('finish', { pid: 'robot-0', ms: 90000 }); ev('finish', { pid: 'b', ms: 91000 }); ev('finish', { pid: 'a', ms: 92000 }); assert.equal(g.phase, 'play', 'on laisse savourer l\'arrivée'); ev('raceEnd', { order: [], best: { pid: 'a', ms: 29000 } });
  assert.equal(g.phase, 'roundEnd'); assert.deepEqual(g.result.ranking.slice(0, 3), ['robot-0', 'b', 'a']); assert.equal(g.scores.b, 8); assert.equal(g.scores.a, 8); assert.equal(Object.keys(g.scores).length, 2);
});
