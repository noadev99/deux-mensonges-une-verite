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
  const S = { t: essai ? -0.4 : DEPART, arene, a, essai, manche, J, rondins: [], evts: [], sortis: [], prochain: essai ? 2 : 1.2, num: 1, dernier: -1, fin: 0 };
  [...ids, ...robots].forEach((id, i) => { const an = tour + (i / n) * Math.PI * 2, d = a.pivot ? 4.6 : n === 1 ? 2.5 : 3.6, j = PHY.creer(Math.cos(an) * d, Math.sin(an) * d); j.id = id; j.robot = i >= ids.length; j.cmd = { x: 0, y: 0, n: 0 }; j.vus = new Map(); j.esquives = 0; J.set(id, j); });
  let libreA = 0, mieux = -1;            // le carrousel démarre loin des personnages
  if (a.pivot) for (let q = 0; q < Math.PI; q += 0.05) { const m = Math.min(...[...J.values()].map((j) => Math.abs(j.x * Math.sin(q) + j.z * Math.cos(q)))); if (m > mieux) { mieux = m; libreA = q; } }
  if (a.pivot) S.rondins.push({ id: 0, type: 'pivot', t0: 0, a: libreA, v: 0, r: 0.34, y: 0.37, L: a.R + 0.25, o: 0, D: a.R });
  S.vivants = () => [...J.values()].filter((j) => j.etat < 2);

  // ─── Les rondins : un à la fois, d'un côté puis d'un autre. La seule difficulté : ils vont de plus en plus vite ───
  const durete = () => (essai ? 0 : Math.max(0, S.t) / 75 + (manche - 1) * 0.08);
  const VMAX = 13;
  // la couleur suit la vitesse : orange, jaune, rouge
  function fabriquer(dir, t0) {
    const v = Math.min(VMAX, mel(4.4, 11, durete()) * alea(0.96, 1.04) + Math.max(0, durete() - 1) * 3), type = v > 9 ? 'rapide' : v > 6.6 ? 'double' : 'bas', R = taille(a, t0 + 1);
    return { id: S.num++, type, t0, a: dir, v, r: type === 'rapide' ? 0.4 : type === 'double' ? 0.44 : 0.48, y: type === 'rapide' ? 0.4 : type === 'double' ? 0.44 : 0.48, L: R + (a.forme === 'rond' ? 0 : 0.3), o: 0, D: R };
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
      for (let u = 0; ok && u < l.length; u++) for (let w = u + 1; ok && w < l.length; w++) if (Math.abs(l[u].t - l[w].t) < g) ok = false;
      if (ok && a.pivot) for (const q of l) for (let s = -0.6; s <= 0.6; s += 0.1) if (contact({ x, y: 0, z }, S.rondins[0], q.t + s) > 0) { ok = false; break; }
      if (ok) bons++;
    }
    return bons / tous >= (a.pivot ? 0.25 : 0.5);
  }
  function vague() {
    let dir = pris(dirs()); if (dir === S.dernier) dir = pris(dirs()); S.dernier = dir;
    const r = fabriquer(dir, S.t + 1.7);
    for (let i = 0; i < 9; i++) { if (jouable([r])) { S.rondins.push(r); S.evts.push({ e: 'rondin', r }); break; } r.t0 += 0.25; }
    S.prochain = S.t + (essai ? 3.4 : mel(3, 1.3, durete()) * alea(0.9, 1.1) * (a.pivot ? 1.6 : 1));
  }

  // ─── Les robots : ils voient les rondins comme tout le monde, avec un temps de réaction et des erreurs ───
  const NIV = { facile: { bruit: 0.115, oubli: 0.11 }, normal: { bruit: 0.06, oubli: 0.035 }, difficile: { bruit: 0.04, oubli: 0.018 } }[niveau] || { bruit: 0.06, oubli: 0.035 };
  const F = { x: 0, y: 0, z: 0 };
  function penser(j) {
    const c = j.cmd, R = taille(a, S.t + 3.5); if (S.t < 0) return;
    if (!j.but || S.t > j.butT || Math.hypot(j.but.x, j.but.z) > R * 0.8) { const an = a.pivot ? Math.atan2(j.z, j.x) + alea(-0.5, 0.5) : alea(0, 6.3), r = a.pivot ? R * alea(0.55, 0.78) : Math.sqrt(Math.random()) * R * 0.55; j.but = { x: Math.cos(an) * r, z: Math.sin(an) * r }; j.butT = S.t + alea(1.4, 3.6); }
    const dx = j.but.x - j.x, dz = j.but.z - j.z, l = Math.hypot(dx, dz), f = l > 0.5 ? Math.min(0.8, l / 2) : 0; let x = l ? (dx / l) * f : 0, y = l ? (dz / l) * f : 0;
    for (const o of J.values()) if (o !== j && !o.robot && o.etat < 2) { const ex = j.x - o.x, ez = j.z - o.z, e = Math.hypot(ex, ez) || 0.1; if (e < 1.8) { const f = (1.8 - e) * 1.3; x += (ex / e) * f; y += (ez / e) * f; } }   // il laisse de la place aux joueurs
    if (marge(a, j.x + j.vx * 0.4, j.z + j.vz * 0.4, S.t + 3) < 0.7) { const q = Math.hypot(j.x, j.z) || 1; x = -j.x / q; y = -j.z / q; }
    c.x = x; c.y = y;
    for (const r of S.rondins) {
      if (r.type !== 'pivot' && (S.t < r.t0 - 0.6 || S.t > r.t0 + (2 * r.D) / r.v + 0.2)) continue;
      const tour = r.type === 'pivot' ? Math.floor((r.a + PHY.angle(S.t + 0.5) + Math.atan2(j.z, j.x)) / Math.PI) : 0, cle = `${r.id}|${tour}`;
      if (!j.vus.has(cle)) { if (j.vus.size > 40) j.vus.clear(); const G = Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(6.283 * Math.random()); j.vus.set(cle, { bruit: G * NIV.bruit * (1 + Math.min(1.2, durete()) * 0.7), oubli: Math.random() < NIV.oubli * (0.5 + durete()) }); }
      const q = j.vus.get(cle); if (q.oubli) continue;
      let quand = -1; for (let d = 0; d <= 0.6; d += 0.05) { F.x = j.x + j.vx * d; F.z = j.z + j.vz * d; if (contact(F, r, S.t + d) > 0) { quand = d; break; } } if (quand < 0) continue;
      const v = r.type === 'pivot' ? Math.max(1.5, PHY.vAngle(S.t) * Math.hypot(j.x, j.z)) : r.v, avance = Math.max(0.05, 0.37 - (r.r + P.rayon - 0.1) / v);
      if (quand <= avance + q.bruit && j.etat === 0) c.n++;
    }
  }

  // ─── Un soixantième de seconde ───
  let compte = 0;
  function eliminer(j, cause) { if (essai) { j.retour = S.t + 1.7; return; } S.evts.push({ e: 'sorti', id: j.id, cause, t: S.t, par: cause === 'chute' && j.pousse && S.t - j.pousse.t < 2.2 ? j.pousse.id : null }); S.tombes.push(j.id); }
  S.avancer = () => {
    S.t += DT; compte++; S.tombes = []; const L = [...J.values()], libre = S.t >= 0;
    if (!S.fin && libre && S.t >= S.prochain) vague();
    S.rondins = S.rondins.filter((r) => r.type === 'pivot' || S.t < r.t0 + (2 * r.D + 9) / r.v + 0.3);
    if (compte % 3 === 0) for (const j of L) if (j.robot && j.etat < 2) penser(j);
    for (const j of L) { const e = j.etat; PHY.pas(j, S.fin ? { x: 0, y: 0, n: j.n } : j.cmd, a, S.t); if (j.etat === 3 && e < 2 && !S.fin) eliminer(j, 'chute'); if (e === 1 && j.etat === 0 && j.vy < -4) j.recu = S.t; }
    for (let i = 0; i < L.length; i++) for (let k = i + 1; k < L.length; k++) { const v = PHY.bousculer(L[i], L[k], !L[i].robot && L[k].robot ? 0.2 : 1, !L[k].robot && L[i].robot ? 0.2 : 1); if (v > 1.2) { L[i].pousse = { id: L[k].id, t: S.t }; L[k].pousse = { id: L[i].id, t: S.t }; if (v > 2.2) S.evts.push({ e: 'choc', a: L[i].id, b: L[k].id }); } }
    if (libre && !S.fin) for (const j of L) {
      if (j.etat > 1) continue;
      if (j.etat === 1 && j.y > 0.3) for (const r of S.rondins) if (j.dessus !== r.id && contact(j, r, S.t) <= 0 && contact({ x: j.x, y: 0, z: j.z }, r, S.t) > 0.2) { j.dessus = r.id; j.esquives++; S.evts.push({ e: 'esquive', id: j.id }); }
      let touche = PHY.juger(j, S.rondins, S.t, j.cmd.t != null ? P.attente : 0);
      const h = j.cmd.h;                                             // le téléphone a vu le choc : on le suit si ce rondin est bien sur le joueur (cas limites à quelques millisecondes près)
      if (!touche && h && h !== j.hVu && Math.abs(S.t - h[1]) < 0.5) { const r = S.rondins.find((x) => x.id === h[0]); if (r && (j.contacts?.[r.id] || contact(j, r, S.t) > -0.3 || (j.sauve === r.id && S.t - j.sauveT < 0.35))) touche = r; }
      if (h) j.hVu = h;
      if (touche) { PHY.projeter(j, touche, a, S.t); j.contacts = null; eliminer(j, 'rondin'); }
    }
    for (const j of L) if (essai && j.retour && S.t > j.retour) { j.retour = 0; const an = alea(0, 6.3); Object.assign(j, { x: Math.cos(an) * 2.5, z: Math.sin(an) * 2.5, y: 5, vx: 0, vy: 0, vz: 0, etat: 1, sol: -9, veut: -9, contacts: null }); }
    if (S.tombes.length) S.sortis.push(S.tombes);                                       // tombés au même instant : ex æquo
    if (!essai && !S.fin) { const V = S.vivants(), v = V.length; if (ids.length && V.every((j) => j.robot)) S.seuls = S.seuls || S.t;   // il ne reste que des robots : on ne fait pas attendre les joueurs
      if ((S.seuls && S.t - S.seuls > 2.5) || v <= (n > 1 ? 1 : 0) || S.t > FIN) { S.fin = S.t; S.evts.push({ e: 'fin', gagnants: S.vivants().map((j) => j.id) }); } }
  };
  S.retirer = (id) => { const j = J.get(id); if (j && j.etat < 2 && !S.fin) { j.etat = 3; j.vy = 6; j.vx = 9; S.tombes = []; eliminer(j, 'depart'); S.sortis.push(S.tombes); } };
  const c2 = (v) => Math.round(v * 100) / 100;
  S.image = () => [Math.round(S.t * 1000) / 1000, ...[...J.values()].map((j) => [c2(j.x), c2(j.y), c2(j.z), c2(j.vx), c2(j.vy), c2(j.vz), c2(j.cap), j.etat])];
  return S;
}
module.exports = { creerPartie, DEPART, FIN };
