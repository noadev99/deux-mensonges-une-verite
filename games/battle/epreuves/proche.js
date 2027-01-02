// 🎯 Au plus proche : une estimation par équipe, la plus proche gagne. Chaque réponse a sa source ; le bocal de bonbons est compté par le jeu lui-même.
const { shuffle } = require('../../_utils'), L = require('../banques/estimations'), Q = require('./_quiz');
const NIV = { facile: L.filter((x) => x.niveau === 'facile'), moyen: L.filter((x) => x.niveau === 'moyen'), difficile: L.filter((x) => x.niveau === 'difficile') };
const base = { type: 'nombre', temps: 38000, pose: 3800, devoile: 10500 }, poser = (x) => ({ ...base, niveau: x.niveau, question: x.q, reponse: x.r, unite: x.u, an: x.an, info: x.info, source: x.src, media: { icone: x.icone } });
function bocal() { const n = 60 + Math.floor(Math.random() * 180); return { ...base, niveau: 'moyen', question: 'Combien de bonbons dans ce bocal ?', reponse: n, unite: 'bonbons', source: 'Comptés un par un par le jeu', media: { bocal: n, graine: Math.floor(Math.random() * 1e6) } }; }
module.exports = {
  id: 'proche', nom: 'Au plus proche', icone: '🎯', couleur: '#4f8cff', minutes: 4.5, accroche: 'Personne ne sait… mais qui s\'approche le plus ?',
  regles: ['Une question dont la réponse est un nombre.', 'Discutez, tapez votre estimation, validez.', 'La plus proche marque le plus. Pile dessus : bonus !'], consigne: 'Tapez un nombre, puis validez',
  creer(api, e) { const l = [...api.frais(NIV.facile, 1), ...api.frais(NIV.moyen, 2), ...api.frais(NIV.difficile, 1)].map(poser); e.liste = [l[0], bocal(), ...l.slice(1)]; },
  demarrer(api, e) { Q.lancer(api, e, e.liste); }, action: Q.action, absence: Q.absence, vue: Q.vue, _test: { bocal, poser, NIV, shuffle },
};
