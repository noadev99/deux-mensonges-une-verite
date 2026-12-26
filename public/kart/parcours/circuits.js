// 🏎️ Les circuits, décrits par des données : le tracé, le relief et ce qu'on y pose.
// pts : [x, y, hauteur] sur l'ancien plan 2D (1200 × 768), converti en mètres par `echelle`.
// Toutes les positions le long du circuit sont des fractions de tour (0 = départ, 0.5 = moitié).
// lat : position en travers de la route, de -1 (bord gauche) à 1 (bord droit).
export const CIRCUITS = {
  parc: {
    nom: 'La boucle du parc', tours: 3, theme: 'campagne', echelle: 0.36, demi: 8.5, bord: 4,
    pts: [[170, 400, 0], [190, 200, 0], [360, 115, 5], [600, 160, 11], [820, 105, 12], [1030, 165, 7], [1075, 360, 1], [930, 445, 0], [1010, 600, 0], [830, 675, 3], [560, 610, 8], [430, 500, 6], [300, 640, 1], [175, 580, 0]],
    largeurs: [[0.55, 0.61, 6]],
    sols: [[0.545, 0.625, 'terre']],
    tunnels: [[0.23, 0.315]],
    bosses: [[0.64, 0.7, 0.9, 3]],
    tremplins: [{ f: 0.4, lat: 0, large: 9 }, { f: 0.035, lat: -0.5, large: 6 }],
    turbos: [{ f: 0.375, lat: 0 }, { f: 0.13, lat: 0.45 }, { f: 0.75, lat: -0.4 }],
    caisses: [0.1, 0.345, 0.66, 0.86],
    cones: [{ f: 0.2, lat: 0.75 }, { f: 0.205, lat: 0.6 }, { f: 0.21, lat: 0.75 }, { f: 0.5, lat: -0.8 }, { f: 0.505, lat: -0.65 }, { f: 0.82, lat: 0.7 }, { f: 0.825, lat: 0.85 }],
    mobiles: [{ f: 0.79, periode: 5 }],
    raccourcis: [{ de: 0.755, a: 0.89, demi: 4, sol: 'terre', via: [[430, 632, 3.5]] }],
  },
  epingles: {
    nom: 'Les épingles', tours: 2, theme: 'desert', echelle: 0.36, demi: 8, bord: 4,
    pts: [[130, 600, 0], [130, 220, 3], [190, 115, 4], [290, 120, 4], [335, 220, 2], [335, 470, 0], [395, 565, 0], [485, 565, 1], [540, 470, 4], [540, 220, 9], [600, 118, 10], [690, 118, 9], [745, 220, 5], [745, 470, 0], [805, 565, 0], [895, 565, 0], [950, 470, 2], [950, 220, 7], [1010, 118, 8], [1085, 140, 7], [1110, 300, 3], [1100, 600, 0], [1020, 700, 0], [600, 708, 2], [220, 702, 0]],
    largeurs: [[0.55, 0.6, 6]],
    sols: [[0.19, 0.235, 'sable'], [0.55, 0.61, 'terre']],
    tunnels: [[0.355, 0.4]],
    bosses: [[0.83, 0.9, 1, 3]],
    tremplins: [{ f: 0.445, lat: 0, large: 9 }, { f: 0.72, lat: 0.45, large: 6 }],
    turbos: [{ f: 0.05, lat: -0.4 }, { f: 0.425, lat: 0 }, { f: 0.93, lat: 0.4 }],
    caisses: [0.03, 0.3, 0.58, 0.8],
    cones: [{ f: 0.13, lat: 0.6 }, { f: 0.135, lat: 0.8 }, { f: 0.52, lat: -0.7 }, { f: 0.68, lat: 0.7 }, { f: 0.685, lat: 0.55 }],
    mobiles: [{ f: 0.345, periode: 5 }, { f: 0.64, periode: 4.4 }],
    raccourcis: [],
  },
  port: {
    nom: 'Le circuit du port', tours: 3, theme: 'port', echelle: 0.36, demi: 8.5, bord: 2.5,
    pts: [[150, 600, 0], [150, 260, 0], [260, 130, 2], [520, 130, 6], [610, 250, 6], [710, 330, 4], [860, 250, 1], [905, 135, 0], [1060, 150, 0], [1095, 330, 3], [980, 420, 5], [1085, 525, 3], [1040, 670, 0], [720, 690, 0], [570, 585, 3], [420, 690, 2], [230, 690, 0]],
    largeurs: [[0.6, 0.65, 6.2]],
    sols: [[0.31, 0.37, 'sable']],
    tunnels: [[0.155, 0.215]],
    bosses: [[0.755, 0.79, 0.7, 2]],
    tremplins: [{ f: 0.07, lat: 0.45, large: 6 }, { f: 0.72, lat: 0, large: 9 }],
    turbos: [{ f: 0.05, lat: 0.45 }, { f: 0.24, lat: -0.4 }, { f: 0.7, lat: 0 }],
    caisses: [0.11, 0.4, 0.58, 0.88],
    cones: [{ f: 0.45, lat: 0.7 }, { f: 0.455, lat: 0.55 }, { f: 0.82, lat: -0.7 }, { f: 0.825, lat: -0.5 }],
    mobiles: [{ f: 0.35, periode: 5 }],
    ouverts: [[0.03, 0.085], [0.79, 0.835]],
    raccourcis: [],
  },
  huit: {
    nom: 'Le grand huit des neiges', tours: 3, theme: 'neige', echelle: 0.36, demi: 8.5, bord: 3.5,
    huit: true,                       // la route passe au-dessus d'elle-même
    largeurs: [[0.74, 0.8, 6.3]],
    sols: [[0.2, 0.28, 'glace'], [0.7, 0.76, 'glace']],
    tunnels: [[0.56, 0.62]],
    ponts: [[0.32, 0.41]],
    bosses: [[0.1, 0.15, 0.8, 3]],
    tremplins: [{ f: 0.93, lat: -0.45, large: 6 }, { f: 0.455, lat: 0, large: 9 }],
    turbos: [{ f: 0.3, lat: 0 }, { f: 0.435, lat: 0 }, { f: 0.9, lat: 0.4 }],
    caisses: [0.08, 0.29, 0.54, 0.86],
    cones: [{ f: 0.66, lat: 0.7 }, { f: 0.665, lat: 0.55 }, { f: 0.97, lat: 0.7 }, { f: 0.975, lat: 0.85 }],
    mobiles: [{ f: 0.68, periode: 4.6 }],
    raccourcis: [],
  },
};
export const THEMES = {
  campagne: { bas: 'herbe', murs: ['#f04438', '#fdfdfd'], vibreurs: ['#e8383d', '#ffffff'], relief: 9, fond: -9 },
  desert: { bas: 'sable', murs: ['#d9762b', '#fbe3b0'], vibreurs: ['#2a9d8f', '#fff3d6'], relief: 7, fond: -8 },
  port: { bas: 'bois', murs: ['#1d6fd1', '#ffffff'], vibreurs: ['#ffb400', '#ffffff'], relief: 0, fond: -7, eau: -2.4 },
  neige: { bas: 'neige', murs: ['#7a4ff0', '#ffffff'], vibreurs: ['#2f7be8', '#ffffff'], relief: 11, fond: -9 },
};
// adh : adhérence latérale · vmax : part de la vitesse maximale · frein : ce que le sol freine au-dessus de cette vitesse
export const SOLS = {
  asphalte: { nom: 'Asphalte', adh: 9, vmax: 1, frein: 7 },
  terre: { nom: 'Terre', adh: 4.6, vmax: 0.9, frein: 9 },
  glace: { nom: 'Glace', adh: 1.5, vmax: 1, frein: 3 },
  sable: { nom: 'Sable', adh: 5, vmax: 0.68, frein: 16 },
  herbe: { nom: 'Herbe', adh: 5, vmax: 0.52, frein: 20 },
  neige: { nom: 'Neige', adh: 3.6, vmax: 0.55, frein: 18 },
  bois: { nom: 'Quai', adh: 7, vmax: 0.75, frein: 14 },
};
