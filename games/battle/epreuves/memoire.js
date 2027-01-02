// 🧠 Mémoire flash : une étagère pleine d'objets visible 10 secondes, puis des questions. Trois scènes, de plus en plus chargées.
// La scène est tirée au hasard et les questions sont calculées dessus : la réponse est donc toujours exacte.
const { shuffle, sample } = require('../../_utils'), { OBJETS, COULEURS } = require('../banques/objets'), Q = require('./_quiz');
const NIVEAUX = [{ n: 10, rangs: 2, coul: 4, paquets: [3], niveau: 'facile', temps: 10000 }, { n: 14, rangs: 2, coul: 5, paquets: [3, 2], niveau: 'moyen', temps: 10000 }, { n: 20, rangs: 3, coul: 6, paquets: [4, 2], niveau: 'difficile', temps: 11000 }];
const maj = (t) => t[0].toUpperCase() + t.slice(1), obj = (id) => OBJETS.find((o) => o.id === id), teinte = (c) => COULEURS.find((x) => x[0] === c);

function scene(N) {
  const types = shuffle(OBJETS).map((o) => o.id), coul = sample(COULEURS, N.coul).map((c) => c[0]), l = []; N.paquets.forEach((n) => { const t = types.pop(); for (let i = 0; i < n; i++) l.push(t); }); while (l.length < N.n) l.push(types.pop());
  const places = Math.ceil(N.n / N.rangs); return { rangs: N.rangs, places, objets: shuffle(l).map((o, i) => ({ o, c: coul[Math.floor(Math.random() * coul.length)], r: Math.floor(i / places), x: i % places })) };
}
// chaque fabrique rend une question, ou rien si la scène ne s'y prête pas ; « vise » : les objets à montrer avec la réponse
const compte = (S, t) => S.objets.filter((x) => x.o === t).length, uniques = (S) => S.objets.filter((x) => compte(S, x.o) === 1), index = (S, l) => l.map((x) => S.objets.indexOf(x));
const nombres = (n) => { const a = Math.max(0, n - 1 - Math.floor(Math.random() * 3)); return [a, a + 1, a + 2, a + 3].map(String); };
const FABRIQUES = {
  combien: (S) => { const t = sample([...new Set(S.objets.map((x) => x.o))].filter((o) => compte(S, o) > 1), 1)[0]; if (!t) return null; const n = compte(S, t), choix = nombres(n); return { question: `Combien y avait-il ${obj(t).de} ?`, choix, bonne: choix.indexOf(String(n)), vise: index(S, S.objets.filter((x) => x.o === t)) }; },
  couleur: (S) => { const x = sample(uniques(S), 1)[0], o = obj(x.o), nom = (c) => maj(teinte(c)[o.f ? 2 : 1]), autres = COULEURS.map((c) => c[0]).filter((c) => c !== x.c); return { question: `De quelle couleur était ${o.le} ?`, ...Q.choix(nom(x.c), autres.map(nom)), vise: index(S, [x]) }; },
  absent: (S) => { const la = new Set(S.objets.map((x) => x.o)), non = sample(OBJETS.filter((o) => !la.has(o.id)), 1)[0], oui = sample([...la], 3).map(obj); return { question: 'Quel objet n\'était PAS sur l\'étagère ?', ...Q.choix(maj(non.le), oui.map((o) => maj(o.le))), vise: [] }; },
  present: (S) => { const la = new Set(S.objets.map((x) => x.o)), non = sample(OBJETS.filter((o) => !la.has(o.id)), 3), x = sample(uniques(S), 1)[0]; return { question: 'Lequel de ces objets était sur l\'étagère ?', ...Q.choix(maj(obj(x.o).le), non.map((o) => maj(o.le))), vise: index(S, [x]) }; },
  gauche: (S, cote = Math.random() < 0.5 ? -1 : 1) => {
    const l = uniques(S).map((x) => [x, S.objets.find((y) => y.r === x.r && y.x === x.x + cote)]).filter(([, y]) => y && compte(S, y.o) === 1); if (!l.length) return null; const [x, y] = sample(l, 1)[0], autres = [...new Set(S.objets.map((z) => z.o))].filter((o) => o !== x.o && o !== y.o);
    return { question: `Qu'y avait-il juste à ${cote < 0 ? 'gauche' : 'droite'} ${obj(x.o).le.replace(/^le /, 'du ').replace(/^la /, 'de la ').replace(/^l'/, 'de l\'')} ?`, ...Q.choix(maj(obj(y.o).le), sample(autres, 3).map((o) => maj(obj(o).le))), vise: index(S, [y, x]) };
  },
  teintes: (S) => { const c = sample([...new Set(S.objets.map((x) => x.c))], 1)[0], l = S.objets.filter((x) => x.c === c); if (l.length < 2 || l.length > 6) return null; const choix = nombres(l.length); return { question: `Combien d'objets étaient ${teinte(c)[3]} ?`, choix, bonne: choix.indexOf(String(l.length)), vise: index(S, l) }; },
  coin: (S) => { const haut = Math.random() < 0.5, gauche = Math.random() < 0.5, r = haut ? 0 : S.rangs - 1, rang = S.objets.filter((x) => x.r === r), x = gauche ? rang[0] : rang.at(-1), autres = [...new Set(S.objets.map((z) => z.o))].filter((o) => o !== x.o); return { question: `Quel objet était tout en ${haut ? 'haut' : 'bas'} à ${gauche ? 'gauche' : 'droite'} ?`, ...Q.choix(maj(obj(x.o).le), sample(autres, 3).map((o) => maj(obj(o).le))), vise: index(S, [x]) }; },
  etage: (S) => { if (S.rangs < 3) return null; const x = sample(uniques(S), 1)[0], noms = ['En haut', 'Au milieu', 'En bas']; return { question: `Où se trouvait ${obj(x.o).le} ?`, choix: noms, bonne: x.r, vise: index(S, [x]) }; },
};
const ORDRES = [['couleur', 'absent', 'combien'], ['combien', 'gauche', 'present', 'couleur'], ['coin', 'teintes', 'gauche', 'etage', 'combien', 'couleur', 'absent']];
function questions() {
  const out = []; NIVEAUX.forEach((N, k) => {
    const S = scene(N), vues = []; for (const f of k ? shuffle(ORDRES[k]) : ORDRES[0]) { if (vues.length === 3) break; const q = FABRIQUES[f](S); if (q && q.bonne >= 0) vues.push(q); }
    out.push({ type: 'regard', temps: N.temps, manche: k, objets: N.n, media: { scene: S } });
    for (const { vise, ...q } of vues) out.push({ type: 'choix', niveau: N.niveau, temps: 14000, pose: 2200, verrou: 1300, devoile: 5600, ...q, mediaFin: { scene: S, vise } });
  }); return out;
}
module.exports = {
  id: 'memoire', nom: 'Mémoire flash', icone: '🧠', couleur: '#22c7d6', minutes: 4, accroche: '10 secondes pour tout retenir',
  regles: ['Une étagère pleine d\'objets apparaît 10 secondes.', 'Partagez-vous le travail : couleurs, nombres, places…', 'Puis répondez aux questions, de mémoire.'], consigne: 'Regardez bien la télé !',
  creer(api, e) { e.liste = questions(); }, demarrer(api, e) { Q.lancer(api, e, e.liste); }, action: Q.action, absence: Q.absence, vue: Q.vue, _test: { scene, questions, FABRIQUES, NIVEAUX },
};
