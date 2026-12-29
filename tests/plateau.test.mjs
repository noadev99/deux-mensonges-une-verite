// La mise en scène des jeux sur la télé : aucun score avant la fin, aucun secret oublié, une vraie description pour chaque phase.
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import vm from 'node:vm';
const lire = (f) => fs.readFileSync(new URL(`../public/${f}`, import.meta.url), 'utf8'), src = lire('js/plateau.js');
const IDS = 'alliances butin buzzer chute classement complot curseur dessin deux-mensonges dico fredonnette image imitateur intrus mime note patate petitbac qui-de-nous sondage trombi valise'.split(' ');
const joueurs = ['a', 'b', 'c', 'd'].map((id) => ({ id, name: id.toUpperCase(), look: {} }));
function charger() { const w = { PERSO: { color: () => '#fff', norm: (x) => x }, clearTimeout() {}, setTimeout() {}, console, Date, MANETTE: { joue() {}, charger() {} }, UI: { P: (id) => joueurs.find((p) => p.id === id), registerGame() {}, esc: (x) => x, timer: () => '' }, document: { createElement: () => ({ querySelectorAll: () => [] }) } }; w.window = w; vm.runInNewContext(src, w); return w; }

test('les 22 jeux de table sont mis en scène', () => { const { PLATEAU } = charger(); for (const id of IDS) assert.ok(PLATEAU.a(id), id); assert.ok(!PLATEAU.a('golf')); });
test('la réponse du buzzer reste cachée tant que la question est posée', () => {
  const { PLATEAU } = charger(), S = { spectator: true, phase: 'playing', gameId: 'buzzer', game: { phase: 'q', participants: ['a', 'b', 'c'], round: 1, totalRounds: 10, scores: { a: 1500, b: 0, c: 0 }, cur: { kind: 'q', q: 'Capitale ?', answer: 'SECRET', tries: [], wrong: [] } } }, d = JSON.stringify(PLATEAU.scene(S)); assert.ok(d.includes('Capitale')); assert.ok(!d.includes('SECRET')); assert.ok(!d.includes('1500'));
});
test('la bonne réponse attend la révélation dans 2 mensonges 1 vérité', () => {
  const { PLATEAU } = charger(), g = { phase: 'guessTrue', participants: ['a', 'b'], round: 1, totalRounds: 2, scores: { a: 777, b: 0 }, current: { authorId: 'a', items: ['x', 'y', 'z'], trueIndex: 1, label: 'A', voted: 0, needed: 1 } }, d = PLATEAU.scene({ spectator: true, phase: 'playing', gameId: 'deux-mensonges', game: g }); assert.ok(d.panneau.lignes.every((l) => !l.ton)); assert.ok(!JSON.stringify(d).includes('777'));
});
test('les scores ne sortent que dans le podium final', () => {
  for (const id of IDS) { const f = lire(`games/${id}.js`); assert.ok(!f.includes('gains-card'), `${id} : gains`); assert.ok(!/UI\.scoreboard/.test(f), `${id} : classement`); }
  assert.ok(!/\.scores/.test(src.slice(src.indexOf('const MES'), src.indexOf('function fin('))));
});
