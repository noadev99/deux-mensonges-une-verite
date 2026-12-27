// Livraison rapide : un seul fichier de scripts, adresses versionnées, modules 3D annoncés d'avance
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import vm from 'node:vm'; import { createRequire } from 'node:module';
const { preparer, DOSSIERS_3D } = createRequire(import.meta.url)('../livraison.js'), r = preparer({ catalog: [{ id: 'x', name: '</script><b>' }] }), lire = (f) => fs.readFileSync(new URL('../public/' + f, import.meta.url), 'utf8');
test('tous les scripts du site sont dans le fichier unique, valide et dans le même ordre', () => {
  new vm.Script(r.app); let i = -1;
  for (const [, f] of lire('index.html').matchAll(/<script src="\/((?:js|games)\/[^"]+)"/g)) { const k = r.app.indexOf(`// ${f}\n`); assert.ok(k > i, f); i = k; }
  assert.doesNotMatch(r.page, /src="\/(js|games|socket\.io)\//);
});
test('l\'empreinte ne change pas d\'un démarrage à l\'autre', () => assert.equal(preparer({ catalog: [] }).BUILD, r.BUILD));
test('un nom de jeu ne peut pas casser la page', () => assert.doesNotMatch(r.page, /<\/script><b>/));
test('chaque module 3D annoncé existe, et son dossier est versionné', () => {
  assert.ok(Object.keys(r.modules).length >= 12);
  for (const [e, l] of Object.entries(r.modules)) { assert.ok(l.includes(e)); for (const f of l) { assert.ok(fs.existsSync(new URL('../public' + f, import.meta.url)), f); assert.ok(DOSSIERS_3D.includes(f.split('/')[1]), f); } }
  assert.ok(r.modules['/golf/ecran.js'].includes('/golf/vendor/three.js'));
});
test('le préchargement connaît l\'écran de chaque jeu 3D', () => { for (const [, d] of lire('js/core.js').match(/const ECRANS = \{([^}]+)\}/)[1].matchAll(/'(\w+)'/g)) assert.ok(r.modules[`/${d}/ecran.js`], d); });
