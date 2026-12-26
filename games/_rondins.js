// 🪵 Le moteur de « Gare aux rondins » côté serveur : il fait avancer les personnages, envoie les rondins,
// décide qui est touché et fait jouer les robots. Aucun réseau ici : games/ring.js s'en charge.
const PHY = require('../public/rondins/physique.js');
const { P, DT, ARENES, taille, marge, rondin, contact } = PHY;
const DEPART = -3.6;                 // compte à rebours
const FIN = 120;                     // sécurité : au-delà, les survivants sont ex æquo
const alea = (a, b) => a + Math.random() * (b - a), pris = (l) => l[Math.floor(Math.random() * l.length)];
const mel = (a, b, k) => a + (b - a) * Math.max(0, Math.min(1, k));

function creerPartie({ arene, ids, robots = [], niveau = 'normal', manche = 1, essai = false }) {
  const a = ARENES[arene], J = new Map(), n = ids.length + robots.length, tour = Math.random() * 7;
  const S = { t: essai ? -0.4 : DEPART, arene, a, essai, manche, J, rondins: [], evts: [], sortis: [], prochain: essai ? 2 : 1.2, num: 1, dernier: '', fin: 0, essaiN: 0 };
  [...ids, ...robots].forEach((id, i) => { const an = tour + (i / n) * Math.PI * 2, d = a.pivot ? 4.6 : n === 1 ? 2.5 : 3.6, j = PHY.creer(Math.cos(an) * d, Math.sin(an) * d); j.id = id; j.robot = i >= ids.length; j.cmd = { x: 0, y: 0, n: 0, b: false }; j.vus = new Map(); j.esquives = 0; J.set(id, j); });
  let libreA = 0, mieux = -1;            // le carrousel démarre loin des personnages
  if (a.pivot) for (let q = 0; q < Math.PI; q += 0.05) { const m = Math.min(...[...J.values()].map((j) => Math.abs(j.x * Math.sin(q) + j.z * Math.cos(q)))); if (m > mieux) { mieux = m; libreA = q; } }
  if (a.pivot) S.rondins.push({ id: 0, type: 'pivot', t0: 0, a: libreA, v: 0, r: 0.34, y: 0.37, L: a.R + 0.25, o: 0, D: a.R });
  S.vivants = () => [...J.values()].filter((j) => j.etat < 2);

  // ─── Les rondins : des séquences de plus en plus dures, toujours jouables ───
  const durete = () => (essai ? 0 : Math.max(0, S.t) / 62 + (manche - 1) * 0.07);
  function fabriquer(type, dir, t0, { large = 1, cote = 0, v } = {}) {
    const d = durete(), R = taille(a, t0 + 1), rond = a.forme === 'rond', base = mel(4.4, 8.4, d) * alea(0.94, 1.06) + Math.max(0, d - 1) * 1.2;
    const r = type === 'rapide' ? 0.38 : type === 'haut' ? 0.42 : type === 'double' ? 0.42 : 0.48;
    const L = (R + (rond ? 0 : 0.3)) * large;
    return { id: S.num++, type, t0, a: dir, v: Math.min(12, v || (type === 'rapide' ? base * 1.55 : base)), r, y: type === 'haut' ? 1.44 : r, L, o: cote * (R - L), D: R };
  }
  const dirs = () => (a.forme === 'rond' ? Array.from({ length: 8 }, (_, i) => (i * Math.PI) / 4) : [0, 1, 2, 3].map((i) => (i * Math.PI) / 2));
  // moment où le rondin passe sur un point de la plateforme (null : il n'y passe pas)
  function passage(r, x, z) { const dx = Math.cos(r.a), dz = Math.sin(r.a); if (Math.abs(-dz * x + dx * z - r.o) > r.L + P.rayon) return null; return r.t0 + (r.D + dx * x + dz * z) / r.v; }
  // il doit rester assez d'endroits où l'on peut enchaîner toutes les esquives
  function jouable(nouveaux) {
    const g = Math.max(0.84, 1.02 - durete() * 0.14), autres = [...S.rondins, ...nouveaux], R = taille(a, S.t + 3); let bons = 0, tous = 0;
    for (let i = -3; i <= 3; i++) for (let k = -3; k <= 3; k++) {
      const x = (i / 3.4) * R, z = (k / 3.4) * R; if (marge(a, x, z, S.t + 3) < 0.4 || (a.pivot && Math.hypot(x, z) < 1.8)) continue; tous++; let ok = true;
      const l = autres.filter((r) => r.type !== 'pivot').map((r) => ({ r, t: passage(r, x, z) })).filter((q) => q.t != null);
      for (let u = 0; ok && u < l.length; u++) for (let w = u + 1; ok && w < l.length; w++) if (Math.abs(l[u].t - l[w].t) < g && !(l[u].r.type === 'haut' && l[w].r.type === 'haut')) ok = false;
      if (ok && a.pivot) for (const q of l) for (let s = -0.6; s <= 0.6; s += 0.1) if (contact({ x, y: 0, z, baisse: q.r.type === 'haut' }, S.rondins[0], q.t + s) > 0) { ok = false; break; }
      if (ok) bons++;
    }
    return bons / tous >= (a.pivot ? 0.25 : 0.5);
  }
  function vague() {
    const d = durete(), D = dirs(), dir = pris(D), av = 1.7, t0 = S.t + av, inverse = dir + Math.PI, travers = dir + Math.PI / 2 * pris([1, -1]);
    const court = () => fabriquer('bas', dir, t0, { large: 0.5, cote: pris([-1, 0, 1]) });
    const M = {
      simple: [0, () => [fabriquer('bas', dir, t0)]],
      court: [0, () => [court()]],
      haut: [0.12, () => [fabriquer('haut', dir, t0)]],
      double: [0.26, () => { const v = mel(4.8, 8, d), e = mel(1.15, 0.92, d); return [fabriquer('double', dir, t0, { v }), fabriquer('double', dir, t0 + e, { v })]; }],
      rapide: [0.3, () => [fabriquer('rapide', dir, t0 + 0.3)]],
      suite: [0.42, () => { const v = mel(5, 8, d), e = mel(1.25, 0.98, d), o = pris([['bas', 'haut'], ['haut', 'bas']]); return o.map((x, i) => fabriquer(x, dir, t0 + i * e, { v })); }],
      croise: [0.45, () => [fabriquer('bas', dir, t0, { large: 0.55, cote: pris([-1, 1]) }), fabriquer('bas', travers, t0 + 0.4, { large: 0.55, cote: pris([-1, 1]) })]],
      ciseaux: [0.6, () => [fabriquer('bas', dir, t0, { large: 0.48, cote: 1 }), fabriquer('bas', inverse, t0, { large: 0.48, cote: 1 })]],
      pince: [0.7, () => [fabriquer('bas', dir, t0), fabriquer(pris(['bas', 'haut']), inverse, t0 + 0.5)]],
      triple: [0.85, () => { const v = mel(5.5, 8.4, d - 0.3); return [0, 1, 2].map((i) => fabriquer(i === 1 ? 'haut' : 'double', dir, t0 + i * 1.02, { v })); }],
      eclairs: [0.95, () => [fabriquer('rapide', dir, t0 + 0.3), fabriquer('rapide', travers, t0 + 1.4)]],
    };
    let noms = Object.keys(M).filter((k) => M[k][0] <= d && k !== S.dernier);
    if (d > 0.5) noms = noms.filter((k) => k !== 'simple' && k !== 'court');
    if (a.pivot) noms = noms.filter((k) => ['court', 'haut', 'rapide', 'simple', 'croise', 'ciseaux'].includes(k));
    if (essai) noms = [['simple', 'court', 'haut'][S.essaiN++ % 3]];
    const k = pris(noms); S.dernier = k; const l = M[k][1]();
    for (let i = 0; i < 9; i++) { if (jouable(l)) { for (const r of l) { S.rondins.push(r); S.evts.push({ e: 'rondin', r }); } break; } for (const r of l) r.t0 += 0.25; }
    S.prochain = S.t + (essai ? 3.4 : mel(3.1, 1.25, d) * alea(0.85, 1.15) * (a.pivot ? 1.7 : 1)) + (l.length - 1) * 0.5;
  }

  // ─── Les robots : ils voient les rondins comme tout le monde, avec un temps de réaction et des erreurs ───
  const NIV = { facile: { bruit: 0.115, oubli: 0.11 }, normal: { bruit: 0.06, oubli: 0.035 }, difficile: { bruit: 0.04, oubli: 0.018 } }[niveau] || { bruit: 0.06, oubli: 0.035 };
  const F = { x: 0, y: 0, z: 0, baisse: false };
  function penser(j) {
    const c = j.cmd, R = taille(a, S.t + 3.5); if (S.t < 0) return;
    if (!j.but || S.t > j.butT || Math.hypot(j.but.x, j.but.z) > R * 0.8) { const an = a.pivot ? Math.atan2(j.z, j.x) + alea(-0.5, 0.5) : alea(0, 6.3), r = a.pivot ? R * alea(0.55, 0.78) : Math.sqrt(Math.random()) * R * 0.55; j.but = { x: Math.cos(an) * r, z: Math.sin(an) * r }; j.butT = S.t + alea(1.4, 3.6); }
    const dx = j.but.x - j.x, dz = j.but.z - j.z, l = Math.hypot(dx, dz), f = l > 0.5 ? Math.min(0.8, l / 2) : 0; let x = l ? (dx / l) * f : 0, y = l ? (dz / l) * f : 0;
    const p = PHY.pente(a, S.t); x -= p.x * 2.6; y -= p.z * 2.6;                     // il compense la pente
    for (const o of J.values()) if (o !== j && !o.robot && o.etat < 2) { const ex = j.x - o.x, ez = j.z - o.z, e = Math.hypot(ex, ez) || 0.1; if (e < 1.8) { const f = (1.8 - e) * 1.3; x += (ex / e) * f; y += (ez / e) * f; } }   // il laisse de la place aux joueurs
    if (marge(a, j.x + j.vx * 0.4, j.z + j.vz * 0.4, S.t + 3) < 0.7) { const q = Math.hypot(j.x, j.z) || 1; x = -j.x / q; y = -j.z / q; }
    c.x = x; c.y = y; let baisse = false;
    for (const r of S.rondins) {
      if (r.type !== 'pivot' && (S.t < r.t0 - 0.6 || S.t > r.t0 + (2 * r.D) / r.v + 0.2)) continue;
      const tour = r.type === 'pivot' ? Math.floor((r.a + PHY.angle(S.t + 0.5) + Math.atan2(j.z, j.x)) / Math.PI) : 0, cle = `${r.id}|${tour}`;
      if (!j.vus.has(cle)) { if (j.vus.size > 40) j.vus.clear(); const G = Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(6.283 * Math.random()); j.vus.set(cle, { bruit: G * NIV.bruit * (1 + Math.min(1.2, durete()) * 0.7), oubli: Math.random() < NIV.oubli * (0.5 + durete()) }); }
      const q = j.vus.get(cle); if (q.oubli) continue;
      let quand = -1; for (let d = 0; d <= 0.6; d += 0.05) { F.x = j.x + j.vx * d; F.z = j.z + j.vz * d; if (contact(F, r, S.t + d, P.haut) > 0) { quand = d; break; } } if (quand < 0) continue;
      if (r.type === 'haut') { if (quand < 0.32 + q.bruit) baisse = true; continue; }
      const v = r.type === 'pivot' ? Math.max(1.5, PHY.vAngle(S.t) * Math.hypot(j.x, j.z)) : r.v, avance = Math.max(0.05, 0.37 - (r.r + P.rayon - 0.1) / v);
      if (quand <= avance + q.bruit && j.etat === 0) { c.n++; baisse = false; }
    }
    c.b = baisse;
  }

  // ─── Un soixantième de seconde ───
  let compte = 0;
  function eliminer(j, cause) { if (essai) { j.retour = S.t + 1.7; return; } S.evts.push({ e: 'sorti', id: j.id, cause, t: S.t, par: cause === 'chute' && j.pousse && S.t - j.pousse.t < 2.2 ? j.pousse.id : null }); S.tombes.push(j.id); }
  S.avancer = () => {
    S.t += DT; compte++; S.tombes = []; const L = [...J.values()], libre = S.t >= 0;
    if (!S.fin && libre && S.t >= S.prochain) vague();
    S.rondins = S.rondins.filter((r) => r.type === 'pivot' || S.t < r.t0 + (2 * r.D + 9) / r.v + 0.3);
    if (compte % 3 === 0) for (const j of L) if (j.robot && j.etat < 2) penser(j);
    for (const j of L) { const e = j.etat; PHY.pas(j, S.fin ? { x: 0, y: 0, n: j.n, b: false } : j.cmd, a, S.t); if (j.etat === 3 && e < 2 && !S.fin) eliminer(j, 'chute'); if (e === 1 && j.etat === 0 && j.vy < -4) j.recu = S.t; }
    for (let i = 0; i < L.length; i++) for (let k = i + 1; k < L.length; k++) { const v = PHY.bousculer(L[i], L[k], !L[i].robot && L[k].robot ? 0.2 : 1, !L[k].robot && L[i].robot ? 0.2 : 1); if (v > 1.2) { L[i].pousse = { id: L[k].id, t: S.t }; L[k].pousse = { id: L[i].id, t: S.t }; if (v > 2.2) S.evts.push({ e: 'choc', a: L[i].id, b: L[k].id }); } }
    if (libre && !S.fin) for (const j of L) {
      if (j.etat > 1) continue; let touche = null;
      for (const r of S.rondins) {
        const c = contact(j, r, S.t);
        if (c <= 0) { if (j.contact?.id === r.id) j.contact = null; if (j.etat === 1 && r.type !== 'haut' && j.y > 0.3 && j.dessus !== r.id && contact({ x: j.x, y: 0, z: j.z, baisse: false }, r, S.t) > 0.2) { j.dessus = r.id; j.esquives++; S.evts.push({ e: 'esquive', id: j.id }); } continue; }
        if (j.sauve === r.id && j.etat === 1 && S.t - j.sauveT < 0.6) continue;                        // sauvé de justesse : le saut est parti pendant la tolérance
        if (j.contact?.id !== r.id) j.contact = { id: r.id, t: S.t };
        if (j.etat === 1 && j.saut > j.contact.t - 0.03) { j.sauve = r.id; j.sauveT = S.t; continue; }
        if (S.t - j.contact.t >= P.grace) touche = r;
      }
      if (touche) { PHY.projeter(j, touche, a, S.t); j.contact = null; eliminer(j, 'rondin'); }
    }
    for (const j of L) if (essai && j.retour && S.t > j.retour) { j.retour = 0; const an = alea(0, 6.3); Object.assign(j, { x: Math.cos(an) * 2.5, z: Math.sin(an) * 2.5, y: 5, vx: 0, vy: 0, vz: 0, etat: 1, sol: -9, veut: -9, contact: null }); }
    if (S.tombes.length) S.sortis.push(S.tombes);                                       // tombés au même instant : ex æquo
    if (!essai && !S.fin) { const V = S.vivants(), v = V.length; if (ids.length && V.every((j) => j.robot)) S.seuls = S.seuls || S.t;   // il ne reste que des robots : on ne fait pas attendre les joueurs
      if ((S.seuls && S.t - S.seuls > 2.5) || v <= (n > 1 ? 1 : 0) || S.t > FIN) { S.fin = S.t; S.evts.push({ e: 'fin', gagnants: S.vivants().map((j) => j.id) }); } }
  };
  S.retirer = (id) => { const j = J.get(id); if (j && j.etat < 2 && !S.fin) { j.etat = 3; j.vy = 6; j.vx = 9; S.tombes = []; eliminer(j, 'depart'); S.sortis.push(S.tombes); } };
  const c2 = (v) => Math.round(v * 100) / 100;
  S.image = () => [Math.round(S.t * 1000) / 1000, ...[...J.values()].map((j) => [c2(j.x), c2(j.y), c2(j.z), c2(j.vx), c2(j.vy), c2(j.vz), c2(j.cap), j.etat + (j.baisse ? 10 : 0)])];
  return S;
}
module.exports = { creerPartie, DEPART, FIN };
