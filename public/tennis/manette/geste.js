// 🎾 Le téléphone est une raquette, suivie en permanence. Calcul pur (aucun accès au navigateur) : testé avec des mouvements simulés.
// 1. SUIVI : à chaque mesure, orientation de la raquette par rapport à l'écran, plus un petit déplacement de la main. L'écran recopie tout.
// 2. FRAPPE : un balancement (la raquette tourne d'un trait, assez vite et assez loin) ; le contact est daté au sommet de vitesse. Aucun réglage préalable.
//    Le sens de rotation autour de la verticale distingue le coup droit, le revers et l'élan : l'élan part à l'envers et ne compte jamais comme une frappe.
//   vitesse → puissance · vers la gauche ou la droite → direction · franchement vers le haut → lob · doucement vers le bas → amorti · poignet → effet
const RAD = Math.PI / 180, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], lg = (a) => Math.hypot(a[0], a[1], a[2]), borne = (v, a, b) => Math.max(a, Math.min(b, v)), croix = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], med = (l) => [...l].sort((a, b) => a - b)[Math.floor(l.length / 2)];
const mulQ = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]], tourne = (q, v) => mulQ(mulQ(q, [v[0], v[1], v[2], 0]), [-q[0], -q[1], -q[2], q[3]]).slice(0, 3);
// ⚙️ Tous les seuils. Vitesses en m/s, longueurs en mètres, angles en degrés, durées en secondes.
export const REGLAGES = {
  levier: 0.55, main: 0.6,           // longueur bras + raquette ; part de la vitesse de la main
  filtre: 0.009,                     // lissage des vibrations
  calme: 0.7, mini: 1.7,             // en dessous : raquette calme ; vitesse minimale d'une frappe (un petit coup de poignet suffit)
  trajet: 25, montee: 0.043,         // la raquette a tourné d'au moins 25° et mis 43 ms à prendre sa vitesse : une secousse n'y arrive pas
  secousses: 3, dSecousses: 0.5,     // autant d'allers-retours en une demi-seconde : le téléphone est secoué
  chute: 0.88, repos: 0.3,           // le contact est reconnu quand la vitesse retombe à 88 % ; temps mort après une frappe
  doute: 0.2,                        // coup donné à l'envers du côté attendu : on attend de voir si c'était l'élan
  force: 7, force0: 3.4, force1: 17,  // vitesse d'un coup normal, apprise peu à peu entre ces bornes
  angle: 48, lob: 46, amorti: -42,   // degrés pour viser la ligne de côté ; pente d'un lob, d'un amorti
  torsion: 60, pente: 75,            // degrés de poignet, ou de pente, pour un effet complet
  recentre: 4, ecart: 35,            // au repos, « droit devant » se recale tout seul s'il est à moins de 35° : le gyroscope dérive toujours un peu
  lancer: 1.1,                       // lever la raquette à cette vitesse lance la balle du service
};
const K = REGLAGES, angleH = (v) => Math.atan2(v[0], -v[2]) / RAD, ecartA = (a) => ((((a + 180) % 360) + 360) % 360) - 180;

