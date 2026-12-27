// Voix : la bibliothèque est cohérente, chaque branchement a sa réplique, et rien ne gêne le duel
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import { createRequire } from 'node:module';
const lire = (f) => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8'), B = JSON.parse(lire('voix/repliques.json')), C = JSON.parse(lire('public/voix/catalogue.json')), G = createRequire(import.meta.url)('../games');
const toutes = Object.values(C.jeux).flatMap((e) => Object.values(e)).flat(2);
test('les 31 jeux ont un personnage, une ouverture et une fin', () => { for (const id of Object.keys(G)) { const j = C.jeux[id]; assert.ok(j, id); assert.ok(j.end?.length, `${id} fin`); assert.ok(j.intro?.length || id === 'etiquette', `${id} ouverture`); } });
test('le catalogue correspond aux répliques écrites', () => { for (const [id, j] of Object.entries(B.jeux)) for (const [e, l] of Object.entries(j.evenements)) assert.deepEqual(C.jeux[id][e].flat().map((s) => s.t), l.flatMap((r) => (r.dialogue ? r.dialogue.map((d) => d[1]) : [r[0]])), `${id} ${e} : relancer outils/voix/generer.sh`); });
test('chaque fichier annoncé existe et a une durée raisonnable', () => { for (const s of toutes) { assert.ok(C.personnages[s.p], s.p); assert.ok(s.f, `pas enregistré : ${s.t}`); assert.ok(fs.statSync(new URL('../public/voix/' + s.f, import.meta.url)).size > 2000, s.f); assert.ok(s.d > 0.3 && s.d < 11, `${s.f} ${s.d} s`); } });
test('deux personnages n\'ont jamais la même voix', () => assert.equal(new Set(Object.values(B.personnages).map((p) => p.voix)).size, Object.keys(B.personnages).length));
test('chaque bruitage branché a sa réplique', () => {
  for (const f of fs.readdirSync(new URL('../public/games', import.meta.url))) {
    const s = lire('public/games/' + f), m = s.match(/VOIX\.brancher\('([\w-]+)', SONS, \{([^\n]+)\}\);/); if (!m) continue;
    for (const [, e] of m[2].matchAll(/(?:: |\? |: \(?)'(\w+)'/g)) if (e !== 'bunker') assert.ok(C.jeux[m[1]][e], `${m[1]} ${e}`);
  }
  const prix = lire('public/prix/ecran.js'); for (const [, e] of prix.matchAll(/dit\('(\w+)'\)/g)) assert.ok(C.jeux.etiquette[e], e);
});
test('duel : aucune voix pendant l\'attente du signal', () => { for (const e of ['aim', 'fire']) assert.ok(!C.jeux.duel[e]); assert.match(lire('public/js/voix.js'), /\['aim', 'fire'\]/); });
