// Swings simulés : on fabrique les mesures d'un vrai téléphone (gyroscope + accéléromètre, bruit compris).
import test from 'node:test';
import assert from 'node:assert/strict';
import { creerAttitude, creerDetecteur, creerAxes } from '../public/golf/manette/swing.js';
const RAD = Math.PI / 180;
const mul = (A, B) => A.map((r) => B[0].map((_, j) => r.reduce((s, v, k) => s + v * B[k][j], 0)));
const T = (A) => A[0].map((_, j) => A.map((r) => r[j]));
const rx = (a) => [[1, 0, 0], [0, Math.cos(a), -Math.sin(a)], [0, Math.sin(a), Math.cos(a)]];
const ry = (a) => [[Math.cos(a), 0, Math.sin(a)], [0, 1, 0], [-Math.sin(a), 0, Math.cos(a)]];
const rz = (a) => [[Math.cos(a), -Math.sin(a), 0], [Math.sin(a), Math.cos(a), 0], [0, 0, 1]];
// angle(t), torsion(t) → rotation téléphone→monde. Le manche (Y) pointe en bas, incliné de 30°, cap et prise quelconques.
function pose(th, tors, { cap = 0.7, prise = 0.4, cote = 1, penche = 30 } = {}) {
  return mul(ry(cap), mul(rz(cote * th * RAD), mul(rx(penche * RAD), mul(rx(Math.PI), ry(prise + tors * RAD)))));
}
function jouer(angle, { torsion = () => 0, duree = 4, hz = 60, bruit = 1, tenir = (t) => t > 0.2, opts = {}, det = {}, axes = 'xyz', putter = false } = {}) {
  const coups = [], annules = [], etats = [], att = creerAttitude(), ax = creerAxes();
  const D = creerDetecteur({ ...det, surEvenement: (t, d) => { if (t === 'frappe') coups.push(d); if (t === 'annule') annules.push(d.raison); if (t === 'etat') etats.push(d.etat); } });
  D.putter = putter;
  let s = 7; const rnd = () => { s = (s * 16807) % 2147483647; return (s / 2147483647 - 0.5) * 2 * bruit; };
  const dt = 1 / hz, e = 1e-4;
  for (let t = 0; t < duree; t += dt) {
    const R = pose(angle(t), torsion(t), opts), R2 = pose(angle(t + e), torsion(t + e), opts);
    const W = mul(T(R), R2).map((r, i) => r.map((v, j) => (v - (i === j ? 1 : 0)) / e));
    const w = [W[2][1], W[0][2], W[1][0]].map((v) => v + rnd() * 0.03);
    const g = [0, 1, 2].map((i) => R[1][i] * 9.81 + rnd() * 0.25 + (Math.hypot(...w) > 3 ? rnd() * 12 : 0));
    // (le bruit du capteur s'ajoute à chaque mesure)
    const d = w.map((v) => v / RAD), r = axes === 'xyz' ? { alpha: d[0], beta: d[1], gamma: d[2] } : { alpha: d[2], beta: d[0], gamma: d[1] };
    ax.apprendre(r, g, dt); const lu = ax.lire(r);
    D.tenir(tenir(t)); D.maj(att.maj(lu, g, dt), lu, dt);
  }
  return { coups, annules, etats, ax };
}
// élan jusqu'à A en 0,9 s, puis descente ; T1 = durée de la descente jusqu'à la balle
const swing = (A = 100, T1 = 0.28, t0 = 1.2) => (t) => {
  if (t < t0) return 0;
  if (t < t0 + 0.9) return A * (0.5 - 0.5 * Math.cos(((t - t0) / 0.9) * Math.PI));
  const u = (t - t0 - 0.9) / T1; return u < 2 ? A * Math.cos((u * Math.PI) / 2) : -A;
};
const vmax = (A, T1) => (A * Math.PI) / 2 / T1;

