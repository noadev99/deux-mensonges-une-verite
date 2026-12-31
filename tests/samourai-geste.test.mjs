// ⚔️ Détection des coups de sabre, avec des mouvements simulés à 60 mesures par seconde.
import test from 'node:test';
import assert from 'node:assert/strict';
import { creerGeste, tourner, REGLAGES } from '../public/samourai/manette/geste.js';
const RAD = Math.PI / 180, mul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
const rot = (ax, deg) => { const s = Math.sin((deg * RAD) / 2), n = Math.hypot(...ax); return [(ax[0] / n) * s, (ax[1] / n) * s, (ax[2] / n) * s, Math.cos((deg * RAD) / 2)]; }, inv = (q) => [-q[0], -q[1], -q[2], q[3]];
// Le joueur regarde vers −Z ; à plat ventre du téléphone vers le ciel, la pointe est vers −Z (attitude q0), puis on la lève de « pitch » degrés.
const pose = ({ pitch = 45, lacet = 0, roulis = 0, cap = 0 }) => mul(rot([0, 1, 0], cap + lacet), mul(rot([1, 0, 0], pitch), mul(rot([1, 0, 0], -90), rot([0, 1, 0], roulis))));
function jouer(etapes, { seuil, dt = 1 / 60, cap = 0, roulis = 0, bruit = 0 } = {}) {
  const coups = [], G = creerGeste({ surCoup: (c) => coups.push(c) }); if (seuil) G.seuil = seuil; let p = { pitch: 45, lacet: 0, roulis }, t = 0, q = pose({ ...p, cap }), graine = 1; const alea = () => (graine = (graine * 16807) % 2147483647) / 2147483647 - 0.5;
  const pas = (n) => { const q2 = pose({ ...n, cap }), d = mul(inv(q), q2), s = Math.hypot(d[0], d[1], d[2]), k = s > 1e-9 ? (2 * Math.atan2(s, Math.abs(d[3])) * Math.sign(d[3] || 1)) / s / dt : 0; q = q2; t += dt * 1000; G.maj(q, [d[0] * k + alea() * bruit, d[1] * k + alea() * bruit, d[2] * k + alea() * bruit], dt, t); };
  for (let i = 0; i < 60; i++) pas(p);
  for (const [duree, vers] of etapes) { const a = { ...p }, n = Math.round(duree / dt / 1000); for (let i = 1; i <= n; i++) { const k = i / n, u = k * k * (3 - 2 * k); pas({ pitch: a.pitch + ((vers.pitch ?? a.pitch) - a.pitch) * u, lacet: a.lacet + ((vers.lacet ?? a.lacet) - a.lacet) * u, roulis: a.roulis + ((vers.roulis ?? a.roulis) - a.roulis) * u }); } p = { ...a, ...vers }; }
  for (let i = 0; i < 20; i++) pas(p); return Object.assign(coups.map((c) => c.dir), { coups, G });
}
test('la convention des axes est la bonne', () => { const q = pose({ pitch: 45 }), b = tourner(q, [0, 1, 0]); assert.ok(b[1] > 0.7 && b[2] < -0.7); assert.ok(tourner(pose({ pitch: 45, lacet: 30 }), [0, 1, 0])[0] < 0, 'lacet positif = vers la gauche'); });
test('les trois coups sont reconnus, quelle que soit la direction où regarde le joueur et la prise du téléphone', () => {
  for (const cap of [0, 70, 180, -120]) for (const roulis of [0, 40, 90, -90]) { const o = { cap, roulis };
    assert.deepEqual([...jouer([[150, { pitch: -25 }]], o)], ['haut'], `haut ${cap}/${roulis}`); assert.deepEqual([...jouer([[150, { lacet: 80 }]], o)], ['gauche'], `gauche ${cap}/${roulis}`); assert.deepEqual([...jouer([[150, { lacet: -80 }]], o)], ['droite'], `droite ${cap}/${roulis}`); }
});
test('un coup vertical complet, sabre levé puis abattu, ne compte qu\'une fois', () => { assert.deepEqual([...jouer([[350, { pitch: 120 }], [180, { pitch: -20 }]])], ['haut']); });
test('l\'élan modéré dans l\'autre sens ne déclenche pas de coup', () => { assert.deepEqual([...jouer([[260, { lacet: -45 }], [150, { lacet: 70 }]])], ['gauche']); assert.deepEqual([...jouer([[260, { lacet: 45 }], [150, { lacet: -70 }]])], ['droite']); });
test('le retour en garde ne déclenche rien', () => { assert.deepEqual([...jouer([[150, { lacet: 75 }], [60, {}], [420, { lacet: 0 }]])], ['gauche']); assert.deepEqual([...jouer([[150, { pitch: -25 }], [60, {}], [380, { pitch: 45 }]])], ['haut']); });
test('changer de direction en route donne deux coups : c\'est la feinte', () => {
  assert.deepEqual([...jouer([[130, { lacet: -60 }], [170, { lacet: 85 }]])], ['droite', 'gauche']);
  assert.deepEqual([...jouer([[130, { pitch: -15 }], [40, {}], [140, { lacet: 80 }]])], ['haut', 'gauche']);
});
test('rien ne se déclenche tout seul : tremblement, tape, poignet qui tourne, téléphone levé ou déplacé lentement', () => {
  assert.equal(jouer([[1500, {}]], { bruit: 1.6 }).length, 0); assert.equal(jouer([[40, { pitch: 40 }], [40, { pitch: 45 }]]).length, 0); assert.equal(jouer([[160, { roulis: 90 }], [160, { roulis: -60 }]]).length, 0); assert.equal(jouer([[220, { pitch: 115 }]]).length, 0); assert.equal(jouer([[900, { lacet: 80 }], [900, { lacet: -80 }]]).length, 0);
});
test('la sensibilité se règle', () => { const doux = [[330, { lacet: 60 }]]; assert.equal(jouer(doux, { seuil: REGLAGES.max }).length, 0); assert.deepEqual([...jouer(doux, { seuil: REGLAGES.min })], ['gauche']); });
test('le geste est daté pendant le mouvement, en moins d\'un dixième de seconde', () => { const c = jouer([[160, { lacet: 80 }]]).coups[0]; assert.ok(c.t - 1000 < 100, `${c.t - 1000} ms`); });
test('la lame suit le téléphone', () => { const a = jouer([[600, { lacet: -40 }]]).G; assert.ok(a.x > 0.35, `x ${a.x}`); const b = jouer([[600, { pitch: 105 }]]).G; assert.ok(b.y > 0.6, `y ${b.y}`); });

