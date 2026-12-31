// 💎 Le Casse du musée : règles et simulation. Tourne sur le SERVEUR, qui a toujours raison.
// image() : ce que montre la télé. prive(id) : ce que voit un seul téléphone. Le gardien ne reçoit que les silhouettes cadrées par SA caméra, les bruits que ses micros entendent et les lasers touchés.
(function (racine) {
  const M = typeof require === 'function' && typeof module !== 'undefined' ? require('./plan.js') : racine.CASSE_PLAN, { borne, piece, pousser, laser, ecartLaser, vueCamera, chemin, CLOTURES, LASERS, CAMERAS } = M;
  const DT = 1 / 30, PI = Math.PI;
  const REGLES = {
    duree: 270, rayon: 0.26, debout: 1.72, bas: 0.95, touche: 0.17,
    vitesse: { max: 3.5, bas: 1.35, lent: 1.15 }, accel: 9,
    // portée d'un bruit, en mètres parcourus par le son de pièce en pièce
    bruit: { bas: 1.2, lent: 1.8, marche: 6, course: 13, choc: 12, chute: 17, laser: 9 },
    commande: { distance: 1.15, duree: 4, memoire: 45 }, vitrine: { distance: 1.55, duree: 9 }, liberer: { distance: 1.35, duree: 3.2, seul: 15 }, immunite: 8,
    sonne: 0.7, chute: 1.3, fuite: [50, 80], sortie: 30, verrouAuto: 9,
    camera: { duree: 13, recharge: 8, brouillee: 5, panne: 6, vitesse: 1.15, viseur: 0.3, arret: 1.75, demarrage: 8 },
    pouvoirs: { verrou: [12, 8], lumiere: [16, 6], alarme: [22, 4], lasers: [20, 8] },     // [recharge, durée] en secondes
  };
  const NIVEAUX = { facile: { n: 0, vit: 0.8, arret: 1.25, cd: 1.2 }, normal: { n: 1, vit: 1, arret: 1, cd: 1 }, difficile: { n: 2, vit: 1.2, arret: 0.85, cd: 0.85 } };
  const ACTES = ['', 'Maintenir la commande', 'Ouvrir la vitrine', 'Libérer', 'Crocheter la cage'];
  // aide à deux : plus il y a de voleurs, plus le gardien est rapide
  const NOMBRE = [1, 1.45, 1.5, 0.95, 0.68, 0.52, 0.44, 0.36], DELIVRER = [1, 1, 1, 1.15, 1.3, 1.5, 1.7, 1.9];
  const ecart = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a)), r2 = (v) => Math.round(v * 100) / 100;

  // ids : joueurs · robots : voleurs tenus par l'ordinateur · gardien : identifiant du gardien (null à l'entraînement) · gardienRobot : gardien tenu par l'ordinateur
  function creerCasse({ ids, robots = [], gardien = null, gardienRobot = false, duree = REGLES.duree, niveau = 'normal', essai = false, alea = Math.random }) {
    const N = NIVEAUX[niveau] || NIVEAUX.normal, R = alea, tirer = (l) => l[Math.floor(R() * l.length)];
    const voleur = (id, i) => { const d = M.DEPARTS[i % 7]; return { id, i, robot: robots.includes(id), x: d[0], z: d[1], cap: -PI / 2, vx: 0, vz: 0, vit: 0, bas: false, pris: false, prog: 0, immun: 0, sonne: 0, chute: 0, sorti: false, acte: 0, prise: 0, pas: 0, choc: 0, jauge: 0, bruit: 0, repere: 0, c: { x: 0, y: 0, a: false, b: false, c: false, h: null }, ia: null, stats: { lasers: 0, bruit: 0, liberes: 0, pris: 0, commandes: 0, temps: 0 } }; };
    const J = [...ids, ...robots].filter((id) => id !== gardien).map(voleur), parId = new Map(J.map((j) => [j.id, j]));
    const surveillant = (id, robot) => ({ id, robot, cam: 0, tp: 0, ti: 0, tz: 1, yaw: 0, inc: 0, zoom: 1, bat: CAMERAS.map(() => 1), panne: CAMERAS.map(() => 0), neige: 0, cd: { verrou: 0, lumiere: 0, alarme: 0, lasers: 0 }, vus: [], arrets: 0, ia: null });
    const G = []; if (gardien != null) G.push(surveillant(gardien, gardienRobot));
    const lasers = LASERS.filter((l) => l.n <= N.n), parPiece = {}; for (const l of lasers) (parPiece[l.p] ||= []).push(l);
    // deux serrures : à chacune, une commande dans l'aile gauche et une dans l'aile droite
    const ordre = M.COMMANDES.map((l) => (R() < 0.5 ? [l[0], l[1]] : [l[1], l[0]])), poser = (n) => ordre.map((l) => ({ ...l[n], tenue: false, prog: 0, active: 0, avant: false })), commandes = poser(0);
    const S = { t: 0, essai, duree, fin: duree, fini: null, evts: [], prives: new Map(), portes: new Map(), lumieres: new Map(), sonneries: new Map(), renfort: new Map(), alertes: new Map(), dec: {}, serrure: 0, vitrine: 0, ouverte: false, dia: { e: 0, j: -1, x: M.DIAMANT.x, z: M.DIAMANT.z }, vol: 0, sortie: 1, sortieT: 0, nbAlertes: 0, nbLasers: 0, bruitTotal: 0, verrouT: 0, commandes, niveau: N.n };
    let murs = []; const evt = (e, o = {}) => S.evts.push({ e, ...o }), secret = (id, e, o = {}) => { let l = S.prives.get(id); if (!l) S.prives.set(id, l = []); if (l.length < 40) l.push({ e, ...o }); };
    const libres = () => J.filter((j) => !j.pris && !j.sorti), dedans = () => J.filter((j) => !j.sorti), refermer = () => { murs = []; for (const k of S.portes.keys()) murs.push(CLOTURES[k]); };
    const phase = (p) => S.t * N.vit + (S.dec[p] || 0), etatLaser = { a: [0, 0, 0], b: [0, 0, 0], on: true, bientot: false };

    // ─── Bruit ─── il se propage de pièce en pièce, par les portes ouvertes ; une porte verrouillée l'étouffe. Chaque caméra a un micro.
    function bruit(x, z, portee, type, i = -1) {
      const j = J[i]; if (j) { j.bruit = Math.max(j.bruit, Math.min(1, portee / 14)); j.stats.bruit += portee; } S.bruitTotal += portee;
      if (!G.length || portee < 2) return; let d = null, f = 0;
      for (const c of CAMERAS) { if (Math.hypot(c.x - x, c.z - z) > portee + 5) continue; d ||= M.distances(x, z, murs); const v = 1 - d[M.caseLibre(c.x, c.z)] / (portee + 5); if (v > f) f = v; }
      // sans micro proche, seuls les gros bruits sont entendus, et mal
      if (f <= 0 && portee >= 9) f = 0.12; if (f <= 0) return; const flou = 2.2 * (1 - f) + 0.3, a = R() * 2 * PI, X = x + Math.cos(a) * flou * R(), Z = z + Math.sin(a) * flou * R();
      for (const g of G) { secret(g.id, 'bruit', { x: r2(X), z: r2(Z), f: r2(f), r: r2(Math.min(4, 0.8 + portee * 0.16)), k: type, p: piece(x, z).id }); if (g.robot) g.ia?.entendre?.(piece(x, z).id, f + portee * 0.03, X, Z); }
    }
    function alerter(p, x, z, type) { S.alertes.set(p, S.t + 5); if (type === 'laser') S.nbAlertes++; for (const g of G) { secret(g.id, 'alerte', { p, x: r2(x), z: r2(z), k: type }); if (g.robot) g.ia?.entendre?.(p, 1.6, x, z); } }

    // ─── Voleurs ───
    function commander(id, c) {
      if (!c) return; const n = (v, a = -1, b = 1) => borne(Number(v) || 0, a, b), g = G.find((q) => q.id === id); if (g && !g.robot) { g.tp = n(c.x); g.ti = n(c.y); if (c.z != null) g.tz = n(c.z, 1, 3); return; }
      const j = parId.get(id); if (!j) return; const q = j.c; q.x = n(c.x); q.y = n(c.y); const l = Math.hypot(q.x, q.y); if (l > 1) { q.x /= l; q.y /= l; } q.a = !!c.a; q.b = !!c.b; q.c = !!c.c; const h = Number(c.h); q.h = Number.isFinite(h) && h > 5 && h < 15 ? h - 10 : null;
    }
    // ce que le gros bouton fait à cet endroit
    function acteDe(j) {
      if (j.pris) return { a: 4 }; if (j.sonne > 0 || j.chute > 0) return { a: 0 };
      let m = null, md = REGLES.liberer.distance; for (const o of J) if (o.pris && o !== j) { const d = Math.hypot(o.x - j.x, o.z - j.z); if (d < md) { md = d; m = o; } } if (m) return { a: 3, o: m };
      if (!S.ouverte) for (let k = 0; k < 2; k++) { const c = commandes[k]; if (Math.hypot(c.x - j.x, c.z - j.z) < REGLES.commande.distance) return { a: 1, k }; }
      if (S.ouverte && S.dia.e === 0 && Math.hypot(M.DIAMANT.x - j.x, M.DIAMANT.z - j.z) < REGLES.vitrine.distance) return { a: 2 }; return { a: 0 };
    }
    function bouger(j) {
      const V = REGLES.vitesse, c = j.c; j.immun = Math.max(0, j.immun - DT); j.choc = Math.max(0, j.choc - DT); j.repere = Math.max(0, j.repere - DT); j.bruit *= 0.965; j.stats.temps += DT;
      if (j.chute > 0) { j.chute -= DT; j.vx *= 0.86; j.vz *= 0.86; } if (j.sonne > 0) j.sonne -= DT;
      const fige = j.pris || j.chute > 0 || j.sonne > 0 || j.sorti || (j.acte && c.a), alarme = S.sonneries.has(piece(j.x, j.z).id); j.bas = !j.pris && (c.b || (j.robot && j.bas2)); let l = Math.hypot(c.x, c.y), m = l > 0.06 ? ((l - 0.06) / 0.94) ** 1.25 : 0;
      let v = fige ? 0 : m * V.max; if (j.bas) v = Math.min(v, V.bas * Math.min(1, m * 1.6)); if (c.c) v = Math.min(v, V.lent * Math.min(1, m * 1.8)); if (S.dia.j === j.i) v *= 0.93; if (alarme) v *= 0.55;
      const tx = l ? (c.x / l) * v : 0, tz = l ? (c.y / l) * v : 0, k = Math.min(1, DT * REGLES.accel); if (j.chute <= 0) { j.vx += (tx - j.vx) * k; j.vz += (tz - j.vz) * k; }
      const x = j.x, z = j.z, vAvant = Math.hypot(j.vx, j.vz); j.x += j.vx * DT; j.z += j.vz * DT; const hit = pousser(j, REGLES.rayon, murs), dx = j.x - x, dz = j.z - z; j.vit = Math.hypot(dx, dz) / DT;
      // on cogne un meuble en courant : gros bruit ; un obstacle bas, et on s'étale
      if (hit && vAvant > 1.9 && j.vit < vAvant * 0.55 && j.choc <= 0) { j.choc = 1.1; if (hit.h < 0.6 && vAvant > 2.6) { j.chute = REGLES.chute; bruit(j.x, j.z, REGLES.bruit.chute, 'chute', j.i); evt('chute', { i: j.i, x: r2(j.x), z: r2(j.z) }); } else { bruit(j.x, j.z, REGLES.bruit.choc, 'choc', j.i); evt('choc', { i: j.i, x: r2(j.x), z: r2(j.z) }); } j.vx *= 0.3; j.vz *= 0.3; }
      if (j.vit > 0.25) { const a = Math.atan2(j.vz, j.vx); j.cap += ecart(j.cap, a) * Math.min(1, DT * 11); } else if (c.h != null && !fige) j.cap += ecart(j.cap, c.h) * Math.min(1, DT * 9);
      // un bruit à chaque pas, selon l'allure et le sol
      j.pas += j.vit * DT; const foulee = j.bas ? 0.55 : 0.5 + j.vit * 0.13; if (j.pas > foulee) { j.pas = 0; const B = REGLES.bruit, q = j.bas ? B.bas : j.vit < 1.25 ? B.lent : j.vit < 2.5 ? B.lent + ((j.vit - 1.25) / 1.25) * (B.marche - B.lent) : B.marche + ((j.vit - 2.5) / 1) * (B.course - B.marche), b = q * M.matSol(j.x, j.z); evt('pas', { i: j.i, x: r2(j.x), z: r2(j.z), f: r2(b / 13) }); bruit(j.x, j.z, b, j.vit > 2.5 ? 'course' : 'pas', j.i); }
    }
    // collision exacte entre chaque faisceau et le corps, debout ou accroupi
    function lasersSur(j) {
      if (j.pris || j.sorti || j.immun > 0) return; const p = piece(j.x, j.z), h = j.bas || j.chute > 0 ? REGLES.bas : REGLES.debout;
      for (const l of parPiece[p.id] || []) { const r = laser(l, phase(l.p), 1, etatLaser); if (!r.on || ecartLaser(r, j.x, j.z, h) > REGLES.touche) continue;
        j.immun = 2.1; j.sonne = REGLES.sonne; j.repere = 4; j.stats.lasers++; S.nbLasers++; evt('laser', { i: j.i, l: l.i, x: r2(j.x), z: r2(j.z), p: p.id }); bruit(j.x, j.z, REGLES.bruit.laser, 'laser', j.i); if (!essai) alerter(p.id, j.x, j.z, 'laser'); return; }
    }
    function lacher(j) { if (S.dia.j !== j.i) return; S.dia = { e: 2, j: -1, x: j.x, z: j.z }; evt('perdu', { x: r2(j.x), z: r2(j.z) }); }
    function arreter(j, g) { j.pris = true; j.prog = 0; j.jauge = 0; j.vx = j.vz = 0; j.stats.pris++; if (g) g.arrets++; lacher(j); evt('pris', { i: j.i, x: r2(j.x), z: r2(j.z) }); }
    function liberer(j, par) { j.pris = false; j.prog = 0; j.jauge = 0; j.immun = REGLES.immunite; j.repere = 0; if (par) par.stats.liberes++; evt('libre', { i: j.i, x: r2(j.x), z: r2(j.z) }); }
    function prendre(j) { const premier = !S.vol; S.dia = { e: 1, j: j.i, x: j.x, z: j.z }; if (!premier) { evt('repris', { i: j.i }); return; }
      S.vol = S.t; S.fin = essai ? 1e9 : S.t + borne(S.fin - S.t, ...REGLES.fuite); S.sortie = tirer([0, 1, 2]); S.sortieT = S.t + REGLES.sortie; S.verrouT = S.t + REGLES.verrouAuto; S.voleur = j.i; evt('vole', { i: j.i, s: S.sortie }); if (!essai) alerter('diamant', 0, -7.4, 'vol'); }

    function agir() {
      for (const c of commandes) c.tenue = false; let ouvreurs = 0; const actifs = libres().length, seul = dedans().length < 2 || actifs < 2;
      for (const j of J) { if (j.sorti) continue; const q = acteDe(j); j.acte = q.a; j.prise = 0; if (!q.a || !j.c.a) { if (j.pris) j.prog = Math.max(0, j.prog - DT * 0.02); continue; }
        if (S.sonneries.has(piece(j.x, j.z).id) && !j.pris) continue;      // une sirène dans les oreilles : impossible de se concentrer
        if (q.a === 1) { commandes[q.k].tenue = true; commandes[q.k].par = j.i; j.stats.commandes += DT; }
        else if (q.a === 2) ouvreurs++;
        else if (q.a === 3) { q.o.aide = S.t; q.o.prog += DT / (REGLES.liberer.duree * DELIVRER[Math.min(7, J.length)]); j.prise = q.o.prog; if (q.o.prog >= 1) liberer(q.o, j); }
        else if (q.a === 4) { j.prog += DT / REGLES.liberer.seul; if (j.prog >= 1) liberer(j); } }
      // les deux commandes se maintiennent en même temps ; s'il ne reste qu'une personne libre, chaque commande garde sa position un moment
      if (!S.ouverte) { const [a, b] = commandes; for (const c of commandes) { c.active = Math.max(0, c.active - DT); if (seul && c.tenue) { c.prog = Math.min(1, c.prog + DT / REGLES.commande.duree); if (c.prog >= 1) { if (c.active <= 0) evt('commande', { x: c.x, z: c.z }); c.active = REGLES.commande.memoire; } } else if (!(a.tenue && b.tenue)) c.prog = Math.max(0, c.prog - DT * 0.7); }
        if (a.tenue && b.tenue) for (const c of commandes) c.prog = Math.min(1, c.prog + DT / REGLES.commande.duree);
        for (const c of commandes) if (c.tenue && !c.avant) evt('levier', { x: c.x, z: c.z }); for (const c of commandes) c.avant = c.tenue;
        if ((a.tenue && b.tenue && a.prog >= 1 && b.prog >= 1) || (a.active > 0 && b.active > 0)) { if (!S.serrure) { S.serrure = 1; commandes.splice(0, 2, ...poser(1)); evt('serrure'); for (const g of G) secret(g.id, 'info', { k: 'serrure' }); } else { S.serrure = 2; S.ouverte = true; evt('ouverte'); for (const g of G) secret(g.id, 'info', { k: 'ouverte' }); } } }
      if (S.ouverte && S.dia.e === 0) { if (ouvreurs) { S.vitrine += (DT / REGLES.vitrine.duree) * (1 + 0.5 * (ouvreurs - 1)); if (S.t > (S.scie || 0)) { S.scie = S.t + 1.1; evt('perce'); bruit(0, -7.4, 5, 'perce'); } } else S.vitrine = Math.max(0, S.vitrine - DT * 0.05);
        if (S.vitrine >= 1) prendre(J.find((j) => j.acte === 2 && j.c.a)); }
      if (S.dia.e === 1) { const j = J[S.dia.j]; S.dia.x = j.x; S.dia.z = j.z; } else if (S.dia.e === 2) for (const j of libres()) if (j.chute <= 0 && j.sonne <= 0 && Math.hypot(j.x - S.dia.x, j.z - S.dia.z) < 0.7) { prendre(j); break; }
      for (const j of J) if (j.acte) j.prise = j.acte === 1 ? commandes[Math.hypot(commandes[0].x - j.x, commandes[0].z - j.z) < 2 ? 0 : 1].prog : j.acte === 2 ? S.vitrine : j.acte === 4 ? j.prog : j.prise;
    }
    function fuite() {
      if (!S.vol) return; if (S.t > S.sortieT) { S.sortie = tirer([0, 1, 2].filter((k) => k !== S.sortie)); S.sortieT = S.t + REGLES.sortie; evt('sortie', { s: S.sortie }); }
      const s = M.SORTIES[S.sortie]; for (const j of libres()) if (Math.hypot(j.x - s.x, j.z - s.z) < 1 || (piece(j.x, j.z).id === s.p && j.z > 8)) { if (S.dia.j === j.i) { j.sorti = true; evt('sorti', { i: j.i, d: 1 }); return finir('voleurs', 'evasion', j.i); } if (essai) continue; j.sorti = true; evt('sorti', { i: j.i, d: 0 }); }
      // les portes se verrouillent une à une, sans jamais enfermer complètement le diamant
      if (!essai && S.t > S.verrouT) { S.verrouT = S.t + REGLES.verrouAuto; const l = M.PORTES.filter((p) => !p.arche && !S.portes.has(p.id)); for (let n = 0; n < 5; n++) { const p = tirer(l), g = M.grille([...murs, CLOTURES[p.id]]); if (chemin(S.dia.x, S.dia.z, s.x, s.z, g)) { verrouiller(p.id, 7); break; } } }
    }
    function verrouiller(k, d) { S.portes.set(k, S.t + d); refermer(); const p = M.PORTES[k]; evt('verrou', { d: k, x: p.x, z: p.z }); for (const j of J) if (!j.sorti) pousser(j, REGLES.rayon, murs); }

    // ─── Gardien ───
    function camera(g, k) { k = Number(k); if (!CAMERAS[k]) return { error: 'Caméra inconnue' }; if (g.panne[k] > 0) return { error: 'Cette caméra redémarre' }; if (k === g.cam) return null; g.cam = k; g.neige = 0.45; g.yaw = 0; g.inc = 0; g.tp = 0; g.ti = 0; g.tz = g.zoom = 1; evt('camera', { c: k }); return null; }
    // pouvoirs : verrou (une porte), lumière, alarme et lasers (une salle)
    function pouvoir(id, k, cible) {
      const g = G.find((q) => q.id === id); if (!g || S.fini) return { error: 'Tu n\'es pas au poste de surveillance' }; const P = REGLES.pouvoirs[k]; if (!P) return { error: 'Commande inconnue' }; if (S.t < REGLES.camera.demarrage && !essai) return { error: 'Les systèmes démarrent' }; if (g.cd[k] > 0) return { error: `Encore ${Math.ceil(g.cd[k])} s de recharge` };
      if (k === 'verrou') { const p = M.PORTES[Number(cible)]; if (!p || p.arche) return { error: 'Touche une porte sur le plan' }; if (S.portes.has(p.id)) return { error: 'Cette porte est déjà verrouillée' }; verrouiller(p.id, P[1]); }
      else { const p = M.PIECE[cible]; if (!p) return { error: 'Touche une salle sur le plan' }; if (k === 'lasers' && !(parPiece[p.id] || []).length) return { error: 'Pas de laser dans cette salle' }; ({ lumiere: S.lumieres, alarme: S.sonneries, lasers: S.renfort })[k].set(p.id, S.t + P[1]); evt(k, { p: p.id, x: p.cx, z: p.cz }); }
      g.cd[k] = P[0] * N.cd; return null;
    }
    const regard = (g) => { const c = CAMERAS[g.cam]; return { x: c.x, y: c.y, z: c.z, cap: c.cap + g.yaw, inc: c.incl + g.inc, demi: Math.atan(Math.tan(M.CHAMP) / g.zoom) }; };
    // où tombe une personne dans l'image de la caméra : écarts à l'axe (radians) à gauche/droite et en haut/bas
    function cadrage(v, j) { const h = (j.bas ? REGLES.bas : REGLES.debout) * 0.6, dx = j.x - v.x, dz = j.z - v.z, d = Math.hypot(dx, dz), a = ecart(v.cap, Math.atan2(dz, dx)), b = Math.atan2(v.y - h, d) - v.inc; return { a, b, d, h }; }
    function surveiller(g) {
      const C = REGLES.camera, c = CAMERAS[g.cam]; for (const k in g.cd) g.cd[k] = Math.max(0, g.cd[k] - DT); g.neige = Math.max(0, g.neige - DT);
      for (let k = 0; k < CAMERAS.length; k++) { if (g.panne[k] > 0) { g.panne[k] -= DT; if (g.panne[k] <= 0) g.bat[k] = 0.6; } else g.bat[k] = borne(g.bat[k] + (k === g.cam ? -DT / C.duree : DT / C.recharge), 0, 1); }
      if (!essai && g.bat[g.cam] <= 0 && g.panne[g.cam] <= 0) { g.panne[g.cam] = C.panne; secret(g.id, 'info', { k: 'chauffe' }); evt('brouille', { c: g.cam }); }
      const pas = (C.vitesse * DT) / Math.sqrt(g.zoom), va = (de, vers, p) => de + borne(vers - de, -p, p); g.yaw = va(g.yaw, g.tp * c.amp, pas); g.inc = va(g.inc, g.ti * 0.4, pas); g.zoom = va(g.zoom, g.tz, DT * 2.6);
      g.vus = []; const pret = essai || S.t > C.demarrage; if (!pret || g.panne[g.cam] > 0 || g.neige > 0) return; const v = regard(g);
      for (const j of J) { if (j.sorti) continue; const q = cadrage(v, j); if (q.d > M.PORTEE || Math.abs(q.a) > v.demi * 1.15 || Math.abs(q.b) > v.demi * 0.95 || !vueCamera(v.x, v.y, v.z, j.x, j.z, q.h, murs)) continue;
        const lit = S.lumieres.has(piece(j.x, j.z).id) || j.repere > 0, dans = Math.hypot(q.a, q.b) < v.demi * C.viseur; g.vus.push(j.i);
        // dans le viseur : la jauge d'arrestation monte, plus vite si la silhouette est grande, éclairée et en mouvement
        if (dans && !j.pris && j.immun <= 0) { const f = borne((g.zoom * 6) / q.d, 0.4, 1.35) * (lit ? 1.5 : 1) * (j.bas ? (j.vit < 0.2 ? 0.5 : 0.75) : 1) * (S.dia.j === j.i ? 1.15 : 1); j.vu = S.t; j.jauge += (DT * f) / (C.arret * N.arret * NOMBRE[Math.min(7, J.length)] * (g.robot ? 1.25 : 1)); if (j.jauge >= 1) { if (essai) { j.jauge = 0; j.immun = 2; evt('flash', { i: j.i }); } else arreter(j, g); } } }
    }

    function finir(gagnant, raison, par = -1) {
      if (S.fini || essai) return; const t = Math.round(S.vol || S.t); S.fini = { gagnant, raison, par, temps: Math.round(S.t), vol: S.vol ? t : 0, fuite: S.vol ? Math.round(S.t - S.vol) : 0, alertes: S.nbAlertes, lasers: S.nbLasers, bruit: Math.round(S.bruitTotal / 10), arrets: G.reduce((s, g) => s + g.arrets, 0), sortis: J.filter((j) => j.sorti).length, voleurs: J.length };
      evt('fin', { g: gagnant });
    }
    function avancer() {
      if (S.fini) return; S.t += DT; let m = false; for (const [k, t] of S.portes) if (S.t > t) { S.portes.delete(k); m = true; evt('ouvre', { d: k, x: M.PORTES[k].x, z: M.PORTES[k].z }); } if (m) refermer();
      for (const o of [S.lumieres, S.sonneries, S.alertes, S.renfort]) for (const [k, t] of o) if (S.t > t) o.delete(k); for (const k of S.renfort.keys()) S.dec[k] = (S.dec[k] || 0) + DT * N.vit * 0.9;
      for (const j of J) { if (j.robot) penser(j); if (!j.sorti) { bouger(j); lasersSur(j); } } agir(); for (const g of G) { if (g.robot) garder(g); surveiller(g); }
      for (const j of J) if (j.jauge > 0 && S.t - (j.vu ?? -9) > 0.12) j.jauge = Math.max(0, j.jauge - DT * 0.55);
      fuite(); if (essai || S.fini) return; const d = dedans(); if (!d.length) finir('gardien', 'abandon'); else if (d.every((j) => j.pris)) finir('gardien', 'arretes'); else if (S.t >= S.fin) finir('gardien', 'temps');
    }

    // ═══ L'ordinateur ═══ voleurs : ils connaissent le plan, attendent que les lasers passent et se baissent quand il faut
    const PLAN_IA = (() => { const g = M.OUVERT.slice(), cout = new Float32Array(g.length), r = { a: [0, 0, 0], b: [0, 0, 0] }; for (let k = 0; k < g.length; k++) { if (!g[k]) continue; const x = M.X0 + (k % M.GX) * M.G, z = M.Z0 + ((k / M.GX) | 0) * M.G; for (const l of parPiece[piece(x, z).id] || []) { if (l.mv || l.rot || l.cli) continue; laser(l, 0, 1, r); if (ecartLaser(r, x, z, REGLES.bas) < 0.36) g[k] = 0; } } return { g, cout }; })();
    const danger = (x, z, dt, h, marge) => { for (const l of parPiece[piece(x, z).id] || []) { const r = laser(l, phase(l.p) + dt * N.vit, 1, etatLaser); if (r.on && ecartLaser(r, x, z, h) < marge) return true; } return false; };
    function versOu(j) {
      const ia = j.ia, autres = J.filter((o) => o !== j && !o.sorti), robots = J.filter((o) => o.robot && !o.pris && !o.sorti), moi = (x, z) => robots.reduce((m, o) => (Math.hypot(o.x - x, o.z - z) < Math.hypot(m.x - x, m.z - z) - 0.01 ? o : m), robots[0]) === j;
      const pris = autres.filter((o) => o.pris && S.t - (o.aide || -9) > 0.6).sort((a, b) => Math.hypot(a.x - j.x, a.z - j.z) - Math.hypot(b.x - j.x, b.z - j.z))[0], porte = S.dia.j === j.i, reste = S.fin - S.t;
      if (porte) { const s = M.SORTIES[S.sortie]; return { x: s.x, z: s.z, k: 'sortie' }; }
      if (S.dia.e === 2 && moi(S.dia.x, S.dia.z)) return { x: S.dia.x, z: S.dia.z, k: 'dia' };
      if (pris && moi(pris.x, pris.z) && (!S.vol || reste > 25)) return { x: pris.x, z: pris.z, k: 'aide', a: true, d: 1.1 };
      if (S.vol) { const s = M.SORTIES[S.sortie]; return { x: s.x + (j.i - 1) * 0.3, z: s.z - 1.5, k: 'suivre' }; }
      if (!S.ouverte) { const n = robots.indexOf(j), c0 = commandes.map((c) => autres.some((o) => !o.pris && Math.hypot(o.x - c.x, o.z - c.z) < 3.4 && (!o.robot || robots.indexOf(o) < n))); let k = n % 2; if (c0[k] && !c0[1 - k]) k = 1 - k; else if (c0[0] && c0[1]) return { x: -1.6 + (n % 3) * 1.6, z: -3.4, k: 'attend' }; if (dedans().filter((o) => !o.pris).length < 2) k = commandes[0].active > 0 ? 1 : 0; const c = commandes[k]; return { x: c.x + Math.cos(c.cap) * 0.55, z: c.z, k: 'cmd' + k + S.serrure, a: true, d: 0.75 }; }
      ia.ouverte ||= S.t; const personne = !autres.some((o) => !o.robot && !o.pris && Math.hypot(o.x, o.z + 7.4) < 5), humains = autres.some((o) => !o.robot); if ((personne && S.t - ia.ouverte > (humains ? 14 : 0) && moi(0, -7.4)) || (S.vitrine > 0 && moi(0, -7.4))) return { x: 0, z: -6.25, k: 'vitrine', a: true, d: 0.5 }; return { x: j.x < 0 ? -2 : 2, z: -3.4, k: 'attend' };
    }
    function penser(j) {
      const ia = j.ia ||= { t: 0, ch: [], i: 0, but: null, bloque: 0, x: j.x, z: j.z, allure: 0.62 + R() * 0.14 }, c = j.c; c.x = c.y = 0; c.a = false; c.c = false; j.bas2 = false; if (j.sorti) return; if (j.pris) { c.a = true; return; } if (j.chute > 0) return;
      if (S.t > ia.t) { ia.t = S.t + 0.6 + R() * 0.3; const b = versOu(j); if (!ia.but || b.k !== ia.but.k || Math.hypot(b.x - ia.but.x, b.z - ia.but.z) > 0.6 || ia.i >= ia.ch.length || S.portes.size !== ia.np) { let g = PLAN_IA.g; if (murs.length) { g = M.grille(murs); for (let k = 0; k < g.length; k++) if (!PLAN_IA.g[k]) g[k] = 0; } ia.np = S.portes.size; ia.ch = chemin(j.x, j.z, b.x, b.z, g) || chemin(j.x, j.z, b.x, b.z, PLAN_IA.g) || []; ia.i = 0; } ia.but = b; }
      const b = ia.but; if (!b) return; const d = Math.hypot(b.x - j.x, b.z - j.z); if (b.a && d < b.d) { c.a = true; if (danger(j.x, j.z, 0.25, REGLES.debout, 0.34)) { j.bas2 = true; if (danger(j.x, j.z, 0.25, REGLES.bas, 0.32)) esquiver(j); } return; }
      while (ia.i < ia.ch.length && Math.hypot(ia.ch[ia.i].x - j.x, ia.ch[ia.i].z - j.z) < 0.3) ia.i++; const q = ia.i < ia.ch.length ? ia.ch[ia.i] : d < 6 && d > 0.25 ? b : null; if (!q) { if (danger(j.x, j.z, 0.4, REGLES.debout, 0.34)) { j.bas2 = true; if (danger(j.x, j.z, 0.4, REGLES.bas, 0.34)) esquiver(j); } return; }
      const l = Math.hypot(q.x - j.x, q.z - j.z) || 1, ux = (q.x - j.x) / l, uz = (q.z - j.z) / l, presse = S.vol ? 0.88 : ia.allure, vit = (((presse - 0.06) / 0.94) ** 1.25) * REGLES.vitesse.max; let baisse = false, stop = false;
      for (const t of [0, 0.12, 0.24, 0.36]) { const X = j.x + ux * vit * t, Z = j.z + uz * vit * t; if (danger(X, Z, t, REGLES.debout, 0.33)) baisse = true; }
      if (baisse) for (const t of [0.1, 0.25, 0.4, 0.55, 0.7, 0.85]) { const X = j.x + ux * REGLES.vitesse.bas * t, Z = j.z + uz * REGLES.vitesse.bas * t; if (danger(X, Z, t, REGLES.bas, 0.3)) stop = true; }
      if (baisse) j.bas2 = true; if (stop) { esquiver(j); return; }
      // surveillé par une caméra : on détale ; coincé : on recalcule
      c.x = ux * presse; c.y = uz * presse; if (j.jauge > 0.3) { c.x = ux; c.y = uz; } ia.bloque = Math.hypot(j.x - ia.x, j.z - ia.z) > 0.25 ? ((ia.x = j.x), (ia.z = j.z), 0) : ia.bloque + DT; if (ia.bloque > 1.6) { ia.bloque = 0; ia.but = null; ia.t = 0; const a = R() * 6.28; c.x = Math.cos(a); c.y = Math.sin(a); }
    }
    // un rayon arrive sur nous : on s'écarte du côté libre, sinon on ne bouge plus
    function esquiver(j) { if (!danger(j.x, j.z, 0.3, REGLES.bas, 0.42) && !danger(j.x, j.z, 0.12, REGLES.bas, 0.42)) return; let m = -1, mk = null; for (let k = 0; k < 8; k++) { const a = (k / 8) * 2 * PI; let s = 0; for (const t of [0.2, 0.4, 0.7]) { const X = j.x + Math.cos(a) * 1.3 * t, Z = j.z + Math.sin(a) * 1.3 * t; if (!M.libre(X, Z, 0.27)) { s -= 2; break; } if (!danger(X, Z, t, REGLES.bas, 0.34)) s++; } if (s > m) { m = s; mk = a; } } if (mk != null) { j.c.x = Math.cos(mk) * 0.8; j.c.y = Math.sin(mk) * 0.8; j.bas2 = true; } }
    // gardien tenu par l'ordinateur : il fait le tour des caméras, réagit aux bruits et aux lasers, vise avec un temps de retard
    const SALLE_CAM = { hall: 0, tableaux: 1, sculptures: 2, nord: 3, sud: 4, diamant: 5, entree: 6, quai: 4, secours: 4, bijoux: 3, oeuvres: 3, securite: 3, reserve: 3 };
    function garder(g) {
      const ia = g.ia ||= { t: 0, fin: 4, piste: null, vise: null, vs: 0, err: 0, pv: 12, entendre: null }; ia.entendre ||= (p, f, x, z) => { if (!ia.piste || f > ia.piste.f || S.t - ia.piste.t > 4) ia.piste = { p, f, x, z, t: S.t }; };
      if (S.t < REGLES.camera.demarrage) return; const c = CAMERAS[g.cam], talent = [0.7, 1, 1.35][N.n];
      const cible = g.vus.map((i) => J[i]).filter((j) => !j.pris && j.immun <= 0).sort((a, b) => (b.i === S.dia.j) - (a.i === S.dia.j) || b.jauge - a.jauge || Math.hypot(a.x - c.x, a.z - c.z) - Math.hypot(b.x - c.x, b.z - c.z))[0];
      if (cible) { if (ia.vise !== cible) { ia.vise = cible; ia.vs = S.t + 0.75 / talent; ia.err = (R() - 0.5) * 0.5; } if (S.t > ia.vs) { const v = regard(g), q = cadrage(v, cible); ia.err *= 0.985; ia.derive = Math.sin(S.t * 1.7 + g.cam) * 0.05 / talent; g.tp = borne((g.yaw + (q.a + ia.err + ia.derive) * 0.9 * Math.min(1, talent)) / c.amp, -1, 1); g.ti = borne((g.inc + q.b * 0.8) / 0.4, -1, 1); g.tz = borne(q.d / 5, 1, 1.9); } ia.fin = Math.max(ia.fin, S.t + 1.4); }
      else { ia.vise = null; g.tp = Math.sin(S.t * 0.9 + g.cam * 2) * 0.8; g.ti = 0; g.tz = 1; }
      const va = (k) => { if (k !== g.cam && !(g.panne[k] > 0) && g.bat[k] > 0.25) { camera(g, k); ia.fin = S.t + 4 + R() * 2; return true; } return false; };
      if (!cible && ia.piste && S.t - ia.piste.t < 5 && S.t - ia.piste.t > 0.9 / talent && S.t > (ia.saut || 0)) { const p = ia.piste; ia.piste = null; ia.saut = S.t + 2.6; va(SALLE_CAM[p.p]); if (p.f > 0.75 && S.t > ia.pv) { ia.pv = S.t + 7 / talent; const k = tirer(['lumiere', 'alarme', 'lasers', 'verrou']); if (k === 'verrou') { const l = M.PORTES.filter((o) => !o.arche && (o.a === p.p || o.b === p.p) && !S.portes.has(o.id)); if (l.length) pouvoir(g.id, 'verrou', tirer(l).id); } else pouvoir(g.id, k, p.p); } }
      if (S.t > ia.fin || g.bat[g.cam] < 0.12) { const l = S.vol ? [4, 4, 0, 6, 5] : S.ouverte ? [5, 5, 3, 0, 1, 2] : [0, 1, 2, 3, 4, 5]; for (let n = 0; n < 6 && !va(tirer(l)); n++); ia.fin = Math.max(ia.fin, S.t + 1.5); }
    }

    // ─── Ce que chacun reçoit ───
    const etatDe = (j) => (j.pris ? 1 : 0) | (j.bas ? 2 : 0) | (j.chute > 0 ? 4 : 0) | (j.sorti ? 8 : 0) | (j.sonne > 0 ? 16 : 0) | (S.dia.j === j.i ? 32 : 0) | (j.acte && j.c.a ? 64 : 0) | (j.immun > 0 ? 128 : 0), cles = (m) => [...m.keys()];
    const image = () => ({ t: Math.round(S.t * 1000) / 1000, r: r2(Math.max(0, S.fin - S.t)), v: J.map((j) => [r2(j.x), r2(j.z), r2(j.cap), etatDe(j), r2(j.vit), r2(j.prise), r2(j.jauge), r2(j.bruit)]), g: G.map((g) => [g.cam, r2(g.yaw), r2(g.inc), r2(g.zoom), g.panne[g.cam] > 0 || (S.t < REGLES.camera.demarrage && !essai) ? 1 : 0]), p: cles(S.portes), l: cles(S.lumieres), a: cles(S.alertes), n: cles(S.sonneries), f: cles(S.renfort), d: [S.dia.e, r2(S.dia.x), r2(S.dia.z), S.dia.j], c: commandes.map((c) => [r2(c.x), r2(c.z), c.tenue ? 1 : 0, r2(c.active > 0 ? 1 : c.prog)]), o: S.serrure, w: r2(S.vitrine), s: S.vol ? S.sortie : -1, st: S.vol ? r2(S.sortieT - S.t) : 0, dec: Object.fromEntries(Object.entries(S.dec).map(([k, v]) => [k, r2(v)])) });
    function guide(j) {
      if (j.sorti) return 'dehors'; if (j.pris) return 'cage'; if (S.dia.j === j.i) return 'fuir'; if (j.jauge > 0.12) return 'vu'; if (j.acte === 3) return 'liberer'; if (J.some((o) => o.pris && o !== j)) return 'aider'; if (S.dia.e === 2) return 'ramasser'; if (S.vol) return 'couvrir'; if (S.ouverte) return j.acte === 2 ? 'percer' : 'vitrine';
      if (j.acte === 1) return !j.c.a ? 'maintenir' : libres().length > 1 && !(commandes[0].tenue && commandes[1].tenue) ? 'attendre' : 'tenir'; return 'commandes';
    }
    function prive(id) {
      const ev = S.prives.get(id); if (ev) S.prives.delete(id); const g = G.find((q) => q.id === id);
      if (g) { const ombre = []; for (const j of J) if (!j.sorti && !g.vus.includes(j.i) && S.lumieres.has(piece(j.x, j.z).id)) ombre.push([r2(j.x), r2(j.z)]); return { r: 'g', t: r2(S.t), rs: r2(Math.max(0, S.fin - S.t)), cam: g.cam, y: r2(g.yaw), i: r2(g.inc), z: r2(g.zoom), etat: S.t < REGLES.camera.demarrage && !essai ? 2 : g.panne[g.cam] > 0 ? 1 : g.neige > 0 ? 3 : 0, bat: g.bat.map(r2), pan: g.panne.map((v) => Math.ceil(Math.max(0, v))), cd: Object.fromEntries(Object.entries(g.cd).map(([k, v]) => [k, r2(v / (REGLES.pouvoirs[k][0] * N.cd))])),
        vus: g.vus.map((i) => { const j = J[i]; return [i, r2(j.x), r2(j.z), r2(j.cap), etatDe(j), r2(j.vit), r2(j.jauge)]; }), pris: J.filter((j) => j.pris).map((j) => [j.i, r2(j.x), r2(j.z)]), ombre, p: cles(S.portes), l: cles(S.lumieres), a: cles(S.alertes), n: cles(S.sonneries), f: cles(S.renfort), o: S.serrure, vol: S.vol ? 1 : 0, s: S.vol ? S.sortie : -1, reste: libres().length, dec: S.dec, ev }; }
      const j = parId.get(id); if (!j) return null; return { r: 'c', t: r2(S.t), rs: r2(Math.max(0, S.fin - S.t)), x: r2(j.x), z: r2(j.z), cap: r2(j.cap), v: r2(j.vit), b: r2(j.bruit), e: etatDe(j), acte: j.acte, prise: r2(j.prise), vu: r2(j.jauge), g: guide(j), p: cles(S.portes), amis: J.filter((o) => o !== j && !o.sorti).map((o) => [r2(o.x), r2(o.z), o.pris ? 1 : 0]), c: commandes.map((c) => [c.x, c.z, c.tenue ? 1 : 0]), o: S.serrure, d: [S.dia.e, r2(S.dia.x), r2(S.dia.z)], s: S.vol ? S.sortie : -1, st: S.vol ? Math.ceil(S.sortieT - S.t) : 0, ev };
    }
    function retirer(id) { const j = parId.get(id); if (j) { j.robot = true; j.ia = null; } const g = G.find((q) => q.id === id); if (g) { g.robot = true; g.ia = null; } }
    function rendre(id) { const j = parId.get(id); if (j) { j.robot = false; j.bas2 = false; j.c = { x: 0, y: 0, a: false, b: false, c: false, h: null }; } const g = G.find((q) => q.id === id); if (g) { g.robot = false; g.tp = g.ti = 0; g.tz = 1; } }
    // entraînement : chacun passe librement d'un poste à l'autre
    function essayer(id, garde) { if (!essai) return; const k = G.findIndex((q) => q.id === id), j = parId.get(id); if (!j) return; if (garde && k < 0) { G.push(surveillant(id, false)); j.sorti = true; } else if (!garde && k >= 0) { G.splice(k, 1); j.sorti = false; } }
    const estRobot = (id) => !!(parId.get(id)?.robot || G.find((q) => q.id === id)?.robot);
    if (essai) S.fin = 1e9;
    return { S, J, G, parId, lasers, commandes, avancer, commander, camera: (id, k) => { const g = G.find((q) => q.id === id); return g ? camera(g, k) : { error: 'Tu n\'es pas au poste de surveillance' }; }, pouvoir, image, prive, retirer, rendre, essayer, estRobot, finir, bruit };
  }
  const API = { DT, REGLES, NIVEAUX, ACTES, creerCasse, ecart };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; racine.CASSE_REGLES = API;
})(typeof globalThis !== 'undefined' ? globalThis : this);
