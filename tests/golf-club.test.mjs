// Le club choisi reste le même d'un coup à l'autre (putter automatique sur le green).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const clubs = JSON.parse(readFileSync(new URL('../public/golf/clubs.json', import.meta.url)));
const memoire = () => { const m = {}; return { getItem: (k) => m[k] ?? null, setItem: (k, v) => { m[k] = String(v); } }; };
const poser = (k, v) => Object.defineProperty(globalThis, k, { value: v, configurable: true, writable: true });
poser('fetch', async () => ({ json: async () => clubs })); poser('window', globalThis); poser('innerHeight', 800);
poser('addEventListener', () => {}); poser('removeEventListener', () => {}); poser('localStorage', memoire());
const { creerManette } = await import('../public/golf/manette/telephone.js');
const rien = () => {};
async function manette(t) { const m = await creerManette({ emettre: rien, frapper: rien, vibrer: rien, son: { pret: rien, frappe: rien }, surChange: rien }); t.after(() => m.arreter()); let n = 0; m.va = (sol, dist, trou) => { m.jeu({ actif: true, peut: true, balle: { sol, dist }, cle: `${++n}`, trou, aide: 'normal' }); return m.club; }; m.prend = (c) => { while (m.club !== c) m.changer(1); }; return m; }

test('le club reste celui du joueur, le green sort le putter, puis on retrouve son club', async (t) => {
  poser('sessionStorage', memoire()); const m = await manette(t);
  assert.equal(m.va('depart', 350, 1), 'driver'); m.prend('bois');
  assert.equal(m.va('fairway', 80, 1), 'bois'); assert.equal(m.va('bunker', 30, 1), 'bois');
  assert.equal(m.va('green', 6, 1), 'putter'); assert.equal(m.va('green', 1, 1), 'putter');
  assert.equal(m.va('rough', 15, 1), 'bois'); assert.equal(m.va('green', 6, 1), 'putter');
  assert.equal(m.va('depart', 150, 2), 'bois');
});
test('un autre club choisi sur le green reste, le putter hors du green aussi', async (t) => {
  poser('sessionStorage', memoire()); const m = await manette(t);
  m.va('depart', 150, 1); m.prend('fer'); m.va('green', 9, 1); m.prend('wedge'); assert.equal(m.va('green', 3, 1), 'wedge');
  assert.equal(m.va('fairway', 14, 1), 'wedge'); m.prend('putter'); assert.equal(m.va('fairway', 8, 1), 'putter');
  assert.notEqual(m.va('depart', 300, 2), 'putter');
});
test('recharger la page garde le club', async (t) => {
  poser('sessionStorage', memoire()); const a = await manette(t); a.va('depart', 350, 1); a.prend('wedge');
  const b = await manette(t); assert.equal(b.va('depart', 350, 1), 'wedge');
});

test('chaque partie commence avec les capteurs, en droitier, même si le doigt et gaucher avaient été gardés', async (t) => {
  localStorage.setItem('golf-reglages', JSON.stringify({ pleine: 140, sens: 1.2, calibre: true, tactile: true, gaucher: true }));
  const m = await manette(t); assert.equal(m.R.tactile, false); assert.equal(m.R.gaucher, false); assert.equal(m.R.pleine, 140); assert.equal(m.R.sens, 1.2);
  m.reglage('gaucher', true); assert.equal(m.R.gaucher, true); const garde = JSON.parse(localStorage.getItem('golf-reglages')); assert.ok(!('gaucher' in garde) && !('tactile' in garde));
});
