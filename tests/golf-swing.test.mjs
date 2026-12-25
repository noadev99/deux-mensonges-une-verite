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
  const trace = [], coups = [], annules = [], etats = [], att = creerAttitude(), ax = creerAxes();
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
    D.tenir(tenir(t)); D.maj(att.maj(lu, g, dt), lu, dt); trace.push([t, D.puissance()]);
  }
  return { coups, annules, etats, ax, barre: (t) => trace.findLast((x) => x[0] <= t)[1] };
}
// élan jusqu'à A en 0,9 s, puis descente ; T1 = durée de la descente jusqu'à la balle
const swing = (A = 100, T1 = 0.28, t0 = 1.2) => (t) => {
  if (t < t0) return 0;
  if (t < t0 + 0.9) return A * (0.5 - 0.5 * Math.cos(((t - t0) / 0.9) * Math.PI));
  const u = (t - t0 - 0.9) / T1; return u < 2 ? A * Math.cos((u * Math.PI) / 2) : -A;
};

test('la force est celle de la barre : la hauteur du club, une seule frappe', () => {
  for (const A of [35, 60, 100, 125]) { const { coups } = jouer(swing(A, 0.28)); assert.equal(coups.length, 1); assert.ok(Math.abs(coups[0].power - A / 125) < 0.05, `${A}° → ${coups[0].power}`); }
});
test('taper plus fort ne change pas la force', () => {
  for (const hz of [30, 60, 100]) { const p = [0.6, 0.4, 0.28, 0.2, 0.12].map((T1) => jouer(swing(75, T1), { hz }).coups[0].power); assert.ok(Math.max(...p) - Math.min(...p) < 0.06, `${hz} Hz ${p.join(' ')}`); }
});
test('baisser le club fait baisser la barre, et la frappe garde cette force', () => {
  // monte à 100°, redescend à 50° en `d` secondes, pause ou non, puis frappe
  for (const d of [0.5, 0.8, 1.5]) for (const pause of [0.15, 0.6]) {
    const f = (t) => { if (t < 2.1) return swing(100)(t); const u = t - 2.1; if (u < d) return 75 + 25 * Math.cos((u / d) * Math.PI); const v = u - d - pause; if (v < 0) return 50; return v / 0.2 < 2 ? 50 * Math.cos(((v / 0.2) * Math.PI) / 2) : -50; };
    const { coups, barre } = jouer(f, { duree: 6 }); assert.equal(coups.length, 1); assert.ok(Math.abs(coups[0].power - 0.4) < 0.05, `${d}/${pause} : ${coups[0].power}`);
    assert.ok(Math.abs(barre(2.1) - 0.8) < 0.04 && Math.abs(barre(2.1 + d + pause * 0.9) - 0.4) < 0.04, `barre ${barre(2.1)} ${barre(2.1 + d + pause * 0.9)}`);
  }
});
test('putter : baisser le club réduit aussi la force', () => {
  const f = (t) => { if (t < 2.1) return swing(40)(t); const u = t - 2.1; if (u < 0.8) return 30 + 10 * Math.cos((u / 0.8) * Math.PI); const v = u - 1.1; if (v < 0) return 20; return v / 0.25 < 2 ? 20 * Math.cos(((v / 0.25) * Math.PI) / 2) : -20; };
  const { coups } = jouer(f, { duree: 5, putter: true, det: { pleine: 56 } }); assert.equal(coups.length, 1); assert.ok(Math.abs(coups[0].power - 20 / 56) < 0.05, `${coups[0].power}`);
});
test('pendant la frappe la barre ne bouge plus', () => {
  const { barre, coups } = jouer(swing(100, 0.28)); for (let t = 2.1; t < 2.37; t += 0.02) assert.ok(Math.abs(barre(t) - 0.8) < 0.04, `${t} : ${barre(t)}`); assert.ok(Math.abs(coups[0].power - barre(2.3)) < 0.01);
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
  const { coups } = jouer(swing(22, 0.3), { putter: true, det: { pleine: 56 } });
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
