// 🔍 Image mystère : une vraie photo, d'abord tellement agrandie qu'on ne reconnaît rien, puis qui recule doucement.
const { shuffle } = require('../../_utils'), PHOTOS = require('../banques/photos'), { OBJETS, COULEURS } = require('../banques/objets'), Q = require('./_quiz');
const NIV = { facile: PHOTOS.filter((p) => p.niveau === 'facile'), moyen: PHOTOS.filter((p) => p.niveau === 'moyen'), difficile: PHOTOS.filter((p) => p.niveau === 'difficile') }, TEMPS = { facile: 20000, moyen: 23000, difficile: 26000 }, CHUTE = { facile: [18, 6], moyen: [24, 8], difficile: [30, 10] }, GENRES = { animal: 'Quel est cet animal ?', lieu: 'Quel est ce lieu ?', objet: 'Qu\'est-ce que c\'est ?', personnage: 'Qui est-ce ?', plat: 'Qu\'est-ce qu\'on mange ?' };
const poser = (p) => ({ type: 'choix', niveau: p.niveau, temps: TEMPS[p.niveau], chute: CHUTE[p.niveau], pose: 2400, verrou: 1300, devoile: 7000, question: p.question || GENRES[p.cat], ...Q.choix(p.nom, p.leurres), media: { image: p.url, x: p.x ?? 0.5, y: p.y ?? 0.5, zoom: p.zoom ?? { facile: 7, moyen: 9, difficile: 12 }[p.niveau], ratio: p.ratio }, titre: p.nom, info: p.info, source: `Photo : ${p.auteur} · ${p.licence} · Wikimedia Commons` });
// le secours sans internet : un dessin de la télé, agrandi de la même façon (« objet:parapluie:#e8344a », voir public/battle/ecran.js)
const grand = (t) => t[0].toUpperCase() + t.slice(1);
function croquis(api, niveau) {
  const [o] = api.frais(OBJETS, 1), teinte = shuffle(COULEURS)[0][4], autres = shuffle(OBJETS.filter((x) => x !== o)).slice(0, 3).map((x) => grand(x.un));
  return { ...poser({ nom: grand(o.un), niveau, cat: 'objet', leurres: autres, url: `objet:${o.id}:${teinte}`, x: 0.38 + Math.random() * 0.24, y: 0.42 + Math.random() * 0.24, zoom: { facile: 4, moyen: 5, difficile: 6.5 }[niveau], ratio: 1, auteur: '', licence: '' }), source: null };
}
module.exports = {
  id: 'image', nom: 'Image mystère', icone: '🔍', couleur: '#34c26a', minutes: 3.5, accroche: 'Un détail géant… mais de quoi ?',
  regles: ['Une photo apparaît, agrandie au maximum.', 'Elle recule doucement : plus vous répondez tôt, plus vous marquez.', 'Une seule réponse par équipe, impossible de changer.'], consigne: 'Touchez la bonne réponse dès que vous reconnaissez !',
  creer(api, e) { e.liste = [...api.frais(NIV.difficile, 2), ...api.frais(NIV.moyen, 2), ...api.frais(NIV.facile, 2)].map(poser); },
  demarrer(api, e) { Q.lancer(api, e, e.liste); }, action: Q.action, absence: Q.absence, vue: Q.vue, precharge: Q.precharge,
  // une photo ne se charge pas : une autre ; au bout de trois, internet est trop lent et la télé agrandit ses propres dessins
  remplacer(api, e, cle) { Q.remplacer(e, cle, (q) => (e.pannes > 3 ? croquis(api, q.niveau) : poser(api.frais(NIV[q.niveau], 1)[0]))); }, _test: { poser, croquis, NIV, shuffle },
};
