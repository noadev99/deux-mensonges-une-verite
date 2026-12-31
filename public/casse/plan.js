// 🏛️ Le plan du musée : salles, murs, portes, mobilier, lasers, caméras, commandes et sorties. Le même fichier pour le serveur (déplacements, vue, bruit) et pour les écrans (décor 3D, plan).
// Mesures en mètres. x : gauche → droite · z : fond → devant · y : hauteur. Tout est de plain-pied.
(function (racine) {
  const X0 = -15, X1 = 15, Z0 = -9.6, Z1 = 8.8, EP = 0.24, PI = Math.PI, borne = (v, a, b) => Math.max(a, Math.min(b, v));
  // sol : bruit des pas (marbre 1, parquet 0.85, béton 0.9)
  const P = (id, nom, x0, x1, z0, z1, sol = 1) => ({ id, nom, x0, x1, z0, z1, sol, cx: (x0 + x1) / 2, cz: (z0 + z1) / 2 });
  const PIECES = [
    P('securite', 'Salle de sécurité', -15, -10, -9.6, -4.4, 0.9), P('bijoux', 'Salle des bijoux', -10, -3.6, -9.6, -4.4), P('diamant', 'Salle du diamant', -3.6, 3.6, -9.6, -4.4), P('oeuvres', 'Galerie des œuvres d\'art', 3.6, 10.4, -9.6, -4.4, 0.85), P('reserve', 'Réserve', 10.4, 15, -9.6, -4.4, 0.9),
    P('nord', 'Couloir nord', -15, 15, -4.4, -2.4, 0.9), P('tableaux', 'Galerie des tableaux', -15, -5.6, -2.4, 4.4, 0.85), P('hall', 'Hall principal', -5.6, 5.6, -2.4, 4.4), P('sculptures', 'Salle des sculptures', 5.6, 15, -2.4, 4.4),
    P('sud', 'Couloir sud', -15, 15, 4.4, 6.4, 0.9), P('quai', 'Quai de livraison', -15, -11, 6.4, 8.8, 0.9), P('entree', 'Entrée', -3.4, 3.4, 6.4, 8.8), P('secours', 'Sortie de secours', 11, 15, 6.4, 8.8, 0.9),
  ], PIECE = Object.fromEntries(PIECES.map((p) => [p.id, p]));
  // portes : ax 'x' = ouverture dans un mur qui court de gauche à droite ; 'z' = du fond vers le devant. arche : simple passage, rien ne la ferme
  const D = (id, ax, x, z, l, a, b, arche) => ({ id, ax, x, z, l, a, b, arche: !!arche });
  const PORTES = [
    D(0, 'x', -12.5, -4.4, 1.6, 'securite', 'nord'), D(1, 'x', -6.8, -4.4, 1.7, 'bijoux', 'nord'), D(2, 'x', 0, -4.4, 2.4, 'diamant', 'nord'), D(3, 'x', 7, -4.4, 1.7, 'oeuvres', 'nord'), D(4, 'x', 12.7, -4.4, 1.6, 'reserve', 'nord'),
    D(5, 'z', -10, -7.2, 1.5, 'securite', 'bijoux'), D(6, 'z', 10.4, -7.2, 1.5, 'oeuvres', 'reserve'), D(7, 'z', -3.6, -8.4, 1.5, 'bijoux', 'diamant'),
    D(8, 'x', -10.5, -2.4, 1.7, 'nord', 'tableaux'), D(9, 'x', 0, -2.4, 3, 'nord', 'hall', true), D(10, 'x', 10.5, -2.4, 1.7, 'nord', 'sculptures'), D(11, 'z', -5.6, 1, 1.8, 'tableaux', 'hall'), D(12, 'z', 5.6, 1, 1.8, 'hall', 'sculptures'),
    D(13, 'x', -12, 4.4, 1.7, 'tableaux', 'sud'), D(14, 'x', 0, 4.4, 3, 'hall', 'sud', true), D(15, 'x', 12, 4.4, 1.7, 'sculptures', 'sud'), D(16, 'x', -13, 6.4, 1.8, 'sud', 'quai'), D(17, 'x', 0, 6.4, 2.6, 'sud', 'entree', true), D(18, 'x', 13, 6.4, 1.8, 'sud', 'secours'),
  ];
  const LIGNES = [[-15, -9.6, 15, -9.6], [-15, -4.4, 15, -4.4], [-15, -2.4, 15, -2.4], [-15, 4.4, 15, 4.4], [-15, 6.4, 15, 6.4], [-15, 8.8, -11, 8.8], [-3.4, 8.8, 3.4, 8.8], [11, 8.8, 15, 8.8],
    [-15, -9.6, -15, 8.8], [15, -9.6, 15, 8.8], [-10, -9.6, -10, -4.4], [-3.6, -9.6, -3.6, -4.4], [3.6, -9.6, 3.6, -4.4], [10.4, -9.6, 10.4, -4.4], [-5.6, -2.4, -5.6, 4.4], [5.6, -2.4, 5.6, 4.4], [-11, 6.4, -11, 8.8], [-3.4, 6.4, -3.4, 8.8], [3.4, 6.4, 3.4, 8.8], [11, 6.4, 11, 8.8]];
  const MURS = [];
  for (const [xa, za, xb, zb] of LIGNES) {
    const h = za === zb, fixe = h ? za : xa, trous = PORTES.filter((p) => (p.ax === 'x') === h && Math.abs((h ? p.z : p.x) - fixe) < 0.01 && (h ? p.x > xa && p.x < xb : p.z > za && p.z < zb)).map((p) => [(h ? p.x : p.z) - p.l / 2, (h ? p.x : p.z) + p.l / 2]).sort((a, b) => a[0] - b[0]);
    let d = h ? xa : za; for (const [a, b] of [...trous, [h ? xb : zb, 0]]) { if (a - d > 0.02) MURS.push(h ? { x0: d, x1: a, z0: fixe - EP / 2, z1: fixe + EP / 2, h: 9, mur: true, ax: 'x' } : { x0: fixe - EP / 2, x1: fixe + EP / 2, z0: d, z1: a, h: 9, mur: true, ax: 'z' }); d = b; }
  }
  // mobilier : t (modèle), x, z (centre), l (largeur), p (profondeur), h (hauteur), o (face : 0 devant, 1 droite, 2 fond, 3 gauche), v (variante)
  const m = (t, x, z, l, p, h, o = 0, v = 0) => ({ t, x, z, l, p, h, o, v });
  const MEUBLES = [
    m('statue', 0, 0.9, 1.7, 1.7, 3.4), m('colonne', -3.7, -1.3, 0.56, 0.56, 3), m('colonne', 3.7, -1.3, 0.56, 0.56, 3), m('colonne', -3.7, 3.3, 0.56, 0.56, 3), m('colonne', 3.7, 3.3, 0.56, 0.56, 3), m('guichet', -4.95, 3.75, 0.75, 1, 1.05, 1), m('plante', 5, 3.85, 0.6, 0.6, 1.3), m('plante', 5, -1.85, 0.6, 0.6, 1.3), m('plante', -5, -1.85, 0.6, 0.6, 1.3),
    m('cimaise', -12.6, 1.6, 0.26, 2.8, 1.75, 1), m('cimaise', -8.3, -0.6, 2.4, 0.26, 1.75), m('banquette', -10.4, 0.9, 1.7, 0.6, 0.46), m('banquette', -8.2, 3.2, 1.7, 0.6, 0.46), m('vitrine', -14.45, -1.5, 0.7, 1.1, 1.15, 1, 3),
    m('socle', 7.6, -1.35, 0.8, 0.8, 2.2, 0, 0), m('socle', 8.4, 3.1, 0.8, 0.8, 2.3, 0, 1), m('socle', 10.4, 1, 1, 1, 2.6, 0, 2), m('socle', 13.6, -1.35, 0.8, 0.8, 2.1, 0, 3), m('socle', 14, 3.5, 0.8, 0.8, 2.2, 0, 4), m('banquette', 13.2, 1.2, 0.6, 1.6, 0.46, 1),
    m('pupitre', -12.5, -8.95, 2.8, 0.75, 1.2), m('casier', -14.6, -5.5, 0.55, 1.6, 1.9, 1), m('fauteuil', -12.5, -7.9, 0.6, 0.6, 1, 2),
    m('vitrine', -8.7, -8.5, 1.1, 0.7, 1.15, 0, 0), m('vitrine', -6.8, -8.9, 1.1, 0.7, 1.15, 0, 1), m('vitrine', -5.1, -6.7, 0.7, 1.1, 1.15, 1, 2), m('vitrine', -8.7, -6.2, 1.1, 0.7, 1.15, 0, 2), m('buste', -4.15, -5, 0.55, 0.55, 1.7),
    m('ecrin', 0, -7.4, 1.1, 1.1, 1.5), m('colonne', -3, -9, 0.5, 0.5, 3), m('colonne', 3, -9, 0.5, 0.5, 3), m('colonne', -3, -5.1, 0.5, 0.5, 3), m('colonne', 3, -5.1, 0.5, 0.5, 3),
    m('sarcophage', 5.1, -7.9, 1, 2.2, 1.15), m('vase', 7.2, -8.9, 0.7, 0.7, 1.7, 0, 0), m('vase', 9.5, -8.8, 0.7, 0.7, 1.8, 0, 1), m('vitrine', 8.2, -6.4, 1.3, 0.7, 1.15, 0, 3), m('buste', 4.2, -5, 0.55, 0.55, 1.7),
    m('caisses', 11.35, -9, 1.3, 0.9, 1.4), m('caisses', 14.3, -8.8, 1, 1.1, 1.2, 0, 1), m('rayonnage', 14.62, -5.6, 0.5, 1.9, 2, 3), m('caisses', 11, -5, 0.8, 0.8, 0.8, 0, 2),
    m('chariot', -8.6, -3.95, 1, 0.5, 0.9), m('chariot', 4.2, -3.95, 1, 0.5, 0.9, 0, 1), m('plante', -2.9, -2.8, 0.5, 0.5, 1.2), m('plante', 2.9, -2.8, 0.5, 0.5, 1.2),
    m('banquette', -6.4, 5.95, 1.7, 0.5, 0.46, 2), m('banquette', 6.4, 5.95, 1.7, 0.5, 0.46, 2), m('buste', -3.6, 4.85, 0.5, 0.5, 1.7), m('buste', 3.6, 4.85, 0.5, 0.5, 1.7),
    m('guichet', -2.85, 7.5, 0.7, 1.2, 1.05, 1), m('plante', 2.95, 6.95, 0.55, 0.55, 1.3), m('caisses', -11.6, 8.1, 0.9, 0.9, 1.1, 0, 1), m('casier', 11.4, 8, 0.5, 1.2, 1.9, 1),
  ];
  // tapis : les pas y font deux fois moins de bruit
  const TAPIS = [{ x0: -1.1, x1: 1.1, z0: -4.3, z1: -0.9 }, { x0: -1.1, x1: 1.1, z0: 2.7, z1: 8.2 }, { x0: -14, x1: -6.4, z0: 2, z1: 4 }, { x0: 7, x1: 12, z0: -8, z1: -7 }, { x0: -9.4, x1: -4.2, z0: -7.85, z1: -7 }, { x0: 6.4, x1: 14.4, z0: -0.6, z1: 0.2 }, { x0: -2.4, x1: 2.4, z0: -9, z1: -5.2 }];
  // commandes de la vitrine : une à gauche, une à droite, tirées à chaque manche (dir : le mur où elle est posée)
  const COMMANDES = [[{ p: 'securite', x: -14.72, z: -7.4, cap: 0 }, { p: 'tableaux', x: -14.72, z: 2.9, cap: 0 }], [{ p: 'reserve', x: 14.72, z: -7.3, cap: PI }, { p: 'sculptures', x: 14.72, z: 1.9, cap: PI }]];
  const DIAMANT = { x: 0, z: -7.4, y: 1.62 };
  const SORTIES = [{ id: 'quai', p: 'quai', nom: 'le quai de livraison', x: -13, z: 8.1 }, { id: 'entree', p: 'entree', nom: 'l\'entrée', x: 0, z: 8.1 }, { id: 'secours', p: 'secours', nom: 'la sortie de secours', x: 13, z: 8.1 }];
  const DEPARTS = [[0, 7.7], [-1.1, 7.5], [1.1, 7.5], [-0.6, 6.9], [0.6, 6.9], [1.8, 7.9], [-1.8, 7]];
  // caméras : cap (regard au repos), incl (vers le bas), amp (jusqu'où elle pivote)
  const K = (id, nom, p, x, z, cap, incl = 0.52, amp = 0.75) => ({ id, nom, p, x, z, y: 2.95, cap, incl, amp });
  const CAMERAS = [K('hall', 'Hall principal', 'hall', -2.7, 4.15, -1.0, 0.5, 0.95), K('tableaux', 'Galerie des tableaux', 'tableaux', -6, 4, PI + 0.6), K('sculptures', 'Salle des sculptures', 'sculptures', 6, 4, -0.6), K('nord', 'Couloir nord', 'nord', -14.6, -3.4, 0, 0.3, 0.3), K('sud', 'Couloir sud', 'sud', 14.6, 5.4, PI, 0.3, 0.3), K('diamant', 'Salle du diamant', 'diamant', 2.1, -4.65, -2.18, 0.6), K('entree', 'Entrée', 'entree', 3, 6.8, 2.55, 0.62, 0.5)];
  const CHAMP = 0.6, PORTEE = 26;     // demi-ouverture (radians) sans zoom

  // ═══ Lasers ═══ a → b · mv : va-et-vient [dx, dy, dz, période, phase] · rot : tourne autour de [x, z, période] · cli : allumé, éteint, phase (s) · n : présent à partir de la difficulté 0, 1 ou 2
  const L = (p, n, a, b, o = {}) => ({ p, n, a, b, ...o }), debout = (p, n, x, z, o) => L(p, n, [x, 0.05, z], [x, 2.5, z], o);
  const ronde = (r, k, T, n) => Array.from({ length: k }, (_, i) => { const a = (i / k) * 2 * PI; return debout('diamant', n, Math.cos(a) * r, -7.4 + Math.sin(a) * r, { rot: [0, -7.4, T] }); });
  const LASERS = [
    L('hall', 0, [-5.45, 1.25, 0], [5.45, 1.25, 0], { mv: [0, 0, 1.9, 15, 0] }), debout('hall', 1, 0, -1.9, { mv: [1.3, 0, 0, 6, 0] }), debout('hall', 2, 0, 3.9, { mv: [-1.3, 0, 0, 5, 1] }),
    L('tableaux', 0, [-6.9, 1.22, -2.25], [-6.9, 1.22, 4.25]), L('tableaux', 0, [-9.45, 0.15, -2.25], [-9.45, 2.7, 4.25]), debout('tableaux', 1, -11.5, -0.5, { mv: [0, 0, 1.6, 7, 0] }), debout('tableaux', 1, -11.5, 2.6, { mv: [0, 0, 1.5, 7, 0.4] }), L('tableaux', 2, [-13.6, 0.35, -2.25], [-13.6, 0.35, 4.25], { cli: [2, 1.9, 0] }),
    L('sculptures', 0, [6.7, 2.7, -2.25], [6.7, 0.15, 4.25]), L('sculptures', 0, [9.3, 1.22, -2.25], [9.3, 1.22, 4.25]), debout('sculptures', 1, 11.8, 0.2, { mv: [0, 0, 2.2, 8, 0] }), debout('sculptures', 1, 11.8, 3, { mv: [0, 0, 1.2, 6, 0.5] }), L('sculptures', 2, [12.5, 0.4, -2.25], [12.5, 0.4, 4.25], { cli: [2.1, 1.8, 1] }),
    L('nord', 0, [-4.2, 1.2, -4.28], [-4.2, 1.2, -2.52]), L('nord', 0, [4.9, 1.2, -4.28], [4.9, 1.2, -2.52]), L('nord', 1, [-9.9, 0.3, -4.28], [-9.9, 0.3, -2.52], { cli: [2.2, 2, 0] }), L('nord', 1, [9.2, 0.3, -4.28], [9.2, 0.3, -2.52], { cli: [2.2, 2, 1.6] }), L('nord', 2, [-2.1, 0.2, -4.28], [-2.1, 2.4, -2.52], { cli: [2.4, 1.8, 0.8] }), L('nord', 2, [2.1, 2.4, -4.28], [2.1, 0.2, -2.52], { cli: [2.4, 1.8, 2.4] }),
    L('sud', 0, [-8.6, 1.2, 4.52], [-8.6, 1.2, 6.28]), L('sud', 0, [8.6, 1.2, 4.52], [8.6, 1.2, 6.28]), L('sud', 1, [-4.9, 0.3, 4.52], [-4.9, 0.3, 6.28], { cli: [1.9, 2.1, 0.5] }), L('sud', 2, [4.9, 0.3, 4.52], [4.9, 0.3, 6.28], { cli: [1.9, 2.1, 1.5] }),
    L('bijoux', 0, [-9.85, 1.2, -5.35], [-3.75, 1.2, -5.35]), debout('bijoux', 0, -7.4, -7.4, { mv: [0, 0, 1.1, 5, 0] }), L('bijoux', 1, [-9.85, 0.15, -7.75], [-3.75, 2.6, -7.75]), L('bijoux', 2, [-6.1, 0.35, -9.45], [-6.1, 0.35, -4.55], { cli: [2, 2, 0] }),
    L('oeuvres', 0, [3.75, 1.2, -5.5], [10.25, 1.2, -5.5]), debout('oeuvres', 0, 6.3, -7.4, { mv: [0.9, 0, 0, 5.5, 0] }), L('oeuvres', 1, [3.75, 2.6, -7.7], [10.25, 0.15, -7.7]), L('oeuvres', 2, [9, 0.35, -9.45], [9, 0.35, -4.55], { cli: [2, 2, 1] }),
    L('securite', 1, [-14.85, 1.2, -6.3], [-10.15, 1.2, -6.3]), L('securite', 2, [-13.4, 0.35, -9.45], [-13.4, 0.35, -4.55], { cli: [2, 2, 0] }), L('reserve', 1, [10.55, 1.2, -6.3], [14.85, 1.2, -6.3]), L('reserve', 2, [13.3, 0.35, -9.45], [13.3, 0.35, -4.55], { cli: [2, 2, 1] }),
    L('diamant', 0, [-3.45, 1.2, -5.15], [3.45, 1.2, -5.15], { mv: [0, 0.35, 0, 6, 0] }), ...ronde(1.75, 3, 13, 0), ...ronde(1.75, 2, 13, 9), L('diamant', 2, [-3.45, 0.3, -5.7], [3.45, 0.3, -5.7], { cli: [2, 2.1, 0] }),
  ].filter((l) => l.n < 9).map((l, i) => ({ ...l, i }));
  // position d'un laser à l'instant t ; renvoie aussi s'il est allumé (et s'il va s'allumer dans moins d'une demi-seconde : il scintille)
  function laser(l, t, vit = 1, r = { a: [0, 0, 0], b: [0, 0, 0], on: true, bientot: false }) {
    const T = t * vit; r.on = true; r.bientot = false; let dx = 0, dy = 0, dz = 0; if (l.mv) { const s = Math.sin((T / l.mv[3] + l.mv[4]) * 2 * PI); dx = l.mv[0] * s; dy = l.mv[1] * s; dz = l.mv[2] * s; }
    for (const [k, q] of [['a', l.a], ['b', l.b]]) { let x = q[0] + dx, z = q[2] + dz; if (l.rot) { const a = (T / l.rot[2]) * 2 * PI, c = Math.cos(a), s = Math.sin(a), u = q[0] - l.rot[0], w = q[2] - l.rot[1]; x = l.rot[0] + u * c - w * s; z = l.rot[1] + u * s + w * c; } r[k][0] = x; r[k][1] = q[1] + dy; r[k][2] = z; }
    if (l.cli) { const c = l.cli[0] + l.cli[1], u = (((t + l.cli[2]) % c) + c) % c; r.on = u < l.cli[0]; r.bientot = u > c - 0.5; } return r;
  }
  // écart entre un laser et le corps d'une personne (un segment vertical de la cheville au sommet de la tête)
  function ecartLaser(r, x, z, haut) {
    const [ax, ay, az] = r.a, dx = r.b[0] - ax, dy = r.b[1] - ay, dz = r.b[2] - az, bas = 0.08, h = Math.max(bas, haut - 0.12); let mieux = 1e9; const a = dx * dx + dz * dz;
    // le point du rayon le plus proche vu du dessus, puis les bords de la tranche de hauteur du corps
    const essai = (s) => { s = borne(s, 0, 1); const y = ay + dy * s, ey = y < bas ? bas - y : y > h ? y - h : 0, u = ax + dx * s - x, w = az + dz * s - z, d = u * u + w * w + ey * ey; if (d < mieux) mieux = d; };
    const s0 = a > 1e-9 ? ((x - ax) * dx + (z - az) * dz) / a : 0; essai(s0); essai(0); essai(1); if (Math.abs(dy) > 1e-6) { const s1 = (bas - ay) / dy, s2 = (h - ay) / dy; essai(s1); essai(s2); const n = a + dy * dy; for (const y of [bas, h]) essai(((x - ax) * dx + (z - az) * dz + (y - ay) * dy) / n); } return Math.sqrt(mieux);
  }

  const boite = (b) => ({ x0: b.x - b.l / 2, x1: b.x + b.l / 2, z0: b.z - b.p / 2, z1: b.z + b.p / 2, h: b.h, t: b.t }), OBSTACLES = MEUBLES.map(boite), SOLIDES = [...MURS, ...OBSTACLES];
  const CLOTURES = PORTES.map((p) => (p.arche ? null : p.ax === 'x' ? { x0: p.x - p.l / 2, x1: p.x + p.l / 2, z0: p.z - EP / 2, z1: p.z + EP / 2, h: 9, porte: p.id } : { x0: p.x - EP / 2, x1: p.x + EP / 2, z0: p.z - p.l / 2, z1: p.z + p.l / 2, h: 9, porte: p.id }));
  const piece = (x, z) => PIECES.find((p) => x >= p.x0 && x <= p.x1 && z >= p.z0 && z <= p.z1) || PIECE.sud, matSol = (x, z) => (TAPIS.some((t) => x > t.x0 && x < t.x1 && z > t.z0 && z < t.z1) ? 0.45 : piece(x, z).sol);
  const PAS = 1.5, NX = Math.ceil((X1 - X0) / PAS) + 1, NZ = Math.ceil((Z1 - Z0) / PAS) + 1, CASES = Array.from({ length: NX * NZ }, () => []);
  SOLIDES.forEach((s) => { for (let i = Math.max(0, Math.floor((s.x0 - 0.5 - X0) / PAS)); i <= Math.min(NX - 1, Math.floor((s.x1 + 0.5 - X0) / PAS)); i++) for (let j = Math.max(0, Math.floor((s.z0 - 0.5 - Z0) / PAS)); j <= Math.min(NZ - 1, Math.floor((s.z1 + 0.5 - Z0) / PAS)); j++) CASES[j * NX + i].push(s); });
  const autour = (x, z) => CASES[borne(Math.floor((z - Z0) / PAS), 0, NZ - 1) * NX + borne(Math.floor((x - X0) / PAS), 0, NX - 1)];
  // repousse un disque hors des murs et des meubles ; renvoie l'obstacle touché (ou null)
  function pousser(o, r, fermees = []) {
    let hit = null; for (let k = 0; k < 2; k++) for (const s of fermees.length ? [...autour(o.x, o.z), ...fermees] : autour(o.x, o.z)) {
      const px = borne(o.x, s.x0, s.x1), pz = borne(o.z, s.z0, s.z1), dx = o.x - px, dz = o.z - pz, d2 = dx * dx + dz * dz; if (d2 >= r * r) continue; hit = s;
      if (d2 > 1e-9) { const d = Math.sqrt(d2); o.x = px + (dx / d) * r; o.z = pz + (dz / d) * r; continue; }
      const g = o.x - s.x0, dr = s.x1 - o.x, h = o.z - s.z0, b = s.z1 - o.z, mi = Math.min(g, dr, h, b); if (mi === g) o.x = s.x0 - r; else if (mi === dr) o.x = s.x1 + r; else if (mi === h) o.z = s.z0 - r; else o.z = s.z1 + r;
    }
    o.x = borne(o.x, X0 + 0.12 + r, X1 - 0.12 - r); o.z = borne(o.z, Z0 + 0.12 + r, Z1 - 0.12 - r); return hit;
  }
  const libre = (x, z, r) => autour(x, z).every((s) => { const dx = x - borne(x, s.x0, s.x1), dz = z - borne(z, s.z0, s.z1); return dx * dx + dz * dz >= r * r; }) && x > X0 + r && x < X1 - r && z > Z0 + r && z < Z1 - r && PIECES.some((p) => x >= p.x0 && x <= p.x1 && z >= p.z0 && z <= p.z1);
  function touche(s, x, z, ix, iz) { let a = (s.x0 - x) * ix, b = (s.x1 - x) * ix; if (a > b) [a, b] = [b, a]; let c = (s.z0 - z) * iz, d = (s.z1 - z) * iz; if (c > d) [c, d] = [d, c]; const t0 = Math.max(a, c), t1 = Math.min(b, d); return t1 < Math.max(t0, 0) ? Infinity : Math.max(0, t0); }
  function mur(x, z, dx, dz, max, fermees = []) { const ix = 1 / (dx || 1e-9), iz = 1 / (dz || 1e-9); let d = max; for (const s of MURS) { const t = touche(s, x, z, ix, iz); if (t < d) d = t; } for (const s of fermees) { const t = touche(s, x, z, ix, iz); if (t < d) d = t; } return d; }
  const voit = (x, z, x2, z2, fermees) => { const d = Math.hypot(x2 - x, z2 - z); return d < 0.01 || mur(x, z, (x2 - x) / d, (z2 - z) / d, d, fermees) >= d - 0.02; };
  // vue d'une caméra accrochée en hauteur : un meuble ne cache quelqu'un que si le regard passe plus bas que lui
  function vueCamera(cx, cy, cz, x, z, y, fermees) {
    const d = Math.hypot(x - cx, z - cz); if (d < 0.05) return true; const dx = (x - cx) / d, dz = (z - cz) / d, ix = 1 / (dx || 1e-9), iz = 1 / (dz || 1e-9); if (mur(cx, cz, dx, dz, d, fermees) < d - 0.02) return false;
    for (const s of OBSTACLES) { let a = (s.x0 - cx) * ix, b = (s.x1 - cx) * ix; if (a > b) [a, b] = [b, a]; let e = (s.z0 - cz) * iz, f = (s.z1 - cz) * iz; if (e > f) [e, f] = [f, e]; const t0 = Math.max(a, e, 0), t1 = Math.min(b, f, d - 0.15); if (t1 > t0 && cy + ((y - cy) * t1) / d < s.h) return false; } return true;
  }

  // ─── Grille : chemins des personnages de l'ordinateur, et distances que parcourt le bruit ───
  const G = 0.4, GX = Math.floor((X1 - X0) / G) + 1, GZ = Math.floor((Z1 - Z0) / G) + 1, OUVERT = new Uint8Array(GX * GZ); for (let j = 0; j < GZ; j++) for (let i = 0; i < GX; i++) OUVERT[j * GX + i] = libre(X0 + i * G, Z0 + j * G, 0.3) ? 1 : 0;
  function caseLibre(x, z, ok = OUVERT) { const i0 = Math.round((x - X0) / G), j0 = Math.round((z - Z0) / G); let m0 = -1, md = 1e9; for (let r = 0; r < 7 && m0 < 0; r++) for (let j = j0 - r; j <= j0 + r; j++) for (let i = i0 - r; i <= i0 + r; i++) { if (i < 0 || j < 0 || i >= GX || j >= GZ || !ok[j * GX + i]) continue; const d = Math.hypot(X0 + i * G - x, Z0 + j * G - z) + (voit(x, z, X0 + i * G, Z0 + j * G) ? 0 : 5); if (d < md) { md = d; m0 = j * GX + i; } } return m0; }
  const VOIS = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.42], [1, -1, 1.42], [-1, 1, 1.42], [-1, -1, 1.42]];
  function tasser() { const tas = []; return { get n() { return tas.length; }, mettre(v) { tas.push(v); let i = tas.length - 1; while (i) { const p = (i - 1) >> 1; if (tas[p][0] <= tas[i][0]) break; [tas[p], tas[i]] = [tas[i], tas[p]]; i = p; } }, tirer() { const r = tas[0], q = tas.pop(); if (tas.length) { tas[0] = q; let i = 0; for (;;) { let c = i * 2 + 1; if (c >= tas.length) break; if (c + 1 < tas.length && tas[c + 1][0] < tas[c][0]) c++; if (tas[i][0] <= tas[c][0]) break; [tas[i], tas[c]] = [tas[c], tas[i]]; i = c; } } return r; } }; }
  // cases fermées par des portes verrouillées : on part de la grille ouverte et on en retire
  function grille(fermees = []) { if (!fermees.length) return OUVERT; const g = OUVERT.slice(); for (const s of fermees) for (let j = Math.max(0, Math.floor((s.z0 - 0.3 - Z0) / G)); j <= Math.min(GZ - 1, Math.ceil((s.z1 + 0.3 - Z0) / G)); j++) for (let i = Math.max(0, Math.floor((s.x0 - 0.1 - X0) / G)); i <= Math.min(GX - 1, Math.ceil((s.x1 + 0.1 - X0) / G)); i++) g[j * GX + i] = 0; return g; }
  function chemin(x, z, x2, z2, ok = OUVERT, cout = null) {
    const a = caseLibre(x, z, ok), b = caseLibre(x2, z2, ok); if (a < 0 || b < 0) return null; const bx = b % GX, bz = (b / GX) | 0, g = new Float32Array(GX * GZ).fill(1e9), de = new Int32Array(GX * GZ).fill(-1), tas = tasser(); tas.mettre([0, a]); g[a] = 0;
    while (tas.n) { const [, n] = tas.tirer(); if (n === b) break; const i = n % GX, j = (n / GX) | 0; for (const [u, v, c] of VOIS) { const I = i + u, J = j + v; if (I < 0 || J < 0 || I >= GX || J >= GZ) continue; const k = J * GX + I; if (!ok[k] || (u && v && !(ok[j * GX + I] && ok[J * GX + i]))) continue; const q = g[n] + c * (cout ? 1 + cout[k] : 1); if (q < g[k] - 1e-6) { g[k] = q; de[k] = n; tas.mettre([q + Math.hypot(I - bx, J - bz), k]); } } }
    if (b !== a && de[b] < 0) return null; const l = []; for (let n = b; n >= 0 && n !== a; n = de[n]) l.push({ x: X0 + (n % GX) * G, z: Z0 + ((n / GX) | 0) * G }); return l.reverse();
  }
  // distance parcourue par le son depuis un point jusqu'à toutes les cases ; une porte verrouillée l'étouffe (elle compte pour plusieurs mètres)
  function distances(x, z, fermees = []) {
    const ok = OUVERT, mur2 = fermees.length ? grille(fermees) : ok, d = new Float32Array(GX * GZ).fill(1e9), a = caseLibre(x, z), tas = tasser(); d[a] = 0; tas.mettre([0, a]);
    while (tas.n) { const [q, n] = tas.tirer(); if (q > d[n] + 1e-6) continue; const i = n % GX, j = (n / GX) | 0; for (const [u, v, c] of VOIS) { const I = i + u, J = j + v; if (I < 0 || J < 0 || I >= GX || J >= GZ) continue; const k = J * GX + I; if (!ok[k] || (u && v && !(ok[j * GX + I] && ok[J * GX + i]))) continue; const e = q + c * G + (mur2[k] ? 0 : 2.5); if (e < d[k] - 1e-6) { d[k] = e; tas.mettre([e, k]); } } } return d;
  }
  const caseDe = (x, z) => borne(Math.round((z - Z0) / G), 0, GZ - 1) * GX + borne(Math.round((x - X0) / G), 0, GX - 1);
  const API = { X0, X1, Z0, Z1, EP, G, GX, GZ, PIECES, PIECE, PORTES, MURS, MEUBLES, TAPIS, COMMANDES, DIAMANT, SORTIES, DEPARTS, CAMERAS, CHAMP, PORTEE, LASERS, laser, ecartLaser, OBSTACLES, SOLIDES, CLOTURES, OUVERT, piece, matSol, autour, pousser, libre, touche, mur, voit, vueCamera, grille, chemin, distances, caseDe, caseLibre, borne };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; racine.CASSE_PLAN = API;
})(typeof globalThis !== 'undefined' ? globalThis : this);
