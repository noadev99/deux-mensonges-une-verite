// 🏆 La Battle des équipes : questions, photos, musiques, sondages et prix. Tout est jouable, sourcé, et une seule réponse est bonne.
import test from 'node:test'; import assert from 'node:assert/strict'; import { createRequire } from 'node:module';
const req = createRequire(import.meta.url), B = (f) => req(`../games/battle/banques/${f}.js`), E = (f) => req(`../games/battle/epreuves/${f}.js`);
const AIRS = B('airs'), ENREG = B('enregistrements'), PHOTOS = B('photos'), SONDAGES = B('sondages'), LOGIQUE = B('logique'), ESTIM = B('estimations'), MOTS = B('mots'), CULTURE = B('culture'), { OBJETS, COULEURS } = B('objets'), PARTITION = req('../public/battle/partition.js');
const plat = (t) => String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[−-](?=\d)/g, 'moins ').replace(/[^a-z0-9]+/g, ' ').trim();
// quatre réponses, toutes différentes même sans les accents ni les majuscules
const quatre = (bonne, faux, ou) => { assert.equal(faux.length, 3, `${ou} : trois mauvaises réponses`); const l = [bonne, ...faux]; assert.ok(l.every((x) => plat(x)), `${ou} : réponse vide`); assert.equal(new Set(l.map(plat)).size, 4, `${ou} : deux fois la même réponse (${l.join(' / ')})`); };
const uniques = (l, quoi) => { const vus = new Map(); for (const x of l) { const k = plat(x); assert.ok(!vus.has(k), `${quoi} en double : ${x}`); vus.set(k, 1); } };
const CHARGES = /^https:\/\/upload\.wikimedia\.org\/wikipedia\/commons\//;

