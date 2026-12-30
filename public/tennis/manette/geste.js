// 🎾 Le téléphone est une raquette. Calcul pur (aucun accès au navigateur) : testé avec des mouvements simulés.
// Un coup = trois temps : préparation (la raquette recule ou attend) → frappe (elle part vite, longtemps et dans une seule direction) → contact, au SOMMET de vitesse du geste.
// Capteurs réunis : gyroscope → vitesse du bout de la raquette et torsion du poignet ; accéléromètre → vitesse de la main, vraie direction du geste.
//   vitesse du geste → puissance · vers la gauche ou la droite → direction · nettement vers le haut → lob · nettement vers le bas → amorti · poignet → effet
const RAD = Math.PI / 180, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], lg = (a) => Math.hypot(a[0], a[1], a[2]), borne = (v, a, b) => Math.max(a, Math.min(b, v)), croix = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], med = (l) => [...l].sort((a, b) => a - b)[Math.floor(l.length / 2)];
const mulQ = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]], tourne = (q, v) => mulQ(mulQ(q, [v[0], v[1], v[2], 0]), [-q[0], -q[1], -q[2], q[3]]).slice(0, 3);
// ⚙️ Tous les seuils. Vitesses en m/s, longueurs en mètres, angles en degrés, durées en secondes.
export const REGLAGES = {
  levier: 0.55, main: 0.6,           // longueur bras + raquette ; part de la vitesse de la main
  filtre: 0.009,                     // lissage des vibrations
  depart: 0.9,                       // en dessous : la raquette est calme
  seuil: 0.42, mini: 1.5,            // une frappe atteint au moins cette part du geste d'étalonnage, et cette vitesse
  trajet: 0.36, droit: 0.8,          // la raquette parcourt au moins 36 cm, presque en ligne : une secousse va et vient sur place
  duree: 0.052, chute: 0.9,           // durée minimale ; le contact est reconnu quand la vitesse retombe à 90 %
  repos: 0.3,                        // temps mort après un coup : jamais deux frappes pour un geste
  angle: 40, large: 80,             // degrés pour envoyer la balle sur la ligne de côté ; au-delà de « large », c'est la préparation
  lob: 36, amorti: -34,              // pente du geste
  torsion: 60, pente: 70,            // degrés de poignet, ou de pente, pour un effet complet
  derive: 0.06,                      // le « droit devant » suit doucement les gestes : le gyroscope dérive un peu
  nEtalon: 3,
};
const K = REGLAGES, angleH = (v) => Math.atan2(v[0], -v[2]) / RAD, ecartA = (a) => ((((a + 180) % 360) + 360) % 360) - 180;

