// 🎪 L'arène du Funambule, calculée par le serveur : plateformes, billes, canons, projectiles, événements, éliminations, robots.
// Angles : 0 = vers la télé (z+), direction = (sin a, cos a). La physique d'une bille est dans public/funambule/physique.js.
const { P, ARMES, EVTS, borne, milieu, pas, choc, cercle, ALLONGE } = require('../public/funambule/physique.js');
const { shuffle } = require('./_utils');
const DT = 1 / 60, DEUX = Math.PI * 2, tour = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const SPECIALES = ['dispersion', 'bombe', 'vent', 'missile'];
const ROBOTS = { facile: { delai: 20, bruit: 0.34, tir: 0.35 }, normal: { delai: 15, bruit: 0.22, tir: 0.55 }, difficile: { delai: 10, bruit: 0.12, tir: 0.8 } };
const RETRAIT = 4;            // un tir compte pour une élimination jusqu'à 4 s après l'impact

function creerPartie({ ids, robots = [], niveau = 'normal', manche = 1, essai = false, graine = Math.floor(Math.random() * 1e6), hasard = Math.random, debut = -5 }) {
  const tous = shuffle([...ids, ...robots]), n = tous.length, M = { graine: graine % 1000, niveau: manche - 1, essai, evts: [] };
  const S = { t: debut, M, evts: [], sortis: [], fini: false, ordre: tous };
  const J = tous.map((id, i) => { const th = (i / n) * DEUX + (n === 2 ? Math.PI / 2 : 0); return { id, i, robot: robots.includes(id), th, vise: th, x: 0, z: 0, y: 0, b: { x: 0, z: 0, vx: 0, vz: 0, ix: 0, iz: 0, wx: 0, wz: 0 }, cx: 0, cz: 0, n: null, retard: 0.15, a: hasard() * DEUX, w: (i % 2 ? -1 : 1) * 1.45, recharge: 0, arme: 'boulet', munitions: 0, sac: [], mort: false, retour: 0, touche: null, E: null, memoire: [], bx: hasard() * 9, tirs: 0, reussis: 0 }; });
  const parId = new Map(J.map((p) => [p.id, p])); let rho = cercle(n), projs = [], nProj = 0, prochArme = essai ? 6 : 14, prochEvt = 20, sacEvt = [], pluie = [];
  const vivants = () => J.filter((p) => !p.mort), actif = (type) => M.evts.some((e) => e.type === type && S.t >= e.debut && S.t < e.fin);
  const placer = (p) => { p.x = Math.sin(p.th) * rho * ALLONGE; p.z = Math.cos(p.th) * rho; p.y = Math.sin(S.t * 0.9 + p.i * 1.9) * (essai ? 0.1 : 0.12 + 0.16 * borne(S.t / 80)); };
  J.forEach(placer);

  // les plateformes restantes se rapprochent et se répartissent à nouveau
  function repartir() { const l = vivants().sort((a, b) => a.vise - b.vise), k = l.length; if (!k || essai) return; let sx = 0, sy = 0; l.forEach((p, i) => { const d = p.vise - (i / k) * DEUX; sx += Math.cos(d); sy += Math.sin(d); }); let o = Math.atan2(sy, sx); if (k === 2) o = o > 0 ? Math.PI / 2 : -Math.PI / 2;      // à deux : côte à côte à l'écran, jamais l'un derrière l'autre
    l.forEach((p, i) => { p.vise = p.th + tour(o + (i / k) * DEUX - p.th); }); }

  function tirer(p) {
    if (p.mort || p.recharge > 0 || S.t < 0 || S.fini) return false;
    const sup = actif('super'), nom = sup ? 'super' : p.arme, A = ARMES[nom], a = p.a - p.w * p.retard; p.recharge = A.recharge; p.tirs++;
    // la cible la plus proche de l'axe du canon ; viser au centre fait mouche au centre
    let but = null, ecart = 9; for (const q of J) { if (q === p || q.mort) continue; const d = Math.hypot(q.x - p.x, q.z - p.z), e = tour(a - Math.atan2(q.x - p.x, q.z - p.z)), c = Math.atan((P.R + 0.45) / d) + 0.03; if (Math.abs(e) < (nom === 'missile' ? 0.75 : c) && Math.abs(e) / c < ecart) { ecart = Math.abs(e) / c; but = { q, d, e }; } }
    const tirCommun = { compte: false }, lancer = (da, f) => {
      const dir = a + da; let X, Z, Y;
      if (but && nom !== 'missile') { const lat = but.d * Math.tan(borne(but.e + da, -1, 1)) * 0.55, u = Math.atan2(but.q.x - p.x, but.q.z - p.z); X = but.q.x + Math.cos(u) * lat; Z = but.q.z - Math.sin(u) * lat; Y = but.q.y; } else { const l = nom === 'missile' ? 5 : rho * 2 + 6; X = p.x + Math.sin(dir) * l; Z = p.z + Math.cos(dir) * l; Y = p.y - 1.5; }
      const ox = p.x + Math.sin(a) * 2.2, oz = p.z + Math.cos(a) * 2.2, oy = p.y + 0.15, l = Math.hypot(X - ox, Z - oz) || 1, T = Math.max(0.12, l / A.v), g = nom === 'vent' || nom === 'missile' ? 0 : 7;
      const q = { id: ++nProj, de: p.id, arme: nom, f, x: ox, y: oy, z: oz, vx: (X - ox) / T, vz: (Z - oz) / T, vy: nom === 'missile' ? 1.4 : (Y + 0.1 - oy) / T + 0.5 * g * T, g, t: S.t, cible: nom === 'missile' && but ? but.q.id : null, vus: [], tir: tirCommun };
      projs.push(q); return q.id;
    };
    const l = []; if (A.plombs) for (let i = 0; i < A.plombs; i++) l.push(lancer((i - (A.plombs - 1) / 2) * 0.075 + (hasard() - 0.5) * 0.04, A.f)); else l.push(lancer(0, A.f));
    p.b.wx -= Math.sin(a) * 1.3; p.b.wz -= Math.cos(a) * 1.3;              // recul : tirer déséquilibre un peu
    S.evts.push({ e: 'tir', t: S.t, de: p.id, arme: nom, a, l }); if (!sup && p.arme !== 'boulet' && --p.munitions <= 0) { p.arme = 'boulet'; S.evts.push({ e: 'arme', t: S.t, id: p.id, arme: 'boulet', n: 0 }); }
    return true;
  }
  // à 16, on reçoit beaucoup plus de tirs qu'à 4 ; et les premières secondes servent à prendre ses marques
  const doseur = () => (1 - 0.25 * borne((vivants().length - 6) / 10)) * (essai ? 0.8 : 0.6 + 0.4 * borne(S.t / 12));
  function toucher(q, p, f, x, z) {
    const h = Math.hypot(q.vx, q.vz) || 1, hx = q.ciel ? 0 : q.vx / h, hz = q.ciel ? 0 : q.vz / h; choc(p.b, x - p.x, z - p.z, hx, hz, f * doseur(), p.E.R);
    if (q.de) { p.touche = { par: q.de, t: S.t }; const a = parId.get(q.de); if (a && !q.tir.compte) { q.tir.compte = true; a.reussis++; } }
  }
  function impact(q, p) {
    const A = ARMES[q.arme], touches = [p.id]; toucher(q, p, q.f, q.x, q.z);
    if (A?.souffle) for (const r of J) { if (r === p || r.mort || r.id === q.de) continue; const d = Math.hypot(r.x - q.x, r.z - q.z); if (d > A.souffle + P.R) continue; const v = { vx: r.x - q.x, vz: r.z - q.z, de: q.de, tir: q.tir }; toucher(v, r, q.f * 0.38, r.x, r.z); touches.push(r.id); }
    S.evts.push({ e: 'impact', t: S.t, id: q.id, arme: q.arme, x: q.x, y: p.y + 0.05, z: q.z, sur: p.id, touches, de: q.de });
  }
  function projectiles() {
    projs = projs.filter((q) => {
      if (q.cible) { const c = parId.get(q.cible); if (c && !c.mort) { const dx = c.x - q.x, dz = c.z - q.z, dy = c.y + 0.1 - q.y, d = Math.hypot(dx, dz) || 1, v = ARMES.missile.v, k = borne((S.t - q.t) * 5) * 0.075; q.vx += ((dx / d) * v - q.vx) * k; q.vz += ((dz / d) * v - q.vz) * k; q.vy += ((dy / Math.max(0.15, d / v)) - q.vy) * (d < 4 ? 0.12 : 0.03); } }
      const y0 = q.y; q.vy -= q.g * DT; q.x += q.vx * DT; q.y += q.vy * DT; q.z += q.vz * DT;
      for (const p of J) {
        if (p.mort || p.id === q.de) continue; const d = Math.hypot(p.x - q.x, p.z - q.z);
        if (q.arme === 'vent') { if (d < p.E.R + 0.5 && !q.vus.includes(p.id)) { q.vus.push(p.id); toucher(q, p, q.f * (q.vus.length > 1 ? 0.6 : 1), p.x - q.vx * 0.05, p.z - q.vz * 0.05); S.evts.push({ e: 'souffle', t: S.t, sur: p.id, de: q.de, x: p.x, y: p.y, z: p.z, a: Math.atan2(q.vx, q.vz) }); } continue; }
        if (d < p.E.R + 0.22 && y0 >= p.y - 0.3 && q.y <= p.y + (q.cible ? 0.35 : 0.12)) { impact(q, p); return false; }
      }
      return q.y > -9 && S.t - q.t < 4;
    });
  }
  function eliminer(p) {
    const par = p.touche && S.t - p.touche.t < RETRAIT && p.touche.par !== p.id ? p.touche.par : null; S.evts.push({ e: 'sorti', t: S.t, id: p.id, par, x: p.b.x, z: p.b.z, vx: p.b.vx, vz: p.b.vz }); p.mort = true;
    if (essai) { p.retour = S.t + 1.6; return; } p.fin = S.t; S.sortis.push({ id: p.id, t: S.t, par }); p.a0 = p.a; repartir();
  }
  function evenements() {
    if (S.t < 0) return;
    if (S.t >= prochArme) {          // tout le monde reçoit une arme au même moment, et chacun aura eu les quatre avant d'en revoir une
      prochArme += essai ? 9 : 14; for (const p of vivants()) { if (!p.sac.length) p.sac = shuffle(SPECIALES); p.arme = p.sac.pop(); p.munitions = 2; S.evts.push({ e: 'arme', t: S.t, id: p.id, arme: p.arme, n: 2 }); }
    }
    if (essai) return;
    if (S.t >= prochEvt) {
      if (!sacEvt.length) sacEvt = shuffle(Object.keys(EVTS)); let type = sacEvt.pop(); if (S.t < 25 && type === 'gravite' && sacEvt.length) { sacEvt.unshift(type); type = sacEvt.pop(); }
      const e = { type, annonce: S.t, debut: S.t + 2.5, fin: S.t + 2.5 + EVTS[type].d, dir: hasard() * DEUX, qui: [] }, l = shuffle(vivants());
      if (type === 'pente') e.qui = l.slice(0, Math.ceil(l.length / 2)).map((p) => p.i);
      if (type === 'pente' && l.length > 1) { const f = { ...e, debut: e.fin, fin: e.fin + EVTS.pente.d, suite: true, qui: l.slice(Math.ceil(l.length / 2)).map((p) => p.i) }; M.evts.push(e, f); S.evts.push({ e: 'evt', t: S.t, evts: [e, f] }); } else { M.evts.push(e); S.evts.push({ e: 'evt', t: S.t, evts: [e] }); }
      if (type === 'boulets') for (const p of l) for (let k = 0; k < 3; k++) pluie.push({ t: e.debut + 0.3 + k * 2.1 + hasard() * 1.2, i: p.i });   // autant de boulets pour chacun
      prochEvt = e.fin + (type === 'pente' ? EVTS.pente.d : 0) + Math.max(1, 7.5 - S.t / 14);
    }
    pluie = pluie.filter((m) => { if (S.t < m.t) return true; const p = J[m.i]; if (p.mort) return false; const r = p.E.R * 0.8 * Math.sqrt(hasard()), a = hasard() * DEUX, D = 1.25, x = Math.cos(a) * r, z = Math.sin(a) * r; projs.push({ id: ++nProj, de: null, ciel: true, arme: 'ciel', f: 1.05, x: p.x + x, z: p.z + z, y: p.y + 13 * D, vx: 0, vz: 0, vy: -13, g: 0, t: S.t, vus: [], suit: p, dx: x, dz: z }); S.evts.push({ e: 'mire', t: S.t, sur: p.id, x, z, d: D, id: nProj }); return false; });
    for (const q of projs) if (q.suit) { q.x = q.suit.x + q.dx; q.z = q.suit.z + q.dz; }
  }
  // robots : ils voient avec un temps de retard, corrigent, et tirent quand le canon passe devant quelqu'un
  function robot(p) {
    const N = ROBOTS[niveau] || ROBOTS.normal, b = p.b; p.memoire.push([b.x, b.z, b.vx, b.vz]); if (p.memoire.length > N.delai) p.memoire.shift(); const [x, z, vx, vz] = p.memoire[0], q = S.t * 1.3 + p.bx;
    p.cx = borne(-1.15 * x - 0.95 * vx + N.bruit * (Math.sin(q) + Math.sin(q * 2.3)), -1, 1); p.cz = borne(-1.15 * z - 0.95 * vz + N.bruit * (Math.cos(q * 1.1) + Math.sin(q * 1.9)), -1, 1);
    if (p.recharge > 0 || S.t < 1 || Math.hypot(x, z) > p.E.R * 0.8) return; p.retard = 0; let v = null; for (const c of J) { if (c === p || c.mort) continue; const e = Math.abs(tour(p.a - Math.atan2(c.x - p.x, c.z - p.z))); if (e < 0.6 / Math.hypot(c.x - p.x, c.z - p.z)) v = c.id; }
    if (v && v !== p.vu && hasard() < N.tir) tirer(p); p.vu = v;
  }
  S.avancer = () => {
    S.t += DT; const l = vivants(); evenements();
    rho += (cercle(essai ? n : Math.max(2, l.length)) - rho) * (1 - Math.exp(-DT * 0.55)); if (n === 1) rho = 0;
    for (const p of J) {
      if (p.mort) { if (p.retour && S.t > p.retour) { p.retour = 0; p.mort = false; p.touche = null; Object.assign(p.b, { x: 0, z: 0, vx: 0, vz: 0, ix: 0, iz: 0, wx: 0, wz: 0, libre: false }); S.evts.push({ e: 'retour', t: S.t, id: p.id }); } if (essai) placer(p); continue; }
      p.th += (p.vise - p.th) * (1 - Math.exp(-DT * 0.7)); placer(p); p.E = milieu(M, p.i, S.t); if (S.t < -2.4) continue;
      p.a += p.w * (essai ? 0.85 : 1 + 0.25 * borne(S.t / 90)) * DT; if (p.recharge > 0) p.recharge -= DT; if (p.robot) robot(p);
      if (S.t < 0) { p.b.ix += (p.cx - p.b.ix) * 0.1; p.b.iz += (p.cz - p.b.iz) * 0.1; continue; }                 // avant le départ, le plateau suit déjà la main mais la bille est tenue
      if (S.fini) { p.b.vx *= 0.9; p.b.vz *= 0.9; p.b.x *= 0.96; p.b.z *= 0.96; p.b.ix *= 0.9; p.b.iz *= 0.9; continue; }
      if (pas(p.b, p.cx, p.cz, p.E, DT)) eliminer(p);
    }
    projectiles();
    if (!S.fini && !essai && S.t > 0) { const r = vivants(); if (r.length === 0 || (n > 1 && r.length === 1) || (ids.length && !r.some((p) => !p.robot))) { S.fini = true; S.evts.push({ e: 'fin', t: S.t, gagnants: r.map((p) => p.id) }); } }
  };
  S.commander = (id, x, z, k, retard) => { const p = parId.get(id); if (!p) return; p.cx = borne(Number(x) || 0, -1, 1); p.cz = borne(Number(z) || 0, -1, 1); if (Number.isFinite(retard)) p.retard = borne(retard, 0, 0.4); k = Math.floor(Number(k)) || 0; if (p.n != null && k > p.n) tirer(p); p.n = k; };   // k compte les appuis : aucun n'est perdu, aucun n'est compté deux fois
  S.retirer = (id) => { const p = parId.get(id); if (p && !p.mort && !essai) { p.touche = null; eliminer(p); } };
  const c = (v) => Math.round(v * 100);
  // une image de la partie : [temps, rayon de l'arène, joueurs…, projectiles…]
  S.image = () => [Math.round(S.t * 1000) / 1000, J.map((p) => [p.mort ? 1 : 0, c(p.x), c(p.y), c(p.z), c(p.b.x), c(p.b.z), c(p.b.vx), c(p.b.vz), c(p.b.ix), c(p.b.iz), c(p.b.wx), c(p.b.wz), c(tour(p.a)), c(Math.max(0, p.recharge))]), projs.map((q) => [q.id, q.arme, c(q.x), c(q.y), c(q.z)])];
  S.armes = () => Object.fromEntries(J.map((p) => [p.id, [p.arme, p.munitions]])); S.J = parId; S.vivants = () => vivants().map((p) => p.id); S.tirer = (id) => tirer(parId.get(id));
  return S;
}
module.exports = { creerPartie, DT, ROBOTS };
