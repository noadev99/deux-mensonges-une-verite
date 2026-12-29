// 🚂 L'Attaque du train : toutes les règles du braquage, sans image ni réseau.
// Le MÊME fichier tourne sur le serveur (partie en ligne : il a toujours raison), sur les téléphones (leur personnage réagit tout de suite)
// et dans la version « un seul fichier HTML ». Repère : x le long du train (vers la locomotive), y vers le haut, z en travers.
(function (racine, usine) { const M = usine(); if (typeof module === 'object' && module.exports) module.exports = M; else racine.BRAQUAGE = M; })(typeof globalThis !== 'undefined' ? globalThis : this, () => {
  const SOL = 1.25, TOIT = 4.15, DT = 1 / 30, LONG = 14, ECART = 1.5, BALCON = 1, G = 18;
  const borne = (v, a, b) => Math.max(a, Math.min(b, v)), vers = (v, c, p) => (v < c ? Math.min(c, v + p) : Math.max(c, v - p));
  // ─── Le train, de la queue à la locomotive ───
  const TYPES = ['plat', 'fret', 'voyageurs', 'fret', 'coffre', 'tender', 'loco'];
  const WAGONS = TYPES.map((type, i) => { const x0 = i * (LONG + ECART), court = type === 'tender' ? 9 : LONG; return { i, type, x0, x1: x0 + court, ferme: ['fret', 'voyageurs', 'coffre'].includes(type) }; });
  WAGONS[6].x0 = WAGONS[5].x1 + 0.6; WAGONS[6].x1 = WAGONS[6].x0 + 15;
  const CABINE = { x0: WAGONS[6].x0, x1: WAGONS[6].x0 + 3.4, y: 1.9 }, TENDER_Y = 2.75, AVANT = WAGONS[6].x1, QUEUE = 0;
  // portes : 0 fermée · 1 ouverte · 2 verrouillée par deux leviers
  const PORTES = []; for (const w of WAGONS) if (w.ferme) PORTES.push({ id: PORTES.length, w: w.i, x: w.x0 + BALCON, bout: 0, leviers: w.i === 3 || w.i === 4 }, { id: PORTES.length + 1, w: w.i, x: w.x1 - BALCON, bout: 1, leviers: false });
  // échelles et trappes : [x bas, y bas, x haut, y haut, z, trappe du wagon n]
  const ECHELLES = []; for (const w of WAGONS) if (w.ferme) { ECHELLES.push({ a: [w.x0 + 0.45, SOL], b: [w.x0 + BALCON + 0.6, TOIT], z: 0.95 }, { a: [w.x1 - 0.45, SOL], b: [w.x1 - BALCON - 0.6, TOIT], z: 0.95 }); if (w.type !== 'coffre') ECHELLES.push({ a: [(w.x0 + w.x1) / 2, SOL], b: [(w.x0 + w.x1) / 2, TOIT], z: 0, trappe: w.i }); }
  ECHELLES.push({ a: [WAGONS[4].x1 - 0.2, SOL], b: [WAGONS[5].x0 + 0.7, TENDER_Y], z: 0 }, { a: [CABINE.x0 + 0.6, CABINE.y], b: [WAGONS[5].x1 - 0.7, TENDER_Y], z: 0 });
  const CHARGE = { x: (WAGONS[4].x0 + WAGONS[4].x1) / 2 + 3.4, z: 1.15 };       // porte latérale du wagon blindé, au-dessus du chariot
  const BUTINS = { pieces: ['Pièces d\'or', 150, 350], bijoux: ['Bijoux', 300, 600], argent: ['Sac d\'argent', 700, 900], lingot: ['Lingots', 1400, 1800], rare: ['Coffre rare', 3500, 4500] };
  const ACTES = ['', 'Ouvrir', 'Forcer à deux', 'Tenir le levier', 'Ramasser', 'Charger le butin', 'Grimper', 'Descendre', 'Ouvrir la porte', 'Relever', 'Conduire', 'Retenir le wagon', 'Lâcher les commandes', 'Siffler les chevaux'];
  const POSE = { sol: 0, air: 1, baisse: 2, action: 3, grimpe: 4, terre: 5, touche: 6, cheval: 7, absent: 8, conduit: 9, chute: 10 };
  const EVENEMENTS = ['gardes', 'tunnel', 'detache', 'pont', 'barrage', 'renforts', 'rare', 'meteo', 'potences'];
  const ETAPES = ['Entrez dans le wagon de marchandises', 'Forcez les caisses', 'Videz les valises des voyageurs', 'À deux : tenez les deux leviers', 'À deux : forcez le coffre', 'À deux : les leviers du wagon blindé', 'À deux : percez la chambre forte', 'Jetez l\'or dans le chariot', 'Sautez sur les chevaux', 'Sifflez les chevaux, ou pillez encore !'];

  // hauteur du sol sous un personnage ; null = le vide. perdu : nombre de wagons détachés en queue
  function appui(x, y, z, perdu = 0) {
    if (Math.abs(z) > 1.62 || x < WAGONS[perdu].x0 || x > CABINE.x1) return null;
    const w = WAGONS.find((q) => x <= q.x1 + (q.i < 6 ? (WAGONS[q.i + 1].x0 - q.x1) / 2 : 0)) || WAGONS[6];
    if (w.type === 'loco') return CABINE.y; if (w.type === 'tender') return TENDER_Y;
    if (w.ferme && x > w.x0 + BALCON && x < w.x1 - BALCON) return y > TOIT - 0.55 ? TOIT : SOL; return SOL;
  }
  const dedans = (x, y) => y < TOIT - 0.55 && WAGONS.some((w) => w.ferme && x > w.x0 + BALCON - 0.1 && x < w.x1 - BALCON + 0.1);
  const abrite = (x, y) => dedans(x, y) || (x > CABINE.x0 && x < CABINE.x1);

  // ─── Déplacement d'un personnage : même calcul sur le serveur et sur le téléphone du joueur ───
  const nouveau = (x, z = 0) => ({ x, y: SOL, z, vx: 0, vy: 0, vz: 0, cap: 0, pose: 0, n: null, veut: 9, air: 0 });
  // R : { portes, perdu, vent } · c : { x, y, n (appuis sur Sauter), b (se baisser) } · lourd : porte un sac
  function bouger(j, c, R, dt, lourd) {
    if (j.n == null) j.n = c.n || 0; if ((c.n || 0) !== j.n) { j.n = c.n || 0; j.veut = 0; } j.veut += dt;
    const l = Math.hypot(c.x || 0, c.y || 0), k = l > 0.12 ? Math.min(1, l) / l : 0, bas = !!c.b && j.pose !== POSE.air, vmax = bas ? 2.4 : lourd ? 4.3 : 6.2, ax = j.pose === POSE.air ? 14 : 44;
    j.vx = vers(j.vx, (c.x || 0) * k * vmax, ax * dt); j.vz = vers(j.vz, (c.y || 0) * k * vmax * 0.75, ax * dt); if (l > 0.2) j.cap = Math.atan2(-(c.y || 0), c.x || 0);
    const haut = j.y > TOIT - 0.6; let nx = j.x + j.vx * dt + (haut ? (R.vent || 0) * dt * -0.5 : 0), nz = j.z + j.vz * dt + (haut ? (R.vent || 0) * dt * 0.7 * (bas ? 0.15 : 1) : 0);
    // cloisons et portes
    if (j.y < TOIT - 0.55) for (const p of PORTES) if (R.portes[p.id] !== 1 && (j.x < p.x) !== (nx < p.x)) { nx = p.x + (j.x < p.x ? -0.02 : 0.02); j.vx = 0; } else if (R.portes[p.id] === 1 && Math.abs(nx - p.x) < 0.25 && Math.abs(nz) > 0.62) { if ((j.x < p.x) !== (nx < p.x)) nx = j.x; else nz = borne(nz, -0.62, 0.62); }
    const s1 = appui(nx, j.y, 0, R.perdu); if (s1 != null && s1 > j.y + 0.45) { nx = j.x; j.vx = 0; } if (nx > CABINE.x1 - 0.35) nx = CABINE.x1 - 0.35;
    // on ne tombe pas du toit en marchant : seulement en sautant, ou bousculé
    const bord = dedans(nx, j.y) ? (nx > WAGONS[2].x0 && nx < WAGONS[2].x1 ? 0.66 : nx > WAGONS[4].x0 + 5.2 && nx < WAGONS[4].x0 + 7.6 && nz < 0 ? 0.35 : 1.1) : haut ? 1.38 : 1.3; if (j.pose !== POSE.air || !j.dehors) { if (Math.abs(nz) > bord && !(j.pose === POSE.air && Math.abs(j.z) > bord)) { nz = Math.sign(nz) * bord; j.vz = 0; } }
    if (R.perdu < 7 && nx < WAGONS[R.perdu].x0 + 0.25 && j.x >= WAGONS[R.perdu].x0) nx = WAGONS[R.perdu].x0 + 0.25;
    j.x = nx; j.z = nz; const s = appui(j.x, j.y, j.z, R.perdu);
    if (j.pose !== POSE.air) { if (s == null || j.y > s + 0.25) { j.pose = POSE.air; j.air = 0; } else { j.y = s; j.pose = bas ? POSE.baisse : POSE.sol; } }
    if (j.pose === POSE.air) { j.air += dt; } if (j.veut < 0.16 && (j.pose !== POSE.air || (j.air < 0.12 && j.vy <= 0))) { j.vy = lourd ? 6 : 7; j.pose = POSE.air; j.air = 1; j.veut = 9; j.sauts = (j.sauts || 0) + 1; }
    if (j.pose === POSE.air) { const h = dedans(j.x, j.y) ? TOIT - 2 : 99; j.vy -= G * dt; j.y += j.vy * dt; if (j.y > h) { j.y = h; j.vy = Math.min(0, j.vy); } const q = appui(j.x, j.y + 0.3, j.z, R.perdu); if (q != null && j.y <= q && j.vy <= 0 && j.y > q - 0.9) { j.y = q; j.vy = 0; j.pose = POSE.sol; } }
    return j;
  }

  // ═══ La partie ═══
  function creerBraquage({ ids, robots = [], duree = 420, essai = false, hasard = Math.random, niveau = 'normal', depart = 0 }) {
    const R = hasard, un = (l) => l[Math.floor(R() * l.length)], entre = (a, b) => a + R() * (b - a), tous = [...ids, ...robots], nb = tous.length, dur = { facile: 0.7, normal: 1, difficile: 1.35 }[niveau] || 1;
    const V0 = 20, TOTAL = duree * V0, S = { t: -depart, dist: 0, v: V0, gaz: 0.57, total: TOTAL, portes: PORTES.map((p) => (p.leviers ? 2 : 0)), perdu: 0, vent: 0, ciel: 'couchant', butin: 0, stats: { coffres: 0, gardes: 0, releves: 0, sacs: 0 }, evts: [], fini: null, evasion: 0, pieces: [], alerte: null, etapes: ETAPES.slice(0, 9).map(() => false), chariot: 0, sifflet: false };
    const J = new Map(), gardes = [], sacs = [], coffres = [], chevaux = []; let nid = 1, prochain = essai ? 1e9 : 26, sac = [], tic = 0;
    const dire = (e, o = {}) => S.evts.push({ e, t: S.t, ...o });
    tous.forEach((id, i) => { const j = nouveau(2.2 + (i % 4) * 1.6, i % 2 ? 0.7 : -0.7); Object.assign(j, { id, i, robot: robots.includes(id), pv: 3, cmd: { x: 0, y: 0, n: 0 }, acte: 0, sac: 0, prog: 0, tir: 0, sonne: 0, bilan: { butin: 0, gardes: 0, releves: 0, coffres: 0 } }); J.set(id, j); });
    const coffre = (w, dx, z, type, o = {}) => { const c = { id: coffres.length, w, x: WAGONS[w].x0 + dx, z, y: WAGONS[w].type === 'plat' ? SOL : SOL, type, duo: false, duree: 2.2, prog: 0, ouvert: false, ...o }; coffres.push(c); return c; };
    coffre(0, 5.6, 0.75, 'caisse'); coffre(0, 9.4, -0.75, 'caisse'); coffre(1, 3.4, -0.85, 'caisse'); coffre(1, 5.6, 0.9, 'caisse'); coffre(1, 8.6, -0.9, 'caisse'); coffre(1, 11, 0.85, 'caisse');
    for (let i = 0; i < 6; i++) coffre(2, 2.4 + i * 1.85, i % 2 ? 0.95 : -0.95, 'valise', { duree: 1.6 });
    coffre(3, 3.6, 0.85, 'caisse'); coffre(3, 5.6, -0.9, 'caisse'); const COFFRE = coffre(3, 9.2, -0.7, 'coffre', { duo: true, duree: 7 }); coffre(3, 11.4, 0.85, 'caisse'); coffre(4, 3.2, -0.85, 'caisse'); const FORTE = coffre(4, 6.4, -0.6, 'forte', { duo: true, duree: 14 }); const nFixes = coffres.length;
    const garde = (x, y, z, o = {}) => { const g = { id: nid++, x, y, z, cap: Math.PI, pv: 2, etat: 0, t: entre(0.4, 1.4), cible: null, calme: 0, type: 0, base: x, ...o }; gardes.push(g); return g; };
    const poster = () => { garde(WAGONS[1].x0 + 9, SOL, 0.4); garde(WAGONS[2].x0 + 11, SOL, 0); garde(WAGONS[3].x0 + 7, SOL, 0.5); garde(WAGONS[4].x0 + 9, SOL, -0.4, { pv: 3, type: 1 }); garde(WAGONS[4].x0 + 11.4, SOL, 0.5); if (nb > 3) { garde(WAGONS[2].x0 + 6, TOIT, 0); garde(WAGONS[3].x0 + 10, TOIT, 0.3); } if (nb > 5) { garde(WAGONS[1].x0 + 11, SOL, -0.4); garde(WAGONS[4].x0 + 5, TOIT, 0); } };
    if (essai) garde(WAGONS[1].x0 + 9, SOL, 0.4); else poster();

    const actifs = () => [...J.values()].filter((j) => j.pose !== POSE.terre && j.pose !== POSE.absent && j.pose !== POSE.cheval && j.pose !== POSE.chute);
    const murs = (a, b, ya, yb) => (Math.abs(ya - yb) > 1.3) || (dedans(a, ya) !== dedans(b, yb) && !PORTES.some((p) => S.portes[p.id] === 1 && (a - p.x) * (b - p.x) < 0 && !murs2(a, b, p))) || (ya < TOIT - 0.55 && murs2(a, b, null));
    function murs2(a, b, sauf) { return PORTES.some((p) => p !== sauf && S.portes[p.id] !== 1 && (a - p.x) * (b - p.x) < 0); }
    const gagner = (j, sorte, val, x, y, z) => { S.butin += val; if (j) j.bilan.butin += val; dire('butin', { id: j?.id, sorte, val, x, y, z }); };
    const poserSac = (x, y, z, sorte, val) => { const s = { id: nid++, x, y, z, sorte, val, porteur: null, repos: 0.5 }; sacs.push(s); return s; };
    const lacher = (j) => { const s = sacs.find((q) => q.id === j.sac); if (s) { s.porteur = null; s.x = j.x; s.z = borne(j.z, -1, 1); s.y = appui(j.x, j.y, 0, S.perdu) ?? SOL; s.repos = 0.6; } j.sac = 0; };
    function blesser(j, n, raison, dx = 0) {
      if ([POSE.terre, POSE.absent, POSE.cheval, POSE.chute].includes(j.pose) || j.grace > S.t) return; j.pv -= essai ? 0 : n; j.sonne = 0.55; j.grace = S.t + 1.1; j.vx = dx; j.prog = 0; dire('touche', { id: j.id, raison });
      if (j.pose === POSE.conduit) j.pose = POSE.sol; if (j.pv <= 0) { j.pv = 0; lacher(j); j.pose = POSE.terre; j.saigne = 32; j.grimpe = null; dire('terre', { id: j.id }); }
    }
    function tomber(j, raison) { if ([POSE.absent, POSE.cheval, POSE.chute].includes(j.pose)) return; const s = sacs.find((q) => q.id === j.sac); if (s) { sacs.splice(sacs.indexOf(s), 1); j.sac = 0; dire('perdu', { id: j.id, val: s.val }); } j.pose = POSE.chute; j.retour = S.t + 6.5; j.chuteT = S.t; j.grimpe = null; dire('tombe', { id: j.id, raison }); }

    // ─── Ce que le bouton Action ferait ici ───
    function contexte(j) {
      if (j.pose === POSE.conduit) return { a: 12 }; if ([POSE.air, POSE.terre, POSE.absent, POSE.cheval, POSE.chute, POSE.grimpe].includes(j.pose)) return { a: 0 };
      const pres = (x, z, y, d) => Math.abs(j.y - y) < 0.9 && Math.hypot(j.x - x, (j.z - z) * 0.8) < d;
      for (const o of J.values()) if (o !== j && o.pose === POSE.terre && pres(o.x, o.z, o.y, 1.5)) return { a: 9, o };
      if (S.attelage && pres(S.attelage.x, 0, SOL, 1.5)) return { a: 11 };
      if (j.sac) { if (S.chariot > 0.95 && pres(CHARGE.x, CHARGE.z, SOL, 1.7)) return { a: 5 }; }
      for (const p of PORTES) if (S.portes[p.id] === 2) for (const s of [-1, 1]) if (pres(p.x - 0.5, s * 1.05, SOL, 0.95)) return { a: 3, p, s };
      let best = null, bd = 9; for (const c of coffres) if (!c.ouvert && c.w >= S.perdu && pres(c.x, c.z, c.y, c.duo ? 1.9 : 1.35) && !j.sac) { const d = Math.hypot(j.x - c.x, j.z - c.z); if (d < bd) { bd = d; best = c; } } if (best) return { a: best.duo ? 2 : 1, c: best };
      if (!j.sac) for (const s of sacs) if (!s.porteur && s.repos <= 0 && pres(s.x, s.z, s.y, 1.25)) return { a: 4, s };
      for (const p of PORTES) if (S.portes[p.id] === 0 && pres(p.x, 0, SOL, 1.1)) return { a: 8, p };
      if (j.x > CABINE.x0 + 1.1) { if (![...J.values()].some((o) => o.pose === POSE.conduit)) return { a: 10 }; if (S.etapes[6] && !S.sifflet) return { a: 13 }; }
      for (const e of ECHELLES) { if (e.trappe === 3 && S.portes[PORTES.find((p) => p.w === 3).id] !== 1) continue; if (pres(e.a[0], e.z, e.a[1], 0.95)) return { a: 6, e }; if (pres(e.b[0], e.z * 0.6, e.b[1], 1)) return { a: 7, e }; }
      return { a: 0 };
    }
    const ouvrir = (c, qui) => {
      c.ouvert = true; c.prog = 1; S.stats.coffres++; for (const j of qui) j.bilan.coffres++; dire('coffre', { c: c.id, sorte: c.type, ids: qui.map((j) => j.id), x: c.x, y: c.y, z: c.z });
      const val = (s) => Math.round(entre(BUTINS[s][1], BUTINS[s][2]) / 10) * 10;
      if (c.type === 'caisse') { if (R() < 0.3) poserSac(c.x, c.y, c.z * 0.5, 'argent', val('argent')); else gagner(qui[0], 'pieces', val('pieces'), c.x, c.y, c.z); } else if (c.type === 'valise') gagner(qui[0], 'bijoux', val('bijoux'), c.x, c.y, c.z);
      else if (c.type === 'coffre') for (const k of [-0.7, 0.7]) poserSac(c.x + k, c.y, 0.3, 'argent', val('argent')); else if (c.type === 'forte') { const n = Math.max(3, Math.min(8, nb + 2)); for (let i = 0; i < n; i++) poserSac(c.x + 1.2 + (i % 4) * 0.62, c.y, i < 4 ? -0.55 : 0.25, 'lingot', val('lingot')); }
      else if (c.type === 'rare') for (const j of [qui[0]]) gagner(j, 'rare', val('rare'), c.x, c.y, c.z);
    };

    function agir(j, dt, tenus) {
      const k = contexte(j), c = !!j.cmd.c, front = c && !j.cAvant; j.acte = k.a; if (!c || j.sonne > 0) { j.cAvant = c; j.prog = 0; if (!c) j.lache = true; return; } j.cAvant = c;
      switch (k.a) {
        case 1: case 2: (tenus.get(k.c) || tenus.set(k.c, []).get(k.c)).push(j); j.occupe = 1; break;
        case 3: { const q = k.p.id * 2 + (k.s > 0 ? 1 : 0); tenus.leviers.add(q); (tenus.quiL[k.p.id] = tenus.quiL[k.p.id] || []).push(j); j.occupe = 2; j.x += (k.p.x - 0.55 - j.x) * Math.min(1, dt * 8); j.z += (k.s * 0.98 - j.z) * Math.min(1, dt * 8); j.cap = 0; j.prog = 0.5; break; }
        case 9: j.occupe = 3; j.prog += dt / 2.2; k.o.saigne += dt; j.cap = Math.atan2(-(k.o.z - j.z), k.o.x - j.x); if (j.prog >= 1) { j.prog = 0; k.o.pose = POSE.sol; k.o.pv = 2; k.o.grace = S.t + 2; S.stats.releves++; j.bilan.releves++; dire('releve', { id: k.o.id, par: j.id }); } break;
        case 11: tenus.attelage.push(j); j.occupe = 1; break;
        default: if (!front) return;
          if (k.a === 4) { k.s.porteur = j.id; j.sac = k.s.id; dire('sac', { id: j.id, sorte: k.s.sorte, val: k.s.val }); }
          if (k.a === 5) { const s = sacs.find((q) => q.id === j.sac); sacs.splice(sacs.indexOf(s), 1); j.sac = 0; S.stats.sacs++; gagner(j, s.sorte, s.val, CHARGE.x, 1, 3); dire('charge', { id: j.id, sorte: s.sorte }); }
          if (k.a === 6 || k.a === 7) { const de = k.a === 6 ? k.e.a : k.e.b, a = k.a === 6 ? k.e.b : k.e.a; j.pose = POSE.grimpe; j.grimpe = { t: 0, d: 0.75, de, a, z: k.e.z, z0: j.z, trappe: k.e.trappe != null }; j.vx = j.vz = j.vy = 0; dire('grimpe', { id: j.id }); }
          if (k.a === 8) { S.portes[k.p.id] = 1; dire('porte', { p: k.p.id, x: k.p.x }); }
          if (k.a === 10) { j.pose = POSE.conduit; dire('conduit', { id: j.id }); } if (k.a === 12) { j.pose = POSE.sol; } if (k.a === 13) { S.sifflet = true; dire('siffler', { id: j.id }); evader(); }
      }
    }
    function tirer(j) {
      if (j.tir > S.t || j.sac || j.sonne > 0) return; j.tir = S.t + 0.4; let but = null, bd = 17;
      for (const g of gardes) { if (g.etat === 3 || (g.cheval ? dedans(j.x, j.y) : murs(j.x, g.x, j.y, g.y))) continue; const dx = g.x - j.x, d = Math.hypot(dx, g.z - j.z); if (d < bd && (Math.sign(dx) === Math.sign(Math.cos(j.cap)) || d < 3)) { bd = d; but = g; } }
      const b = S.pieces.find((p) => p.type === 'barrage' && !p.casse); if (!but && b && !dedans(j.x, j.y)) { const bx = b.D - S.dist; if (bx - AVANT < 150) { j.cap = 0; b.pv -= 1; dire('tir', { id: j.id, x: bx, y: 1.5, z: 0, but: 1 }); if (b.pv <= 0) { b.casse = true; b.casseT = S.t; dire('explose', { x: bx }); S.alerte = null; } return; } }
      if (!but) { dire('tir', { id: j.id, x: j.x + Math.cos(j.cap) * 14, y: j.y + 1.3, z: j.z - Math.sin(j.cap) * 14 }); return; }
      j.cap = Math.atan2(-(but.z - j.z), but.x - j.x); but.calme = 1.6; if (but.etat === 2) { but.etat = 1; but.t = Math.max(but.t, 0.8); }
      if (bd < 1.6) { but.pv -= 2; dire('poing', { id: j.id, g: but.id, x: but.x, y: but.y + 1.4, z: but.z }); } else { const ok = R() < 0.82; if (ok) but.pv--; dire('tir', { id: j.id, x: but.x, y: but.y + 1.2, z: but.z, but: ok ? 1 : 0, g: but.id }); }
      if (but.pv <= 0) { but.etat = 3; but.t = 5; S.stats.gardes++; j.bilan.gardes++; dire('neutralise', { id: j.id, g: but.id, x: but.x, y: but.y, z: but.z }); if (!essai && !but.cheval && R() < (but.type === 1 ? 0.9 : 0.25)) poserSac(but.x, but.y, borne(but.z, -0.9, 0.9), 'argent', Math.round(entre(BUTINS.argent[1], BUTINS.argent[2]) / 10) * 10); }
    }

    function jouerGarde(g, dt) {
      g.t -= dt; g.calme = Math.max(0, g.calme - dt); if (g.etat === 3) return; if (g.w0 && WAGONS[S.perdu].x0 > g.x) { g.etat = 3; g.t = 0; return; }
      if (g.cheval) { g.x += (g.vise0 - g.x) * dt * 0.8; g.z += (-4.6 - g.z) * dt; g.vise0 += Math.sin(S.t * 0.7 + g.id) * dt * 1.4; if (S.t > g.fin) { g.x -= dt * 14; if (g.x < -30) g.etat = 3, g.t = 0; return; } }
      let but = null, bd = g.cheval ? 20 : 13; for (const j of actifs()) { if (g.cheval ? dedans(j.x, j.y) : murs(g.x, j.x, g.y, j.y)) continue; const d = Math.hypot(j.x - g.x, j.z - g.z) + (j.pose === POSE.baisse ? 5 : 0); if (d < bd) { bd = d; but = j; } }
      if (!but) { g.etat = 0; if (!g.cheval) { const c = g.base + Math.sin(S.t * 0.4 + g.id * 2) * 1.6; g.cap = Math.cos(S.t * 0.4 + g.id * 2) > 0 ? 0 : Math.PI; g.x += (c - g.x) * dt * 0.8; } return; }
      g.cap = Math.atan2(-(but.z - g.z), but.x - g.x); if (g.etat === 0) { g.etat = 1; g.t = entre(0.5, 1) / dur; dire('alerte', { g: g.id }); }
      if (g.etat === 1 && g.t <= 0 && !g.calme) { g.etat = 2; g.t = 0.75 / dur; g.cible = but.id; g.px = but.x; g.pz = but.z; }
      else if (g.etat === 2) { const j = J.get(g.cible); if (g.t > 0.32 && j) { g.px = j.x; g.pz = j.z; } if (g.t <= 0) { g.etat = 1; g.t = entre(1.5, 2.5) / dur; if (!j) return; const rate = j.pose === POSE.baisse || j.pose === POSE.air || Math.hypot(j.x - g.px, j.z - g.pz) > 0.75 || murs(g.x, j.x, g.y, j.y) && !g.cheval; dire('feu', { g: g.id, x: rate ? g.px : j.x, y: j.y + (rate ? 1.75 : 1.2), z: rate ? g.pz + 0.3 : j.z, but: rate ? 0 : 1 }); if (!rate) blesser(j, 1, 'balle'); } }
    }

    // ─── Événements : tirés d'un sac mélangé, jamais deux fois le même de suite ───
    function evenement(force) {
      if (!sac.length) { sac = EVENEMENTS.filter((e) => e !== 'detache' || S.perdu < 2); for (let i = sac.length - 1; i > 0; i--) { const k = Math.floor(R() * (i + 1)); [sac[i], sac[k]] = [sac[k], sac[i]]; } if (sac[0] === S.dernier) sac.push(sac.shift()); }
      const e = force || sac.shift(); S.dernier = e; const x = [...J.values()].filter((j) => j.pose < 8).map((j) => j.x), m = x.length ? x.reduce((a, b) => a + b) / x.length : 30, n = Math.max(2, Math.round((1 + nb * 0.45) * dur)), piece = (type, avance, L, o = {}) => { const p = { id: nid++, type, D: S.dist + AVANT + S.v * avance, x: AVANT + S.v * avance, L, ...o }; S.pieces.push(p); return p; };
      let texte = '', aide = '', fin = 6;
      if (e === 'gardes') { const w = WAGONS[borne(WAGONS.findIndex((q) => m < q.x1) + (R() < 0.5 ? 0 : 1), Math.max(1, S.perdu), 4)]; for (let i = 0; i < n; i++) garde(entre(w.x0 + 2, w.x1 - 2), TOIT, entre(-0.8, 0.8), { t: 1.6 }); texte = 'Des gardes sur le toit !'; aide = 'Tirez, ou baissez-vous quand ils visent'; }
      if (e === 'tunnel') { const p = piece('tunnel', 6, 90); fin = 6 + (90 + AVANT) / S.v; texte = 'Tunnel !'; aide = 'Sur les toits : baissez-vous'; p.passe = {}; }
      if (e === 'potences') { for (let i = 0; i < 3; i++) piece('potence', 5 + i * 2.2, 0.6).passe = {}; fin = 5 + AVANT / S.v + 5; texte = 'Potences basses !'; aide = 'Sur les toits : baissez-vous à chaque passage'; }
      if (e === 'detache') { if (S.perdu >= 2 || S.attelage) return; S.attelage = { x: (WAGONS[S.perdu].x1 + WAGONS[S.perdu + 1].x0) / 2, w: S.perdu, fin: S.t + 14, prog: 0 }; fin = 14; texte = 'L\'attelage lâche !'; aide = `Quittez le dernier wagon, ou tenez l'attelage à deux`; }
      if (e === 'pont') { piece('pont', 8, 130, { secousse: 0 }); fin = 8 + (130 + AVANT) / S.v; texte = 'Pont fragile !'; aide = 'Le conducteur ralentit, les autres s\'accroupissent'; }
      if (e === 'barrage') { const p = piece('barrage', 11, 3); p.pv = p.pv0 = 3 + nb * 2; fin = 11; texte = 'Barrage sur la voie !'; aide = 'Montez sur un toit et tirez vers l\'avant'; }
      if (e === 'renforts') { for (let i = 0; i < n; i++) { const b = borne(m + (i - n / 2) * 3.5, 4, AVANT - 6); garde(-14 - i * 3, 0, -6, { cheval: true, vise0: b, type: 2, t: 3, fin: S.t + 26 }); } texte = 'Des renforts à cheval !'; aide = 'Ils longent le train : abritez-vous ou tirez'; }
      if (e === 'rare') { const w = un([1, 2, 3].filter((i) => i >= S.perdu && (i < 3 || S.etapes[3]))) || 2; const c = coffre(w, 7 + entre(-1.5, 1.5), -0.1, 'rare', { duo: nb > 1, duree: 5, fin: S.t + 60 }); fin = 7; S.evts.push({ e: 'rare', t: S.t, x: c.x }); texte = 'Un coffre rare !'; aide = `Il brille dans ${w === 2 ? 'la voiture des voyageurs' : `le wagon de marchandises`} : à deux, vite`; }
      if (e === 'meteo') { const c = un(['sable', 'orage', 'nuit'].filter((q) => q !== S.ciel)); S.ciel = c; S.cielFin = S.t + 38; texte = { sable: 'Tempête de sable !', orage: 'L\'orage éclate !', nuit: 'La nuit tombe' }[c]; aide = c === 'nuit' ? 'Les gardes voient moins loin' : 'Le vent pousse sur les toits : accroupissez-vous'; }
      S.alerte = { type: e, texte, aide, fin: S.t + fin }; dire('evenement', { type: e, texte, aide });
    }
    // chaque grande étape réveille des gardes dans le wagon suivant : pendant que les uns forcent, les autres couvrent
    function vague(i) { const w = WAGONS[i === 3 ? 3 : 4], n = Math.max(1, Math.round((0.6 + nb * 0.4) * dur)); for (let k = 0; k < n; k++) { const toit = i === 6 && k % 2; garde(toit ? entre(w.x0 + 3, w.x1 - 3) : i === 4 ? WAGONS[3].x1 + entre(-0.6, 0.2) : w.x1 - entre(1.3, 3), toit ? TOIT : SOL, entre(-0.7, 0.7), { t: 1.5 + k * 0.5, type: k % 4 === 3 ? 1 : 0, pv: k % 4 === 3 ? 3 : 2 }); } dire('vague', { n }); }
    function evader() { if (S.evasion) return; S.evasion = S.t; S.alerte = null; const l = tous.map((id) => J.get(id)), n = l.length; l.forEach((j, i) => { const p = [0, 1, 2, 3, 4].filter((w) => w >= S.perdu).map((w) => (WAGONS[w].x1 + WAGONS[w + 1].x0) / 2), x = p[(p.length - 1 - (i % p.length))] + (i >= p.length ? (i % 2 ? 2.4 : -2.4) : 0); chevaux.push({ id: i, x: x - 60 - i * 2, cx: x, z: 3.1, pris: null }); void n; }); dire('evasion', {}); S.finA = S.t + 42; }

    function jouerPieces(dt) {
      for (const p of S.pieces) { p.x = p.D - S.dist; }
      for (const p of S.pieces) {
        if (p.type === 'tunnel' || p.type === 'potence') for (const j of J.values()) { if (j.y < TOIT - 0.5 && !(j.y > 2.4 && j.x > WAGONS[5].x0 && j.x < WAGONS[5].x1 && false)) continue; if (![POSE.sol, POSE.air, POSE.grimpe, POSE.action].includes(j.pose)) continue; if (j.x > p.x && j.x < p.x + p.L + 0.8 && !((p.passe[j.id] || 0) > S.t)) { p.passe[j.id] = S.t + 2.2; blesser(j, 1, p.type, -7); if (j.pose !== POSE.terre) j.force = S.t + 1.4; } }
        if (p.type === 'pont') { const dessus = p.x < AVANT && p.x + p.L > 0; if (dessus) { const vite = S.v > 15.5; p.danger = vite ? 1 : 0; p.secousse -= dt; if (vite && p.secousse <= 0) { p.secousse = 1.7; dire('secousse', {}); for (const j of actifs()) if (j.pose === POSE.sol && !abrite(j.x, j.y)) { blesser(j, R() < 0.5 ? 1 : 0, 'secousse', entre(-3, 3)); if (R() < 0.12 && j.y > 3 && !essai) tomber(j, 'pont'); } } } }
        if (p.type === 'barrage' && !p.casse && p.x <= AVANT) { p.casse = true; p.casseT = S.t; const perte = Math.round(S.butin * 0.08 / 10) * 10; S.butin -= perte; dire('collision', { perte, x: p.x }); for (const j of actifs()) blesser(j, 1, 'collision', 6); }
      }
      S.pieces = S.pieces.filter((p) => p.x + p.L > -90);
    }

    // ─── Les robots : une bande qui aide vraiment, surtout quand il faut être deux ───
    function penser(j) {
      const c = j.cmd; c.x = 0; c.y = 0; c.c = false; c.d = false; c.b = false; if (j.pose === POSE.terre || j.pose >= 7) return; const humains = [...J.values()].filter((o) => !o.robot);
      const aller = (x, z, d = 0.6) => { const dx = x - j.x; let ok = Math.abs(dx) < d; c.x = ok ? 0 : borne(dx * 1.5, -1, 1); if (dedans(j.x, j.y) && !ok && PORTES.some((p) => Math.abs(j.x - p.x) < 1.2)) z = 0; c.y = Math.abs(z - j.z) < 0.18 ? 0 : borne((z - j.z) * 2, -1, 1); const p = PORTES.find((q) => S.portes[q.id] === 0 && Math.abs(q.x - j.x) < 1.15 && Math.sign(q.x - j.x) === Math.sign(dx)); if (!ok && p && j.y < 3) { c.y = borne(-j.z * 2, -1, 1); c.c = tic % 10 < 5; } return ok && Math.abs(z - j.z) < 0.35; };
      if (S.evasion) { const l = chevaux.filter((q) => !q.pris).sort((a, b) => Math.abs(a.cx - j.x) - Math.abs(b.cx - j.x)); let h = l.find((q) => q === j.visee);   /* un robot garde son cheval : en changer sans cesse le bloquait entre deux wagons */ if (!h) { const vises = [...J.values()].filter((o) => o !== j && o.robot && o.visee && o.pose < 7).map((o) => o.visee); h = j.visee = l.find((q) => !vises.includes(q)) || l[0]; } if (j.y > 3 && tic % 12 < 6 && contexte(j).a === 7) { c.c = true; return; } if (h && S.t - S.evasion > 5 + j.i * 0.8) { const gap = [0, 1, 2, 3, 4].map((q) => (WAGONS[q].x1 + WAGONS[q + 1].x0) / 2).sort((a, b) => Math.abs(a - h.cx) - Math.abs(b - h.cx))[0], bx = borne(h.x, gap - 1.4, gap + 1.4); aller(bx, 1.25, 0.4); if (!dedans(j.x, j.y) && j.z > 0.6 && Math.abs(h.x - j.x) < 1.9) { c.y = 1; c.x = borne((h.x - j.x) * 0.6, -1, 1); c.n = (c.n || 0) + (tic % 8 === 0 ? 1 : 0); } } return; }
      const g = gardes.filter((q) => q.etat !== 3 && !(q.cheval ? dedans(j.x, j.y) : murs(j.x, q.x, j.y, q.y))).sort((a, b) => Math.abs(a.x - j.x) - Math.abs(b.x - j.x))[0];
      if (g && Math.abs(g.x - j.x) < 12) { if (g.etat === 2 && g.cible === j.id && g.t < 0.5 && (j.i + g.id) % 3) { c.b = true; return; } if (!j.sac) { j.cap = Math.atan2(-(g.z - j.z), g.x - j.x); c.d = (tic + j.i * 7) % 24 < 3; if (Math.abs(g.x - j.x) > 6) c.x = Math.sign(g.x - j.x) * 0.5; if (S.t % 5 < 4) return; } }
      const terre = [...J.values()].find((o) => o.pose === POSE.terre && Math.abs(o.y - j.y) < 1 && Math.abs(o.x - j.x) < 45); if (terre) { if (aller(terre.x, terre.z, 0.9) || contexte(j).a === 9) { c.c = true; c.x = c.y = 0; } return; }
      if (S.attelage && j.x < S.attelage.x + 3) { const n = [...J.values()].filter((o) => Math.abs(o.x - S.attelage.x) < 2).length; if (n >= 2 || S.attelage.fin - S.t > 8) { if (aller(S.attelage.x, 0, 0.7)) c.c = true; } else aller(S.attelage.x + 5, 0); return; }
      if (j.sac) { if (S.chariot > 0.9) { if (aller(CHARGE.x, 0.7, 0.5)) c.c = tic % 10 < 5; } else aller(CHARGE.x - 6, 0); return; }
      // un joueur tient déjà un levier ou un coffre à deux : on file l'aider
      const aide = [...J.values()].find((o) => o !== j && o.cmd.c && (o.acte === 3 || o.acte === 2) && Math.abs(o.x - j.x) < 40), chef = humains.filter((o) => o.pose < 8).sort((a, b) => b.x - a.x)[0], limite = chef ? chef.x + 9 : 999;
      const pl = PORTES.find((p) => S.portes[p.id] === 2 && p.x < limite + 8 && (p.w === 3 || S.portes[4] === 1)), cible = (l) => l.sort((a, b) => Math.abs(a.x - j.x) - Math.abs(b.x - j.x))[0];
      if (aide?.acte === 3 && pl) { const s = aide.z > 0 ? -1 : 1; if (aller(pl.x - 0.5, s * 1.05, 0.3) || contexte(j).a === 3) { c.c = true; if (Math.abs(j.z - s) < 0.5) c.x = c.y = 0; } return; }
      if (aide?.acte === 2) { const k = coffres.filter((q) => q.duo && !q.ouvert).sort((a, b) => Math.abs(a.x - aide.x) - Math.abs(b.x - aide.x))[0]; if (k) { const s = aide.x < k.x ? 1 : -1; if (aller(k.x + s * 1.1, k.z * 0.6, 0.4) || contexte(j).a === 2) { c.c = true; c.x = c.y = 0; } return; } }
      const sa = cible(sacs.filter((s) => !s.porteur && s.x < limite && (S.chariot > 0.9 || S.etapes[5]) && s.y < 3)); if (sa && [...J.values()].filter((o) => o.robot && !o.sac).sort((a, b) => Math.abs(a.x - sa.x) - Math.abs(b.x - sa.x))[0] === j) { if (aller(sa.x, sa.z, 0.5) || contexte(j).a === 4) c.c = tic % 10 < 5; return; }
      const rob = [...J.values()].filter((o) => o.robot && o.pose < 5), duoR = rob.length > 1 || !humains.length;
      const k = cible(coffres.filter((q) => !q.ouvert && q.w >= S.perdu && q.x < limite && (!q.duo || duoR) && !(q.w === 3 && S.portes[4] === 2) && !(q.w === 4 && S.portes[6] === 2) && !rob.some((o) => o !== j && !q.duo && o.vise === q.id))); 
      if (pl && (!k || k.x > pl.x) && duoR && (!humains.length || chef.x > pl.x - 7)) { const s = rob.indexOf(j) % 2 ? 1 : -1; if (aller(pl.x - 0.5, s * 1.05, 0.3) || (contexte(j).a === 3 && Math.abs(j.z - s) < 0.5)) { c.c = true; c.x = c.y = 0; } return; }
      j.vise = k?.id ?? null; if (k) { const s = k.duo ? (rob.indexOf(j) % 2 ? 1.1 : -1.1) : 0; if (aller(k.x + s, k.z * 0.6, 0.45) || contexte(j).a === (k.duo ? 2 : 1)) { c.c = true; c.x = c.y = 0; } return; }
      if (chef) aller(borne(chef.x - 2 - (j.i % 3) * 1.2, WAGONS[S.perdu].x0 + 1, WAGONS[4].x1 - 2), j.i % 2 ? 0.5 : -0.5, 1.2);
      else aller(CHARGE.x - 3 - j.i, 0, 1);
    }

    function avancer() {
      if (S.fini) return; const dt = DT; S.t += dt; tic++; if (S.t < 0) { S.dist += S.v * dt; for (const j of J.values()) j.n = null; return; } for (const s of sacs) s.repos -= dt;
      const cond = [...J.values()].find((j) => j.pose === POSE.conduit); if (cond) { S.gaz = borne(S.gaz + (cond.cmd.x || 0) * dt * 0.8, 0, 1); } else S.gaz = vers(S.gaz, 0.57, dt * 0.12); S.v = vers(S.v, essai ? V0 : 11 + S.gaz * 16, dt * 2.6); S.dist += S.v * dt; if (essai) S.dist %= 1e6;
      if (S.cielFin && S.t > S.cielFin) { S.ciel = 'couchant'; S.cielFin = 0; } const w = S.ciel === 'sable' ? 2.3 : S.ciel === 'orage' ? 1.4 : 0; S.vent += ((w ? w * Math.sin(S.t * 0.6) : 0) - S.vent) * dt;
      if (tic % 3 === 0) for (const j of J.values()) if (j.robot) penser(j);
      const tenus = new Map(); tenus.leviers = new Set(); tenus.quiL = {}; tenus.attelage = [];
      for (const j of J.values()) {
        j.occupe = 0; j.sonne = Math.max(0, j.sonne - dt);
        if (j.pose === POSE.terre) { j.saigne -= dt; if (j.saigne <= 0) { j.pose = POSE.absent; j.retour = S.t + 14; dire('capture', { id: j.id }); } if (essai) j.pose = POSE.sol; continue; }
        if (j.pose === POSE.chute) { if (S.t - j.chuteT > 1.6) j.pose = POSE.absent; continue; }
        if (j.pose === POSE.absent) { if (S.t > j.retour && !S.evasion) { const w0 = WAGONS[S.perdu]; j.x = w0.type === 'plat' ? w0.x0 + 2.5 : w0.x0 + 0.5; j.y = SOL; j.z = 0; j.vx = j.vy = j.vz = 0; j.pose = POSE.sol; j.pv = Math.max(j.pv, 2); j.grace = S.t + 3; dire('retour', { id: j.id }); } else if (S.evasion && S.t > j.retour) monter(j, chevaux.find((h) => !h.pris)); continue; }
        if (j.pose === POSE.cheval) { continue; }
        if (j.pose === POSE.grimpe) { const q = j.grimpe; q.t += dt / (q.d * (j.sac ? 1.3 : 1)); const k = borne(q.t, 0, 1), m = k < 0.75 ? k / 0.75 : 1, f = q.a[1] > q.de[1] ? borne((k - 0.7) / 0.3, 0, 1) : borne(k / 0.3, 0, 1), v = q.a[1] > q.de[1] ? m : borne((k - 0.2) / 0.8, 0, 1); j.x = q.de[0] + (q.a[0] - q.de[0]) * f; j.y = q.de[1] + (q.a[1] - q.de[1]) * v; j.z += (q.z * (q.a[1] > q.de[1] ? 1 - f * 0.4 : 1) - j.z) * 0.3; j.cap = q.a[0] === q.de[0] ? 0 : (q.a[0] - q.de[0]) * (q.a[1] - q.de[1]) > 0 ? 0 : Math.PI; if (k >= 1) { j.pose = POSE.sol; j.y = appui(j.x, q.a[1], j.z, S.perdu) ?? q.a[1]; j.grimpe = null; j.n = j.cmd.n; } continue; }
        if (j.pose === POSE.conduit) { j.x += (CABINE.x1 - 1 - j.x) * 0.2; j.z += (-0.35 - j.z) * 0.2; j.y = CABINE.y; j.cap = 0; agir(j, dt, tenus); continue; }
        agir(j, dt, tenus); if (j.pose === POSE.grimpe || j.pose === POSE.conduit) continue;
        const c = j.sonne > 0 || (j.force > S.t && j.y > 3) ? { x: 0, y: 0, n: j.cmd.n, b: j.force > S.t } : j.occupe ? { x: 0, y: 0, n: j.cmd.n } : j.cmd; if (S.evasion && c.y > 0.5 && !dedans(j.x, j.y)) j.dehors = true; else if (j.pose !== POSE.air) j.dehors = false;
        bouger(j, c, S, dt, j.sac); if (j.cmd.d && !j.occupe) tirer(j);
        if (S.evasion && j.pose === POSE.air && j.z > 1.7) { const h = chevaux.filter((q) => !q.pris && Math.abs(q.x - j.x) < 2.1).sort((a, b) => Math.abs(a.x - j.x) - Math.abs(b.x - j.x))[0]; if (h && j.z > 2.2 && j.y < 3.4) { monter(j, h); continue; } }
        if (j.y < 0.3 || (j.pose === POSE.air && Math.abs(j.z) > 1.7 && j.y < 0.6)) tomber(j, S.evasion ? 'rate' : 'vide'); if (j.x < WAGONS[S.perdu].x0) tomber(j, 'wagon');
        if (j.sac) { const s = sacs.find((q) => q.id === j.sac); if (s) { s.x = j.x; s.y = j.y; s.z = j.z; } else j.sac = 0; }
      }
      // coffres : la jauge avance si assez de mains la tiennent, et redescend sinon
      for (const c of coffres) { if (c.ouvert) continue; if (c.fin && S.t > c.fin) { c.ouvert = true; c.vide = true; continue; } const q = tenus.get(c) || [], ok = q.length >= (c.duo && nb > 1 ? 2 : 1); c.mains = q.length; if (ok) { c.prog += (dt / c.duree) * (c.duo ? 1 + (q.length - 2) * 0.35 : 1); for (const j of q) { j.prog = c.prog; j.cap = Math.atan2(-(c.z - j.z), c.x - j.x); } if (c.prog >= 1) ouvrir(c, q); } else { c.prog = Math.max(0, c.prog - dt * 0.12); for (const j of q) { j.prog = c.prog; j.cap = Math.atan2(-(c.z - j.z), c.x - j.x); } } }
      S.tenus = tenus.leviers; for (const p of PORTES) if (S.portes[p.id] === 2) { const deux = tenus.leviers.has(p.id * 2) && tenus.leviers.has(p.id * 2 + 1); p.deux = 0; S.lev = S.lev || {}; S.lev[p.id] = deux || (nb < 2 && tenus.quiL[p.id]) ? (S.lev[p.id] || 0) + dt : 0; if (S.lev[p.id] > 0.8) { S.portes[p.id] = 1; dire('leviers', { p: p.id, x: p.x, ids: tenus.quiL[p.id].map((j) => j.id) }); } }
      if (S.attelage) { const a = S.attelage; if (tenus.attelage.length >= Math.min(2, nb)) { a.prog += dt / 3; for (const j of tenus.attelage) j.prog = a.prog; if (a.prog >= 1) { S.attelage = null; S.alerte = null; dire('attelage', { x: a.x }); gagner(null, 'pieces', 500, a.x, 2, 0); } } if (S.attelage && S.t > a.fin) { S.attelage = null; S.perdu = a.w + 1; dire('detache', { w: a.w }); for (const j of J.values()) if (j.pose < 7 && j.x < WAGONS[S.perdu].x0 - 0.4) tomber(j, 'wagon'); for (let i = sacs.length - 1; i >= 0; i--) if (!sacs[i].porteur && sacs[i].x < WAGONS[S.perdu].x0) sacs.splice(i, 1); for (const g of gardes) if (g.x < WAGONS[S.perdu].x0) { g.etat = 3; g.t = 0; } } }
      for (const g of gardes) jouerGarde(g, dt); for (let i = gardes.length - 1; i >= 0; i--) if (gardes[i].etat === 3 && gardes[i].t <= 0) gardes.splice(i, 1);
      jouerPieces(dt); if (essai) { if (!gardes.length && tic % 90 === 0) garde(WAGONS[1].x0 + 9, SOL, 0.4); for (const c of coffres) if (c.ouvert && !c.re) c.re = S.t + 6; else if (c.re && S.t > c.re) { c.re = 0; c.ouvert = false; c.prog = 0; } }
      // étapes du braquage
      const E = S.etapes, ouv = (w, n) => coffres.filter((c) => c.w === w && c.ouvert && !c.vide).length >= n; const passe = (i, v) => { if (v && !E[i]) { E[i] = true; if (!essai) { dire('etape', { i }); if ([3, 4, 5, 6].includes(i)) vague(i); } } };
      passe(0, [...J.values()].some((j) => j.x > WAGONS[1].x0 + 1.4)); passe(1, ouv(1, 2) || S.perdu > 1); passe(2, ouv(2, 2)); passe(3, S.portes[4] === 1); passe(4, COFFRE.ouvert); passe(5, S.portes[6] === 1); passe(6, FORTE.ouvert); passe(7, S.stats.sacs >= Math.min(3, nb + 1)); S.chariot = vers(S.chariot, S.etapes[5] ? 1 : 0, dt / 5);
      if (!essai) { if (!S.evasion) { prochain -= dt; if (prochain <= 0) { evenement(); prochain = entre(19, 27) / (0.8 + dur * 0.2); } if (S.dist > TOTAL) evader(); } if (S.alerte && S.t > S.alerte.fin) S.alerte = null; }
      if (S.evasion) {
        const l = S.t - S.evasion; for (const h of chevaux) { const c = h.cx + Math.sin(S.t * 0.55 + h.id * 1.9) * 2.4; h.x += (c - h.x) * Math.min(1, dt * (h.x < h.cx - 8 ? 0.9 : 1.6)); if (h.pris) h.z += (h.z < 9 && S.t - h.quand > 2 ? 1.1 : 0) * dt; } passe(8, [...J.values()].some((j) => j.pose === POSE.cheval));
        for (const j of J.values()) if (j.pose === POSE.cheval) { const h = chevaux[j.monture]; j.x = h.x; j.y = 1.35; j.z = h.z; j.cap = 0; } const reste = [...J.values()].filter((j) => j.pose !== POSE.cheval);
        if (!reste.length ? !S.dernierA && (S.dernierA = S.t) : S.t > S.finA) { } if ((S.dernierA && S.t > S.dernierA + 3.5) || S.t > S.finA) finir(); void l;
      } else if (!essai && [...J.values()].every((j) => [POSE.terre, POSE.absent].includes(j.pose)) && [...J.values()].some((j) => j.pose === POSE.terre)) { S.mal = (S.mal || 0) + dt; if (S.mal > 4) { S.fini = bilan(false, 'Toute la bande est à terre'); dire('fin', {}); } } else S.mal = 0;
    }
    function monter(j, h) { if (!h || h.pris) { j.retour = S.t + 2; return; } h.pris = j.id; h.quand = S.t; j.monture = h.id; j.pose = POSE.cheval; const s = sacs.find((q) => q.id === j.sac); if (s) { sacs.splice(sacs.indexOf(s), 1); j.sac = 0; gagner(j, s.sorte, s.val, j.x, 2, j.z); } dire('monte', { id: j.id, rate: j.dernierRate }); }
    function finir() { const n = [...J.values()].filter((j) => j.pose === POSE.cheval).length, ok = n >= Math.ceil(nb / 2) && S.butin > 0; S.fini = bilan(ok, ok ? '' : S.butin > 0 ? 'Trop de hors-la-loi sont restés à bord' : 'Vous repartez les poches vides'); dire('fin', {}); }
    const RANGS = [[0, 'Petites frappes'], [5000, 'Bandits de grand chemin'], [11000, 'Bande recherchée'], [17000, 'Terreurs de l\'Ouest'], [24000, 'Légendes du Far West']];
    const bilan = (ok, raison) => { const n = [...J.values()].filter((j) => j.pose === POSE.cheval).length, prime = ok ? Math.round((S.butin * (1 + 0.1 * (n === nb ? 2 : 0) + (S.stats.gardes * 0.01))) / 10) * 10 : 0; return { ok, raison, butin: S.butin, coffres: S.stats.coffres, gardes: S.stats.gardes, releves: S.stats.releves, temps: Math.round(S.t), evades: n, nb, prime, rang: ok ? RANGS.filter((r) => S.butin >= r[0]).pop()[1] : 'Derrière les barreaux', bilans: Object.fromEntries([...J.values()].map((j) => [j.id, j.bilan])) }; };
    const c2 = (v) => Math.round(v * 100) / 100, objectif = () => { if (S.evasion) return 8; const i = S.etapes.findIndex((e, k) => !e && k < 8); return i < 0 ? 9 : i; };

    return {
      S, J, gardes, sacs, coffres, chevaux, nFixes, avancer, evenement, evader, contexte, blesser, tomber, tous,
      retirer(id) { const j = J.get(id); if (!j) return; lacher(j); j.robot = true; },          // un joueur s'en va : un robot prend sa place dans la bande
      rendre(id) { const j = J.get(id); if (j && ids.includes(id)) { j.robot = false; j.cmd = { x: 0, y: 0, n: j.cmd.n }; } },
      commander(id, c) { const j = J.get(id); if (!j || j.robot) return; const v = (x) => borne(Number(x) || 0, -1, 1), ph = j.cmd; ph.x = v(c?.x); ph.y = v(c?.y); ph.n = Math.floor(Number(c?.n)) || 0; ph.b = !!c?.b; ph.c = !!c?.c; ph.d = !!c?.d; },
      objectif, progres: () => Math.round((S.etapes.filter(Boolean).length / S.etapes.length) * 100), restant: () => (S.evasion ? Math.max(0, S.finA - S.t) : Math.max(0, (TOTAL - S.dist) / S.v)),
      // une image de la partie, la plus légère possible
      image() {
        return { t: c2(S.t), d: Math.round(S.dist * 10) / 10, v: c2(S.v), b: S.butin, r: Math.round(this.restant()), a: [...J.values()].filter((j) => ![5, 8, 10].includes(j.pose)).length, o: objectif(), p: this.progres(), ci: S.ciel, w: c2(S.vent), pe: S.perdu, ev: S.evasion ? 1 : 0, ch: c2(S.chariot), po: S.portes, le: [...(S.tenus || [])], at: S.attelage ? [c2(S.attelage.x), Math.round(S.attelage.fin - S.t), c2(S.attelage.prog)] : 0, al: S.alerte ? [S.alerte.type, S.alerte.texte, S.alerte.aide] : 0, gz: c2(S.gaz),
          J: [...J.values()].map((j) => [c2(j.x), c2(j.y), c2(j.z), c2(j.cap), j.occupe ? POSE.action : j.sonne > 0 && j.pose === 0 ? POSE.touche : j.pose, j.pv, j.acte, c2(j.prog), j.sac ? 1 : 0, j.occupe, Math.round(j.saigne || 0), c2(j.vx)]), G: gardes.map((g) => [g.id, c2(g.x), c2(g.y), c2(g.z), c2(g.cap), g.etat, g.type]), K: sacs.filter((s) => !s.porteur).map((s) => [s.id, c2(s.x), c2(s.y), c2(s.z), s.sorte]), C: coffres.map((c) => [c.vide ? 2 : c.ouvert ? 1 : 0, c2(c.prog), c.mains || 0]), X: coffres.slice(nFixes).map((c) => [c.id, c2(c.x), c2(c.z)]), H: chevaux.map((h) => [c2(h.x), c2(h.z), h.pris ? 1 : 0]), P: S.pieces.map((p) => [p.id, p.type, c2(p.x), p.L, p.casse ? 1 : 0, p.pv != null ? c2(Math.max(0, p.pv / p.pv0)) : 0]) };
      },
    };
  }
  return { SOL, TOIT, DT, WAGONS, PORTES, ECHELLES, CABINE, CHARGE, AVANT, QUEUE, TENDER_Y, BALCON, BUTINS, ACTES, POSE, ETAPES, EVENEMENTS, appui, dedans, bouger, nouveau, creerBraquage, borne };
});
