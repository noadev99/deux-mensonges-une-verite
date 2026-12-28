// Les parcours du golf : tous différents, jouables d'un bout à l'autre, et choisis ou tirés au sort.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import RAPIER from '../public/golf/vendor/rapier.js';
import { creerTerrain } from '../public/golf/parcours/terrain.js';
import { MONDES } from '../public/golf/parcours/mondes.js';
import { creerMonde, depart, PAS } from '../public/golf/physique/monde.js';
const lire = (f) => JSON.parse(readFileSync(new URL(`../public/golf/${f}`, import.meta.url)));
const D = lire('parcours/trous.json'), CLUBS = lire('clubs.json'), golf = createRequire(import.meta.url)('../games/golf.js');
await RAPIER.init();
const tous = D.parcours.flatMap((P) => P.trous.map((t) => ({ P, t, T: creerTerrain({ ...t, monde: P.id }) })));

test('onze parcours de trois trous, chacun dans son monde', () => {
  assert.equal(D.parcours.length, 11); assert.deepEqual(D.parcours.map((p) => p.id).sort(), Object.keys(MONDES).sort());
  for (const k of ['id', 'nom', 'emoji', 'desc']) assert.equal(new Set(D.parcours.map((p) => p[k])).size, 11, k);
  assert.equal(new Set(tous.map((x) => x.t.nom)).size, 33); assert.equal(new Set(tous.map((x) => JSON.stringify([x.t.trou, x.t.route]))).size, 33);
  for (const P of D.parcours) assert.equal(P.trous.length, 3, P.id);
});

test('départ, green et obstacles bien placés ; chaque cible conseillée est un endroit où poser sa balle', () => {
  for (const { P, t, T } of tous) {
    const n = `${P.id} / ${t.nom}`; assert.equal(T.sol(0, 0), 'depart', n); assert.equal(T.sol(...t.trou), 'green', n);
    for (let x = -16; x <= 16; x++) for (let z = -16; z <= 16; z++) if (T.dGreen(t.trou[0] + x, t.trou[1] + z) < 0) assert.ok(!T.eauEn(t.trou[0] + x, t.trou[1] + z), `${n} : green dans l'eau`);
    for (const c of T.colonnes) { assert.ok(T.dGreen(c.x, c.z) > c.r + 1.5, `${n} : colonne sur le green`); assert.ok(!T.eauEn(c.x, c.z), `${n} : colonne dans l'eau`); }
    let x = 0, z = 0, k = 0;                              // on suit la visée conseillée d'un coude à l'autre
    while (k++ < 6) { const cap = T.viser(x, z), but = [t.trou, ...t.route.slice(1, -1)].find(([a, b]) => Math.abs(Math.atan2(a - x, -(b - z)) - cap) < 1e-6); assert.ok(but, n); [x, z] = but; assert.ok(['fairway', 'green'].includes(T.sol(x, z)), `${n} : on conseille de viser ${T.sol(x, z)}`); if (but === t.trou) break; }
    assert.ok(k <= t.par - 2, `${n} : trop de coups pour atteindre le green`);
  }
});
test('une balle posée sur un pilier, un rocher ou un toit redescend toujours', () => {
  for (const { P, t, T } of tous) {
    const M = creerMonde(RAPIER, T);
    for (const c of [...T.colonnes, ...T.rochers.map((r) => ({ ...r, h: r.r })), T.monument].filter(Boolean)) {
      const b = M.creerBalle(); b.poser(0, 0); b.lancer({ v: { x: 0, y: 0, z: 0 }, w: { x: 0, y: 0, z: 0 } }); b.corps.setTranslation({ x: c.x, y: c.y + c.h + 3, z: c.z }, true);
      let i = 0; while (b.etat !== 'fini' && i++ < 30 / PAS) M.pas(); assert.equal(b.etat, 'fini', `${P.id} / ${t.nom} : balle bloquée`); b.retirer();
    }
    M.liberer();
  }
});
test('sur la Lune la balle va aussi loin que sur Terre, mais vole plus longtemps', () => {
  const coup = (monde) => { const T = creerTerrain({ ...D.essai, relief: 0, arbres: 0, monde }), M = creerMonde(RAPIER, T), b = M.creerBalle(); b.poser(0, 0); b.lancer(depart(CLUBS, { club: 'fer', power: 0.8, face: 0, loft: 0 }, 'depart', 120, 0, T.W.gravite)); let i = 0; while (b.porte == null && i++ < 5000) M.pas(); const r = [b.porte, i * PAS]; M.liberer(); return r; };
  const [a, ta] = coup('campagne'), [b, tb] = coup('lune'); assert.ok(Math.abs(a - b) < 4, `${a} / ${b}`); assert.ok(tb > ta * 1.4, `${ta} / ${tb}`);
});
test('sur la neige, les lacs sont gelés : on glisse, sans pénalité', () => {
  const { T } = tous.find((x) => x.t.nom === 'Le lac gelé'); assert.equal(T.sol(-2, -88), 'glace'); assert.equal(T.eauEn(-2, -88), null); assert.ok(CLUBS.sols.glace);
});
const salon = (option, manches) => { const vus = new Set(); return { option: (k) => (k === 'parcours' ? option : k === 'aide' ? 'normal' : 'non'), rounds: (n) => Math.min(n, manches || n), connected: () => [{ id: 'a' }], players: () => [{ id: 'a' }], player: () => ({ connected: true }), fresh: (l) => { const r = l.filter((x) => !vus.has(x)); const x = r[Math.floor(Math.random() * r.length)]; vus.add(x); return [x]; } }; };
test('le parcours se choisit, ou se tire au sort sans se répéter ; la partie garde trois trous', () => {
  const choix = golf.options.find((o) => o.key === 'parcours'); assert.equal(choix.choices.length, 12);
  for (const P of D.parcours) { const c = salon(P.id), g = golf.create(c), s = golf.stateFor(c, g, null); assert.equal(g.totalRounds, 3); assert.equal(s.parcours.nom, P.nom); assert.equal(s.parcours.trous, undefined); assert.deepEqual(s.pars, P.trous.map((t) => t.par)); }
  const c = salon('surprise'); assert.equal(new Set(D.parcours.map(() => golf.create(c).parcours)).size, 11);
  assert.equal(golf.create(salon('lune', 2)).totalRounds, 2);
});
