// 🏷️ Le Juste Prix : le plus proche, sans dépasser. Reprend les 1 000 vrais prix du jeu L'Étiquette (relevés en magasin, ventes réelles, prix publics).
const R = require('../../etiquette-references').groupes, Q = require('./_quiz');
const COURSES = R.RELEVES.filter((x) => x[1] >= 0.8 && x[1] <= 9.5 && x[0].length <= 54), OBJETS = [...R.RELEVES, ...R.JEUX_PC, ...R.MEDICAMENTS].filter((x) => x[1] >= 12 && x[1] < 300 && x[0].length <= 70), GROS = R.RELEVES.filter((x) => x[1] >= 300), LOGEMENTS = R.LOGEMENTS.filter((x) => x[1] < 900000);
const euros = (v) => `${v.toLocaleString('fr-FR', { minimumFractionDigits: Number.isInteger(v) ? 0 : 2, maximumFractionDigits: 2 })} €`;
const base = { type: 'nombre', unite: '€', plafond: true, temps: 40000, pose: 4200, devoile: 11000 };
function caddie(l) { const t = Math.round(l.reduce((n, x) => n + x[1], 0) * 100) / 100; return { ...base, niveau: 'moyen', question: 'Combien coûte ce caddie, à l\'euro près ?', reponse: Math.round(t), exact: euros(t), titre: `Le caddie : ${euros(t)}`, source: 'Prix relevés en magasin en France (Open Prices)', media: { caddie: l.map(([nom, , , emoji]) => ({ nom, emoji })) }, mediaFin: { caddie: l.map(([nom, p, , emoji]) => ({ nom, emoji, prix: euros(p) })) } }; }
const objet = ([nom, p, , emoji, source]) => ({ ...base, niveau: 'moyen', question: nom, aide: 'Combien ça coûte ?', reponse: Math.round(p), exact: euros(p), titre: euros(p), source, media: { objet: nom, emoji } });
module.exports = {
  id: 'prix', nom: 'Le Juste Prix', icone: '🏷️', couleur: '#ffb020', minutes: 4.5, accroche: 'Le plus proche… sans jamais dépasser !',
  regles: ['Un produit ou un caddie apparaît : donnez son prix en euros.', 'L\'équipe la plus proche gagne, à condition de ne pas dépasser.', 'Pile le bon prix ? Bonus !'], consigne: 'Tapez votre prix, puis validez. Attention à ne pas dépasser !',
  creer(api, e) { const c = api.frais(COURSES, 10); e.liste = [caddie(c.slice(0, 4)), objet(api.frais(OBJETS, 1)[0]), caddie(c.slice(4, 10)), objet(api.frais(GROS, 1)[0]), { ...objet(api.frais(LOGEMENTS, 1)[0]), niveau: 'difficile' }]; },
  demarrer(api, e) { Q.lancer(api, e, e.liste); }, action: Q.action, absence: Q.absence, vue: Q.vue, _test: { caddie, objet, COURSES, OBJETS, GROS, LOGEMENTS },
};
