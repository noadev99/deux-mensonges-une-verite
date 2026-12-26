// Détection du dégainé avec des mouvements simulés (capteurs bruités, 60 mesures/s, façons différentes de tenir le téléphone).
import test from 'node:test';
import assert from 'node:assert/strict';
import { creerAttitude } from '../public/golf/manette/swing.js';
import { creerDegaine } from '../public/duel/manette/degaine.js';
const RAD = Math.PI / 180, bruit = (a) => (Math.random() - 0.5) * 2 * a;
// bras(t) : angle du bras en degrés ; incl : le téléphone n'est pas tout à fait dans l'axe du bras ; secousse : accélérations parasites
function jouer(bras, { duree = 3, incl = 12, secousse = () => 0, hz = 60 } = {}) {
  const ev = [], A = creerAttitude(), D = creerDegaine({ surEvenement: (type, d) => type !== 'etat' && ev.push({ type, ...d }) }), dt = 1 / hz;
  for (let t = 0; t < duree; t += dt) {
    const a = (bras(t) + incl) * RAD, v = ((bras(t) - bras(t - dt)) * RAD) / dt, s = secousse(t);
    // haut du téléphone vers le sol, le bras se lève en tournant autour de l'axe X du téléphone
    const haut = [bruit(0.1) + s, -Math.cos(a) * 9.81 + bruit(0.1) + s, Math.sin(a) * 9.81 + bruit(0.1)], w = [v + bruit(0.02), bruit(0.02), bruit(0.02)];
    D.maj(A.maj(w, haut, dt), w, dt, t * 1000);
  }
  return { ev, D };
}
const geste = (t0, d, h = 92) => (t) => (t < t0 ? 0 : h * (1 - Math.cos(Math.PI * Math.min(1, (t - t0) / d))) / 2);

test('bras levé à 90° : un seul tir, au bon moment', () => {
  for (const d of [0.16, 0.3, 0.7]) for (const incl of [-25, 0, 30]) for (const hz of [60, 100]) {
    const { ev } = jouer(geste(1.5, d), { incl, hz }), tirs = ev.filter((e) => e.type === 'tir'), vrai = 1500 + d * 1000 * Math.acos(1 - (2 * 80) / 92) / Math.PI;
    assert.equal(tirs.length, 1, `${d}s ${incl}°`); assert.ok(Math.abs(tirs[0].t - vrai) < 26, `${d}s ${incl}° : ${tirs[0].t} au lieu de ${vrai}`); assert.ok(tirs[0].depart >= 1495 && tirs[0].depart < tirs[0].t);
  }
});
test('immobile, tremblement, marche sur place : rien', () => {
  for (const f of [() => 0, (t) => 3 * Math.sin(t * 50), (t) => 7 * Math.sin(t * 6)]) { const { ev } = jouer((t) => (t < 1 ? 0 : f(t - 1))); assert.deepEqual(ev, []); }
});
test('secousse ou tape sur le téléphone sans lever le bras : rien', () => {
  const { ev } = jouer(() => 0, { secousse: (t) => (t > 1.5 && t < 1.7 ? 25 * Math.sin(t * 90) : 0) }); assert.deepEqual(ev, []);
});
test('geste arrêté à 60° : le bras est vu levé, mais aucun tir', () => {
  const { ev } = jouer(geste(1.5, 0.3, 60)); assert.deepEqual(ev.map((e) => e.type), ['leve']);
});
test('téléphone à plat ou écran vers le ciel : pas de position de départ', () => {
  const { D } = jouer(() => 0, { incl: 85 }); assert.equal(D.etat, 'libre'); assert.equal(D.message, 'incline');
});
test('après un tir, il faut baisser le bras et ne plus bouger pour recommencer', () => {
  const haut = geste(1.2, 0.25), { ev, D } = jouer((t) => (t < 2.4 ? haut(t) : 92 * Math.max(0, 1 - (t - 2.4) / 0.4)), { duree: 4 }); assert.equal(ev.filter((e) => e.type === 'tir').length, 1); assert.equal(D.etat, 'pret');
});
test('téléphone figé au moment du signal : le geste n\'est jamais daté trop tôt', () => {
  for (const [d, f] of [[0, 0], [60, 300], [100, 400], [20, 350], [150, 380], [100, 520]]) {
    const R = Math.PI / 180, q = (a) => { const x = (180 - a) * R; return [Math.sin(x / 2), 0, 0, Math.cos(x / 2)]; }; let r = null, tir = null, p = 0;
    const D = creerDegaine({ surEvenement: (type, x) => { if (type === 'leve') r = x.t - 2000; if (type === 'tir') tir = [x.depart, x.t]; } });
    for (let t = 0; t < 2700; t += 16) { if (d + f && t > 2000 - d && t < 2000 + f) continue; const u = Math.max(0, Math.min(1, (t - 2200) / 260)); D.maj(q(92 * u * u * (3 - 2 * u)), [-92 * 6 * u * (1 - u) / 0.26 * R, 0, 0], (t - p) / 1000, t); p = t; }
    assert.ok(r > 180 && r < 540, `figé -${d}/+${f} : ${r}`); assert.ok(tir[1] >= tir[0]);
  }
});
