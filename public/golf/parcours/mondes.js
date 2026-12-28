// 🌍 Les mondes du golf : tout ce qui distingue un parcours d'un autre (arbres, sols, couleurs, ciel, lumière). Aucune dépendance : le terrain, la physique, l'image et les tests lisent les mêmes valeurs.
// essences : h hauteur, r largeur du feuillage, tronc rayon, bas début du feuillage (0…1), forme dessinée. r = 0 : pas de feuillage, seulement un tronc.
// monument : [forme, rayon, hauteur, distance derrière le trou] ; il arrête la balle, comme les colonnes.
// sols : remplace le frein ou le rebond d'une surface (voir physique/monde.js). gravite : 1 = la Terre ; les coups gardent leur portée, le temps s'étire.
const CAMPAGNE = { pin: { forme: 'pin', h: 9.5, r: 1.9, tronc: 0.2, bas: 0.3, cone: true }, rond: { forme: 'rond', h: 7, r: 2.7, tronc: 0.2, bas: 0.3 } };
export const MONDES = {
  campagne: { essences: CAMPAGNE },
  desert: {
    monument: ['pyramides', 20, 27],
    essences: { pin: { forme: 'cactus', h: 4.2, r: 0, tronc: 0.3, bas: 1 }, rond: { forme: 'palmier', h: 8.5, r: 2.4, tronc: 0.2, bas: 0.72 } }, sols: { rough: { e: 0.12, frein: 8.5 }, bois: { e: 0.12, frein: 9 } },
    sol: { rough: ['#d9a55c', '#efc685', '#c98f4a'], fairway: ['#6f9c3c', '#86b34a'], green: ['#4f9a3a', '#63b047'], sable: ['#f0d49a', '#fff0c4'], bord: '#b98a48', coupe: '#a5a052', rive: '#a8804a', matiere: 'sable' },
    ciel: { haut: '#2f7fd0', milieu: '#8fc6ea', bas: '#ffe3ae', halo: '#fff0c0' }, soleil: { dir: [0.5, 0.6, 0.5], couleur: 0xffe6b8, force: 3.1 }, hemi: [0xdcecff, 0xd8a868, 0.6], brume: [0xf2d6a4, 170, 1100], loin: ['#dcae6c', '#e6c594'], plaine: '#d9ab66', relief: 'dunes', air: { c: '#ffe9bd', n: 260, taille: 0.05, vit: [2.6, 0.1, 0.4] },
  },
  neige: {
    monument: ['chalet', 8, 9],
    essences: { pin: { forme: 'sapinNeige', h: 10.5, r: 2, tronc: 0.2, bas: 0.25, cone: true }, rond: { forme: 'sapinNeige', h: 7.5, r: 1.6, tronc: 0.18, bas: 0.25, cone: true } }, gel: true, sols: { rough: { e: 0.1, frein: 7.5 }, bois: { e: 0.1, frein: 7.5 }, glace: { e: 0.42, frein: 1.5, mu: 0.08 } },
    sol: { rough: ['#dfeafa', '#ffffff', '#c8d9f2'], fairway: ['#7fb58c', '#9acca4'], green: ['#3f9a62', '#55b577'], sable: ['#a9bfe0', '#c4d6f0'], bord: '#8fa8d0', coupe: '#c5ddd6', rive: '#dcecff', eau: '#8fd0ee', matiere: 'neige' },
    ciel: { haut: '#3f7fc8', milieu: '#9cc8ee', bas: '#ffe6e0', halo: '#fff2e0' }, soleil: { dir: [-0.6, 0.42, 0.5], couleur: 0xffeedd, force: 3.9 }, hemi: [0xdceaff, 0xd0e0f8, 1.15], brume: [0xd6e4f6, 150, 1000], loin: ['#d8e4f4', '#b8cbe6'], plaine: '#e4edf9', relief: 'pics', air: { c: '#ffffff', n: 900, taille: 0.075, vit: [0.7, -1.5, 0.3] },
  },
  archipel: {
    monument: ['epave', 9, 10],
    essences: { pin: { forme: 'palmier', h: 8, r: 2.3, tronc: 0.18, bas: 0.72 }, rond: { forme: 'palmier', h: 6.2, r: 2.1, tronc: 0.18, bas: 0.7 } }, sols: { rough: { e: 0.18, frein: 6 } },
    sol: { rough: ['#4e9a35', '#7dbd48', '#a8c850'], fairway: ['#5fb23a', '#7acb4a'], green: ['#3fae4c', '#55c45e'], sable: ['#fbe6b4', '#fff6d8'], bord: '#5a9a38', coupe: '#58a53a', rive: '#ffeec0', largeRive: 7 },
    eau: { bas: '#0a6fb0', haut: '#3fe0d8', ecume: '#ffffff' },
    ciel: { haut: '#1f7fe0', milieu: '#6cc8ff', bas: '#dff8ff', halo: '#fffbe0' }, soleil: { dir: [0.35, 0.8, 0.4], couleur: 0xfff4d8, force: 3.1 }, hemi: [0xd4f0ff, 0x8fc080, 0.6], brume: [0xbfeaff, 220, 1500], loin: ['#5fae6a', '#8fc8b8'], relief: 'iles',
  },
  cerisiers: {
    monument: ['pagode', 8, 20],
    essences: { pin: { forme: 'bambou', h: 8.5, r: 1.1, tronc: 0.16, bas: 0.35 }, rond: { forme: 'cerisier', h: 6.6, r: 2.9, tronc: 0.24, bas: 0.32 } },
    sol: { rough: ['#5f9a4a', '#8fbf62', '#e8a8c4'], fairway: ['#6fb458', '#8acb6c'], green: ['#3f9f58', '#57b76c'], sable: ['#e6e2d8', '#fbf8f0'], bord: '#7a8a70', coupe: '#649f50', rive: '#8a8478' },
    eau: { bas: '#1f5f78', haut: '#6fc8b8', ecume: '#ffe4f0' },
    ciel: { haut: '#6f8fe0', milieu: '#c8c0f4', bas: '#ffdce8', halo: '#fff4ea' }, soleil: { dir: [-0.5, 0.55, 0.45], couleur: 0xffe8dc, force: 2.7 }, hemi: [0xf0e4ff, 0x9ab078, 0.6], brume: [0xf4d8ea, 130, 900], loin: ['#9fb894', '#c4b4d4'], plaine: '#8fb870', relief: 'monts', air: { c: '#ffb8d4', n: 520, taille: 0.1, vit: [1.1, -0.8, 0.4] },
  },
  volcan: {
    monument: ['volcan', 40, 34, 70],
    essences: { pin: { forme: 'brule', h: 7, r: 0, tronc: 0.2, bas: 1 }, rond: { forme: 'brule', h: 5.2, r: 0, tronc: 0.2, bas: 1 } },
    sol: { rough: ['#2e2630', '#4a3c44', '#6a3a30'], fairway: ['#5f7f3a', '#789a46'], green: ['#4f9a3c', '#68b44c'], sable: ['#3a3440', '#565060'], bord: '#1c161e', coupe: '#4c5236', rive: '#ff6a1f', matiere: 'roche' },
    eau: { lave: true, bas: '#ff4a08', haut: '#ffd24a', ecume: '#fff0a0' }, gerbe: ['#ffd24a', '#ff7a1f', '#ff3a08'],
    ciel: { haut: '#1c1230', milieu: '#6a3040', bas: '#ff9a50', halo: '#ffb05a', nuage: '#4a3038' }, soleil: { dir: [-0.4, 0.5, 0.6], couleur: 0xffdcc0, force: 4 }, hemi: [0xf0c0b0, 0xa05030, 1.25], brume: [0x84303a, 110, 850], loin: ['#3c2230', '#5c2c38'], plaine: '#2c2028', relief: 'pics', air: { c: '#ff9a3a', n: 420, taille: 0.07, vit: [0.5, 1.3, 0.2], brille: true },
  },
  canyon: {
    monument: ['arche', 19, 18],
    essences: { pin: { forme: 'genevrier', h: 4.6, r: 1.7, tronc: 0.2, bas: 0.25 }, rond: { forme: 'cactus', h: 4, r: 0, tronc: 0.28, bas: 1 } }, creux: 13, sols: { rough: { e: 0.3, frein: 4.6 }, bois: { e: 0.3, frein: 4.6 } },
    sol: { rough: ['#b5542e', '#d67a44', '#8f3f28'], fairway: ['#7a9a3c', '#93b34a'], green: ['#4f9a3c', '#66b24a'], sable: ['#f0b87a', '#ffd6a0'], bord: '#7a3420', coupe: '#9a7a3c', rive: '#8a3f28', matiere: 'roche' },
    eau: { bas: '#1f6a70', haut: '#58b8a4', ecume: '#f4e4cc' },
    ciel: { haut: '#2a6cc4', milieu: '#7cc0f0', bas: '#ffd8b0', halo: '#ffe8c0' }, soleil: { dir: [0.62, 0.5, 0.35], couleur: 0xffdca8, force: 3.1 }, hemi: [0xd0e4ff, 0xc87850, 0.55], brume: [0xeab890, 180, 1200], loin: ['#b85a34', '#c87e58'], plaine: '#b8603a', relief: 'mesas', colonne: 'roche',
  },
  neon: {
    monument: ['ville', 14, 60],
    essences: { pin: { forme: 'neon', h: 8, r: 1.6, tronc: 0.12, bas: 0.2, cone: true }, rond: { forme: 'palmierNeon', h: 7.4, r: 2.2, tronc: 0.14, bas: 0.72 } }, sols: { fairway: { e: 0.44, frein: 3.2 }, depart: { e: 0.44, frein: 3.2 }, rough: { e: 0.3, frein: 5 } },
    sol: { rough: ['#150a36', '#1f1050', '#2a1466'], fairway: ['#0c4a5c', '#11627a'], green: ['#0f8a5a', '#16a86e'], sable: ['#6a1f7a', '#8a2f98'], bord: '#ff3fb4', coupe: '#0c2a50', rive: '#3fd8ff', matiere: null, neon: true },
    eau: { bas: '#0a1470', haut: '#2f8fff', ecume: '#7ff4ff' }, gerbe: ['#7ff4ff', '#3f8fff', '#ff5fd0'],
    ciel: { haut: '#07041c', milieu: '#24106a', bas: '#ff3f9c', halo: '#ff7ac0', etoiles: 1, retro: true }, soleil: { dir: [-0.35, 0.75, 0.5], couleur: 0xd0c8ff, force: 2.7 }, hemi: [0xa898ff, 0xff70c0, 1.1], brume: [0x4a1470, 130, 900], loin: ['#1a0c48', '#2c1260'], plaine: '#10072c', relief: 'tours', colonne: 'tour',
  },
  lune: {
    monument: ['module', 5, 8],
    essences: CAMPAGNE, sansArbres: true, gravite: 0.42, sols: { fairway: { e: 0.46 }, depart: { e: 0.46 }, rough: { e: 0.34, frein: 5 }, bois: { e: 0.34 }, bunker: { e: 0.1 } },
    sol: { rough: ['#85858f', '#a9a9b4', '#6c6c78'], fairway: ['#c2c4d2', '#d8dae6'], green: ['#4fa8a0', '#66c2b8'], sable: ['#54545f', '#6c6c7a'], bord: '#b4b4c0', coupe: '#a4a5b2', rive: '#777', matiere: 'neige', drapeau: 0x4fc3ff },
    ciel: { haut: '#020208', milieu: '#04040e', bas: '#0a0a1c', halo: '#30304a', etoiles: 1.6, terre: true }, soleil: { dir: [0.75, 0.42, 0.35], couleur: 0xfffaf0, force: 5.2 }, hemi: [0xa8bcf0, 0x70707c, 0.7], brume: [0x0a0a16, 400, 2200], loin: ['#6a6a76', '#4c4c58'], plaine: '#7a7a86', relief: 'monts',
  },
  bonbons: {
    monument: ['gateau', 14, 18],
    essences: { pin: { forme: 'barbe', h: 7, r: 2, tronc: 0.14, bas: 0.3 }, rond: { forme: 'sucette', h: 6.4, r: 1.7, tronc: 0.12, bas: 0.45 } }, sols: { rough: { e: 0.46, frein: 5 }, bois: { e: 0.46, frein: 5 }, fairway: { e: 0.44 } },
    sol: { rough: ['#ff9fcf', '#ffc4e2', '#d8a4ff'], fairway: ['#9fe8c0', '#bdf4d2'], green: ['#4fcf9a', '#6fe2b0'], sable: ['#fff2dc', '#ffffff'], bord: '#ff7ab8', coupe: '#e4c8e0', rive: '#8a4a28' },
    eau: { choco: true, bas: '#4a200e', haut: '#8f4a22', ecume: '#d89a64' }, gerbe: ['#8f4a22', '#5a2a12', '#d89a64'],
    ciel: { haut: '#6fb0ff', milieu: '#c4dcff', bas: '#ffe0f2', halo: '#fff8e0' }, soleil: { dir: [0.4, 0.75, 0.45], couleur: 0xfff2e4, force: 2.7 }, hemi: [0xffe8f8, 0xffb0d4, 0.65], brume: [0xffd8ee, 170, 1100], loin: ['#ffb0d8', '#c8b4ff'], plaine: '#ffb4d8', relief: 'glaces', colonne: 'sucre', air: { c: '#ffffff', n: 160, taille: 0.09, vit: [0.3, -0.35, 0.2] },
  },
  jungle: {
    monument: ['temple', 17, 21],
    essences: { pin: { forme: 'geant', h: 14, r: 3, tronc: 0.34, bas: 0.55 }, rond: { forme: 'bananier', h: 5.4, r: 2, tronc: 0.16, bas: 0.35 } }, sols: { rough: { e: 0.18, frein: 7 }, bois: { e: 0.18, frein: 7.5 } },
    sol: { rough: ['#1f5a24', '#3a7f30', '#5a6a28'], fairway: ['#4a9a34', '#62b344'], green: ['#36a048', '#4eb85c'], sable: ['#cdb488', '#e8d4a8'], bord: '#2c5a20', coupe: '#3a8430', rive: '#6a5a38' },
    eau: { bas: '#1f5a44', haut: '#5fb088', ecume: '#e4fff0' },
    ciel: { haut: '#4a9ab8', milieu: '#a8d8c8', bas: '#f0f4d0', halo: '#fff4c0' }, soleil: { dir: [0.45, 0.7, 0.3], couleur: 0xfff0c4, force: 2.7 }, hemi: [0xc8f0d8, 0x4a7a38, 0.6], brume: [0xb4d8b8, 80, 620], loin: ['#3f7f48', '#6fa888'], plaine: '#3a7a38', relief: 'monts', colonne: 'ruine', air: { c: '#f4ffb0', n: 220, taille: 0.05, vit: [0.25, 0.2, 0.15], brille: true },
  },
};