export function creerRaquette({ surFrappe = () => {}, surRefus = () => {}, surLever = () => {}, surEtat = () => {} }) {
  const B = { etat: 'pret', centre: false, ref: K.force, sens: 1, gain: 1, main: 1, gauche: false, service: false, fige: false, proche: null, vitesse: 0, cap: null, tors0: 0, direct: { q: [0, 0, 0, 1], h: [0, 0, 0], v: 0 } }; let vm = [0, 0, 0], dep = [0, 0, 0], V = [0, 0, 0], S = null, mort = 0, T = 0, repos = 0, doute = null, retours = [], ecarts = [], der = null, forces = [], torsions = [], leve = 0;
  const vers = (e) => { if (B.etat !== e) { B.etat = e; surEtat(e); } };
  B.memoire = () => ({ v: 2, ref: B.ref, tors0: B.tors0, sens: B.sens, gain: B.gain, gauche: B.gauche });
  B.charger = (o) => { if (o?.v !== 2 || !(o.ref > 0.8 && o.ref < 30)) return false; for (const k of ['ref', 'tors0', 'sens', 'gain', 'gauche']) if (o[k] != null) B[k] = o[k]; B.centre = true; return true; };
  B.regler = (o) => { if (o.sens) B.sens = borne(o.sens, 0.5, 2); if (o.gain) B.gain = borne(o.gain, 0.6, 1.6); if (o.gauche != null) B.gauche = !!o.gauche; };
  B.oublier = () => { B.centre = false; B.cap = null; B.ref = K.force; B.tors0 = 0; forces = []; torsions = []; ecarts = []; };
  // « devant » : le haut du téléphone s'il est couché, son dos s'il est tenu debout ; entre les deux, un mélange
  let q0 = null; const devant = (q) => { const y = tourne(q, [0, 1, 0]), z = tourne(q, [0, 0, -1]), k = Math.max(0, y[1]); const h = [y[0] + z[0] * k, 0, y[2] + z[2] * k]; return Math.hypot(h[0], h[2]) > 0.25 ? angleH(h) : null; };
  B.recentrer = () => { B.centre = true; const a = q0 && devant(q0); if (a != null) B.cap = a; ecarts = []; return a != null; };
  const garde = (l, x) => { l.push(x); if (l.length > 9) l.shift(); };
  const force = (v) => borne(0.55 * (v / B.ref) ** 1.05 * B.gain, 0.08, 1.2); B.force = () => (S && !S.fini && B.etat === 'frappe' ? force(S.max) : null);

  // surFrappe renvoie false quand le geste ne servait à rien (pas de balle) : la raquette n'apprend que des vraies frappes
  function frapper(c) {
    doute = null; if (B.cap == null) B.cap = c.a; const f = force(c.v), pe = c.pente, g = B.service ? 'coup' : pe > K.lob ? 'lob' : pe < K.amorti && f < 0.62 ? 'amorti' : 'coup'; let d = ecartA(c.a - B.cap); const reel = d; if (Math.abs(pe) > 60) d *= 0.4; if (Math.abs(d) > 100) d = 0;
    const sg = (B.gauche ? -1 : 1) * (B.service ? 1 : B.main || 1), brut = -c.tors * sg, to = brut - B.tors0, l = borne(to / K.torsion + (g === 'coup' && !B.service ? pe / K.pente : 0), -1, 1), dd = borne(d / K.angle, -1, 1);
    vers('fini'); if (surFrappe({ t: c.t, f, d: dd, g, l: Math.abs(l) < 0.12 ? 0 : l, c: borne((dd * Math.abs(to)) / K.torsion, -1, 1), v: c.v, angle: d, pente: pe, torsion: to }) === false) return vers('pret');
    mort = K.repos; der = { T: c.T, v: c.v };
    garde(forces, c.v); B.ref += (borne(med(forces), K.force0, K.force1) - B.ref) * (forces.length < 4 ? 0.5 : 0.3); garde(torsions, brut); if (torsions.length >= 4) B.tors0 += (borne(med(torsions), -35, 35) - B.tors0) * 0.2;
    // trois frappes de suite loin sur le même côté : la personne s'est tournée, son « devant » aussi
    if (Math.abs(pe) < 45) { ecarts.push(reel); if (ecarts.length > 3) ecarts.shift(); if (ecarts.length === 3 && ecarts.every((x) => Math.abs(x) > 62 && x * reel > 0)) { B.cap = ecartA(B.cap + med(ecarts)); ecarts = []; } else if (g === 'coup' && Math.abs(reel) < 50) B.cap = ecartA(B.cap + reel * 0.08); }
  }
  function conclure() {
    S.fini = true; const p = S.haut, W = S.W, L = lg(W) || 1; retours = retours.filter((x) => T - x < K.dSecousses);
    if (S.ang < K.trajet || ((S.tP - S.t0) / 1000 < K.montee && S.ang < 50) || retours.length >= K.secousses) return surRefus({ raison: 'secousse' });
    const c = { v: S.max, a: angleH(p), pente: Math.atan2(p[1], Math.hypot(p[0], p[2])) / RAD, tors: S.torsP, t: S.tP, T };
    // la raquette tourne-t-elle dans le sens du coup attendu ? coup droit d'un droitier : de la droite vers la gauche
    const lacet = W[1] / L, sens = lacet * (B.gauche ? -1 : 1) * (B.main || 1); let recul = false;
    if (B.service) { const cap = B.cap ?? c.a, av = Math.cos(ecartA(c.a - cap) * RAD) * Math.hypot(p[0], p[2]); recul = p[1] > 0.35 * S.max && av < 0.55 * S.max; }           // au service, monter la raquette n'est pas frapper
    else recul = Math.abs(lacet) > 0.45 && sens < 0;
    if (recul && der && T - der.T < 1.3 && S.max < der.v * 0.85) return;                                                                      // retour en garde après une frappe
    if (recul && !(!B.service && B.proche?.(c.t))) { doute = B.service ? null : c; vers('elan'); return surRefus({ raison: 'elan' }); }          // au moment du contact, tout balancement compte, même à l'envers
    frapper(c);
  }
  // q : orientation (téléphone → monde, y vers le haut) · w : rotation (rad/s, axes du téléphone) · t : heure de la mesure (ms) · haut : accélération et pesanteur (m/s², axes du téléphone)
  B.maj = (q, w, dt, t, haut) => {
    if (!q) return; q0 = q; T += dt; const y = tourne(q, [0, 1, 0]), W = tourne(q, w), tip = croix(W, y).map((x) => x * K.levier), wr = lg(tip) / K.levier;
    if (haut) { const a = tourne(q, haut); a[1] -= 9.81; const f = Math.exp(-dt / 0.32), f2 = Math.exp(-dt / 0.28); for (let i = 0; i < 3; i++) { vm[i] = borne((vm[i] + a[i] * dt) * f, -7, 7); dep[i] = borne((dep[i] + vm[i] * dt) * f2, -0.4, 0.4); } }
    if (lg(w) < 0.9) { repos += dt; if (repos > 0.12) vm = vm.map((x) => x * 0.8); } else repos = 0;
    // ─── « droit devant » : pris au premier moment calme, puis recalé doucement au repos ───
    if ((repos > 0.2 && !B.fige) || (B.cap == null && T > 0.4)) { const a = devant(q); if (a != null && (B.cap == null || Math.abs(ecartA(a - B.cap)) < K.ecart)) B.cap = B.cap == null ? a : ecartA(B.cap + ecartA(a - B.cap) * (1 - Math.exp(-dt / K.recentre))); }
    const k = 1 - Math.exp(-dt / K.filtre); for (let i = 0; i < 3; i++) V[i] += (tip[i] + vm[i] * K.main - V[i]) * k; const s = (B.vitesse = lg(V));
    // ─── le suivi, recopié par l'écran : x à droite, y en haut, −z vers l'écran ───
    const dm = ((B.cap || 0) * RAD) / 2, qc = [0, Math.sin(dm), 0, Math.cos(dm)]; B.direct.q = mulQ(qc, q); B.direct.h = tourne(qc, dep); B.direct.v = s;
    // ─── la frappe ───
    if (mort > 0) mort -= dt; const bas = K.calme / Math.sqrt(B.sens), min = K.mini / B.sens;
    if (doute && T - doute.T > K.doute) { const c = doute; doute = null; if (!(S && !S.fini && S.ang > 4)) frapper(c); }                  // pas d'autre mouvement derrière : c'était bien la frappe
    if (S && dot(W, S.W) < 0) { if (S.max > 1.2) retours.push(T); S = null; }                                                             // la raquette repart dans l'autre sens
    if (!S) { if (s > bas && wr > 0.8) S = { t0: t, W: [0, 0, 0], ang: 0, max: 0, haut: [...V], tP: t, tors: 0, torsP: 0, fini: false, leve: false }; else { if (mort <= 0 && !doute) vers('pret'); return; } }
    for (let i = 0; i < 3; i++) S.W[i] += W[i] * dt; S.ang += (wr * dt) / RAD; S.tors += (w[1] / RAD) * dt; if (s > S.max) { S.max = s; if (!S.fini) { S.haut = [...V]; S.tP = t; S.torsP = S.tors; } }
    if (!S.leve && S.ang > 14 && V[1] > K.lancer && V[1] > 0.5 * s && T - leve > 0.6) { S.leve = true; leve = T; surLever(); }
    if (mort > 0) S.fini = true; if (!S.fini && s > min) vers('frappe');
    if (!S.fini && s < S.max * K.chute && t - S.tP > 8 && S.max >= min) conclure(); if (s < bas * 0.7 && t - S.tP > 60) S = null;
  };
  B.diag = () => ({ etat: B.etat, vitesse: B.vitesse, ref: B.ref, cap: B.cap, tors0: B.tors0, angle: S ? S.ang : 0 }); return B;
}
