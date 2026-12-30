// 🪄 Les six gestes de la baguette, avec des mouvements simulés à 60 mesures par seconde.
import test from 'node:test';
import assert from 'node:assert/strict';
import { creerGeste, REGLAGES } from '../public/sorciers/manette/geste.js';
const RAD = Math.PI / 180, mul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
const rot = (ax, deg) => { const s = Math.sin((deg * RAD) / 2), n = Math.hypot(...ax); return [(ax[0] / n) * s, (ax[1] / n) * s, (ax[2] / n) * s, Math.cos((deg * RAD) / 2)]; }, inv = (q) => [-q[0], -q[1], -q[2], q[3]];
const pose = ({ pitch = 30, lacet = 0, roulis = 0, cap = 0 }) => mul(rot([0, 1, 0], cap + lacet), mul(rot([1, 0, 0], pitch), mul(rot([1, 0, 0], -90), rot([0, 1, 0], roulis))));
// étapes : [durée ms, position visée] en douceur, ou [durée ms, fonction(u) → position]
function jouer(etapes, { seuil, cap = 0, roulis = 0, bruit = 0, pitch = 30, hz = 60 } = {}) {
  const dt = 1 / hz, sorts = [], G = creerGeste({ surSort: (c) => sorts.push(c) }); if (seuil) G.seuil = seuil; let p = { pitch, lacet: 0, roulis }, t = 0, q = pose({ ...p, cap }), graine = 1; const alea = () => (graine = (graine * 16807) % 2147483647) / 2147483647 - 0.5;
  const pas = (n) => { const q2 = pose({ ...n, cap }), d = mul(inv(q), q2), s = Math.hypot(d[0], d[1], d[2]), k = s > 1e-9 ? (2 * Math.atan2(s, Math.abs(d[3])) * Math.sign(d[3] || 1)) / s / dt : 0; q = q2; t += dt * 1000; G.maj(q, [d[0] * k + alea() * bruit, d[1] * k + alea() * bruit, d[2] * k + alea() * bruit], dt, t); };
  for (let i = 0; i < hz * 1.2; i++) pas(p); assert.ok(G.calibre, 'calibrée'); const t0 = t;
  for (const [duree, vers] of etapes) { const a = { ...p }, n = Math.round(duree / dt / 1000); for (let i = 1; i <= n; i++) { const k = i / n, u = k * k * (3 - 2 * k); if (typeof vers === 'function') { const o = vers(k); p = { pitch: a.pitch + (o.pitch || 0), lacet: a.lacet + (o.lacet || 0) / Math.max(0.35, Math.cos((a.pitch + (o.pitch || 0)) * RAD)), roulis: a.roulis + (o.roulis || 0) }; pas(p); } else pas({ pitch: a.pitch + ((vers.pitch ?? a.pitch) - a.pitch) * u, lacet: a.lacet + ((vers.lacet ?? a.lacet) - a.lacet) * u, roulis: a.roulis + ((vers.roulis ?? a.roulis) - a.roulis) * u }); } if (typeof vers !== 'function') p = { ...a, ...vers }; }
  for (let i = 0; i < 24; i++) pas(p); return Object.assign(sorts.map((c) => c.sort), { sorts, G, t0 });
}
const cercle = (r = 18, sens = 1, depart = 0, tours = 1.1, ovale = 1) => (u) => { const a = depart + sens * u * tours * 2 * Math.PI; return { pitch: r * (Math.sin(a) - Math.sin(depart)), lacet: r * ovale * 1.15 * (Math.cos(a) - Math.cos(depart)) }; };
const G4 = { feu: { pitch: 80 }, eclair: { pitch: -30 }, glace: { lacet: 60 }, telekinesie: { lacet: -60 } };

