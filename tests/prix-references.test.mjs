// Les 1000 prix à référence de L'Étiquette : précis, uniques, datés, et présents dans le jeu.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const R = require('../games/etiquette-references.js'), { ITEMS } = require('../games/etiquette.js')._test, G = R.groupes;
test('1000 prix, tous dans le jeu, sans doublon', () => {
  assert.equal(R.length, 1000);
  assert.equal(ITEMS.length, 1416);
  assert.equal(new Set(ITEMS.map((x) => x[0].toLowerCase())).size, ITEMS.length);
});
test('chaque prix est jouable et bien formé', () => {
  for (const x of R) {
    const [label, price, unit, emoji, note] = x;
    assert.ok(x.every((v) => v !== undefined) && emoji && unit && note, label);
    assert.ok(price > 0 && price <= 1e9 && Math.abs(price * 100 - Math.round(price * 100)) < 1e-4, `${label} : ${price}`);
    assert.ok(label.length <= 95 && note.length <= 140, `${label} : trop long`);
    assert.doesNotMatch(label + note, /\b(environ|moyenne?|undefined|null|NaN)\b|\$\{/);
  }
});
test('chaque prix cite sa référence', () => {
  const an = /\b(19|20)\d\d\b/;
  for (const x of G.RELEVES) assert.match(x[4], /^Prix relevé chez .+, .+, le .+ 202[56] \(Open Prices n° \d+\)$/);
  for (const x of G.MEDICAMENTS) assert.match(x[4], /code 34009\d{8}\)/);
  for (const k of ['JEUX_PC', 'LOGEMENTS', 'TABLEAUX', 'AUTOS', 'TRANSFERTS']) for (const x of G[k]) assert.match(x[4], an);
});