export function creerRaquette({ surFrappe = () => {}, surRefus = () => {}, surEtalon = () => {}, surEtat = () => {} }) {
  const B = { etat: 'etalon', ref: 0, sens: 1, gain: 1, main: 1, gauche: false, vitesse: 0, nEtalon: 0, cap: null, pente0: 0, tors0: 0 }; let vm = [0, 0, 0], V = [0, 0, 0], S = null, mort = 0, T = 0, calme = 0, passe = null, essais = [], lot = null, tLot = 0;
  const vers = (e) => { if (B.etat !== e) { B.etat = e; surEtat(e); } };
  B.etalonner = () => { B.ref = 0; B.cap = null; B.nEtalon = 0; essais = []; lot = null; S = null; vers('etalon'); };
  B.memoire = () => (B.ref ? { ref: B.ref, pente0: B.pente0, tors0: B.tors0, sens: B.sens, gain: B.gain, gauche: B.gauche } : null);
  B.charger = (o) => { if (!(o?.ref > 0.8 && o.ref < 30)) return false; for (const k of ['ref', 'pente0', 'tors0', 'sens', 'gain', 'gauche']) if (o[k] != null) B[k] = o[k]; B.nEtalon = K.nEtalon; vers('pret'); return true; };
  B.regler = (o) => { if (o.sens) B.sens = borne(o.sens, 0.5, 2); if (o.gain) B.gain = borne(o.gain, 0.6, 1.6); if (o.gauche != null) B.gauche = !!o.gauche; };
  B.recentrer = () => { B.cap = null; };                            // le prochain geste redéfinit « droit devant »
  const force = (v) => borne(0.55 * (v / B.ref) ** 1.1 * B.gain, 0.06, 1.2); B.force = () => (B.ref && S && B.etat === 'frappe' ? force(S.max) : null);

  function etalon(c) { if (!lot) { lot = c; tLot = T; } else if (c.v > lot.v) lot = c; }
  function finEtalon() {
    const c = lot; lot = null; if (c.v < K.mini * 1.15) return surEtalon({ ok: false, n: essais.length, raison: 'doux' }); if (essais.length) { const a = Math.abs(ecartA(c.a - essais[0].a)), r = c.v / med(essais.map((x) => x.v)); if (a > 55 || r > 2.4 || r < 0.42) { if (essais.length === 1) essais = [c]; return surEtalon({ ok: false, n: B.nEtalon = essais.length, raison: 'different' }); } }
    essais.push(c); B.nEtalon = essais.length; const fini = essais.length >= K.nEtalon; if (fini) { B.ref = med(essais.map((x) => x.v)); B.pente0 = borne(med(essais.map((x) => x.pente)), -30, 30); B.tors0 = borne(med(essais.map((x) => x.tors)), -45, 45); let x = 0, z = 0; for (const e of essais) { x += Math.sin(e.a * RAD); z += Math.cos(e.a * RAD); } B.cap = Math.atan2(x, z) / RAD; vers('pret'); } surEtalon({ ok: true, n: essais.length, fini });
  }
  function conclure() {
    const p = S.haut, h = Math.hypot(p[0], p[2]), v = S.max, a = angleH(p), pente = Math.atan2(p[1], h) / RAD, c = { v, a, pente, tors: S.torsP, t: S.tP }; passe = S.D; const long = lg(S.D), net = S.len ? long / S.len : 0;
    if (long < K.trajet || net < (long > 0.6 ? K.droit - 0.2 : K.droit) || S.tP - S.t0 < K.duree * 1000) { S = null; if (B.ref && v > B.ref * K.seuil) surRefus({ raison: 'secousse' }); return; } S = null;
    if (!B.ref) return etalon(c); if (B.cap == null) B.cap = a; let d = ecartA(a - B.cap); const raide = Math.abs(pente - B.pente0);
    if (raide < 60 && (Math.abs(d) > K.large || (Math.abs(d) > 52 && v < B.ref * 0.65))) return surRefus({ raison: 'preparation' });                 // la raquette recule : c'est l'élan
    const pe = pente - B.pente0, g = pe > K.lob ? 'lob' : pe < K.amorti ? 'amorti' : 'coup'; if (g !== 'coup') d *= Math.cos(borne(pente, -80, 80) * RAD) ** 0.5 * (Math.abs(d) > K.large ? 0 : 1);
    else if (Math.abs(d) < 45) B.cap = ecartA(B.cap + d * K.derive); const sg = (B.gauche ? -1 : 1) * (B.main || 1), to = -(c.tors - B.tors0) * sg, l = borne(to / K.torsion + (g === 'coup' ? pe / K.pente : 0), -1, 1), dd = borne(d / K.angle, -1, 1);
    mort = K.repos; vers('fini'); surFrappe({ t: c.t, f: force(v), d: dd, g, l: Math.abs(l) < 0.12 ? 0 : l, c: borne((dd * Math.abs(to)) / K.torsion, -1, 1), v, angle: d, pente: pe, torsion: to });
  }
  // q : orientation (téléphone → monde, y vers le haut) · w : rotation (rad/s, axes du téléphone) · t : heure de la mesure (ms) · haut : accélération et pesanteur (m/s², axes du téléphone)
  B.maj = (q, w, dt, t, haut) => {
    if (!q) return; T += dt; const y = tourne(q, [0, 1, 0]), W = tourne(q, w), tip = croix(W, y).map((x) => x * K.levier); if (haut) { const a = tourne(q, haut); a[1] -= 9.81; const f = Math.exp(-dt / 0.32); for (let i = 0; i < 3; i++) vm[i] = (vm[i] + a[i] * dt) * f; } if (lg(w) < 0.5) { calme += dt; if (calme > 0.12) vm = vm.map((x) => x * 0.8); } else calme = 0;
    const k = 1 - Math.exp(-dt / K.filtre); for (let i = 0; i < 3; i++) V[i] += (tip[i] + vm[i] * K.main - V[i]) * k; const s = (B.vitesse = lg(V)); if (mort > 0) mort -= dt; const bas = Math.max(K.depart, (B.ref || 0) * 0.14) / Math.sqrt(B.sens), min = Math.max(K.mini, (B.ref || 0) * K.seuil) / B.sens;
    if (lot && T - tLot > 0.75 && s < bas * 1.5) finEtalon();
    if (S && dot(V, S.D) < 0 && lg(S.D) > 0.02) { S = null; }                                                             // changement de sens : un nouveau mouvement commence
    if (passe && (s < bas || dot(V, passe) < 0)) passe = null;                                                            // le même élan ne compte qu'une fois
    if (!S) { if (s > bas && mort <= 0 && !passe) { S = { t0: t, D: [0, 0, 0], len: 0, max: 0, haut: [...V], tP: t, tors: 0, torsP: 0 }; if (B.ref) vers('frappe'); } else { if (B.ref && mort <= 0) vers('pret'); return; } }
    for (let i = 0; i < 3; i++) S.D[i] += V[i] * dt; S.len += s * dt; S.tors += (w[1] / RAD) * dt; if (s > S.max) { S.max = s; S.haut = [...V]; S.tP = t; S.torsP = S.tors; }
    if (s < S.max * K.chute && t - S.tP > 8) { if (S.max >= min) conclure(); else if (s < bas) S = null; }
  };
  B.diag = () => ({ etat: B.etat, vitesse: B.vitesse, ref: B.ref, cap: B.cap, pente0: B.pente0, tors0: B.tors0, trajet: S ? lg(S.D) : 0 }); return B;
}
