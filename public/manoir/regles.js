// 👻 Le Manoir : règles et simulation. Tourne sur le SERVEUR, qui a toujours raison ; l'écran n'en reçoit que ce que tout le monde a le droit de voir.
// Deux êtres distincts pour le fantôme : son personnage humain de camouflage (un robot, qui marche comme les autres) et le spectre, que lui seul dirige.
// Les pas (marcher, flotter) sont calculés par les MÊMES fonctions sur le serveur et sur le téléphone : le regard et les pas n'attendent jamais le réseau.
// image() : ce qui est public (jamais le spectre s'il n'est pas éclairé, jamais son identité). prive(id) : ce que voit un seul téléphone.
(function (racine) {
  const M = typeof require === 'function' && typeof module !== 'undefined' ? require('./plan.js') : racine.MANOIR_PLAN, { borne, sol, piece, pousser, bousculer, mur, voit, chemin, CLOTURES, TIROIRS } = M;
  const DT = 1 / 30, PI = Math.PI;
  const REGLES = {
    duree: 240, marche: 2.35, rayon: 0.28, bas: 0.5, recul: 0.8, elan: 13, frein: 18, yeux: 1.58, yeuxBas: 0.92,   // bas, recul : part de la vitesse accroupi et à reculons · elan, frein : accélération et arrêt (par seconde)
    lampe: { portee: 7.2, demi: 0.36, seuil: 0.13, autonomie: 75, recharge: 0.24, dynamo: 0.02, plafondDynamo: 0.2, pile: 0.5, faible: 0.3 },   // demi : demi-ouverture du faisceau (radians) ; seuil : lumière qu'il faut pour voir le spectre
    bougie: { distance: 1.7, recharge: 2.2 },
    fantome: { eclaire: 0.62, murs: 0.6, chasse: 2, absence: 9, touche: 1.05, sommeil: 15 },
    delivrer: 3, immunite: 3.5, passage: 1.6, claquee: 4,
    pouvoirs: { frisson: 24, esprit: 20, leurre: 26 }, frisson: { rayon: 5.5, duree: 2.6 },
  };
  // équilibre selon le nombre d'explorateurs (1 à 7) : vitesse du spectre, attente entre deux personnes figées, attente entre deux bougies soufflées, temps pour allumer (s)
  const EQUILIBRE = [null, [2.2, 24, 22, 4], [2.4, 18, 16, 4.5], [2.7, 8, 10, 5.2], [3.02, 4, 5.5, 5.8], [3.2, 2.4, 3.8, 6.8], [3.5, 1.2, 2.5, 8], [4.1, 0.4, 1.4, 9]];
  const NIVEAUX = { discret: { vit: 0.93, cd: 1.35, touche: 0.95 }, normal: { vit: 1, cd: 1, touche: 1 }, redoutable: { vit: 1.07, cd: 0.75, touche: 1.1 } };
  const ACTES = ['', 'Allumer', 'Passage secret', 'Toucher', 'Souffler', 'Ouvrir', 'Fermer', 'Fouiller'];
  const ecart = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a)), r2 = (v) => Math.round(v * 100) / 100, r3 = (v) => Math.round(v * 1000) / 1000;

  // ─── Un pas ─── o : { x, z, vx, vz, bas, la } · cx, cz : direction voulue dans la maison, longueur 0 à 1 · objets : chaises, caisses… que l'on pousse
  function marcher(o, cx, cz, dt, clos, objets) {
    const R = REGLES, l = Math.hypot(cx, cz), e = l < 0.08 ? 0 : Math.min(1, (l - 0.08) / 0.87), dos = e && (Math.cos(o.la) * cx + Math.sin(o.la) * cz) / l < -0.5 ? R.recul : 1, v = R.marche * (o.bas ? R.bas : 1) * dos * e ** 1.25, tx = e ? (cx / l) * v : 0, tz = e ? (cz / l) * v : 0, k = 1 - Math.exp(-dt * (e ? R.elan : R.frein));
    o.vx = (o.vx || 0) + (tx - (o.vx || 0)) * k; o.vz = (o.vz || 0) + (tz - (o.vz || 0)) * k; if (!e && Math.hypot(o.vx, o.vz) < 0.03) o.vx = o.vz = 0; const ax = o.x, az = o.z, n = Math.max(1, Math.ceil((Math.hypot(o.vx, o.vz) * dt) / 0.1)); let l2 = null;
    for (let i = 0; i < n; i++) { o.x += (o.vx * dt) / n; o.z += (o.vz * dt) / n; if (objets) l2 = bousculer(o, R.rayon, objets, clos) || l2; pousser(o, R.rayon, clos); }
    const d = Math.hypot(o.x - ax, o.z - az); if (e && d < v * dt * 0.6) seuil(o, cx / l, cz / l, v, dt, clos);
    // contre un mur on perd son élan dans ce sens seulement : on glisse le long
    const rx = (o.x - ax) / dt, rz = (o.z - az) / dt; if (Math.abs(rx) < Math.abs(o.vx)) o.vx = rx; if (Math.abs(rz) < Math.abs(o.vz)) o.vz = rz; return l2;
  }
  // on bute à côté d'une porte : on glisse vers l'ouverture
  function seuil(j, cx, cz, v, dt, clos) {
    for (const p of M.PORTES) { const x = p.ax === 'x', le = x ? p.x - j.x : p.z - j.z, de = x ? p.z - j.z : p.x - j.x, va = x ? cz : cx; if (Math.abs(de) > 0.9 || Math.abs(le) > p.l / 2 + 0.8 || Math.abs(va) < 0.5 || va * de <= 0) continue; const s = Math.sign(le) * Math.min(Math.abs(le), v * 0.8 * dt); if (x) j.x += s; else j.z += s; pousser(j, REGLES.rayon, clos); return; }
  }
  // le spectre flotte : rien ne l'arrête, les murs le ralentissent
  function flotter(o, cx, cz, dt, v) {
    const l = Math.hypot(cx, cz), e = l < 0.08 ? 0 : Math.min(1, (l - 0.08) / 0.87), w = v * e * (M.libre(o.x, o.z, 0.05) ? 1 : REGLES.fantome.murs), k = 1 - Math.exp(-dt * 9); o.vx = (o.vx || 0) + ((e ? (cx / l) * w : 0) - (o.vx || 0)) * k; o.vz = (o.vz || 0) + ((e ? (cz / l) * w : 0) - (o.vz || 0)) * k;
    o.x = borne(o.x + o.vx * dt, M.X0 + 0.4, M.X1 - 0.4); o.z = borne(o.z + o.vz * dt, M.Z0 + 0.4, M.Z1 - 0.4);
  }

  // hauteur des yeux et de la lampe ; portée, plus courte quand la pile faiblit
  const yeux = (j) => sol(j.x, j.z) + (j.bas ? REGLES.yeuxBas : REGLES.yeux), portee = (bat) => REGLES.lampe.portee * (0.62 + 0.38 * Math.min(1, bat / REGLES.lampe.faible));
  // force de la lumière d'une lampe sur un point : 0 = dans le noir. Le faisceau part du regard, en hauteur aussi (lv) ; une personne est éclairée si le faisceau touche n'importe quelle partie de son corps.
  function eclairement(j, x, z, fermees, y0, y1, demi = REGLES.lampe.demi) {
    if (!j.on) return 0; const L = portee(j.bat), dx = x - j.x, dz = z - j.z, d = Math.hypot(dx, dz); if (d > L || d < 0.05) return 0; const s = sol(x, z), o = yeux(j) - 0.12, lv = j.lv || 0, vise = o + Math.tan(lv) * d, y = borne(vise, y0 ?? s + 0.2, y1 ?? s + 1.85), d3 = Math.hypot(d, y - o), c = Math.cos(lv), e = Math.acos(borne((dx * Math.cos(j.la) * c + dz * Math.sin(j.la) * c + (y - o) * Math.sin(lv)) / d3, -1, 1)); if (e > demi) return 0;
    const f = (1 - (d / L) ** 2) * (1 - (e / demi) ** 4) * (j.bat < 0.12 ? 0.6 : 1); return f > 0.02 && voit(j.x, j.z, x, z, fermees) ? f : 0;
  }

  // ids : joueurs · robots : identifiants tenus par l'ordinateur · fantome : identifiant du fantôme (null à l'entraînement)
  function creerManoir({ ids, robots = [], fantome = null, duree = REGLES.duree, niveau = 'normal', essai = false, alea = Math.random }) {
    const N = NIVEAUX[niveau] || NIVEAUX.normal, R = alea, tirer = (l) => l[Math.floor(R() * l.length)], melanger = (l) => { l = [...l]; for (let i = l.length - 1; i > 0; i--) { const k = Math.floor(R() * (i + 1)); [l[i], l[k]] = [l[k], l[i]]; } return l; };
    const J = [...ids, ...robots].map((id, i) => { const d = M.DEPARTS[i % 8]; return { id, i, robot: robots.includes(id), x: d[0], z: d[1], cap: -PI / 2, la: -PI / 2, lv: 0, vx: 0, vz: 0, bas: false, recu: 0, feuVif: false, pousse: 0, on: true, bat: 1, gele: 0, prog: 0, immun: 0, cache: 0, vers: null, acte: 0, prise: 0, vit: 0, appel: 0, n: 0, c: { x: 0, y: 0, a: false, b: false, c: false, d: false, h: null, v: 0, s: false }, p: {}, ia: null, vise: null, voila: 0, bougies: 0, delivres: 0, chasses: 0 }; });
    const parId = new Map(J.map((j) => [j.id, j])), F = { j: fantome == null ? null : parId.get(fantome), x: 0, z: -7.8, vx: 0, vz: 0, cap: 0, v: 2, lum: 0, vu: 0, absent: 0, touche: REGLES.fantome.sommeil, cd: { souffle: 0, frisson: 0, esprit: 0, leurre: 0 }, ia: null, geles: 0, soufflees: 0, acte: 0, prise: 0 };
    const bougies = choisirBougies().map((c, k) => ({ k, p: c.p, x: c.x, z: c.z, y: c.y, etat: 0, prog: 0, vue: false, souffle: 0 }));
    const S = { t: 0, essai, fini: null, evts: [], portes: new Map(), clos: new Set(M.CLOSES), tiroirs: remplir(), objets: M.OBJETS.map((o) => ({ ...o, quand: -9 })), bougies, delivres: 0, chasses: 0, soufflees: 0, geles: 0, ambiance: 7, derniere: false };
    const evt = (e, o = {}) => S.evts.push({ e, ...o }), fermees = () => { const l = []; for (const k of S.clos) l.push(CLOTURES[k]); return l; };   // portes : battants bloqués par le fantôme (jusqu'à quand) · clos : tous les battants fermés
    const [VITESSE, ATTENTE, SOUFFLE, ALLUMER] = EQUILIBRE[borne(J.length - (F.j ? 1 : 0), 1, 7)]; let murs = [];

    // cinq pièces différentes, réparties sur les trois niveaux
    function choisirBougies() {
      const parPiece = {}; for (const c of melanger(M.CACHETTES)) (parPiece[c.p] ||= []).push(c); const haut = melanger(['bleue', 'enfant', 'palier', 'madame', 'grise', 'couloir']), bas = melanger(['biblio', 'hall', 'salon']), dev = melanger(['manger', 'entree', 'cave']);
      const l = [haut[0], haut[1], bas[0], dev[0]], reste = melanger([haut[2], bas[1], dev[1]]); l.push(reste[0]); return l.map((p) => parPiece[p][0]);
    }
    // dans un tiroir sur deux, de quoi s'éclairer : une pile, ou des allumettes qui font prendre la prochaine bougie deux fois plus vite
    function remplir() { const l = melanger(TIROIRS.map((_, k) => (k < 4 ? 'pile' : k < 6 ? 'allumettes' : ''))); return l.map((c) => ({ c, ouvert: false })); }
    if (essai) for (const q of bougies) q.vue = true;   // à l'entraînement, les bougies sont sur le plan
    if (essai) for (const j of J) if (j.robot) { j.gele = 1; j.on = false; j.x = 2.6; j.z = -0.6; }   // un mannequin figé, pour apprendre à délivrer
    const spectral = !!(F.j || essai), explorateurs = () => J.filter((j) => j !== F.j);

    // ─── Commandes d'un téléphone ─── x, y : joystick · a : agir (on peut rester appuyé) · b : lampe, ou pouvoir du fantôme · s : accroupi · h : direction du regard + 10 · v : hauteur du regard (radians) · n : numéro de la commande, renvoyé au téléphone pour qu'il compare ses pas aux nôtres
    // c et d ne servent qu'aux robots
    function commander(id, c) {
      const j = parId.get(id); if (!j || !c) return; const n = (v) => borne(Number(v) || 0, -1, 1), q = j.c; q.x = n(c.x); q.y = n(c.y); const l = Math.hypot(q.x, q.y); if (l > 1) { q.x /= l; q.y /= l; }
      q.a = !!c.a; q.b = !!c.b; q.c = !!c.c; q.d = !!c.d; const h = Number(c.h); q.h = Number.isFinite(h) && h > 5 && h < 15 ? h - 10 : null; q.v = borne(Number(c.v) || 0, -1.4, 1.4); q.s = !!c.s; if (Number.isFinite(Number(c.n)) && Number(c.n) !== j.n) { j.n = Number(c.n); j.recu = S.t; }
    }
    const front = (j, k) => { const v = j.c[k], a = !!j.p[k]; j.p[k] = v; return v && !a; };

    // ─── Un pas de temps ───
    function avancer() {
      if (S.fini) return; S.t += DT; murs = fermees(); for (const [k, f] of S.portes) if (S.t > f) S.portes.delete(k);
      if (!S.derniere && !essai && S.t > duree - 30) { S.derniere = true; evt('derniere'); }
      for (const j of J) { const humain = !j.robot && j !== F.j, cmd = humain ? j.c : penser(j); bouger(j, cmd, humain); }
      if (F.j) { if (F.j.robot) hanter(); spectre(F.j.c); } else if (essai) atelier();
      lumieres(); directeur(); juger();
    }

    function bouger(j, c, humain) {
      j.immun = Math.max(0, j.immun - DT); j.appel = Math.max(0, j.appel - DT); j.voila = Math.max(0, j.voila - DT);
      if (j.cache > 0) { j.cache -= DT; if (j.cache <= 0) { j.x = j.vers.x; j.z = j.vers.z; j.vx = j.vz = 0; j.vers = null; evt('sortie', { x: r2(j.x), z: r2(j.z) }); } j.vit = 0; j.acte = 0; return; }
      const b = humain ? front(j, 'b') : c.b, cc = humain ? front(j, 'c') : c.c, na = humain ? front(j, 'a') : c.a;
      if (j.gele) { j.vit = j.vx = j.vz = 0; j.acte = 0; j.on = false; return; }
      if (j.off > 0) { j.off -= DT; if (j.off <= 0) j.on = j.rallume && j.bat > 0; } else if (j.vide && j.bat >= REGLES.lampe.plafondDynamo) { j.vide = false; j.on = true; } else if (b) { j.vide = false; j.on = !j.on && j.bat > 0.005; evt('clic', { i: j.i, on: j.on ? 1 : 0, x: r2(j.x), z: r2(j.z) }); }
      if (cc && !j.appel) { j.appel = 2.5; evt('appel', { i: j.i, x: r2(j.x), z: r2(j.z) }); }
      const ax = j.x, az = j.z, l = Math.hypot(c.x, c.y); j.bas = !!c.s;
      if (humain) {
        // le regard du téléphone est suivi tel quel : ni retard, ni aide à la visée
        if (c.h != null) { j.la = c.h; j.lv = c.v || 0; } const q = marcher(j, c.x, c.y, DT, murs, S.objets); if (q) for (const o of q) o.quand = S.t; j.vit = Math.hypot(j.x - ax, j.z - az) / DT; if (j.vit > 0.25) j.cap += ecart(j.cap, Math.atan2(j.z - az, j.x - ax)) * Math.min(1, DT * 10);
      } else {
        const v = l > 0.12 ? REGLES.marche * (j.bas ? REGLES.bas : 1) * l : 0; if (v) { j.x += (c.x / l) * v * DT; j.z += (c.y / l) * v * DT; } const q = bousculer(j, REGLES.rayon, S.objets, murs, true); if (q) for (const o of q) o.quand = S.t; pousser(j, REGLES.rayon, murs); j.vit = Math.hypot(j.x - ax, j.z - az) / DT; if (v && j.vit > 0.25) j.cap += ecart(j.cap, Math.atan2(c.y, c.x)) * Math.min(1, DT * 10);
        const but = c.h != null ? c.h : l > 0.12 ? Math.atan2(c.y, c.x) : j.la, e = ecart(j.la, but); j.la += borne(e, -6 * DT, 6 * DT) * Math.min(1, 0.25 + Math.abs(e) * 2); j.lv += borne((c.v || 0) - j.lv, -2.5 * DT, 2.5 * DT);
      }
      j.la = Math.atan2(Math.sin(j.la), Math.cos(j.la)); if (l > 0.3) buter(j, c, l);
      // la pile
      const L = REGLES.lampe, pres = bougies.some((q) => q.etat === 2 && Math.hypot(q.x - j.x, q.z - j.z) < REGLES.bougie.recharge); const avant = j.bat; if (j.on) j.bat -= DT / L.autonomie; else if (j.bat < L.plafondDynamo) j.bat = Math.min(L.plafondDynamo, j.bat + L.dynamo * DT); if (pres) { j.bat += L.recharge * DT; if (avant < 0.96 && !j.charge) { j.charge = true; evt('recharge', { x: r2(j.x), z: r2(j.z) }); } } if (!pres || j.bat > 0.98) j.charge = false;
      j.bat = borne(j.bat, 0, 1); if (j.on && j.bat <= 0) { j.on = false; j.vide = true; evt('vide', { i: j.i, x: r2(j.x), z: r2(j.z) }); }
      // ce que ferait le bouton
      const T = viser(j, humain), q = T?.q; j.acte = T ? T.t : 0; j.sur = T ? T.k : -1;
      if (q && c.a) { if (!q.main || q.main === j || !q.main.c?.a) { q.main = j; } if (!q.etat) { q.etat = 1; evt('craque', { k: q.k }); } q.tient = S.t; j.tient = q; if (q.main === j || humain) { q.prog += (DT * (j.feuVif ? 2 : 1)) / (essai ? 2.5 : ALLUMER); } if (q.prog >= 1) allumer(q, j); } else j.tient = null;
      if (!T || q || !na) return;
      if (T.t === 2) { const ps = T.vers; j.cache = REGLES.passage; j.vers = ps; evt('secret', { x: r2(j.x), z: r2(j.z), x2: r2(ps.x), z2: r2(ps.z) }); } else if (T.t === 5) ouvrir(T.k); else if (T.t === 6) fermer(T.k); else if (T.t === 7) fouiller(T.k, j);
    }
    // ce que l'on a devant soi : la chose la plus proche du centre du regard. 1 bougie · 2 passage · 5 et 6 porte · 7 tiroir
    function viser(j, humain) {
      const biais = (x, z) => Math.abs(ecart(j.la, Math.atan2(z - j.z, x - j.x))), ici = piece(j.x, j.z).id; let m = null, note = 9; const voir = (n, t) => { if (n < note) { note = n; m = t; } };
      const q = procheBougie(j, 0); if (q) { const d = Math.hypot(q.x - j.x, q.z - j.z), a = biais(q.x, q.z); if (!humain || j.tient === q || d < 0.9 || a < 1.1) voir((j.tient === q ? -5 : a * 0.5 + d * 0.2) - 0.7, { t: 1, q, k: q.k }); }
      if (!humain) { if (!m) { const ps = procheSecret(j); if (ps) m = { t: 2, vers: ps, k: 0 }; } return m; }
      TIROIRS.forEach((t, k) => { if (S.tiroirs[k].ouvert) return; const d = Math.hypot(t.x - j.x, t.z - j.z); if (d > 1.35 || piece(t.x, t.z).id !== ici) return; const a = biais(t.x, t.z); if (a < 0.75) voir(a + d * 0.25, { t: 7, k }); });
      for (const p of M.PORTES) { if (p.arche || S.portes.has(p.id)) continue; const d = Math.hypot(p.x - j.x, p.z - j.z); if (d > 1.7 || d < 0.25) continue; const a = biais(p.x, p.z); if (a < 0.8) voir(a + d * 0.25 + 0.1, { t: S.clos.has(p.id) ? 5 : 6, k: p.id }); }
      const ps = procheSecret(j); if (ps) voir(0.35, { t: 2, vers: ps, k: 0 }); return m;
    }
    function ouvrir(k) { if (S.portes.has(k) || !S.clos.delete(k)) return; murs = fermees(); evt('ouvre', { k }); }
    function fermer(k) { const c = CLOTURES[k]; if (S.clos.has(k) || J.some((o) => Math.hypot(o.x - borne(o.x, c.x0, c.x1), o.z - borne(o.z, c.z0, c.z1)) < REGLES.rayon + 0.04 && o.cache <= 0)) return; S.clos.add(k); murs = fermees(); evt('ferme', { k }); }
    // marcher dans une porte fermée la pousse : personne ne reste coincé
    function buter(j, c, l) {
      for (const k of S.clos) { const p = CLOTURES[k], x = borne(j.x, p.x0, p.x1), z = borne(j.z, p.z0, p.z1), d = Math.hypot(x - j.x, z - j.z); if (d > REGLES.rayon + 0.14 || (c.x * (x - j.x) + c.y * (z - j.z)) / (l * (d || 1)) < 0.35) continue; j.pousse += DT; if (j.pousse > 0.28) { j.pousse = 0; ouvrir(k); } return; } j.pousse = 0;
    }
    function fouiller(k, j) { const t = S.tiroirs[k]; if (t.ouvert) return; t.ouvert = true; if (t.c === 'pile') { j.bat = Math.min(1, j.bat + REGLES.lampe.pile); if (j.vide) { j.vide = false; j.on = true; } } else if (t.c === 'allumettes') j.feuVif = true; j.trouve = [t.c === 'pile' ? 1 : t.c === 'allumettes' ? 2 : 3, S.t]; evt('tiroir', { k, x: r2(TIROIRS[k].x), z: r2(TIROIRS[k].z) }); }
    const procheBougie = (o, etat) => { let m = null, d = REGLES.bougie.distance; for (const q of bougies) { if (etat ? q.etat !== 2 : q.etat === 2) continue; const e = Math.hypot(q.x - o.x, q.z - o.z); if (e < d) { d = e; m = q; } } return m; };
    function procheSecret(j) { for (const p of M.PASSAGES) { if (Math.hypot(p.a.x - j.x, p.a.z - j.z) < 0.75) return p.b; if (Math.hypot(p.b.x - j.x, p.b.z - j.z) < 0.75) return p.a; } return null; }
    function allumer(q, j) { q.etat = 2; q.prog = 1; q.vue = true; q.main = null; j.feuVif = false; j.bougies++; for (const o of J) if (o === j || (o.c?.a && Math.hypot(q.x - o.x, q.z - o.z) < REGLES.bougie.distance)) o.feu = 1; evt('allume', { k: q.k, i: j.i }); }

    // ─── Le spectre ───
    function spectre(c) {
      const K = REGLES.fantome; for (const k in F.cd) F.cd[k] = Math.max(0, F.cd[k] - DT); F.touche = Math.max(0, F.touche - DT); F.prise = Math.max(0, F.prise - DT);
      if (F.absent > 0) { F.absent -= DT; F.acte = 0; F.vx = F.vz = 0; if (F.absent <= 0) reparaitre(); for (const k of ['a', 'b', 'c', 'd']) front(F.j, k); return; }
      const l = Math.hypot(c.x, c.y); F.v = VITESSE * N.vit * (S.derniere ? 1.08 : 1) * (F.vu > 0.1 ? K.eclaire : 1) * (F.prise > 0 ? 0.25 : 1); flotter(F, c.x, c.y, DT, F.v);
      if (!F.j.robot && c.h != null) F.cap = c.h; else if (l > 0.12) F.cap += ecart(F.cap, Math.atan2(c.y, c.x)) * Math.min(1, DT * 8);
      const cible = F.vu < 0.35 ? proie() : null, q = cible ? null : procheBougie(F, 2); F.acte = cible ? 3 : q ? 4 : 0; F.cible = cible;
      const main = !F.j.robot, a = front(F.j, 'a') || (main && c.a); let b = front(F.j, 'b'), cc = front(F.j, 'c'), d = front(F.j, 'd'); const reveil = S.t > K.sommeil || essai;
      if (main) { const p = b ? pouvoir() : ''; b = p === 'frisson'; cc = p === 'esprit'; d = p === 'leurre'; }
      if (a && cible && !F.touche) figer(cible); else if (a && q && !F.cd.souffle) { q.etat = 0; q.prog = 0; q.souffle = S.t; F.cd.souffle = SOUFFLE * N.cd; F.prise = 0.7; F.soufflees++; S.soufflees++; evt('souffle', { k: q.k }); }
      if (b && reveil && !F.cd.frisson) { F.cd.frisson = REGLES.pouvoirs.frisson * N.cd; const p = piece(F.x, F.z); for (const j of J) if (!j.gele && Math.hypot(j.x - F.x, j.z - F.z) < REGLES.frisson.rayon) { if (!(j.off > 0)) j.rallume = j.on; j.on = false; j.off = REGLES.frisson.duree; } evt('frisson', { p: p.id }); }
      if (cc && reveil && !F.cd.esprit) { F.cd.esprit = REGLES.pouvoirs.esprit * N.cd; esprit(piece(F.x, F.z)); }
      if (d && reveil && !F.cd.leurre && !F.j.cache) { F.cd.leurre = REGLES.pouvoirs.leurre * N.cd; if (!F.j.gele) geler(F.j); }
    }
    // un seul bouton pour les trois pouvoirs : le jeu propose celui qui sert le plus ici, parmi ceux qui sont prêts
    function pouvoir() {
      const lampes = J.some((j) => j !== F.j && j.on && !j.gele && Math.hypot(j.x - F.x, j.z - F.z) < REGLES.frisson.rayon), ordre = lampes ? ['frisson', 'esprit'] : ['esprit', 'frisson']; if (S.geles > 0 && !F.j.gele && !F.j.cache) ordre.splice(1, 0, 'leurre');
      return ordre.find((k) => !F.cd[k]) || ordre.sort((p, q) => F.cd[p] - F.cd[q])[0];
    }
    // toute personne assez proche, sauf celles que l'on vient de délivrer
    function proie() { let m = null, d = REGLES.fantome.touche * N.touche; for (const j of J) { if (j === F.j || j.gele || j.immun > 0 || j.cache > 0) continue; const e = Math.hypot(j.x - F.x, j.z - F.z); if (e < d && voit(F.x, F.z, j.x, j.z, [])) { d = e; m = j; } } return m; }
    function figer(j) { F.touche = ATTENTE * N.cd; F.prise = 0.5; F.geles++; S.geles++; geler(j); }
    function geler(j) { j.gele = 1; j.prog = 0; j.on = false; j.off = 0; j.vit = 0; evt('gele', { i: j.i, x: r2(j.x), z: r2(j.z) }); }
    function esprit(p) { evt('esprit', { p: p.id }); for (const d of M.PORTES) if (!d.arche && (d.a === p.id || d.b === p.id)) { S.portes.set(d.id, S.t + REGLES.claquee); S.clos.add(d.id); murs = fermees(); evt('claque', { k: d.id }); } }
    function chasser() { F.absent = REGLES.fantome.absence; F.lum = 0; F.vu = 0; S.chasses++; evt('chasse', { x: r2(F.x), z: r2(F.z) }); for (const j of J) if (j.vise === 'f') j.chasses++; }
    // il revient dans la pièce la plus éloignée de tout le monde
    function reparaitre() { let m = null, md = -1; for (const p of M.PIECES) { const d = Math.min(...J.map((j) => Math.hypot(j.x - p.cx, j.z - p.cz))) + R() * 3; if (d > md) { md = d; m = p; } } F.x = m.cx; F.z = m.cz; F.vx = F.vz = 0; F.touche = Math.max(F.touche, 1.5); }

    // ─── Lampes : qui éclaire quoi ───
    function lumieres() {
      let lum = 0; for (const j of J) { j.vise = null; if (!j.on || j.gele || j.cache > 0) continue;
        if (spectral && F.absent <= 0) { const e = eclairement(j, F.x, F.z, murs); if (e > REGLES.lampe.seuil) { lum = Math.max(lum, e); j.vise = 'f'; } }
        for (const o of J) if (o !== j && o.gele) { const e = eclairement(j, o.x, o.z, murs, undefined, undefined, 0.46); if (e > 0.06) { o.eclaire = j; (o.par ||= new Set()).add(j); } }
        for (const q of bougies) if (!q.vue && (eclairement(j, q.x, q.z, murs, sol(q.x, q.z) + q.y, sol(q.x, q.z) + q.y + 0.6) > 0.18 || Math.hypot(q.x - j.x, q.z - j.z) < 1.6)) { q.vue = true; evt('trouve', { k: q.k }); } }
      if (lum) { F.vu = Math.min(1, F.vu + DT * 6 * (0.4 + lum)); F.force = lum; F.lum += DT; if (F.lum >= REGLES.fantome.chasse) chasser(); } else { F.vu = Math.max(0, F.vu - DT * 4); F.lum = Math.max(0, F.lum - DT * 0.7); }
      for (const o of J) { if (!o.gele) continue; if (o.eclaire) { o.prog += DT / REGLES.delivrer; if (o.prog >= 1) { const j = o.eclaire; o.gele = 0; o.prog = 0; o.immun = REGLES.immunite; o.on = o.bat > 0.02; o.bat = Math.max(o.bat, 0.25); o.on = true; j.delivres++; S.delivres++; for (const p of o.par) p.sauve = 1; o.par = null; evt('delivre', { i: o.i, x: r2(o.x), z: r2(o.z) }); } } else o.prog = Math.max(0, o.prog - DT * 0.12); o.eclaire = null; }
      for (const q of bougies) if (q.etat === 1 && S.t - (q.tient || 0) > 0.15) { q.prog -= DT * 0.7; if (q.prog <= 0) { q.prog = 0; q.etat = 0; q.main = null; } }
    }

    // entraînement : un spectre inoffensif se promène, le mannequin se refige, les bougies se rallument à volonté
    function atelier() {
      if (F.absent > 0) F.absent = Math.min(4, F.absent - DT); const a = S.t * 0.35; F.x = Math.cos(a) * 3.4 - 1; F.z = 0.9 + Math.sin(a * 1.7) * 1.2; F.cap = a + PI / 2;
      for (const j of J) if (j.robot && !j.gele && (j.refige = (j.refige || 4) - DT) <= 0) { j.refige = 4; j.immun = 0; geler(j); }
      for (const q of bougies) if (q.etat === 2 && (q.usee = (q.usee || 20) - DT) <= 0) { q.usee = 20; q.etat = 0; q.prog = 0; evt('souffle', { k: q.k }); }
    }

    // ─── La maison vit : plus la nuit avance, plus elle s'agite. Ces évènements ne disent jamais où est le spectre. ───
    function directeur() {
      if (essai || (S.ambiance -= DT) > 0) return; const k = S.t / duree; S.ambiance = (9 - 6.2 * k) * (0.6 + R() * 0.8); const p = tirer(M.PIECES), q = R();
      if (q < 0.24) evt('craquement', { p: p.id }); else if (q < 0.42) evt('murmure', { p: p.id }); else if (q < 0.56) evt('grince', { k: tirer(M.PORTES.filter((d) => !d.arche)).id }); else if (q < 0.7) evt('vacille', { f: r2(0.3 + k * 0.7) }); else if (q < 0.8) evt('bouge', { p: p.id }); else if (q < 0.8 + 0.2 * (0.3 + k)) evt('apparition', { x: r2(p.cx + (R() - 0.5) * 2), z: r2(p.cz + (R() - 0.5) * 1.2) }); else evt('eclair');
    }
    function juger() {
      if (essai || !F.j) return; const e = explorateurs();
      if (bougies.every((q) => q.etat === 2)) finir('explorateurs', 'bougies'); else if (e.every((j) => j.gele)) finir('fantome', 'geles'); else if (S.t >= duree) finir('explorateurs', 'aube');
    }
    function finir(gagnant, raison) { S.fini = { gagnant, raison, bougies: bougies.filter((q) => q.etat === 2).length, delivres: S.delivres, chasses: S.chasses, soufflees: S.soufflees, geles: S.geles, temps: Math.round(S.t), libres: explorateurs().filter((j) => !j.gele).length }; evt('fin', { g: gagnant === 'fantome' ? 1 : 0, r: raison }); }

    // ═══ L'ordinateur ═══ pour les robots, les téléphones coupés, et le personnage de camouflage
    const VIDE = { x: 0, y: 0, a: false, b: false, c: false, h: null, v: 0, s: false }, hauteur = (j, x, z, y) => Math.atan2(y - yeux(j), Math.max(0.3, Math.hypot(x - j.x, z - j.z)));
    function penser(j) {
      const a = j.ia ||= { t: 0, but: null, ch: [], pause: 0.4 + R() * 1.6, vus: new Map(), ph: R() * 9, tic: 0, bloque: 0, sx: j.x, sz: j.z, allure: 0.95 + R() * 0.05, don: 1, aide: 1, reg: 0 }, c = { ...VIDE }; if (essai || j.gele || j.cache > 0) { a.but = null; return c; } a.t += DT; const masque = j === F.j;
      // le regard d'un robot flotte comme une main qui tient un téléphone ; de temps en temps il s'accroupit ou fouille un tiroir, comme tout le monde : rien ne le trahit
      c.v = -0.13 + 0.09 * Math.sin(a.t * 0.7 + a.ph) + 0.035 * Math.sin(a.t * 2.9 + a.ph * 3); if (a.bas > 0) { a.bas -= DT; c.s = true; } else if (R() < DT / 26) a.bas = 1.5 + R() * 3.5;
      if (!j.on && !(j.off > 0) && j.bat > 0.16) c.b = R() < 0.05;
      // il voit le spectre éclairé : il braque sa lampe (le camouflage fait semblant, avec du retard)
      const vuF = F.j && F.vu > 0.3 && Math.hypot(F.x - j.x, F.z - j.z) < 6.5 && voit(j.x, j.z, F.x, F.z, murs); a.reac = vuF ? (a.reac || 0) + DT : 0;
      if (vuF && a.reac > (masque ? 1.3 : 0.35) && j.on) { const v = Math.atan2(F.z - j.z, F.x - j.x) + 0.1 * Math.sin(a.t * 5) + (masque ? 0.42 : 0); c.h = v; c.v = hauteur(j, F.x, F.z, sol(F.x, F.z) + 1.2) + 0.05 * Math.sin(a.t * 4); const d = Math.hypot(F.x - j.x, F.z - j.z); if (d < 3) { c.x = -Math.cos(v) * 0.7; c.y = -Math.sin(v) * 0.7; } return c; }
      if ((a.tic -= DT) <= 0) { a.tic = 0.5 + R() * 0.5; decider(j, a, masque); }
      const b = a.but; if (!b) { c.h = j.cap + 0.9 * Math.sin(a.t * 0.9 + a.ph); return c; }
      const d = Math.hypot(b.x - j.x, b.z - j.z);
      if (b.t === 'aide') { const o = b.o; if (!o.gele) { a.but = null; return c; } if (d < 3.4 && voit(j.x, j.z, o.x, o.z, murs)) { c.h = Math.atan2(o.z - j.z, o.x - j.x) + 0.05 * Math.sin(a.t * 3); c.v = hauteur(j, o.x, o.z, sol(o.x, o.z) + 1.1); if (!j.on && !(j.off > 0)) c.b = true; if (masque && o.prog > b.stop) { a.but = null; a.aide = -9; a.pause = 0.8; } return c; } }
      if (b.t === 'bougie' && d < 1.25) { const q = b.q; c.h = Math.atan2(q.z - j.z, q.x - j.x); c.v = hauteur(j, q.x, q.z, sol(q.x, q.z) + q.y + 0.4); if (q.etat === 2) { a.but = null; a.pause = 0.5 + R(); return c; } if (masque && q.prog > b.stop) { a.but = null; a.pause = 0.5; a.vus.set(q, S.t + 40); return c; } c.a = true; return c; }
      if (b.t === 'charge' && d < 1.5) { c.h = j.cap + 1.2 * Math.sin(a.t * 0.8 + a.ph); if (j.bat > 0.92 || b.q.etat !== 2) a.but = null; return c; }
      if (b.t === 'visite' && d < 0.9) { a.vus.set(b.k, S.t); a.but = null; a.pause = 0.8 + R() * 3; const k = TIROIRS.findIndex((t, i) => !S.tiroirs[i].ouvert && Math.hypot(t.x - j.x, t.z - j.z) < 1.5 && piece(t.x, t.z).id === piece(j.x, j.z).id); if (k >= 0 && R() < 0.55) fouiller(k, j); return c; }
      if (a.pause > 0) { a.pause -= DT; c.h = j.cap + 1.1 * Math.sin(a.t * 1.7 + a.ph); return c; }
      // marche le long du chemin
      while (a.ch.length && Math.hypot(a.ch[0].x - j.x, a.ch[0].z - j.z) < 0.32) a.ch.shift(); let k = 0; for (let i = Math.min(5, a.ch.length - 1); i > 0; i--) if (droit(j.x, j.z, a.ch[i].x, a.ch[i].z)) { k = i; break; } if (k) a.ch.splice(0, k);
      const w = a.ch[0] || b, e = Math.hypot(w.x - j.x, w.z - j.z) || 1, v = a.allure; c.x = ((w.x - j.x) / e) * v; c.y = ((w.z - j.z) / e) * v; const ondul = 0.12 * Math.sin(a.t * 2.3 + a.ph); [c.x, c.y] = [c.x - c.y * ondul, c.y + c.x * ondul];
      // en marchant, sa lampe éclaire devant lui, comme celle de tout le monde : rien ne trahit un robot
      if ((a.reg += DT) > 1.2) { a.reg = 0; if (Math.hypot(j.x - a.sx, j.z - a.sz) < 0.35) { a.but = null; a.ch = []; a.pause = 0; if (++a.bloque > 3) { a.bloque = 0; a.vus.set(b.k, S.t); } } a.sx = j.x; a.sz = j.z; } return c;
    }
    const droit = (x, z, x2, z2) => { const n = Math.ceil(Math.hypot(x2 - x, z2 - z) / 0.2); for (let i = 1; i <= n; i++) if (!M.libre(x + ((x2 - x) * i) / n, z + ((z2 - z) * i) / n, 0.3)) return false; return true; };
    const aller = (j, a, but) => { a.but = but; a.ch = chemin(j.x, j.z, but.x, but.z); if (!a.ch.length && Math.hypot(but.x - j.x, but.z - j.z) > 1.4) a.but = null; };
    function decider(j, a, masque) {
      const b = a.but, gel = J.filter((o) => o !== j && o.gele && Math.hypot(o.x - j.x, o.z - j.z) < 16).sort((p, q) => Math.hypot(p.x - j.x, p.z - j.z) - Math.hypot(q.x - j.x, q.z - j.z)), libres = J.filter((o) => !o.gele).length, dejaAide = (o) => J.some((q) => q !== j && q.ia?.but?.o === o); if (masque && a.aide < 1) a.aide += 0.35;
      if (b?.t === 'aide' || (b?.t === 'bougie' && b.q.etat !== 2 && Math.hypot(b.x - j.x, b.z - j.z) < 1.4)) return;
      const o = gel.find((g) => !dejaAide(g)); if (o && a.aide >= 1 && j.bat > 0.1 && (libres < 4 || R() < 0.5)) { const stop = masque ? (a.sauve ? 0.15 + R() * 0.5 : 2) : 9; if (masque && !a.sauve) a.sauve = true; aller(j, a, { t: 'aide', o, x: o.x, z: o.z, stop }); if (a.but) return; }
      if (j.bat < 0.24) { const q = bougies.filter((x) => x.etat === 2).sort((p, r) => Math.hypot(p.x - j.x, p.z - j.z) - Math.hypot(r.x - j.x, r.z - j.z))[0]; if (q) { if (b?.q !== q) aller(j, a, { t: 'charge', q, x: q.x, z: q.z }); return; } }
      const q = bougies.filter((x) => x.etat !== 2 && !(a.vus.get(x) > S.t) && (x.vue || Math.hypot(x.x - j.x, x.z - j.z) < 2.6) && !J.some((r) => r !== j && r.ia?.but?.q === x)).sort((p, r) => Math.hypot(p.x - j.x, p.z - j.z) - Math.hypot(r.x - j.x, r.z - j.z))[0];
      if (q) { if (b?.q === q) return; const vrai = masque && a.don > 0 && R() < 0.45; if (vrai) a.don--; aller(j, a, { t: 'bougie', q, x: q.x, z: q.z, stop: masque ? (vrai ? 9 : 0.25 + R() * 0.5) : 9 }); if (a.but) return; }
      if (b) return; let mieux = null, note = -1e9; M.CACHETTES.forEach((s, k) => { const n = Math.min(60, S.t - (a.vus.get(k) ?? -60)) * 0.22 - Math.hypot(s.x - j.x, s.z - j.z) * 0.55 + R() * 7 - J.filter((r) => r !== j && !r.gele && Math.hypot(r.x - s.x, r.z - s.z) < 4).length * 2.5; if (n > note) { note = n; mieux = k; } }); const s = M.CACHETTES[mieux]; aller(j, a, { t: 'visite', k: mieux, x: s.x, z: s.z }); if (!a.but) a.vus.set(mieux, S.t);
    }
    // le fantôme tenu par l'ordinateur : il approche par derrière, évite les faisceaux et souffle les bougies
    function hanter() {
      const a = F.ia ||= { t: 0, cible: null, ph: R() * 9, choix: 0, prudence: 0 }, c = F.j.c; a.t += DT; Object.assign(c, { x: 0, y: 0, a: false, b: false, c: false, d: false }); if (F.absent > 0) return;
      if ((a.choix -= DT) <= 0) { a.choix = 1.2 + R() * 1.5; const v = explorateurs().filter((j) => !j.gele && j.immun <= 0), al = bougies.filter((q) => q.etat === 2), seul = (j) => J.filter((o) => o !== j && !o.gele && Math.hypot(o.x - j.x, o.z - j.z) < 4).length, proche = v.map((j) => [Math.hypot(j.x - F.x, j.z - F.z) + seul(j) * 5 + R() * 3, j]).sort((p, q) => p[0] - q[0])[0]?.[1], q = al.map((q) => [Math.hypot(q.x - F.x, q.z - F.z), q]).sort((p, r) => p[0] - r[0])[0]; a.cible = q && F.cd.souffle < 3 && (al.length >= 3 || q[0] < 4) && (al.length >= 4 || R() < 0.6) ? q[1] : proche || q?.[1] || null; }
      const o = a.cible; if (!o) return; const vivant = o.la != null; let tx = o.x, tz = o.z; const d0 = Math.hypot(o.x - F.x, o.z - F.z);
      if (S.t < REGLES.fantome.sommeil - 2 || (vivant && F.touche > 1)) { const u = Math.atan2(F.z - o.z, F.x - o.x); tx = o.x + Math.cos(u) * 5; tz = o.z + Math.sin(u) * 5; }
      else if (vivant && d0 > 1.1) { tx = o.x - Math.cos(o.la) * Math.min(1.6, d0 * 0.5); tz = o.z - Math.sin(o.la) * Math.min(1.6, d0 * 0.5); }
      let vx = tx - F.x, vz = tz - F.z; const n = Math.hypot(vx, vz) || 1; vx /= n; vz /= n;
      // fuit la lumière : s'écarte de l'axe des lampes qui pointent vers lui
      for (const j of J) { if (!j.on || j.gele) continue; const dx = F.x - j.x, dz = F.z - j.z, d = Math.hypot(dx, dz); if (d > 7.6) continue; const e = ecart(j.la, Math.atan2(dz, dx)); if (Math.abs(e) > 0.62) continue; const s = e >= 0 ? 1 : -1, f = (1.9 * (0.62 - Math.abs(e))) / 0.62 + (F.vu > 0 ? 1.2 : 0); vx += -Math.sin(j.la) * s * f + (dx / d) * f * 0.35; vz += Math.cos(j.la) * s * f + (dz / d) * f * 0.35; }
      const l = Math.hypot(vx, vz) || 1, v = n < 0.25 ? 0 : 0.93; c.x = (vx / l) * v; c.y = (vz / l) * v; const pas = Math.floor(a.t * 5) % 2 === 0;
      if (pas) { c.a = (F.acte === 3 && !F.touche && F.vu < 0.35) || (F.acte === 4 && !F.cd.souffle); const pres = J.filter((j) => j.on && !j.gele && Math.hypot(j.x - F.x, j.z - F.z) < 4.5).length; c.b = !F.cd.frisson && (F.vu > 0.4 || pres > 1) && R() < 0.12; c.c = !F.cd.esprit && d0 < 3 && R() < 0.05; c.d = !F.cd.leurre && !F.j.gele && S.geles > 0 && R() < 0.01; }
    }

    // ═══ Ce qui sort d'ici ═══
    // public : personnages, bougies, portes claquées, et le spectre seulement s'il est éclairé
    let nImages = 0; const bouges = () => { const tout = ++nImages % 45 === 0, l = []; for (const o of S.objets) if (S.t - o.quand < 0.4 || (tout && o.quand > 0)) l.push([o.id, r2(o.x), r2(o.z), r2(o.a)]); return l; };   // objets déplacés depuis peu ; tous, de temps en temps, pour ceux qui auraient manqué un message
    const image = () => ({ t: Math.round(S.t * 1000) / 1000, J: J.map((j) => [r2(j.x), r2(j.z), r2(j.cap), r2(j.la), (j.on ? 1 : 0) | (j.gele ? 2 : 0) | (j.cache > 0 ? 4 : 0) | (j.immun > 0 ? 8 : 0) | (j.appel > 0 ? 16 : 0) | (j.off > 0 ? 32 : 0) | (j.bas ? 64 : 0) | (j.acte === 1 && j.tient ? 128 : 0), r2(j.bat), r2(j.prog), r2(j.vit), r2(j.lv)]), C: bougies.map((q) => [q.etat, r2(q.prog), q.vue || q.etat === 2 ? 1 : 0]), P: [...S.clos], T: S.tiroirs.reduce((n, t, k) => n | (t.ouvert ? 1 << k : 0), 0), O: bouges(), F: spectral && F.absent <= 0 && F.vu > 0.02 ? [r2(F.x), r2(F.z), r2(F.cap), r2(F.vu), r2(F.lum / REGLES.fantome.chasse)] : 0 });
    // privé : même forme pour tout le monde (r : 0 explorateur, 1 fantôme)
    function prive(id) {
      const j = parId.get(id); if (!j) return null; const f = j === F.j, o = f ? F : j, liste = bougies.map((q) => (q.vue || q.etat === 2 || f ? [r2(q.x), r2(q.z), q.etat, r2(q.prog)] : 0));
      const neuf = j.n ? { n: j.n, d: Math.round((S.t - j.recu) * 1000) } : {};
      if (f) return { r: 1, ...neuf, v: r2(F.v), t: r2(S.t), x: r3(F.x), z: r3(F.z), l: r2(F.cap), abs: r2(Math.max(0, F.absent)), vu: r2(F.lum / REGLES.fantome.chasse), a: F.acte, w: [r2(F.acte === 4 ? F.cd.souffle : F.touche), r2(Math.max(F.cd[pouvoir()], essai ? 0 : REGLES.fantome.sommeil - S.t))], po: ['frisson', 'esprit', 'leurre'].indexOf(pouvoir()), C: liste, J: J.map((q) => [r2(q.x), r2(q.z), r2(q.la), (q.on ? 1 : 0) | (q.gele ? 2 : 0) | (q === j ? 4 : 0) | (q.cache > 0 ? 8 : 0) | (q.bas && !q.on && q.vit < 0.3 && !q.gele ? 16 : 0)]), p: piece(F.x, F.z).nom };
      const loin = bougies.filter((q) => q.etat !== 2).map((q) => Math.hypot(q.x - o.x, q.z - o.z)), m = loin.length ? Math.min(...loin) : 99;
      return { r: 0, ...neuf, tr: j.trouve && S.t - j.trouve[1] < 3 ? j.trouve[0] : 0, al: j.feuVif ? 1 : 0, sur: j.sur ?? -1, t: r2(S.t), x: r3(j.x), z: r3(j.z), l: r2(j.la), on: j.on ? 1 : 0, bat: r2(j.bat), ch: j.charge ? 1 : 0, g: j.gele ? 1 : 0, pr: r2(j.prog), off: j.off > 0 ? 1 : 0, cache: j.cache > 0 ? 1 : 0, a: j.acte, fait: [j.feu || 0, j.sauve || 0],   /* leçon : a déjà aidé à allumer, à délivrer */ q: r2(procheBougie(j, 0)?.prog || 0), ind: r2(borne(1 - (m - 1) / 11, 0, 1)), C: liste, J: J.filter((q) => q !== j && (q.appel > 0 || q.gele)).map((q) => [r2(q.x), r2(q.z), 0, q.gele ? 2 : 0]), p: piece(j.x, j.z).nom };
    }
    return { S, J, F, bougies, attentes: { touche: ATTENTE * N.cd, souffle: SOUFFLE * N.cd }, parId, avancer, commander, image, prive, explorateurs, retirer: (id) => { const j = parId.get(id); if (j) { j.robot = true; j.ia = null; j.vx = j.vz = 0; } }, rendre: (id) => { const j = parId.get(id); if (j) { j.robot = false; j.c.h = null; } } };
  }
  const API = { DT, REGLES, EQUILIBRE, NIVEAUX, ACTES, creerManoir, eclairement, marcher, flotter, yeux, portee, ecart, heure: (t, duree) => (borne(t / duree, 0, 1) * 6) };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; racine.MANOIR = API;
})(typeof globalThis !== 'undefined' ? globalThis : this);
