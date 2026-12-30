// Déroulement de la pétanque côté serveur : horloge simulée, joueurs simulés.
import test from 'node:test'; import assert from 'node:assert/strict'; import { createRequire } from 'node:module';
const J = createRequire(import.meta.url)('../games/petanque.js'), B = createRequire(import.meta.url)('../public/petanque/regles.js');
function table(n, options = {}) {
  const joueurs = Array.from({ length: n }, (_, i) => ({ id: `j${i}`, co: true })), S = { t: 0, l: [], fini: null, buzz: 0 };
  const ctx = { players: () => joueurs, connected: () => joueurs.filter((p) => p.co), player: (id) => joueurs.find((p) => p.id === id), option: (k) => options[k], schedule: (ms, f) => S.l.push({ t: S.t + ms, f }), buzz: () => S.buzz++, flux() {}, prive() {}, endGame: (s) => { S.fini = s; } };
  const g = J.create(ctx), agir = (id, type, v) => J.onAction(ctx, g, id, type, v, { isHost: id === 'j0' });
  const avancer = () => { if (!S.l.length) return false; S.l.sort((a, b) => a.t - b.t); const m = S.l.shift(); S.t = m.t; m.f(); return true; };
  return { ctx, g, S, joueurs, agir, avancer, etat: () => J.stateFor(ctx, g, 'j0') };
}
// chaque humain joue dès que c'est son tour
function dérouler(t, { jouer = true, max = 4000 } = {}) {
  const vus = {}; let n = 0; while (!t.S.fini && n++ < max) { vus[t.g.phase] = (vus[t.g.phase] || 0) + 1; const s = t.g.tour; if (jouer && s && !s.ia && ['viser', 'cochonnet'].includes(t.g.phase)) { const P = t.g.P, D = P.coch ? Math.hypot(P.coch[0] - P.cercle[0], P.coch[2] - P.cercle[1]) : 8, st = P.coch ? 'demi' : 'cochonnet'; t.agir(s.j, 'lancer', { n: s.n, s: st, v: B.ideal(st, D), d: 0 }); } else t.avancer(); } return vus;
}
test('seul : tête-à-tête contre l\'ordinateur, jusqu\'au bout', () => { const t = table(1, { but: '7' }); t.agir('j0', 'partie'); assert.equal(t.g.format, 'tete'); const v = dérouler(t); assert.ok(t.S.fini); for (const p of ['equipes', 'cochonnet', 'viser', 'roule', 'mene']) assert.ok(v[p], p); assert.ok(Math.max(...t.g.P.camps.map((c) => c.points)) >= 7); });
test('formats selon le nombre de joueurs, et boules de chacun', () => {
  for (const [n, f] of [[1, 'tete'], [2, 'tete'], [3, 'libre'], [4, 'doublette'], [5, 'equipes'], [6, 'triplette'], [7, 'equipes'], [8, 'equipes']]) { const t = table(n); t.agir('j0', 'partie'); assert.equal(t.g.format, f); }
  const t = table(5, { mode: 'doublette' }); t.agir('j0', 'partie'); assert.equal(t.g.format, 'equipes'); const d = table(1, { mode: 'triplette' }); d.agir('j0', 'partie'); assert.equal(Object.keys(d.g.cb).length, 5); d.avancer(); assert.equal(d.g.P.boules.length, 12);
});
test('huit joueurs chacun pour soi : la partie se termine', () => { const t = table(8, { mode: 'libre', but: '7' }); t.agir('j0', 'partie'); dérouler(t, { max: 9000 }); assert.ok(t.S.fini); });
test('un joueur qui ne lance pas est remplacé au bout du temps', () => { const t = table(1, { but: '7' }); t.agir('j0', 'partie'); dérouler(t, { jouer: false }); assert.ok(t.S.fini); });
test('seul le joueur dont c\'est le tour peut lancer, une fois', () => {
  const t = table(2); t.agir('j0', 'partie'); t.avancer(); const s = t.g.tour, autre = s.j === 'j0' ? 'j1' : 'j0'; t.agir(autre, 'lancer', { n: s.n, v: 8 }); assert.equal(t.g.phase, 'cochonnet'); t.agir(s.j, 'lancer', { n: s.n - 1, v: 8 }); assert.equal(t.g.phase, 'cochonnet'); t.agir(s.j, 'lancer', { n: s.n, v: B.ideal('cochonnet', 8) }); assert.equal(t.g.phase, 'roule'); const k = t.g.coup; t.agir(s.j, 'lancer', { n: s.n, v: 8 }); assert.equal(t.g.coup, k);
});
test('un partenaire peut prendre la main, pas un adversaire', () => {
  const t = table(4); t.agir('j0', 'partie'); while (t.g.phase !== 'viser') { const s = t.g.tour; if (s && t.g.phase === 'cochonnet') t.agir(s.j, 'lancer', { n: s.n, v: B.ideal('cochonnet', 8) }); else t.avancer(); }
  const s = t.g.tour, l = t.g.P.camps[s.camp].joueurs, p = l.find((x) => x !== s.j), a = t.g.P.camps[1 - s.camp].joueurs[0]; t.agir(a, 'prendre'); assert.equal(t.g.tour.j, s.j); t.agir(p, 'prendre'); assert.equal(t.g.tour.j, p);
});
test('téléphone endormi : on l\'attend, puis l\'ordinateur joue ; de retour, il garde sa main', () => {
  const t = table(2); t.agir('j0', 'partie'); t.avancer(); const s = t.g.tour, j = t.joueurs.find((x) => x.id === s.j); j.co = false; J.onPlayersChanged(t.ctx, t.g); assert.ok(t.g.tour.absent); j.co = true; J.onPlayersChanged(t.ctx, t.g); assert.ok(!t.g.tour.absent); assert.equal(t.g.phase, 'cochonnet'); j.co = false; J.onPlayersChanged(t.ctx, t.g); const t0 = t.S.t; while (t.g.phase === 'cochonnet') t.avancer(); assert.ok(t.S.t - t0 <= J._test.T.ABSENT + 1);
});
test('la mesure sort quand deux camps sont à quelques centimètres', () => {
  let vu = null; for (let k = 0; k < 6 && !vu; k++) { const t = table(1, { but: '13', niveau: 'champion' }); t.agir('j0', 'partie'); let n = 0; while (!t.S.fini && n++ < 3000 && !vu) { if (t.g.phase === 'mesure') vu = { ...t.g.mesure }; const s = t.g.tour; if (s && !s.ia && t.g.phase === 'viser') t.agir(s.j, 'lancer', { n: s.n, s: 'demi', v: B.ideal('demi', Math.hypot(t.g.P.coch[0] - t.g.P.cercle[0], t.g.P.coch[2] - t.g.P.cercle[1])) }); else t.avancer(); } }
  assert.ok(vu, 'une mesure en six parties'); assert.ok(vu.a.d <= vu.b.d && vu.b.d - vu.a.d <= 0.13); assert.notEqual(vu.a.camp, vu.b.camp);
});
test('l\'état envoyé reste léger', () => { const t = table(6); t.agir('j0', 'partie'); let max = 0, n = 0; while (!t.S.fini && n++ < 600) { max = Math.max(max, JSON.stringify(t.etat()).length); const s = t.g.tour; if (s && !s.ia && ['viser', 'cochonnet'].includes(t.g.phase)) t.agir(s.j, 'lancer', { n: s.n, s: t.g.phase === 'cochonnet' ? 'cochonnet' : 'fer', v: 9 }); else t.avancer(); } assert.ok(max < 14000, `${max} octets`); });
test('le rejeu suit la même horloge partout : ralenti sur un tir, rien sinon', () => {
  const r = { duree: 3, coup: { t: 1, f: 8, chasse: true, fer: true } }, R = B.rejeu(r, 0.2); assert.ok(R.total > 3.2 + 1.5 + 1); let a = -1; for (let t = 0; t < R.total; t += 0.01) { const x = R.temps(t); assert.ok(x >= a - 1e-9); a = x; } assert.ok(a >= 3); assert.ok(R.lent(0.2 + 1)); const s = B.rejeu({ duree: 3, coup: null }, 0.2); assert.ok(Math.abs(s.temps(1.2) - 1) < 1e-9);
});
