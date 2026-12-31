// Règles du Casse du musée : plan, déplacements, lasers, bruit, caméras, commandes à deux, diamant, évasion.
import test from 'node:test'; import assert from 'node:assert/strict'; import { createRequire } from 'node:module';
const R = createRequire(import.meta.url), P = R('../public/casse/plan.js'), B = R('../public/casse/regles.js');
const graine = (s) => () => { s = (s * 16807) % 2147483647; return s / 2147483647; }, pas = (G, s, f) => { for (let i = 0; i < s / B.DT && !G.S.fini; i++) { f?.(i); G.avancer(); } };
const partie = (o = {}) => B.creerCasse({ ids: ['a', 'b', 'c', 'g'], gardien: 'g', alea: graine(7), ...o }), poser = (j, x, z) => { j.x = x; j.z = z; j.vx = j.vz = 0; }, evts = (G, e) => G.S.evts.filter((x) => x.e === e);
const secrets = (G, e) => (G.S.prives.get('g') || []).filter((x) => x.e === e);

test('plan : toutes les salles demandées existent et sont accessibles à pied', () => {
  for (const id of ['hall', 'oeuvres', 'sculptures', 'tableaux', 'bijoux', 'nord', 'sud', 'securite', 'reserve', 'diamant', 'secours', 'entree']) assert.ok(P.PIECE[id], id);
  for (const [x, z] of [...P.PIECES.map((p) => [p.cx, p.cz]), ...P.SORTIES.map((s) => [s.x, s.z]), ...P.COMMANDES.flat().map((c) => [c.x + Math.cos(c.cap) * 0.6, c.z])]) { const c = P.chemin(0, 7.6, x, z); assert.ok(c, `${x},${z}`); }
  for (const d of P.DEPARTS) assert.ok(P.libre(d[0], d[1], 0.26)); assert.deepEqual(P.CAMERAS.map((c) => c.nom), ['Hall principal', 'Galerie des tableaux', 'Salle des sculptures', 'Couloir nord', 'Couloir sud', 'Salle du diamant', 'Entrée']);
});
test('incliner un peu : marcher ; à fond : courir ; plus on va vite, plus on fait de bruit', () => {
  const G = partie(), j = G.J[0], b = []; for (const v of [0.35, 0.65, 1]) { poser(j, -10, 5.2); j.stats.bruit = 0; G.commander('a', { x: 0, y: 0 }); pas(G, 0.5); const x = j.x; G.commander('a', { x: v, y: 0 }); pas(G, 1); b.push([j.x - x, j.stats.bruit]); }
  assert.ok(b[0][0] > 0.4 && b[0][0] < b[1][0] && b[1][0] < b[2][0], JSON.stringify(b)); assert.ok(b[0][1] * 3 < b[1][1] && b[1][1] * 1.5 < b[2][1], JSON.stringify(b));
  const lent = (c) => { poser(j, -10, 5.2); j.stats.bruit = 0; G.commander('a', { x: 1, y: 0, ...c }); pas(G, 1); return j.stats.bruit; }; assert.ok(lent({ b: true }) < 6); assert.ok(lent({ c: true }) < 8);
});
test('on ne traverse ni les murs, ni les meubles, ni une porte verrouillée', () => {
  const G = partie(), j = G.J[0]; poser(j, 0, -3.4); G.commander('a', { x: 0, y: -1 }); assert.equal(G.pouvoir('g', 'verrou', 2)?.error, 'Les systèmes démarrent'); pas(G, 8.2); poser(j, 0, -3.4); assert.equal(G.pouvoir('g', 'verrou', 2), null); pas(G, 2); assert.ok(j.z > -4.4, 'porte fermée'); pas(G, 8); assert.ok(j.z < -4.4, 'porte rouverte');
  const a = graine(5); for (let k = 0; k < 40; k++) { const o = { x: 0, z: 7.6 }; for (let i = 0; i < 400; i++) { if (i % 30 === 0) o.a = a() * 6.28; o.x += Math.cos(o.a) * 0.11; o.z += Math.sin(o.a) * 0.11; P.pousser(o, 0.26); } assert.ok(P.PIECES.some((p) => o.x >= p.x0 && o.x <= p.x1 && o.z >= p.z0 && o.z <= p.z1)); }
});
test('lasers : debout on touche, accroupi on passe dessous ; un rayon bas éteint laisse passer', () => {
  const l = P.LASERS.find((q) => q.p === 'sud' && q.n === 0 && q.a[0] < 0), r = P.laser(l, 0); assert.ok(P.ecartLaser(r, -8.6, 5.4, 1.72) < 0.05); assert.ok(P.ecartLaser(r, -8.6, 5.4, 0.95) > 0.3); assert.ok(P.ecartLaser(r, -8.2, 5.4, 1.72) > 0.35);
  const d = P.laser(P.LASERS.find((q) => q.p === 'sculptures' && q.a[1] === 2.7), 0); assert.ok(P.ecartLaser(d, 6.7, -1.5, 0.95) > 0.5, 'diagonale : on passe du côté haut'); assert.ok(P.ecartLaser(d, 6.7, 3.6, 0.95) < 0.1, 'pas du côté bas');
  const c = P.LASERS.find((q) => q.cli && q.p === 'nord'), etats = new Set(); for (let t = 0; t < 6; t += 0.1) etats.add(P.laser(c, t).on); assert.equal(etats.size, 2);
  const G = partie({ niveau: 'facile' }), j = G.J[0]; poser(j, -9.4, 5.4); G.commander('a', { x: 0.6, y: 0 }); pas(G, 1.2); assert.equal(evts(G, 'laser').length, 1); assert.equal(secrets(G, 'alerte')[0].p, 'sud'); assert.ok(G.S.alertes.has('sud')); assert.equal(j.stats.lasers, 1);
  const H = partie({ niveau: 'facile' }), k = H.J[0]; poser(k, -9.4, 5.4); H.commander('a', { x: 0.8, y: 0, b: true }); pas(H, 1.4); assert.ok(k.x > -8.3); assert.equal(evts(H, 'laser').length, 0);
});
test('les lasers mobiles bougent, tournent, et il y en a plus quand c\'est difficile', () => {
  const n = ['facile', 'normal', 'difficile'].map((niveau) => partie({ niveau }).lasers.length); assert.ok(n[0] < n[1] && n[1] < n[2], n.join()); const t = P.LASERS.filter((l) => l.mv || l.rot); assert.ok(t.length > 8); for (const l of t) { const a = [...P.laser(l, 0).a], b = P.laser(l, 1.3).a; assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) > 0.03); }
  for (const l of P.LASERS) for (let k = 0; k < 20; k++) { const r = P.laser(l, k * 0.7), p = P.PIECE[l.p]; for (const q of [r.a, r.b]) assert.ok(q[0] > p.x0 - 0.1 && q[0] < p.x1 + 0.1 && q[2] > p.z0 - 0.1 && q[2] < p.z1 + 0.1 && q[1] >= 0 && q[1] < 2.9, `laser ${l.i} dans sa salle`); }
});
test('bruit : il se propage par les portes, s\'affaiblit avec la distance, et une porte verrouillée l\'étouffe', () => {
  const d = P.distances(0, 7.6), dd = (x, z) => d[P.caseLibre(x, z)]; assert.ok(dd(0, 5.4) < dd(0, 3.2) && dd(0, 3.2) < dd(-12.5, -6.4)); assert.ok(dd(-12.5, -6.4) > Math.hypot(12.5, 14) + 1, 'il contourne les murs');
  const f = P.distances(-12, 5.4, [P.CLOTURES[13]]), o = P.distances(-12, 5.4); assert.ok(f[P.caseLibre(-12, 2.6)] > o[P.caseLibre(-12, 2.6)] + 1.5);
  const G = partie(); G.bruit(0, 2.9, 2, 'pas', 0); const faible = secrets(G, 'bruit')[0]?.f || 0; G.bruit(0, 2.9, 13, 'course', 0); const fort = secrets(G, 'bruit').at(-1); assert.ok(fort.f > faible); assert.equal(fort.p, 'hall'); G.S.prives.clear(); G.bruit(14, -9, 3, 'pas', 0); assert.equal(secrets(G, 'bruit').length, 0, 'trop loin de tout micro');
});
test('gardien : il ne voit que ce que sa caméra cadre, et une arrestation demande de garder le voleur au centre', () => {
  const G = partie({ niveau: 'facile' }), j = G.J[0]; for (const o of G.J) poser(o, 13, 8.2); pas(G, 8.1); poser(j, 1, -3.4); assert.equal(G.camera('g', 5), null); pas(G, 1); assert.equal(G.prive('g').vus.length, 0); assert.ok(!JSON.stringify(G.prive('g')).includes('"amis"')); assert.equal(G.camera('g', 3), null); pas(G, 0.6); assert.deepEqual(G.prive('g').vus.map((v) => v[0]), [0]);
  pas(G, 6); assert.ok(j.pris, 'arrêté'); assert.equal(evts(G, 'pris')[0].i, 0); G.commander('a', { x: 1, y: 0 }); const x = j.x; pas(G, 1); assert.ok(Math.abs(j.x - x) < 0.01);
  poser(G.J[1], j.x + 0.9, j.z); G.commander('b', { a: true, x: 0, y: 0 }); G.camera('g', 0); pas(G, 4.5); assert.ok(!j.pris, 'libéré par un complice'); assert.equal(G.J[1].stats.liberes, 1);
});
test('une caméra gardée trop longtemps se brouille ; les pouvoirs se rechargent', () => {
  const G = partie(); for (const o of G.J) poser(o, 13, 8.2); pas(G, B.REGLES.camera.duree + 1); assert.equal(G.prive('g').etat, 1); assert.ok(G.S.t < 20); assert.equal(G.camera('g', 4), null); for (const k of ['lumiere', 'alarme', 'lasers']) { assert.equal(G.pouvoir('g', k, 'hall'), null); assert.match(G.pouvoir('g', k, 'hall').error, /recharge/); } assert.ok(G.S.lumieres.has('hall') && G.S.sonneries.has('hall') && G.S.renfort.has('hall')); assert.ok(G.pouvoir('a', 'alarme', 'hall').error); assert.match(G.pouvoir('g', 'verrou', 9).error, /porte/);
});
const ouvrir = (G) => { for (let s = 0; s < 2; s++) { G.J.slice(0, 2).forEach((j, k) => { const c = G.commandes[k]; poser(j, c.x + Math.cos(c.cap) * 0.6, c.z); j.immun = 99; G.commander(j.id, { a: true, x: 0, y: 0 }); }); pas(G, B.REGLES.commande.duree + 0.3); } };
test('vitrine : les deux commandes en même temps, deux serrures, puis le vol, l\'alarme et une seule sortie', () => {
  const G = partie({ gardien: null, ids: ['a', 'b', 'c'] }), [a, b, c] = G.J; for (const j of G.J) j.immun = 999; const k = G.commandes[0]; poser(a, k.x + Math.cos(k.cap) * 0.6, k.z); G.commander('a', { a: true, x: 0, y: 0 }); pas(G, 8); assert.equal(G.S.serrure, 0, 'une seule personne ne suffit pas');
  ouvrir(G); assert.ok(G.S.ouverte); poser(c, 0, -6.2); G.commander('c', { a: true, x: 0, y: 0 }); pas(G, B.REGLES.vitrine.duree + 0.3); assert.equal(G.S.dia.e, 1); assert.equal(G.S.dia.j, c.i); assert.ok(G.S.fin - G.S.t <= 80); assert.equal(evts(G, 'vole').length, 1); const s = P.SORTIES[G.S.sortie], faux = P.SORTIES[(G.S.sortie + 1) % 3];
  poser(c, faux.x, faux.z); pas(G, 0.5); assert.ok(!G.S.fini, 'mauvaise sortie'); poser(a, s.x, s.z); pas(G, 0.2); assert.ok(a.sorti && !G.S.fini); poser(c, s.x, s.z); pas(G, 0.2); assert.equal(G.S.fini.gagnant, 'voleurs'); assert.ok(G.S.fini.vol > 0 && 'lasers' in G.S.fini && 'bruit' in G.S.fini);
});
test('seul en liberté : les commandes gardent leur position un moment', () => { const G = B.creerCasse({ ids: ['a'], alea: graine(3) }), j = G.J[0]; for (let s = 0; s < 2; s++) for (let k = 0; k < 2; k++) { const c = G.commandes[k]; poser(j, c.x + Math.cos(c.cap) * 0.6, c.z); j.immun = 99; G.commander('a', { a: true, x: 0, y: 0 }); pas(G, 4.2); } assert.ok(G.S.ouverte); });
test('porteur arrêté : le diamant tombe et un complice le ramasse ; tous arrêtés : le gardien gagne ; temps écoulé aussi', () => {
  const G = partie(); for (const j of G.J) j.immun = 999; ouvrir(G); const c = G.J[2]; poser(c, 0, -6.2); G.commander('c', { a: true, x: 0, y: 0 }); pas(G, 9.4); assert.equal(G.S.dia.j, 2); c.immun = 0; c.pris = false; c.jauge = 0.999; G.camera('g', 5); poser(c, 0.9, -6.4); pas(G, 0.6); if (!c.pris) { c.jauge = 0.99; pas(G, 1.5); } assert.ok(c.pris); assert.equal(G.S.dia.e, 2); poser(G.J[0], c.x, c.z); G.commander('a', { x: 0, y: 0 }); pas(G, 0.2); assert.equal(G.S.dia.j, 0);
  for (const j of G.J) j.pris = true; pas(G, 0.1); assert.equal(G.S.fini.raison, 'arretes'); const H = partie({ duree: 10 }); for (const j of H.J) j.immun = 99; pas(H, 11); assert.deepEqual([H.S.fini.gagnant, H.S.fini.raison], ['gardien', 'temps']);
});
test('l\'ordinateur joue seul des parties entières et équilibrées, sans se bloquer', () => {
  let v = 0; const n = 10; for (let k = 0; k < n; k++) { const G = B.creerCasse({ ids: [], robots: ['r0', 'r1', 'r2', 'r3'], gardien: 'x', gardienRobot: true, alea: graine(90 + k) }); pas(G, 400); assert.ok(G.S.fini); v += G.S.fini.gagnant === 'voleurs'; } assert.ok(v >= 3 && v <= 10, `${v} évasions sur ${n}`);
});
test('coureur maladroit : il renverse une banquette et tombe', () => { const G = partie(), j = G.J[0]; j.immun = 99; poser(j, -10.4, 3); G.commander('a', { x: 0, y: -1 }); pas(G, 1.6); assert.equal(evts(G, 'chute').length, 1); });