// ─── La garde : le téléphone est suivi en continu. Étapes : [durée, orientation, main { x, y } en mètres] ───
function garder(etapes, { cap = 0, roulis = 0, pitch = 30, bruit = 0, defense = true } = {}) {
  const dt = 1 / 60, zones = [], G = creerGeste({ surZone: (z) => zones.push(z) }); G.defense = defense; let p = { pitch, lacet: 0, roulis, x: 0, y: 0 }, q = pose({ ...p, cap }), t = 0, v = [0, 0, 0], h0 = [0, 0, 0], graine = 7; const alea = () => (graine = (graine * 16807) % 2147483647) / 2147483647 - 0.5;
  const pas = (n) => { const q2 = pose({ ...n, cap }), d = mul(inv(q), q2), s = Math.hypot(d[0], d[1], d[2]), k = s > 1e-9 ? (2 * Math.atan2(s, Math.abs(d[3])) * Math.sign(d[3] || 1)) / s / dt : 0; q = q2; t += dt * 1000; const c = cap * RAD, h = [n.x * Math.cos(c), n.y, -n.x * Math.sin(c)], v2 = h.map((x, i) => (x - h0[i]) / dt), a = v2.map((x, i) => (x - v[i]) / dt); v = v2; h0 = h; a[1] += 9.81; G.maj(q, [d[0] * k + alea() * bruit, d[1] * k + alea() * bruit, d[2] * k + alea() * bruit], dt, t, tourner(inv(q), a).map((x) => x + alea() * bruit * 0.6)); };
  for (let i = 0; i < 60; i++) pas(p); for (const [duree, vers] of etapes) { const a = { ...p }, n = Math.round(duree / dt / 1000); for (let i = 1; i <= n; i++) { const k = i / n, u = k * k * (3 - 2 * k), r = {}; for (const c in a) r[c] = a[c] + ((vers[c] ?? a[c]) - a[c]) * u; pas(r); } p = { ...a, ...vers }; } return Object.assign(zones.map((z) => z.dir), { zones, G });
}
const PRISES = [0, 70, 180, -120].flatMap((cap) => [0, 40, 90, -90].map((roulis) => ({ cap, roulis })));
test('garde : lever, pencher à gauche ou à droite place le sabre du bon côté, et il y reste', () => { for (const o of PRISES) { const n = JSON.stringify(o);
  assert.deepEqual([...garder([[250, { pitch: 75 }], [1500, {}]], o)], ['haut'], n); assert.deepEqual([...garder([[250, { lacet: 40 }], [1500, {}]], o)], ['gauche'], n); assert.deepEqual([...garder([[250, { lacet: -40 }], [1500, {}]], o)], ['droite'], n); } });
test('garde : déplacer la main sans pencher marche aussi, avec de vraies mesures bruitées', () => { for (const cap of [0, 90, -140]) { const o = { cap, bruit: 0.3 };
  assert.equal(garder([[260, { x: -0.3 }], [700, {}]], o)[0], 'gauche', `gauche ${cap}`); assert.equal(garder([[260, { x: 0.3 }], [700, {}]], o)[0], 'droite', `droite ${cap}`); assert.equal(garder([[260, { y: 0.3 }], [700, {}]], o)[0], 'haut', `haut ${cap}`); } });
test('garde : revenir devant soi la relâche, et on passe directement d\'un côté à l\'autre', () => {
  assert.deepEqual([...garder([[250, { lacet: 40 }], [600, {}], [250, { lacet: 0 }], [600, {}]])], ['gauche', null]); const l = garder([[250, { lacet: 40 }], [500, {}], [300, { lacet: -40 }], [500, {}]]).filter(Boolean); assert.deepEqual([...l], ['gauche', 'droite']); assert.equal(garder([[250, { lacet: -40 }], [500, {}], [300, { lacet: 0, pitch: 80 }], [500, {}]]).at(-1), 'haut');
});
test('garde : rien au repos, en tremblant ou en tournant le poignet ; tenue, elle ne clignote pas', () => { assert.equal(garder([[6000, {}]], { bruit: 0.8 }).length, 0); assert.equal(garder([[300, { roulis: 60 }], [300, { roulis: -40 }], [500, {}]]).length, 0); assert.deepEqual([...garder([[250, { lacet: 32 }], [5000, {}]], { bruit: 0.5 })], ['gauche']); });
test('garde : elle est prise en moins d\'un quart de seconde', () => { const z = garder([[250, { lacet: 45 }], [300, {}]]).zones[0]; assert.ok(z.t - 1000 < 200, `${z.t - 1000} ms`); });
test('garde : si la personne se tourne peu à peu, « devant soi » la suit', () => { assert.equal(garder([[14000, { lacet: 50 }], [2500, {}]]).filter(Boolean).length, 0); });
