// 🎭 Mime express : 30 secondes, une catégorie, le plus de mots possible. Sans parler, sans bruit.
const passages = require('./_passages'), { shuffle } = require('../../_utils'), MOTS = require('../banques/mots');
module.exports = {
  id: 'mime', nom: 'Mime express', icone: '🎭', couleur: '#ff6a3d', minutes: 4.5, accroche: '30 secondes pour faire deviner sans un mot',
  regles: ['Une personne mime, son équipe devine.', 'Interdit de parler, de faire du bruit ou de montrer un objet.', 'Chaque mot trouvé rapporte un point.'], consigne: 'Le capitaine montre le mot au mime, puis touche TROUVÉ.',
  ...passages({
    genre: 'mime', temps: 30000,
    categories: () => shuffle(MOTS).slice(0, 3).map(({ id, nom, icone }) => ({ id, nom, icone })),
    tirer: (api, cat) => api.frais(MOTS.find((c) => c.id === cat).mots, 14).map((t) => ({ t })),
  }),
};
