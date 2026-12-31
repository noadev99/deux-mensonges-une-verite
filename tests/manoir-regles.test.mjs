// Règles du Manoir : plan, déplacements, lampes, spectre, bougies, délivrance, fins de partie et secret du fantôme.
import test from 'node:test'; import assert from 'node:assert/strict'; import { createRequire } from 'node:module';
const R = createRequire(import.meta.url), P = R('../public/manoir/plan.js'), B = R('../public/manoir/regles.js');
const graine = (s) => () => { s = (s * 16807) % 2147483647; return s / 2147483647; }, pas = (G, s, f) => { for (let i = 0; i < s / B.DT && !G.S.fini; i++) { f?.(i); G.avancer(); } };
const partie = (o = {}) => B.creerManoir({ ids: ['a', 'b', 'c'], fantome: 'c', alea: graine(7), ...o }), poser = (o, x, z, la) => { o.x = x; o.z = z; if (la != null) { o.la = la; o.c.h = la; } };
const loin = (G) => { G.F.x = 14; G.F.z = -9; G.F.j.c = { x: 0, y: 0 }; };

test('plan : chaque pièce, bougie et passage est accessible à pied depuis l\'entrée', () => {
  for (const c of [...P.CACHETTES.map((c) => [c.x, c.z, 1.35]), ...P.PASSAGES.flatMap((p) => [[p.a.x, p.a.z, 0.5], [p.b.x, p.b.z, 0.5]]), ...P.PIECES.map((p) => [p.cx, p.cz, 3])]) { const f = P.chemin(0, 4.6, c[0], c[1]).at(-1); assert.ok(f && Math.hypot(f.x - c[0], f.z - c[1]) < c[2], c.join()); }
  for (const id of ['hall', 'biblio', 'salon', 'manger', 'couloir', 'cave', 'bleue', 'enfant', 'madame', 'grise']) assert.ok(P.PIECE[id]); assert.equal(P.ESCALIERS.length, 2); assert.equal(P.PASSAGES.length, 3);
});
test('cinq bougies dans cinq pièces différentes, à chaque nuit', () => { for (let s = 1; s < 60; s++) { const G = partie({ alea: graine(s) }); assert.equal(new Set(G.bougies.map((q) => q.p)).size, 5); } });
test('les murs arrêtent les explorateurs, une porte claquée aussi', () => {
  const G = partie(), a = G.parId.get('a'); loin(G); poser(a, -7.2, -0.8); G.commander('a', { x: 1 }); pas(G, 1.5); assert.ok(a.x > -5, 'passe la porte'); poser(a, -7.2, 1.5); pas(G, 1.5); assert.ok(a.x < -6.7, 'bute sur le mur');
  poser(a, -7.2, -0.8); G.S.portes.set(6, G.S.t + 2); pas(G, 1.5); assert.ok(a.x < -6.7); pas(G, 2); assert.ok(a.x > -6, 'la porte s\'est rouverte');
});
test('le spectre traverse les murs', () => { const G = partie(); G.F.x = -7.2; G.F.z = 1.5; G.commander('c', { x: 1 }); pas(G, 2); assert.ok(G.F.x > -5); });
test('le spectre reste invisible tant qu\'aucune lampe ne l\'éclaire ; un mur arrête la lumière', () => {
  const G = partie(), a = G.parId.get('a'), b = G.parId.get('b'); poser(b, 13, 7, 0); poser(G.F.j, 13, 5, 0); poser(a, -4, -1, 0); G.F.x = 0; G.F.z = 2; pas(G, 0.05); assert.equal(G.image().F, 0); assert.ok(!JSON.stringify(G.image()).includes('fantome'));
  poser(a, -3, 2, 0); pas(G, 0.4, () => poser(a, -3, 2, 0)); assert.ok(G.image().F, 'éclairé'); poser(a, -3, 2, Math.PI); a.la = Math.PI; pas(G, 0.6, () => { poser(a, -3, 2, Math.PI); }); assert.equal(G.image().F, 0);
  G.F.x = 0; G.F.z = 3.9; assert.ok(B.eclairement({ x: -5, z: 1.8, la: Math.atan2(2.1, 5), on: true, bat: 1 }, 0, 3.9, []) === 0, 'mur');
});
test('deux secondes dans un faisceau : le spectre est chassé, absent, puis revient loin', () => {
  const G = partie(), a = G.parId.get('a'); G.F.x = 0; G.F.z = 2; let t = 0; while (G.F.absent <= 0 && t < 5) { poser(a, -3, 2, 0); a.on = true; G.F.x = 0; G.F.z = 2; G.avancer(); t += B.DT; } assert.ok(t > 1.9 && t < 2.3, `${t}`); assert.ok(G.S.evts.some((e) => e.e === 'chasse'));
  const n = G.S.t; while (G.F.absent > 0) { G.parId.get('b').c.x = 0; G.avancer(); } assert.ok(G.S.t - n > 8.5); assert.ok(Math.hypot(G.F.x - a.x, G.F.z - a.z) > 4);
});
test('figer, puis délivrer en trois secondes de lumière ; immunité ensuite', () => {
  const G = partie(), a = G.parId.get('a'), b = G.parId.get('b'); pas(G, 16, () => { poser(a, -14, 0, 0); poser(b, 14, 5.8, 0); loin(G); a.on = b.on = false; }); G.F.x = -13.4; G.F.z = 0; a.on = false; G.F.j.p.a = false; G.commander('c', { a: true }); G.avancer(); assert.equal(a.gele, 1); assert.ok(!G.S.fini);
  const x = a.x; G.commander('a', { x: 1 }); pas(G, 0.5, () => loin(G)); assert.equal(a.x, x, 'ne bouge plus'); let t = 0; while (a.gele && t < 6) { poser(b, -11.5, 0, Math.PI); b.la = Math.PI; b.on = true; b.bat = 1; loin(G); poser(G.F.j, 14, 7.6); G.avancer(); t += B.DT; } assert.ok(t > 2.8 && t < 3.3, `${t}`); assert.ok(a.immun > 3); assert.equal(b.delivres, 1);
});
test('allumer en restant appuyé ; relâcher fait retomber ; le spectre peut souffler', () => {
  const G = partie(), a = G.parId.get('a'), q = G.bougies[0], c = P.chemin(0, 4.6, q.x, q.z).at(-1); poser(a, c.x, c.z); G.commander('a', { a: true }); pas(G, 1.5, () => loin(G)); assert.equal(q.etat, 1); const p = q.prog; G.commander('a', {}); pas(G, 0.6, () => loin(G)); assert.ok(q.prog < p); G.commander('a', { a: true }); pas(G, 8, () => loin(G)); assert.equal(q.etat, 2); assert.equal(a.bougies, 1);
  poser(a, 0, 4.6); G.F.x = q.x; G.F.z = q.z; G.F.touche = 0; poser(G.parId.get('b'), 0, 6); poser(G.F.j, 0, 5); G.F.j.p.a = false; G.commander('c', { a: true }); G.avancer(); assert.equal(q.etat, 0); assert.ok(G.S.evts.some((e) => e.e === 'souffle'));
});
test('la lampe se vide allumée et se recharge près d\'une bougie allumée', () => {
  const G = partie({ duree: 900 }), a = G.parId.get('a'), q = G.bougies[0], c = P.chemin(0, 4.6, q.x, q.z).at(-1); pas(G, 20, () => { loin(G); poser(a, 0, 7.5); }); assert.ok(a.bat < 0.78 && a.bat > 0.68); pas(G, 56, () => { loin(G); poser(a, 0, 7.5); }); assert.ok(!a.on); q.etat = 2; poser(a, c.x, c.z); pas(G, 4, () => loin(G)); assert.ok(a.bat > 0.8);
});
test('commandes simples : la lampe éclaire devant soi en marchant, se rallume seule, et le joystick effleuré tourne sans marcher', () => {
  const G = partie({ duree: 900 }), a = G.parId.get('a'); loin(G); poser(a, 0, 6.5); a.c.h = null; a.la = 0; G.commander('a', { y: -1, h: 10 }); pas(G, 0.6, () => loin(G)); assert.ok(Math.abs(B.ecart(a.la, -Math.PI / 2)) < 0.1, 'devant soi');
  const z = a.z; G.commander('a', { x: 0.2 }); pas(G, 0.6, () => loin(G)); assert.equal(a.z, z); assert.ok(Math.abs(a.la) < 0.1, 'tourne sur place'); G.commander('a', { h: 10 + 1.5 }); pas(G, 0.5, () => loin(G)); assert.ok(Math.abs(a.la - 1.5) < 0.05, 'à l\'arrêt, le téléphone dirige');
  G.commander('a', {}); a.bat = 0.01; let noir = 0; pas(G, 15, () => { loin(G); noir += !a.on; }); assert.ok(a.on && noir > 60, 'revient toute seule');
});
test('commandes simples : à côté d\'une porte, on glisse vers l\'ouverture', () => { for (const [x, z, c] of [[-7.4, -1.9, { x: 1 }], [-7.4, 0.3, { x: 1 }], [-1.9, 3.6, { y: -1 }]]) { const G = partie(), a = G.parId.get('a'); poser(a, x, z); G.commander('a', c); pas(G, 2.5, () => loin(G)); assert.ok(c.x ? a.x > -6 : a.z < 2.4, `${x},${z} → ${a.x},${a.z}`); } });
test('commandes simples : la lampe se cale sur une personne figée presque visée', () => { const G = partie(), a = G.parId.get('a'), b = G.parId.get('b'); poser(b, 2, 0); b.gele = 1; poser(a, -1.5, 0); G.commander('a', { h: 10.4 }); pas(G, 4, () => { loin(G); poser(G.F.j, 13, 6); }); assert.equal(b.gele, 0); });
test('commandes simples : le fantôme reste appuyé pour toucher, et un seul bouton choisit le pouvoir utile', () => {
  const G = partie({ ids: ['a', 'b', 'd', 'c'] }), a = G.parId.get('a'), loinTous = () => { for (const id of ['b', 'd']) poser(G.parId.get(id), 13, 6.5, 0); poser(G.F.j, -13, 5, 0); }; pas(G, 16, () => { loin(G); loinTous(); poser(a, -10, 6.5, 0); }); G.commander('c', { a: true }); pas(G, 0.3, () => { loinTous(); G.F.x = -12.5; G.F.z = 6.5; poser(a, -10, 6.5, 0); }); G.F.x = -10.6; G.F.z = 6.5; G.avancer(); assert.equal(a.gele, 1);
  G.commander('c', {}); G.F.x = 11; G.F.z = 6.5; G.avancer(); assert.equal(G.prive('c').po, 0); G.commander('c', { b: true }); G.avancer(); assert.ok(G.parId.get('b').off > 0, 'les lampes proches s\'éteignent'); assert.ok(G.prive('c').po > 0, 'le bouton passe au pouvoir suivant');
});
test('fins : tous figés, cinq bougies, ou l\'aube', () => {
  let G = partie(); for (const id of ['a', 'b']) G.parId.get(id).gele = 1; G.avancer(); assert.deepEqual([G.S.fini.gagnant, G.S.fini.raison], ['fantome', 'geles']);
  G = partie(); for (const q of G.bougies) q.etat = 2; G.avancer(); assert.deepEqual([G.S.fini.gagnant, G.S.fini.raison], ['explorateurs', 'bougies']);
  G = partie({ duree: 3 }); pas(G, 4, () => loin(G)); assert.deepEqual([G.S.fini.gagnant, G.S.fini.raison], ['explorateurs', 'aube']);
});
test('secret : l\'image publique a la même forme pour tous et rien n\'y distingue le fantôme', () => {
  const G = partie({ ids: ['a', 'b', 'c', 'd'] }); pas(G, 30, (i) => { loin(G); G.commander('a', { x: Math.sin(i / 40), y: Math.cos(i / 55) }); if (i % 30) return; const I = G.image(); assert.ok(I.J.every((j) => j.length === I.J[0].length)); assert.deepEqual(Object.keys(I).sort(), ['C', 'F', 'J', 'P', 't']); });
  for (const e of G.S.evts) assert.ok(!('fantome' in e) && !('id' in e));
  assert.equal(G.prive('a').r, 0); assert.equal(G.prive('c').r, 1); const s = JSON.stringify(G.prive('a')); assert.ok(!s.includes('"w"') && G.prive('a').J.length === G.J.filter((j) => j.appel > 0 && j.id !== 'a').length, 'un explorateur ne voit que ceux qui appellent');
});
test('le personnage de camouflage marche tout seul, bouge autant que les autres et garde sa lampe', () => {
  const G = B.creerManoir({ ids: ['f'], robots: ['r1', 'r2', 'r3', 'r4'], fantome: 'f', alea: graine(3), duree: 200 }), m = G.J.map(() => 0); G.F.j.robot = false; let on = 0, n = 0; pas(G, 60, () => { loin(G); G.J.forEach((j, i) => { m[i] += j.vit * B.DT; }); on += G.F.j.on; n++; }); assert.ok(G.S.fini || m[0] > 20, `${m}`); const autres = m.slice(1).reduce((a, b) => a + b) / 4; assert.ok(m[0] / autres > 0.5 && m[0] / autres < 1.8, `${m}`); assert.ok(on / n > 0.8);
});
test('passages secrets : on disparaît, on ressort de l\'autre côté', () => { const G = partie(), a = G.parId.get('a'); loin(G); poser(a, -14.35, -8.95); G.commander('a', { a: true }); G.avancer(); assert.ok(a.cache > 0); G.commander('a', {}); pas(G, 2); assert.ok(Math.abs(a.z + 3.8) < 0.6); });
test('équilibre : cent nuits entre robots, chaque camp gagne parfois', () => { const g = { fantome: 0, explorateurs: 0 }; for (let k = 0; k < 100; k++) { const ids = ['r0', 'r1', 'r2', 'r3'], G = B.creerManoir({ ids: [], robots: ids, fantome: ids[k % 4], alea: graine(k + 5) }); while (!G.S.fini) { G.avancer(); G.S.evts.length = 0; } g[G.S.fini.gagnant]++; } assert.ok(g.fantome >= 10 && g.explorateurs >= 30, JSON.stringify(g)); });
test('lampe du téléphone : devant soi en marchant, autour de soi à l\'arrêt, sans jamais recentrer', async () => {
  const { creerLampe } = await import('../public/manoir/manette/lampe.js'); let marche = true, la = 0.5, sorti = 'rien'; const L = creerLampe({ marche: () => marche, ou: () => la, surAngle: (a) => { sorti = a; if (a != null) la = a; } });
  L.bouger(1); L.bouger(2); assert.equal(sorti, 'rien', 'en marchant, tourner le téléphone ne change rien'); marche = false; L.bouger(2.03); assert.equal(sorti, 'rien', 'la main qui tremble non plus'); L.bouger(2.4); assert.ok(Math.abs(sorti - 0.5) < 0.05, 'aucun saut au départ'); L.bouger(2.8); assert.ok(sorti > 1 && sorti < 1.2, `${sorti}`); marche = true; L.bouger(2.8); assert.equal(sorti, null, 'de nouveau devant soi');
});
test('leçon : tous ceux qui aident sont comptés, pas seulement le dernier', () => { const G = B.creerManoir({ ids: ['a', 'b'], robots: ['r'], essai: true, alea: graine(2) }), r = G.parId.get('r'); for (const [id, dx] of [['a', -2], ['b', 2]]) { const j = G.parId.get(id); poser(j, r.x + dx, r.z, dx < 0 ? 0 : Math.PI); j.la = j.c.h; } pas(G, 3.4); assert.deepEqual(['a', 'b'].map((i) => G.prive(i).fait[1]), [1, 1]); });
