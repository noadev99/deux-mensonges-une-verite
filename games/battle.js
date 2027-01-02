// ─────────────────────────────────────────────────────────────────────────────
// 🏆 La Battle des équipes — le jeu télévisé de la soirée : 2 à 5 équipes, un seul téléphone par équipe, tout le reste à la télé.
//   games/battle/moteur.js     le déroulé de l'émission (équipes, minuteur, pause, points, finale, sauvegarde)
//   games/battle/epreuves/     une épreuve = un fichier indépendant
//   games/battle/banques/      questions, sondages, musiques, photos
// ─────────────────────────────────────────────────────────────────────────────
const M = require('./battle/moteur');
module.exports = {
  id: 'battle', name: 'La Battle des équipes', emoji: '🏆', color: '#ffc933',
  tagline: 'Le jeu télévisé de la soirée', description: 'Blind test, image mystère, mime, juste prix, vrais sondages… et un grand duel final. 2 à 5 équipes, un seul téléphone par équipe, tout se passe à la télé.',
  minPlayers: 1, maxPlayers: 40, public: '4 à 30 personnes en équipes', duration: '30 à 45 min', requiresTv: true, entreeLibre: true,
  create: M.create, stateFor: M.stateFor, onAction: M.onAction, onEcran: M.onEcran, onPlayersChanged: M.onPlayersChanged,
  _test: M,
};
