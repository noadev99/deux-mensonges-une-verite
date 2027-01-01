// 🏚️ Le plan du manoir : pièces, murs, portes, meubles, bougies et passages secrets. Le même fichier pour le serveur (déplacements, lumière) et pour l'écran 3D (décor).
// Mesures en mètres. x : gauche → droite · z : fond → devant · y : hauteur. Trois niveaux : l'étage (1,5), le rez-de-chaussée (0), la cave (−1,5).
(function (racine) {
  const ETAGE = 1.5, CAVE = -1.5, X0 = -15, X1 = 15, Z0 = -9.6, Z1 = 8.4, EP = 0.2;
  const borne = (v, a, b) => Math.max(a, Math.min(b, v));
  // y : hauteur du sol · c : hauteur du plafond
  const P = (id, nom, x0, x1, z0, z1, y = 0, c = y + 2.8) => ({ id, nom, x0, x1, z0, z1, y, c, cx: (x0 + x1) / 2, cz: (z0 + z1) / 2 });
  const PIECES = [
    P('bleue', 'Chambre bleue', -15, -8.6, -9.6, -6.2, ETAGE), P('enfant', 'Chambre d\'enfant', -8.6, -2.6, -9.6, -6.2, ETAGE), P('palier', 'Palier de l\'horloge', -2.6, 2.6, -9.6, -6.2, ETAGE, 5.5), P('madame', 'Chambre de Madame', 2.6, 8.6, -9.6, -6.2, ETAGE), P('grise', 'Chambre grise', 8.6, 15, -9.6, -6.2, ETAGE),
    P('couloir', 'Long couloir', -15, 15, -6.2, -4.4, ETAGE), P('biblio', 'Bibliothèque', -15, -6.4, -4.4, 2.8, 0, 3.2), P('hall', 'Grande salle', -6.4, 6.4, -4.4, 2.8, 0, 5.2), P('salon', 'Salon', 6.4, 15, -4.4, 2.8, 0, 3.2),
    P('manger', 'Salle à manger', -15, -3.4, 2.8, 8.4, 0, 3.1), P('entree', 'Entrée', -3.4, 3.4, 2.8, 8.4, 0, 3.6), P('cave', 'Cave', 3.4, 15, 2.8, 8.4, CAVE, 2.35),
  ], PIECE = Object.fromEntries(PIECES.map((p) => [p.id, p]));
  // escaliers : hauteur qui varie d'un bord à l'autre
  const ESCALIERS = [{ id: 'grand', x0: -1.5, x1: 1.5, z0: -4.4, z1: -1.6, axe: 'z', y0: ETAGE, y1: 0, n: 8 }, { id: 'cave', x0: 3.4, x1: 6, z0: 5.7, z1: 7.1, axe: 'x', y0: 0, y1: CAVE, n: 8 }];
  // portes : ax 'x' = ouverture dans un mur qui court de gauche à droite ; 'z' = dans un mur qui court du fond vers le devant. arche : simple passage, sans battant
  const PORTES = [
    { id: 0, ax: 'x', x: -11.8, z: -6.2, l: 1.5, a: 'bleue', b: 'couloir' }, { id: 1, ax: 'x', x: -5.6, z: -6.2, l: 1.5, a: 'enfant', b: 'couloir' }, { id: 2, ax: 'x', x: 5.6, z: -6.2, l: 1.5, a: 'madame', b: 'couloir' }, { id: 3, ax: 'x', x: 11.8, z: -6.2, l: 1.5, a: 'grise', b: 'couloir' },
    { id: 4, ax: 'z', x: -8.6, z: -7.9, l: 1.4, a: 'bleue', b: 'enfant' }, { id: 5, ax: 'z', x: 8.6, z: -7.9, l: 1.4, a: 'madame', b: 'grise' }, { id: 6, ax: 'z', x: -6.4, z: -0.8, l: 1.6, a: 'biblio', b: 'hall' }, { id: 7, ax: 'z', x: 6.4, z: -0.8, l: 1.6, a: 'hall', b: 'salon' },
    { id: 8, ax: 'x', x: -10.5, z: 2.8, l: 1.5, a: 'biblio', b: 'manger' }, { id: 9, ax: 'x', x: 0, z: 2.8, l: 2.6, a: 'hall', b: 'entree', arche: true }, { id: 10, ax: 'z', x: -3.4, z: 5.6, l: 1.5, a: 'manger', b: 'entree' }, { id: 11, ax: 'z', x: 3.4, z: 6.4, l: 1.4, a: 'entree', b: 'cave' },
    { id: 12, ax: 'x', x: 0, z: -6.2, l: 5, a: 'palier', b: 'couloir', arche: true }, { id: 13, ax: 'x', x: 0, z: -4.4, l: 3, a: 'couloir', b: 'hall', arche: true },
  ];
  // murs : [x0, z0, x1, z1], percés aux portes
  const LIGNES = [[-15, -6.2, 15, -6.2], [-15, -4.4, 15, -4.4], [-15, 2.8, 15, 2.8], [-8.6, -9.6, -8.6, -6.2], [-2.6, -9.6, -2.6, -6.2], [2.6, -9.6, 2.6, -6.2], [8.6, -9.6, 8.6, -6.2], [-6.4, -4.4, -6.4, 2.8], [6.4, -4.4, 6.4, 2.8], [-3.4, 2.8, -3.4, 8.4], [3.4, 2.8, 3.4, 8.4], [-15, -9.6, 15, -9.6], [-15, 8.4, 15, 8.4], [-15, -9.6, -15, 8.4], [15, -9.6, 15, 8.4]];
  const MURS = [];
  for (const [xa, za, xb, zb] of LIGNES) {
    const h = za === zb, fixe = h ? za : xa, trous = PORTES.filter((p) => (p.ax === 'x') === h && Math.abs((h ? p.z : p.x) - fixe) < 0.01 && (h ? p.x > xa && p.x < xb : p.z > za && p.z < zb)).map((p) => [(h ? p.x : p.z) - p.l / 2, (h ? p.x : p.z) + p.l / 2]).sort((a, b) => a[0] - b[0]);
    let d = h ? xa : za; for (const [a, b] of [...trous, [h ? xb : zb, 0]]) { if (a - d > 0.02) MURS.push(h ? { x0: d, x1: a, z0: fixe - EP / 2, z1: fixe + EP / 2, h: 9, mur: true, ax: 'x' } : { x0: fixe - EP / 2, x1: fixe + EP / 2, z0: d, z1: a, h: 9, mur: true, ax: 'z' }); d = b; }
  }
  // rampes des escaliers : on ne tombe pas sur les côtés
  const RAMPES = [{ x0: -1.65, x1: -1.5, z0: -4.4, z1: -1.7, h: 1.6 }, { x0: 1.5, x1: 1.65, z0: -4.4, z1: -1.7, h: 1.6 }, { x0: 3.4, x1: 5.9, z0: 5.55, z1: 5.7, h: 1.6 }, { x0: 3.4, x1: 5.9, z0: 7.1, z1: 7.25, h: 1.6 }];
  // meubles : t (modèle), x, z (centre), l (largeur en x), p (profondeur en z), h (hauteur), o (face : 0 devant, 1 droite, 2 fond, 3 gauche)
  const m = (t, x, z, l, p, h, o = 0) => ({ t, x, z, l, p, h, o });
  const MEUBLES = [
    m('lit', -12.6, -8.5, 1.6, 2.1, 0.75), m('chevet', -11.35, -9.25, 0.5, 0.45, 0.6), m('armoire', -9.7, -9.2, 1.4, 0.6, 2.1), m('malle', -14.7, -6.85, 0.45, 0.8, 0.5, 1),
    m('litenfant', -7, -8.75, 1, 1.6, 0.65), m('cheval', -4.3, -7.3, 0.95, 0.4, 0.8), m('tablenain', -3.35, -9.1, 0.8, 0.7, 0.5), m('maison', -5.3, -9.25, 0.9, 0.5, 1),
    m('horloge', 0, -9.25, 1.5, 0.55, 3), m('console', 1.85, -9.35, 0.9, 0.38, 0.85), m('console', -1.85, -9.35, 0.9, 0.38, 0.85),
    m('lit', 4.9, -8.5, 1.8, 2.1, 0.75), m('coiffeuse', 7.1, -9.25, 1.1, 0.5, 0.8), m('armoire', 3.3, -9.2, 1.0, 0.6, 2.1),
    m('lit', 12.2, -8.5, 1.5, 2.1, 0.7), m('chevet', 13.35, -9.25, 0.45, 0.45, 0.6), m('armoire', 9.75, -9.2, 1.3, 0.6, 2.1), m('bascule', 14.3, -7.0, 0.7, 0.7, 1),
    m('console', -9, -4.72, 1, 0.34, 0.85, 2), m('console', 9, -4.72, 1, 0.34, 0.85, 2),
    m('rayonnage', -10.3, -4.05, 6.2, 0.45, 2.3), m('rayonnage', -12.9, -1.5, 2.6, 0.5, 1.6), m('rayonnage', -12.9, 0.7, 2.6, 0.5, 1.6), m('bureau', -8.9, -1.1, 1.8, 0.9, 0.78), m('globe', -7.3, 2.1, 0.6, 0.6, 1.1),
    m('armure', -2.4, -3.95, 0.55, 0.5, 1.95), m('armure', 2.4, -3.95, 0.55, 0.5, 1.95), m('piano', -4.7, -2.9, 1.5, 1.5, 1), m('banc', 4.6, -3.95, 1.7, 0.45, 0.5), m('colonne', -3.6, 1.6, 0.45, 0.45, 3), m('colonne', 3.6, 1.6, 0.45, 0.45, 3), m('gueridon', 0, 0.6, 0.8, 0.8, 0.75),
    m('cheminee', 10.7, -4.0, 2.4, 0.6, 2.4), m('comtoise', 7.3, -4.05, 0.6, 0.42, 2.2), m('canape', 10.7, -0.9, 2.2, 0.8, 0.85, 2), m('fauteuil', 8.6, -2.3, 0.8, 0.8, 0.95, 1), m('fauteuil', 12.8, -2.3, 0.8, 0.8, 0.95, 3), m('tablebasse', 10.7, -2.35, 1.1, 0.6, 0.42), m('billard', 10.4, 1.35, 2.3, 1.2, 0.85), m('commode', 14.6, 1.6, 0.55, 1.2, 0.9, 3),
    m('tablee', -9.4, 5.9, 4.9, 1.15, 0.8), m('buffet', -14.6, 5.6, 0.55, 2, 1.1, 1), m('vaisselier', -6.1, 3.15, 1.8, 0.45, 1.9),
    m('portemanteau', -2.95, 3.3, 0.45, 0.45, 1.8), m('coffre', 2.6, 3.25, 1.1, 0.55, 0.6), m('banc', -2.95, 7.6, 0.45, 1.3, 0.5, 1),
    m('tonneaux', 8.4, 3.3, 3.6, 0.8, 1.05), m('casier', 12.4, 3.15, 2.4, 0.45, 1.7), m('caisses', 14.3, 4.9, 1, 1.2, 1.1), m('autel', 10, 5.9, 1.9, 0.9, 0.8), m('puits', 7.6, 7.65, 1, 1, 0.75),
  ];
  // endroits où une bougie peut être cachée ; y : hauteur au-dessus du sol de la pièce. Cinq pièces différentes sont tirées à chaque nuit.
  const CACHETTES = [
    { p: 'bleue', x: -11.35, z: -9.2, y: 0.6 }, { p: 'enfant', x: -3.35, z: -9, y: 0.5 }, { p: 'palier', x: 1.85, z: -9.3, y: 0.85 }, { p: 'madame', x: 7.4, z: -9.2, y: 0.8 }, { p: 'grise', x: 13.35, z: -9.2, y: 0.6 }, { p: 'couloir', x: -9, z: -4.72, y: 0.85 }, { p: 'couloir', x: 9, z: -4.72, y: 0.85 },
    { p: 'biblio', x: -8.4, z: -1, y: 0.78 }, { p: 'hall', x: 0, z: 0.6, y: 0.75 }, { p: 'hall', x: -4.6, z: -2.5, y: 1 }, { p: 'salon', x: 14.55, z: 1.6, y: 0.9 }, { p: 'salon', x: 10.7, z: -2.35, y: 0.42 }, { p: 'manger', x: -7, z: 5.9, y: 0.8 }, { p: 'manger', x: -14.55, z: 5.6, y: 1.1 }, { p: 'entree', x: 2.6, z: 3.25, y: 0.6 }, { p: 'cave', x: 10, z: 5.9, y: 0.8 }, { p: 'cave', x: 8.4, z: 3.35, y: 1.05 },
  ];
  // tiroirs à fouiller : position de la façade, hauteur au-dessus du sol, côté où ils s'ouvrent (comme o des meubles)
  const TIROIRS = [
    { x: -11.35, z: -9.02, y: 0.4, o: 0, l: 0.4 }, { x: 13.35, z: -9.02, y: 0.4, o: 0, l: 0.36 }, { x: 7.1, z: -9.0, y: 0.68, o: 0, l: 0.5 }, { x: -9, z: -4.89, y: 0.72, o: 2, l: 0.5 }, { x: 9, z: -4.89, y: 0.72, o: 2, l: 0.5 }, { x: 14.32, z: 1.6, y: 0.62, o: 3, l: 0.9 },
    { x: -9.55, z: -0.65, y: 0.58, o: 0, l: 0.34 }, { x: -8.25, z: -0.65, y: 0.58, o: 0, l: 0.34 }, { x: -14.32, z: 5.1, y: 0.86, o: 1, l: 0.7 }, { x: -6.1, z: 3.38, y: 0.74, o: 0, l: 0.9 },
  ];
  // objets que l'on pousse en marchant dedans : t (modèle), position, a (angle), r (rayon)
  const OBJETS = [
    ...[0, 1, 2, 3, 4].flatMap((i) => [1, -1].map((d) => ({ t: 'chaise', x: -11.35 + i * 0.975 + ((i * 7 + d) % 3) * 0.02, z: 5.9 + d * 0.9, a: d > 0 ? Math.PI : 0, r: 0.24, c: 0 }))), { t: 'chaise', x: -12.2, z: 5.9, a: Math.PI / 2, r: 0.24, c: 0 },
    { t: 'chaise', x: -8.9, z: -2.05, a: 0.2, r: 0.24, c: 1 }, { t: 'chaise', x: -3.4, z: -8.1, a: -2.6, r: 0.24, c: 2 }, { t: 'chaise', x: 7.1, z: -8.45, a: 3.34, r: 0.24, c: 3 }, { t: 'chaise', x: -4.75, z: -1.55, a: Math.PI, r: 0.24, c: 0 },
    { t: 'tabouret', x: 11.9, z: -0.1, a: 0, r: 0.2 }, { t: 'tabouret', x: 5.2, z: 2.1, a: 0, r: 0.2 }, { t: 'ballon', x: -6.4, z: -7.2, a: 0, r: 0.16 }, { t: 'caisse', x: 12.6, z: 7.4, a: 0.3, r: 0.3 }, { t: 'caisse', x: 6.9, z: 4.9, a: -0.4, r: 0.3 }, { t: 'seau', x: 8.9, z: 7.4, a: 0, r: 0.17 }, { t: 'valise', x: 1.5, z: 7.9, a: 0.5, r: 0.26 }, { t: 'valise', x: 9.4, z: -7.1, a: -0.3, r: 0.26 },
  ].map((o, id) => ({ id, ...o }));
  // portes fermées au début de la nuit : on les ouvre d'un bouton, ou en marchant dedans
  const CLOSES = [0, 2, 4, 6, 8, 10, 11];
  // fenêtres : centre, hauteur au-dessus du sol, côté vers lequel elles éclairent (0 : vers le devant, 1 : vers la droite, 2 : vers le fond, 3 : vers la gauche), largeur, hauteur
  const f = (p, x, z, o, l = 1.1, h = 1.6, y = 1.55) => ({ p, x, z, o, l, h, y }), FENETRES = [
    f('bleue', -14.1, -9.48, 0), f('enfant', -6.35, -9.48, 0), f('madame', 6.05, -9.48, 0), f('grise', 11.1, -9.48, 0), f('grise', 14.88, -8.2, 3), f('bleue', -14.88, -7.9, 1),
    f('biblio', -14.88, -0.4, 1, 1.2, 1.9, 1.7), f('biblio', -14.88, 1.8, 1, 1.2, 1.9, 1.7), f('salon', 14.88, -2.5, 3, 1.3, 1.9, 1.7), f('salon', 14.88, 0.1, 3, 1.3, 1.9, 1.7), f('manger', -12.4, 8.28, 2, 1.3, 1.9, 1.65), f('manger', -9.4, 8.28, 2, 1.3, 1.9, 1.65), f('manger', -6.4, 8.28, 2, 1.3, 1.9, 1.65), f('entree', -2.5, 8.28, 2, 0.7, 1.8, 1.65), f('entree', 2.5, 8.28, 2, 0.7, 1.8, 1.65),
    f('cave', 11.5, 8.28, 2, 0.9, 0.5, 3.2),
  ];
  // passages secrets : on entre d'un côté, on ressort de l'autre
  const PASSAGES = [{ a: { x: -14.35, z: -8.95, p: 'bleue' }, b: { x: -14.35, z: -3.8, p: 'biblio' } }, { a: { x: 14.35, z: -3.8, p: 'salon' }, b: { x: 14.35, z: 7.6, p: 'cave' } }, { a: { x: 14.4, z: -8.9, p: 'grise' }, b: { x: -14.35, z: 7.7, p: 'manger' } }];
  const DEPARTS = [[-1.2, 5.2], [0, 4.6], [1.2, 5.2], [-1.6, 6.4], [1.6, 6.4], [0, 6.0], [-0.7, 7.4], [0.7, 7.4]];

  const boite = (b) => ({ x0: b.x - b.l / 2, x1: b.x + b.l / 2, z0: b.z - b.p / 2, z1: b.z + b.p / 2, h: b.h, t: b.t }), OBSTACLES = [...RAMPES, ...MEUBLES.map(boite)], SOLIDES = [...MURS, ...OBSTACLES];
  const CLOTURES = PORTES.map((p) => (p.arche ? null : p.ax === 'x' ? { x0: p.x - p.l / 2, x1: p.x + p.l / 2, z0: p.z - EP / 2, z1: p.z + EP / 2, h: 9, porte: p.id } : { x0: p.x - EP / 2, x1: p.x + EP / 2, z0: p.z - p.l / 2, z1: p.z + p.l / 2, h: 9, porte: p.id }));
  function sol(x, z) {
    for (const e of ESCALIERS) if (x >= e.x0 && x <= e.x1 && z >= e.z0 && z <= e.z1) { const k = e.axe === 'z' ? (z - e.z0) / (e.z1 - e.z0) : (x - e.x0) / (e.x1 - e.x0); return e.y0 + (e.y1 - e.y0) * k; }
    return z < -4.4 ? ETAGE : z > 2.8 && x > 3.4 ? CAVE : 0;
  }
  const piece = (x, z) => PIECES.find((p) => x >= p.x0 && x <= p.x1 && z >= p.z0 && z <= p.z1) || PIECE.hall;

  // ─── Cases du manoir : pour trouver vite les murs autour d'un point ───
  const PAS = 1.5, NX = Math.ceil((X1 - X0) / PAS) + 1, NZ = Math.ceil((Z1 - Z0) / PAS) + 1, CASES = Array.from({ length: NX * NZ }, () => []);
  SOLIDES.forEach((s) => { for (let i = Math.max(0, Math.floor((s.x0 - 0.5 - X0) / PAS)); i <= Math.min(NX - 1, Math.floor((s.x1 + 0.5 - X0) / PAS)); i++) for (let j = Math.max(0, Math.floor((s.z0 - 0.5 - Z0) / PAS)); j <= Math.min(NZ - 1, Math.floor((s.z1 + 0.5 - Z0) / PAS)); j++) CASES[j * NX + i].push(s); });
  const autour = (x, z) => CASES[borne(Math.floor((z - Z0) / PAS), 0, NZ - 1) * NX + borne(Math.floor((x - X0) / PAS), 0, NX - 1)];
  // repousse un disque hors des murs et des meubles ; fermees : portes claquées
  function pousser(o, r, fermees = []) {
    for (let k = 0; k < 2; k++) for (const s of fermees.length ? [...autour(o.x, o.z), ...fermees] : autour(o.x, o.z)) {
      const px = borne(o.x, s.x0, s.x1), pz = borne(o.z, s.z0, s.z1), dx = o.x - px, dz = o.z - pz, d2 = dx * dx + dz * dz; if (d2 >= r * r) continue;
      if (d2 > 1e-9) { const d = Math.sqrt(d2); o.x = px + (dx / d) * r; o.z = pz + (dz / d) * r; continue; }
      const g = o.x - s.x0, dr = s.x1 - o.x, h = o.z - s.z0, b = s.z1 - o.z, mi = Math.min(g, dr, h, b); if (mi === g) o.x = s.x0 - r; else if (mi === dr) o.x = s.x1 + r; else if (mi === h) o.z = s.z0 - r; else o.z = s.z1 + r;
    }
    o.x = borne(o.x, X0 + 0.1 + r, X1 - 0.1 - r); o.z = borne(o.z, Z0 + 0.1 + r, Z1 - 0.1 - r);
  }
  // un marcheur bute dans un objet : l'objet glisse ; coincé contre un mur, il résiste. Renvoie les objets déplacés.
  function bousculer(o, r, objets, fermees, mou) {
    let l = null; for (const q of objets) {
      const dx = q.x - o.x, dz = q.z - o.z, m = r + q.r; if (Math.abs(dx) > m || Math.abs(dz) > m) continue; const d = Math.hypot(dx, dz); if (d >= m || d < 1e-4) continue; const k = (m - d) / d, ax = q.x, az = q.z; q.x += dx * k; q.z += dz * k; pousser(q, q.r, fermees);
      for (const v of objets) if (v !== q) { const ex = q.x - v.x, ez = q.z - v.z, e = Math.hypot(ex, ez), n = q.r + v.r; if (e < n && e > 1e-4) { q.x += (ex / e) * (n - e); q.z += (ez / e) * (n - e); } }
      const f = Math.hypot(q.x - o.x, q.z - o.z); if (!mou && f < m - 0.01 && f > 1e-4) { o.x -= ((q.x - o.x) / f) * (m - f); o.z -= ((q.z - o.z) / f) * (m - f); } if (Math.hypot(q.x - ax, q.z - az) > 0.002) { q.a += (q.x - ax) * 0.9 - (q.z - az) * 0.6; (l ||= []).push(q); }
    } return l;
  }
  const libre = (x, z, r) => autour(x, z).every((s) => { const dx = x - borne(x, s.x0, s.x1), dz = z - borne(z, s.z0, s.z1); return dx * dx + dz * dz >= r * r; }) && x > X0 + r && x < X1 - r && z > Z0 + r && z < Z1 - r;
  // distance d'un point au premier mur dans une direction (Infinity si rien)
  function touche(s, x, z, ix, iz) { let a = (s.x0 - x) * ix, b = (s.x1 - x) * ix; if (a > b) [a, b] = [b, a]; let c = (s.z0 - z) * iz, d = (s.z1 - z) * iz; if (c > d) [c, d] = [d, c]; const t0 = Math.max(a, c), t1 = Math.min(b, d); return t1 < Math.max(t0, 0) ? Infinity : Math.max(0, t0); }
  function mur(x, z, dx, dz, max, fermees = []) { const ix = 1 / (dx || 1e-9), iz = 1 / (dz || 1e-9); let d = max; for (const s of MURS) { const t = touche(s, x, z, ix, iz); if (t < d) d = t; } for (const s of fermees) { const t = touche(s, x, z, ix, iz); if (t < d) d = t; } return d; }
  const voit = (x, z, x2, z2, fermees) => { const d = Math.hypot(x2 - x, z2 - z); return d < 0.01 || mur(x, z, (x2 - x) / d, (z2 - z) / d, d, fermees) >= d - 0.02; };

  // ─── Pièces visibles ─── on part de la pièce où se trouve l'œil et on regarde par les portes ouvertes, l'une après l'autre. la : direction · demi : demi-ouverture du regard
  const PAR_PIECE = Object.fromEntries(PIECES.map((p) => [p.id, PORTES.filter((d) => d.a === p.id || d.b === p.id)]));
  function visibles(x, z, la, demi, fermees = []) {
    const clos = new Set(fermees.map((c) => c.porte)), vus = new Set(), tour = (a) => Math.atan2(Math.sin(a), Math.cos(a)), aller = (id, a, b, route) => {
      vus.add(id); if (route.length > 6) return; for (const d of PAR_PIECE[id]) {
        if (clos.has(d.id) || route.includes(d.id)) continue; const X = d.ax === 'x', h = d.l / 2 + 0.08, pres = Math.hypot(Math.max(0, Math.abs(d.x - x) - (X ? h : 0)), Math.max(0, Math.abs(d.z - z) - (X ? 0 : h))); let p = a, q = b;
        if (pres > 0.45) { let u = tour(Math.atan2(d.z - (X ? 0 : h) - z, d.x - (X ? h : 0) - x) - la), v = tour(Math.atan2(d.z + (X ? 0 : h) - z, d.x + (X ? h : 0) - x) - la); if (u > v) [u, v] = [v, u]; if (v - u > Math.PI) { if (a > u && b < v) continue; } else { p = Math.max(a, u); q = Math.min(b, v); if (p >= q) continue; } }
        aller(d.a === id ? d.b : d.a, p, q, [...route, d.id]);
      }
    }; aller(piece(x, z).id, -demi, demi, []); return vus;
  }

  // ─── Chemins des robots : grille et plus court trajet ───
  const G = 0.4, GX = Math.floor((X1 - X0) / G) + 1, GZ = Math.floor((Z1 - Z0) / G) + 1, OUVERT = new Uint8Array(GX * GZ); for (let j = 0; j < GZ; j++) for (let i = 0; i < GX; i++) OUVERT[j * GX + i] = libre(X0 + i * G, Z0 + j * G, 0.31) ? 1 : 0;
  function caseLibre(x, z) { const i0 = Math.round((x - X0) / G), j0 = Math.round((z - Z0) / G); let m0 = -1, md = 1e9; for (let r = 0; r < 7 && m0 < 0; r++) for (let j = j0 - r; j <= j0 + r; j++) for (let i = i0 - r; i <= i0 + r; i++) { if (i < 0 || j < 0 || i >= GX || j >= GZ || !OUVERT[j * GX + i]) continue; const d = Math.hypot(X0 + i * G - x, Z0 + j * G - z) + (voit(x, z, X0 + i * G, Z0 + j * G) ? 0 : 5); if (d < md) { md = d; m0 = j * GX + i; } } return m0; }
  const VOIS = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.42], [1, -1, 1.42], [-1, 1, 1.42], [-1, -1, 1.42]];
  function chemin(x, z, x2, z2) {
    const a = caseLibre(x, z), b = caseLibre(x2, z2); if (a < 0 || b < 0) return []; const bx = b % GX, bz = (b / GX) | 0, g = new Float32Array(GX * GZ).fill(1e9), de = new Int32Array(GX * GZ).fill(-1), tas = [[0, a]]; g[a] = 0;
    const monter = (v) => { tas.push(v); let i = tas.length - 1; while (i) { const p = (i - 1) >> 1; if (tas[p][0] <= tas[i][0]) break; [tas[p], tas[i]] = [tas[i], tas[p]]; i = p; } }, tirer = () => { const r = tas[0], q = tas.pop(); if (tas.length) { tas[0] = q; let i = 0; for (;;) { let c = i * 2 + 1; if (c >= tas.length) break; if (c + 1 < tas.length && tas[c + 1][0] < tas[c][0]) c++; if (tas[i][0] <= tas[c][0]) break; [tas[i], tas[c]] = [tas[c], tas[i]]; i = c; } } return r; };
    while (tas.length) { const [, n] = tirer(); if (n === b) break; const i = n % GX, j = (n / GX) | 0; for (const [u, v, c] of VOIS) { const I = i + u, J = j + v; if (I < 0 || J < 0 || I >= GX || J >= GZ) continue; const k = J * GX + I; if (!OUVERT[k] || (u && v && !(OUVERT[j * GX + I] && OUVERT[J * GX + i]))) continue; const q = g[n] + c; if (q < g[k] - 1e-6) { g[k] = q; de[k] = n; monter([q + Math.hypot(I - bx, J - bz), k]); } } }
    if (b !== a && de[b] < 0) return []; const l = []; for (let n = b; n >= 0 && n !== a; n = de[n]) l.push({ x: X0 + (n % GX) * G, z: Z0 + ((n / GX) | 0) * G }); return l.reverse();
  }
  const API = { ETAGE, CAVE, X0, X1, Z0, Z1, EP, PIECES, PIECE, ESCALIERS, PORTES, MURS, RAMPES, MEUBLES, CACHETTES, TIROIRS, OBJETS, CLOSES, FENETRES, PASSAGES, DEPARTS, OBSTACLES, SOLIDES, CLOTURES, sol, piece, autour, pousser, bousculer, visibles, libre, touche, mur, voit, chemin, borne };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; racine.MANOIR_PLAN = API;
})(typeof globalThis !== 'undefined' ? globalThis : this);
