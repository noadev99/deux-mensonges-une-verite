// 🎤 Fredonnez ! : un vrai blind test de tubes, mais c'est vous l'orchestre. Reprend les 337 chansons de Fredonnette.
const passages = require('./_passages'), { SONGS } = require('../../fredonnette')._test;
const CATS = [{ id: 'fr', nom: 'Chanson française', icone: '🥖' }, { id: 'inter', nom: 'Tubes du monde', icone: '🌍' }, { id: 'film', nom: 'Films et dessins animés', icone: '🎬' }, { id: 'enfant', nom: 'Comptines et fêtes', icone: '🧸' }].map((c) => ({ ...c, liste: SONGS.filter((s) => s[2] === c.id) })).filter((c) => c.liste.length >= 12);
module.exports = {
  id: 'fredonne', nom: 'Fredonnez !', icone: '🎤', couleur: '#ff4f9a', minutes: 5, accroche: 'La la la… mais quelle est cette chanson ?',
  regles: ['Une personne fredonne l\'air, son équipe trouve le titre.', 'Interdit de chanter les paroles : seulement « la la la » ou « mmm ».', 'Chaque chanson trouvée rapporte un point.'], consigne: 'Montrez la chanson à la personne qui fredonne, puis touchez TROUVÉ.',
  ...passages({
    genre: 'fredonne', temps: 40000,
    categories: () => CATS.slice().sort(() => Math.random() - 0.5).slice(0, 3).map(({ id, nom, icone }) => ({ id, nom, icone })),
    tirer: (api, cat) => api.frais(CATS.find((c) => c.id === cat).liste, 12).map(([t, d]) => ({ t, d })),
  }),
};