test('les quatre coups secs sont reconnus, où que regarde le joueur et de quelque façon qu\'il tienne le téléphone', () => {
  for (const cap of [0, 90, -150]) for (const roulis of [0, 35, 90, -90]) for (const pitch of [10, 30, 50]) for (const [s, vers] of Object.entries(G4)) { const v = vers.pitch != null ? { pitch: pitch + (s === 'feu' ? 45 : -55) } : vers; assert.deepEqual([...jouer([[170, v]], { cap, roulis, pitch })], [s], `${s} cap ${cap} roulis ${roulis} pitch ${pitch}`); }
});
test('petits et grands gestes, lents et rapides', () => { for (const [s, vers] of Object.entries(G4)) for (const d of [110, 160, 220]) assert.deepEqual([...jouer([[d, vers]])], [s], `${s} ${d} ms`); });
test('le cercle est un bouclier, dans les deux sens, quel que soit le point de départ', () => {
  for (const sens of [1, -1]) for (const dep of [0, 1.57, 3.14, 4.71]) for (const d of [450, 650, 850]) for (const r of [14, 24]) assert.deepEqual([...jouer([[d, cercle(r, sens, dep)]])], ['bouclier'], `sens ${sens} départ ${dep} durée ${d} rayon ${r}`);
});
test('un cercle ovale, comme à main levée, reste un bouclier', () => { for (const o of [0.6, 1.6]) for (const dep of [0, 1.57, 3.14, 4.71]) assert.deepEqual([...jouer([[650, cercle(20, 1, dep, 1.15, o)]])], ['bouclier'], `ovale ${o} départ ${dep}`); });
test('tourner vite le poignet est une tornade, sans compter le retour', () => { for (const s of [1, -1]) for (const pitch of [0, 30, 55]) assert.deepEqual([...jouer([[200, { roulis: s * 110 }], [60, {}], [300, { roulis: 0 }]], { pitch })], ['tornade'], `sens ${s} pitch ${pitch}`); });
test('le retour du bras ne lance rien', () => { for (const [s, vers] of Object.entries(G4)) assert.deepEqual([...jouer([[160, vers], [70, {}], [360, { pitch: 30, lacet: 0 }]])], [s], s); });
test('l\'élan modéré dans l\'autre sens ne lance rien', () => { assert.deepEqual([...jouer([[240, { pitch: 8 }], [170, { pitch: 75 }]])], ['feu']); assert.deepEqual([...jouer([[240, { lacet: -24 }], [170, { lacet: 55 }]])], ['glace']); });
test('changer de direction en route donne deux gestes : c\'est la feinte', () => {
  assert.deepEqual([...jouer([[150, { pitch: 62 }], [40, {}], [170, { lacet: 110 }]])], ['feu', 'glace']); assert.deepEqual([...jouer([[150, { lacet: 55 }], [170, { lacet: -65 }]])], ['glace', 'telekinesie']); assert.deepEqual([...jouer([[150, { pitch: 75 }], [60, {}], [200, { roulis: 110 }]])], ['feu', 'tornade']);
});
test('rien ne part tout seul : tremblement, tape sur l\'écran, téléphone déplacé ou tourné lentement', () => {
  assert.equal(jouer([[2500, {}]], { bruit: 0.8 }).length, 0); assert.equal(jouer([[40, { pitch: 34 }], [40, { pitch: 30 }]]).length, 0); assert.equal(jouer([[900, { lacet: 60 }], [1500, { lacet: -60 }]]).length, 0); assert.equal(jouer([[700, { pitch: 80 }], [700, { pitch: 0 }]]).length, 0); assert.equal(jouer([[600, { roulis: 90 }]]).length, 0); assert.equal(jouer([[2600, cercle(20)]]).length, 0);
});
test('un geste sec est reconnu en moins de deux dixièmes de seconde, avec vitesse, amplitude et durée', () => { const r = jouer([[160, { pitch: 80 }]]), c = r.sorts[0]; assert.ok(c.t - r.t0 < 200, `${c.t - r.t0} ms`); assert.ok(c.vitesse > 300 && c.amplitude > 20 && c.duree > 40 && c.force > 0 && c.force <= 1); });
test('la sensibilité se règle', () => { const doux = [[330, { lacet: 42 }]]; assert.equal(jouer(doux, { seuil: REGLAGES.max }).length, 0); assert.deepEqual([...jouer(doux, { seuil: REGLAGES.min })], ['glace']); });
test('les téléphones qui mesurent 30 ou 100 fois par seconde conviennent aussi', () => { for (const hz of [30, 100]) { for (const [s, vers] of Object.entries(G4)) assert.deepEqual([...jouer([[180, vers]], { hz })], [s], `${s} ${hz} Hz`); assert.deepEqual([...jouer([[650, cercle(20)]], { hz })], ['bouclier'], `${hz} Hz`); assert.deepEqual([...jouer([[200, { roulis: 110 }]], { hz })], ['tornade'], `${hz} Hz`); } });
test('la baguette suit le téléphone', () => { assert.ok(jouer([[700, { lacet: -40 }]]).G.x > 0.3); assert.ok(jouer([[700, { pitch: 70 }]]).G.y > 0.5); });
test('la calibration attend que le téléphone soit immobile', () => { const G = creerGeste(); for (let i = 0; i < 200; i++) G.maj(pose({ pitch: 30 }), [0, 0, Math.sin(i / 3) * 3], 1 / 60, i * 16.7); assert.equal(G.calibre, false); for (let i = 200; i < 260; i++) G.maj(pose({ pitch: 30 }), [0, 0, 0], 1 / 60, i * 16.7); assert.equal(G.calibre, true); });
