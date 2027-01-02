// 🎙️ L'Imitateur : une personne imite, les autres équipes notent sur 10. Reprend les personnages du jeu L'Imitateur.
const passages = require('./_passages'), { CHARS } = require('../../imitateur')._test;
module.exports = {
  id: 'imitateur', nom: 'L\'Imitateur', icone: '🎙️', couleur: '#8d6bff', minutes: 4.5, accroche: 'La voix, les gestes, la phrase culte : tout compte',
  regles: ['Une personne imite le personnage affiché sur son téléphone.', 'Les autres équipes notent la prestation sur 10.', 'La moyenne des notes fait le score.'], consigne: 'Prenez le téléphone, lisez, puis lancez-vous !',
  ...passages({ genre: 'imite', temps: 25000, note: true, tirer: (api) => api.frais(CHARS, 1).map(([t, , d]) => ({ t, d })) }),
};