test('un swing complet donne une seule frappe, avec la vraie vitesse', () => {
  const { coups } = jouer(swing(100, 0.28));
  assert.equal(coups.length, 1);
  assert.ok(Math.abs(coups[0].vitesse / vmax(100, 0.28) - 1) < 0.15, `vitesse ${coups[0].vitesse} attendu ${vmax(100, 0.28)}`);
});
test('plus le geste est rapide, plus la puissance est grande', () => {
  const p = [0.6, 0.4, 0.28, 0.2].map((T1) => jouer(swing(100, T1)).coups[0].power);
  for (let i = 1; i < p.length; i++) assert.ok(p[i] > p[i - 1] + 0.05 || p[i] === 1.1, p.join(' '));
});
test('marche pour toutes les orientations, tenues de main, droitier ou gaucher', () => {
  for (const cap of [0, 1.5, 3, 4.5]) for (const prise of [0, 1.5, 3.1, 4.7]) for (const cote of [1, -1]) for (const penche of [10, 45]) {
    const { coups } = jouer(swing(), { opts: { cap, prise, cote, penche } });
    assert.equal(coups.length, 1, JSON.stringify({ cap, prise, cote, penche }));
    assert.ok(Math.abs(coups[0].face) < 1.5, `face ${coups[0].face}`);
    assert.ok(Math.abs(coups[0].power - 0.8) < 0.13, `power ${coups[0].power}`);
  }
});
test('la torsion du poignet dirige la balle, dans le bon sens', () => {
  const tw = (k) => (t) => (t > 1.2 ? k * Math.min(1, t - 1.2) : 0);
  const a = jouer(swing(), { torsion: tw(25) }).coups[0].face, b = jouer(swing(), { torsion: tw(-25) }).coups[0].face;
  assert.ok(a > 4 && b < -4, `${a} ${b}`);
});
test('les fausses frappes sont ignorées', () => {
  assert.equal(jouer(swing(), { tenir: () => false }).coups.length, 0, 'sans le pouce');
  assert.equal(jouer((t) => (t > 1 ? 12 * Math.sin(t * 9) : 0)).coups.length, 0, 'petit balancement');
  assert.equal(jouer((t) => (t < 1 ? 0 : t < 2 ? 80 * (t - 1) : Math.max(0, 80 - 45 * (t - 2)))).coups.length, 0, 'retour lent');
  assert.equal(jouer((t) => 3 * Math.sin(t * 40), { bruit: 6 }).coups.length, 0, 'tremblements');
  assert.equal(jouer(swing(), { tenir: (t) => t > 0.2 && t < 1.7 }).coups.length, 0, 'pouce levé pendant l\'élan');
  assert.equal(jouer((t) => (t > 1 ? 400 * (t - 1) : 0), { duree: 1.6 }).coups.length, 0, 'mouvement dans un seul sens');
});
test('le pouce peut glisser juste avant la balle', () => {
  assert.equal(jouer(swing(), { tenir: (t) => t > 0.2 && t < 2.25 }).coups.length, 1);
});
test('putter : un petit geste doux suffit', () => {
  const { coups } = jouer(swing(22, 0.3), { putter: true });
  assert.equal(coups.length, 1); assert.ok(coups[0].power > 0.2 && coups[0].power < 0.7, `${coups[0].power}`);
});
test('capteurs lents (30 Hz) ou rapides (100 Hz)', () => {
  for (const hz of [30, 100]) { const { coups } = jouer(swing(), { hz }); assert.equal(coups.length, 1); assert.ok(Math.abs(coups[0].power - 0.8) < 0.15, `${hz} Hz : ${coups[0].power}`); }
});
test('axes du gyroscope nommés autrement : reconnus tout seuls', () => {
  const bouge = (t) => (t < 3 ? 50 * Math.sin(t * 3) * Math.min(1, t) : swing()(t - 3));
  const { coups, ax } = jouer(bouge, { axes: 'zxy', duree: 7, tenir: (t) => t > 3.2, torsion: (t) => (t < 2.5 ? 30 * Math.sin(t * 2.3) : 0) });
  assert.equal(ax.mode, 'zxy'); assert.equal(coups.length, 1);
  assert.equal(jouer(bouge, { axes: 'xyz', duree: 7, tenir: (t) => t > 3.2 }).ax.mode, 'xyz');
});