test('chaque question à quatre réponses en a bien quatre, toutes différentes', () => {
  for (const a of [...AIRS, ...ENREG]) { assert.ok(a.questions.length, a.titre); for (const [q, b, l] of a.questions) { assert.match(q, /[?…]$/, a.titre); quatre(b, l, `${a.titre} : ${q}`); } }
  for (const [q, b, ...l] of LOGIQUE) { assert.match(q, /[?…:]$/); quatre(b, l, q); }
  for (const p of PHOTOS) quatre(p.nom, p.leurres, p.nom);
  for (const q of [...CULTURE.FACILES, ...CULTURE.DURES]) { const r = CULTURE.quatre(q); assert.equal(plat(r.bonne), plat(q[1]), q[0]); quatre(r.bonne, r.faux, q[0]); }
  assert.ok(CULTURE.FACILES.length + CULTURE.DURES.length > 400 && LOGIQUE.length >= 50);
});
test('blind test : chaque air tombe juste, mesure par mesure, et chaque enregistrement est libre de droits', () => {
  for (const a of AIRS) {
    const p = PARTITION.preparer(a), d = p.barres.slice(1).map((b, i) => b - p.barres[i]), levee = p.levee || 0; assert.ok(p.fin >= 8, `${a.titre} : trop court`); assert.ok(p.accords.length >= 2, a.titre);
    const pleines = d.slice(levee ? 1 : 0, -1); if (a.mes) for (const [i, x] of pleines.entries()) assert.ok(Math.abs(x - a.mes) < 1e-6, `${a.titre} : la mesure ${i + 1} dure ${x} temps au lieu de ${a.mes}`);
    const notes = p.notes.filter((n) => n.n !== null).map((n) => n.n); assert.ok(Math.min(...notes) >= 45 && Math.max(...notes) <= 100, `${a.titre} : notes hors de l'orchestre`);
  }
  for (const r of ENREG) { assert.match(r.url, CHARGES, r.titre); assert.match(r.credit, /domaine public|CC0|CC BY|Open Audio|libre|Musopen/i, r.titre); assert.ok((r.debut || 0) >= 0 && (r.vol || 1) > 0 && (r.vol || 1) <= 12, r.titre); }
  uniques(AIRS.map((a) => a.titre), 'air'); uniques(ENREG.map((a) => a.url), 'enregistrement');
});
test('image mystère : de vraies photos libres, avec leur auteur et leur licence', () => {
  uniques(PHOTOS.map((p) => p.url), 'photo'); for (const n of ['facile', 'moyen', 'difficile']) assert.ok(PHOTOS.filter((p) => p.niveau === n).length >= 20, n);
  for (const p of PHOTOS) { assert.match(p.url, CHARGES, p.nom); assert.ok(p.auteur && /^(CC|Public|Domaine|PDM|GFDL|FAL|Attribution|Copyrighted free use|No restrictions)/i.test(p.licence), `${p.nom} : ${p.auteur} ${p.licence}`); assert.ok(p.x >= 0 && p.x <= 1 && p.y >= 0 && p.y <= 1 && p.ratio > 0.3 && p.ratio < 4, p.nom); }
});
test('la réponse populaire : de vrais sondages, source et nombre de personnes à l\'écran, réponses dans l\'ordre', () => {
  assert.ok(SONDAGES.length >= 50); uniques(SONDAGES.map((s) => s.id), 'sondage');
  for (const s of SONDAGES) {
    assert.match(s.url, /^https?:\/\//, s.id); assert.match(s.src, /\b(19|20)\d\d\b/, `${s.id} : pas d'année`); assert.ok(s.src.length > 12 && s.src.length < 130, s.id); assert.ok(s.r.length >= 5 && s.r.length <= 10, s.id); uniques(s.r.map(([t]) => t), `${s.id} : réponse`);
    s.r.forEach(([t, v], i) => { assert.ok(v > 0 && (s.u || v <= 100), `${s.id} ${t} ${v}`); if (i) assert.ok(v <= s.r[i - 1][1], `${s.id} : ${t} mal rangé`); });
  }
});
test('au plus proche : une réponse vérifiable par question', () => {
  uniques(ESTIM.map((x) => x.q), 'estimation'); for (const n of ['facile', 'moyen', 'difficile']) assert.ok(ESTIM.filter((x) => x.niveau === n).length >= 15, n);
  for (const x of ESTIM) { assert.match(x.q, /\?$/); assert.ok(Number.isInteger(x.r) && x.r > 0 && x.r < 1e10, `${x.q} ${x.r}`); assert.ok(x.icone, x.q); if (x.an) assert.ok(x.r >= 1000 && x.r <= 2026, x.q); else assert.ok(x.u, `${x.q} : sans unité`); }
});
test('le juste prix : des prix relevés, jamais inventés, et un caddie dont le total est exact', () => {
  const { caddie, objet, COURSES, OBJETS: O, GROS, LOGEMENTS } = E('prix')._test; for (const l of [COURSES, O, GROS, LOGEMENTS]) assert.ok(l.length >= 15, `${l.length}`);
  for (let k = 0; k < 60; k++) { const l = Array.from({ length: 4 + (k % 3) }, (_, i) => COURSES[(k * 7 + i * 13) % COURSES.length]), c = caddie(l), t = l.reduce((n, x) => n + Math.round(x[1] * 100), 0); assert.equal(c.reponse, Math.round(t / 100)); assert.ok(c.exact.startsWith((t / 100).toLocaleString('fr-FR', { minimumFractionDigits: t % 100 ? 2 : 0 })), c.exact); assert.ok(c.media.caddie.every((x) => !x.prix), 'les prix restent cachés pendant la question'); assert.ok(c.mediaFin.caddie.every((x) => x.prix)); }
  for (const x of [...O, ...GROS, ...LOGEMENTS]) { const q = objet(x); assert.ok(q.reponse >= 12 && q.source, x[0]); assert.doesNotMatch(q.source, /\bde (août|avril|octobre)/, q.source); assert.ok(!JSON.stringify(q.media).includes(q.exact)); }
});
test('mots à mimer : sept catégories, aucun mot en double', () => { assert.ok(MOTS.length >= 6); for (const c of MOTS) { assert.ok(c.nom && c.icone && c.mots.length >= 60, c.nom); uniques(c.mots, c.nom); } });
test('mémoire flash : la réponse est toujours exacte, recomptée sur la scène elle-même', () => {
  const { questions, NIVEAUX } = E('memoire')._test, obj = (t) => OBJETS.find((o) => plat(o.le) === plat(t)), vus = {};
  for (let k = 0; k < 400; k++) {
    let S = null, n = 0, manches = 0; for (const q of questions()) {
      if (q.type === 'regard') { if (S) assert.equal(n, 3, 'trois questions par scène'); S = q.media.scene; n = 0; assert.equal(S.objets.length, NIVEAUX[manches++].n); assert.ok(S.objets.length >= 10 && S.objets.length <= 20 && q.temps >= 10000 && q.temps <= 11000); continue; }
      n++; const r = q.choix[q.bonne], t = q.question, l = S.objets, de = (o) => l.filter((x) => x.o === o); let m;
      assert.ok(q.choix.length === (/^Où se trouvait/.test(t) ? 3 : 4) && new Set(q.choix.map(plat)).size === q.choix.length, `${t} ${q.choix}`);
      if ((m = /^Combien y avait-il (.+) \?$/.exec(t))) { const o = OBJETS.find((x) => x.de === m[1]); assert.equal(Number(r), de(o.id).length, t); vus.combien = 1; }
      else if ((m = /^De quelle couleur était (.+) \?$/.exec(t))) { const o = obj(m[1]), x = de(o.id); assert.equal(x.length, 1, `${t} : un seul exemplaire`); const c = COULEURS.find((y) => y[0] === x[0].c); assert.equal(plat(r), plat(c[o.f ? 2 : 1]), t); vus.couleur = 1; }
      else if (/PAS sur/.test(t)) { assert.equal(de(obj(r).id).length, 0, r); q.choix.forEach((c, i) => i !== q.bonne && assert.ok(de(obj(c).id).length, c)); vus.absent = 1; }
      else if (/était sur l'étagère/.test(t)) { assert.ok(de(obj(r).id).length, r); q.choix.forEach((c, i) => i !== q.bonne && assert.equal(de(obj(c).id).length, 0, c)); vus.present = 1; }
      else if ((m = /juste à (gauche|droite) (?:du |de la |de l')(.+) \?$/.exec(t))) { const o = OBJETS.find((x) => plat(x.le).replace(/^(le|la|l) /, '') === plat(m[2])), x = de(o.id)[0], y = l.find((z) => z.r === x.r && z.x === x.x + (m[1] === 'gauche' ? -1 : 1)); assert.equal(y.o, obj(r).id, t); vus.voisin = 1; }
      else if ((m = /^Combien d'objets étaient (.+) \?$/.exec(t))) { const c = COULEURS.find((y) => y[3] === m[1]); assert.equal(Number(r), l.filter((x) => x.c === c[0]).length, t); vus.teintes = 1; }
      else if ((m = /tout en (haut|bas) à (gauche|droite)/.exec(t))) { const rang = l.filter((x) => x.r === (m[1] === 'haut' ? 0 : S.rangs - 1)).sort((a, b) => a.x - b.x); assert.equal(obj(r).id, (m[2] === 'gauche' ? rang[0] : rang.at(-1)).o, t); vus.coin = 1; }
      else if ((m = /^Où se trouvait (.+) \?$/.exec(t))) { assert.equal(['En haut', 'Au milieu', 'En bas'].indexOf(r), de(obj(m[1]).id)[0].r, t); vus.etage = 1; }
      else assert.fail(`question inconnue : ${t}`);
    } assert.equal(n, 3); assert.equal(manches, 3);
  } assert.equal(Object.keys(vus).length, 8, `genres vus : ${Object.keys(vus)}`);
});
test('le bocal contient exactement le nombre annoncé, et les dés ne se répètent pas', () => { const { bocal } = E('proche')._test, l = Array.from({ length: 200 }, bocal); for (const b of l) { assert.equal(b.media.bocal, b.reponse); assert.ok(b.reponse >= 60 && b.reponse < 240); } assert.ok(new Set(l.map((b) => b.reponse)).size > 60); });
test('vos musiques : quatre titres différents, même avec des fichiers qui portent le même nom', () => {
  const { desFichiers, duDj, TUBES } = E('blindtest')._test, mus = Array.from({ length: 12 }, (_, i) => ({ i, titre: i % 2 ? `Titre ${i}` : 'Hallelujah', artiste: i % 3 ? `Artiste ${i % 4}` : '' }));
  for (let k = 0; k < 80; k++) for (const q of [...desFichiers(mus, 8), ...desFichiers(mus.slice(0, 3), 3), ...duDj(TUBES.slice(k, k + 4))]) { assert.equal(q.choix.length, 4, q.titre); assert.equal(new Set(q.choix.map(plat)).size, 4, q.choix.join(' / ')); assert.ok(q.titre.includes(q.choix[q.bonne]), `${q.titre} ≠ ${q.choix[q.bonne]}`); }
});
test('finale : quatre estimations assez éloignées pour ne pas se confondre', () => {
  const { poserEstim, MODELES, SUITE } = E('finale')._test; for (const x of ESTIM.filter((y) => y.r >= 20)) for (let k = 0; k < 4; k++) { const q = poserEstim(x), l = q.choix.map((c) => Number(c.replace(/[^\d]/g, '').slice(0, 11))); quatre(q.choix[q.bonne], q.choix.filter((_, i) => i !== q.bonne), x.q); if (!/\d/.test(x.u || '')) assert.equal(l[q.bonne], x.r, x.q); }
  for (const g of ['culture', 'musique', 'image', 'logique', 'estimation']) assert.ok(MODELES[g] && SUITE.includes(g), g);
});
