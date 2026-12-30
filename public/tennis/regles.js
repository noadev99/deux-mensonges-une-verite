// 🎾 Règles, physique, déplacements et ordinateur du tennis. Le MÊME fichier sert au serveur, aux écrans et aux tests : chaque coup est décrit par son départ, chacun recalcule la même trajectoire.
// Repère en mètres : x en travers, y vers le haut, z en long ; le filet est à z = 0. Un camp joue du côté s = +1 (z > 0) ou s = −1.
((racine, f) => { const T = f(); if (typeof module === 'object' && module.exports) module.exports = T; else racine.TENNIS = T; })(globalThis, () => {
  const L = 11.885, SV = 6.4, W1 = 4.115, W2 = 5.485, R = 0.033, MASSE = 0.0577, G = 9.81, POTEAU = 6.4, borne = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), mel = (a, b, k) => a + (b - a) * k, doux = (t) => { t = borne(t); return t * t * (3 - 2 * t); }, RAD = Math.PI / 180;
  const hasard = (g) => { let s = (g * 2654435761) >>> 0 || 1; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }, gauss = (r) => Math.sqrt(-2 * Math.log(1 - r() * 0.9999)) * Math.cos(6.2832 * r());

  // ═══ ⚙️ Réglages ═══
  // rebond : hauteur rendue · frot : frein du sol (terre lente, gazon fuyant) · glisse : le joueur glisse en freinant
  const SURFACES = {
    terre: { nom: 'Terre battue', lieu: 'Paris', rebond: 0.82, frot: 0.78, glisse: 1, ligne: 0.62 }, gazon: { nom: 'Gazon', lieu: 'Londres', rebond: 0.69, frot: 0.4, glisse: 0.15, ligne: 0.92 },
    dur: { nom: 'Court dur', lieu: 'New York', rebond: 0.76, frot: 0.6, glisse: 0, ligne: 1 }, nuit: { nom: 'Nocturne', lieu: 'Sous les projecteurs', rebond: 0.76, frot: 0.6, glisse: 0, ligne: 1 },
  };
  const AIR = { trainee: 0.0196, magnus: 0.0356 };                          // ½·ρ·Cd·S/m avec Cd = 0,55 ; ½·ρ·S/m
  // fenêtres de timing, en secondes autour du contact idéal
  const TIMING = { parfait: 0.045, bon: 0.11, tot: 0.23, tard: 0.18 }, FENETRES = { large: 1.35, normale: 1, serree: 0.75 };
  const FORCE = { min: 13.5, plage: 26, courbe: 1.12, service: 27, plageService: 29, lift: 300, lat: 130 };          // m/s et rad/s
  const HUMAIN = { v: 4.8, a: 5.9, reac: 0.26 }, ALLONGE = 1.0;
  const NIVEAUX = {
    amateur: { nom: 'Amateur', v: 4.3, a: 5.4, reac: 0.36, temps: 0.15, force: 0.42, angle: 0.5, ruse: 0.05, filet: 0.06, anticipe: 0 }, pro: { nom: 'Pro', v: 4.9, a: 6.4, reac: 0.27, temps: 0.085, force: 0.68, angle: 0.82, ruse: 0.11, filet: 0.14, anticipe: 0.35 },
    legende: { nom: 'Légende', v: 5.4, a: 7.3, reac: 0.2, temps: 0.052, force: 0.9, angle: 0.97, ruse: 0.15, filet: 0.2, anticipe: 0.7 },
  };
  const FORMATS = { eclair: { nom: 'Tie-break', sets: 1, jeux: 0, tb: 7 }, rapide: { nom: 'Set court', sets: 1, jeux: 3, tb: 5 }, set: { nom: 'Un set', sets: 1, jeux: 6, tb: 7 }, officiel: { nom: 'Deux sets gagnants', sets: 2, jeux: 6, tb: 7, dernier: 10 } };
  const NOMS = ['Alonso Vega', 'Mira Kovac', 'Teo Lindqvist', 'Inès Carval', 'Hugo Marchetti', 'Naomi Sato', 'Viktor Brandl', 'Lucia Ferrante', 'Adam Novotny', 'Zoé Lambrecht', 'Rafael Duarte', 'Elena Petrova', 'Owen Hartley', 'Sofia Almeida', 'Kenji Mori', 'Clara Weiss', 'Milan Horvat', 'Aya Benali', 'Lars Dahl', 'Paola Ricci', 'Dario Conti', 'Iris Vermeer', 'Noé Salazar', 'Hana Suzuki', 'Marek Zelny', 'Lou Castelain', 'Emil Kraus', 'Tessa Moreau', 'Ivan Orlov', 'Maya Lindholm', 'Julio Prado', 'Nora Falk'];
  const hFilet = (x) => 0.914 + (1.07 - 0.914) * borne(Math.abs(x) / 5.029);

  // ═══ La balle ═══ b = { p:[x,y,z], v:[…], w:[…] }  (w : rotation, rad/s)
  const H = 1 / 240;
  function rebondir(b, S, ligne) {
    const { v, w } = b, vy = -v[1], e = Math.max(0.35, S.rebond - 0.0045 * Math.max(0, vy - 5)), al = 0.56, mu = S.frot * (ligne ? S.ligne : 1);
    // vitesse du point de contact (translation + rotation) ; le frottement la freine, jusqu'à l'adhérence
    const ux = v[0] + w[2] * R, uz = v[2] - w[0] * R, u = Math.hypot(ux, uz); if (u > 1e-4) { const J = Math.min(mu * (1 + e) * vy, (u * al) / (1 + al)), jx = (ux / u) * J, jz = (uz / u) * J; v[0] -= jx; v[2] -= jz; w[2] -= jx / (al * R); w[0] += jz / (al * R); }
    v[1] = vy * e; w[1] *= 0.6;
  }
  // un pas de temps ; renvoie un évènement éventuel : rebond, filet, bande, mur
  function pas(b, S, h = H) {
    const { p, v, w } = b, s = Math.hypot(v[0], v[1], v[2]), om = Math.hypot(w[0], w[1], w[2]), k = AIR.trainee * s; let ax = -k * v[0], ay = -G - k * v[1], az = -k * v[2];
    if (om > 1 && s > 0.5) { const m = (AIR.magnus * s) / (2 + s / (R * om)) / om; ax += m * (w[1] * v[2] - w[2] * v[1]); ay += m * (w[2] * v[0] - w[0] * v[2]); az += m * (w[0] * v[1] - w[1] * v[0]); }
    v[0] += ax * h; v[1] += ay * h; v[2] += az * h; const z0 = p[2], y0 = p[1]; p[0] += v[0] * h; p[1] += v[1] * h; p[2] += v[2] * h; const d = 1 - 0.05 * h; w[0] *= d; w[1] *= d; w[2] *= d;
    if (z0 * p[2] <= 0 && z0 !== 0 && Math.abs(p[0]) < POTEAU) { const f = z0 / (z0 - p[2]), y = mel(y0, p[1], f), hf = hFilet(p[0]); if (y < hf + R * 0.8) { const bande = y > hf - 0.03; if (bande) { v[0] *= 0.7; v[2] *= 0.42; v[1] = 1.1 + Math.abs(v[1]) * 0.12; p[1] = hf + R; w[0] *= 0.3; return { quoi: 'bande', y }; } p[2] = Math.sign(z0) * 0.05; const vz = v[2]; v[2] = -vz * 0.07; v[0] *= 0.2; v[1] *= 0.3; w[0] = w[1] = w[2] = 0; return { quoi: 'filet', y, f: Math.abs(vz) }; } }
    if (p[1] < R && v[1] < 0) { const ligne = surLigne(p[0], p[2]), f = -v[1]; p[1] = R; if (f < 0.5) { v[1] = 0; const g = Math.exp(-2.2 * h * 4); v[0] *= g; v[2] *= g; return null; } rebondir(b, S, ligne); return { quoi: 'rebond', f, ligne }; }
    if (Math.abs(p[2]) > 17.6 && p[2] * v[2] > 0) { v[2] *= -0.22; v[0] *= 0.6; v[1] *= 0.6; return { quoi: 'mur' }; } if (Math.abs(p[0]) > 9.1 && p[0] * v[0] > 0) { v[0] *= -0.22; v[2] *= 0.6; return { quoi: 'mur' }; } return null;
  }
  const copie = (b) => ({ p: [...b.p], v: [...b.v], w: [...b.w] });
  const surLigne = (x, z) => { const a = Math.abs(x), c = Math.abs(z), t = 0.05; return (c <= L + t && (Math.abs(a - W1) < t || Math.abs(a - W2) < t)) || (a <= W2 + t && Math.abs(c - L) < 0.08) || (a <= W1 && Math.abs(c - SV) < t) || (c < SV && a < t); };
  // toute la trajectoire, image par image (120 par seconde), et ses évènements
  function vol(b0, surface, { duree = 5, rebonds = 4 } = {}) {
    const S = SURFACES[surface] || SURFACES.dur, b = copie(b0), P = [[...b.p]], V = [[...b.v]], E = []; let n = 0, t = 0; for (let i = 1; t < duree && n < rebonds; i++) { const e = pas(b, S); t = i * H; if (e) { E.push({ ...e, t, p: [...b.p] }); if (e.quoi === 'rebond') n++; } if (i % 2 === 0) { P.push([...b.p]); V.push([...b.v]); } }
    return { P, V, E, fin: (P.length - 1) / 120, rot: b0.w };
  }
  function position(o, t, out = []) { const k = borne(t * 120, 0, o.P.length - 1), i = Math.min(o.P.length - 2, Math.floor(k)), f = k - i, a = o.P[i], b = o.P[i + 1]; for (let j = 0; j < 3; j++) out[j] = a[j] + (b[j] - a[j]) * f; return out; }
  const vitesseA = (o, t) => o.V[Math.round(borne(t * 120, 0, o.V.length - 1))];

  // ═══ Trouver le départ qui envoie la balle à l'endroit voulu ═══
  // az : cap (0 = droit vers l'autre camp), el : élévation ; lift > 0 : la balle plonge, < 0 : coupé ; lat : effet latéral
  function depart(p, s, az, el, v, lift, lat) { const c = Math.cos(el), d = [Math.sin(az) * s, 0, -Math.cos(az) * s]; return { p: [...p], v: [d[0] * c * v, Math.sin(el) * v, d[2] * c * v], w: [d[2] * lift, lat * s, -d[0] * lift] }; }
  function chute(b0) { const b = copie(b0), S = SURFACES.dur; let marge = null; for (let i = 0; i < 700; i++) { const z0 = b.p[2]; const y0 = b.p[1]; const e = pas(b, S, 1 / 120); if (z0 * b.p[2] <= 0 && marge == null || e?.quoi === 'filet') marge = (e?.y ?? (y0 + b.p[1]) / 2) - hFilet(b.p[0]); if (e && e.quoi !== 'bande') return { x: b.p[0], z: b.p[2], t: i / 120, marge: marge ?? -1, filet: e.quoi === 'filet' }; } return { x: b.p[0], z: b.p[2], t: 6, marge: marge ?? -1 }; }
  // sans filet : portée seule (sert à la recherche)
  function portee(b0) { const b = copie(b0); let m = null; for (let i = 0; i < 700; i++) { const { p, v, w } = b, s = Math.hypot(...v), om = Math.hypot(...w), k = AIR.trainee * s, h = 1 / 90, q = om > 1 ? (AIR.magnus * s) / (2 + s / (R * om)) / om : 0; const ax = -k * v[0] + q * (w[1] * v[2] - w[2] * v[1]), ay = -G - k * v[1] + q * (w[2] * v[0] - w[0] * v[2]), az = -k * v[2] + q * (w[0] * v[1] - w[1] * v[0]); v[0] += ax * h; v[1] += ay * h; v[2] += az * h; const z0 = p[2], y0 = p[1]; p[0] += v[0] * h; p[1] += v[1] * h; p[2] += v[2] * h; if (m == null && z0 * p[2] <= 0) m = mel(y0, p[1], z0 / (z0 - p[2])) - hFilet(p[0]); if (p[1] < R) return { x: p[0], z: p[2], marge: m ?? -1, t: i * h }; } return { x: b.p[0], z: b.p[2], marge: m ?? -1, t: 7 }; }
  function resoudre(p, s, cible, { v, lift = 0, lat = 0, marge = 0.16, el: elFixe = null }) {
    const D = Math.hypot(cible[0] - p[0], cible[1] - p[2]); let az = Math.atan2((cible[0] - p[0]) * s, -(cible[1] - p[2]) * s), r = null, el = 0; const loin = (q) => Math.hypot(q.x - p[0], q.z - p[2]);
    for (let tour = 0; tour < 14; tour++) {
      for (let c = 0; c < 2; c++) {
        let a, b; if (elFixe != null) { el = elFixe; a = 4; b = 34; for (let i = 0; i < 13; i++) { v = (a + b) / 2; r = portee(depart(p, s, az, el, v, lift, lat)); if (loin(r) < D) a = v; else b = v; } } else { a = -16 * RAD; b = 40 * RAD; for (let i = 0; i < 13; i++) { el = (a + b) / 2; r = portee(depart(p, s, az, el, v, lift, lat)); if (loin(r) < D) a = el; else b = el; } }
        az += Math.atan2((cible[0] - p[0]) * s, -(cible[1] - p[2]) * s) - Math.atan2((r.x - p[0]) * s, -(r.z - p[2]) * s);
      }
      if (r.marge >= marge) break; if (elFixe != null) { elFixe += 4 * RAD; if (elFixe > 70 * RAD) break; } else v *= loin(r) < D - 0.6 ? 1.08 : 0.93;       // trop court : on accélère ; dans le filet : moins vite, donc plus haut
    } return { az, el, v, r };
  }

  // ═══ La frappe ═══ le geste (force, direction, forme, effet) + le timing → le départ de la balle
  // geste : { f: 0…1,2 force, d: −1…1 direction (à droite = + pour le joueur), g: 'coup' | 'lob' | 'amorti', l: −1…1 lift(+)/coupé(−), c: −1…1 effet latéral }
  function juger(e, fen = 1) { const a = Math.abs(e) / fen; if (a <= TIMING.parfait) return 'parfait'; if (a <= TIMING.bon) return 'bon'; if (e < 0) return a <= TIMING.tot ? 'tot' : null; return a <= TIMING.tard ? 'tard' : null; }
  function frapper({ p, s, geste, e = 0, fen = 1, gene = 0, main = 1, double = false, type = 'coup', service = null, rnd = Math.random, entrant = 20, frappes = 0, tient = false }) {
    const f = borne(geste.f, 0.05, 1.2), d = borne(geste.d || 0, -1, 1), l = borne(geste.l || 0, -1, 1), c = borne(geste.c || 0, -1, 1), serre = (1 - 0.22 * gene - borne((entrant - 20) * 0.012, 0, 0.2)) * (1 - borne((frappes - 5) * (double ? 0.05 : 0.032), 0, 0.7))      /* long échange : le souffle manque, le geste doit être plus juste */, q0 = juger(e, fen) || (e < 0 ? 'tot' : 'tard'), q = q0 === 'parfait' && tient && Math.abs(e) / fen > TIMING.parfait * borne(1 - (frappes - 10) * 0.06, 0.06, 1) ? 'bon' : q0          /* après dix coups, le « Parfait » se mérite de plus en plus */, k = Math.abs(e) / fen / serre / TIMING.bon, W = (double ? W2 : W1) - 0.3, vol1 = type === 'volee', g = service ? 'service' : type === 'smash' ? 'coup' : geste.g || 'coup'; let sol, lift = l * FORCE.lift, v;
    if (service) {
      const dz = 1 - 0.35 * f, xi = -service.cote * s, x0 = xi * mel(0.35, W1 - 0.4, borne((1 - d * service.cote) / 2)); v = (FORCE.service + FORCE.plageService * f) * (1 - 0.13 * Math.abs(l)); lift = l * 330 + 60;
      sol = resoudre(p, s, [x0, -s * (SV - dz)], { v, lift, lat: c * 200, marge: 0.09 });
    } else if (g === 'lob') { sol = resoudre(p, s, [d * s * W * 0.75, -s * (L - 1.5 + 0.5 * f)], { lift: l * 160, lat: c * 60, el: (56 - 10 * f) * RAD, marge: 1.2 }); lift = l * 160; }
    else if (g === 'amorti') { const loin = Math.abs(p[2]); lift = -190 - 60 * Math.max(0, -l); sol = resoudre(p, s, [d * s * W * 0.8, -s * mel(1.7, 3, borne(loin / 12 + f * 0.3))], { lift, lat: c * 80, el: mel(16, 27, borne(loin / 12)) * RAD, marge: 0.13 }); }
    else {
      v = FORCE.min + FORCE.plage * f ** FORCE.courbe; if (type === 'smash') v = 25 + 24 * f; if (vol1) v = Math.min(v, 12 + 19 * f); v *= 1 - 0.12 * Math.abs(l); if (l < 0) v *= 1 + 0.2 * l; if (q === 'parfait') v *= 1.05; v += borne((entrant - 18) * 0.12, -1, 2.5);          // la vitesse de la balle reçue sert un peu
      const prof = L - (type === 'smash' ? 3.4 : vol1 ? 2.6 : mel(3.3, 1.35, borne(f))) - Math.abs(d) ** 2 * (1.6 + 0.8 * Math.max(0, l)); sol = resoudre(p, s, [d * s * W, -s * prof], { v, lift, lat: c * FORCE.lat * (0.5 + f * 0.5), marge: type === 'smash' ? 0.12 : mel(0.32, 0.2, borne(f)) });
    }
    // timing imparfait : la balle part de travers (trop tôt : elle est tirée devant le corps ; trop tard : elle fuit), et la main tremble
    const risque = (1 + (tient ? 3 : 7) * Math.max(0, f - 0.92)) * (1 + gene * 1.9) * (service ? 0.42 : 1) * (1 + borne((frappes - 7) * 0.13, 0, 3.4)), m = Math.max(0, k - 0.4), sa = (0.009 + 0.019 * m * m) * risque, se = (0.0072 + 0.0125 * m * m) * risque, biais = q === 'parfait' ? 0 : borne((e / fen) * 0.55, -0.13, 0.13) * main * (service ? 0.12 : 1);
    const n1 = gauss(rnd) * sa, n2 = gauss(rnd) * se, n3 = gauss(rnd) * 0.012 * risque; let az = sol.az + biais + n1, el = sol.el + n2 + (service ? 0 : q === 'tard' ? 0.03 * m : q === 'tot' ? 0.012 * m : 0), vf = sol.v * (1 + n3) * (q === 'tard' ? 1 - 0.09 * Math.min(2, m) : 1); void doux;
    if (gene > 0.55) vf *= 1 - 0.2 * (gene - 0.55); let b = depart(p, s, az, el, vf, lift, c * (service ? 200 : FORCE.lat));
    // promesse faite aux joueurs : un « Parfait » ne sort pas et ne finit pas dans le filet, même à pleine force. S'il le ferait, on resserre l'écart vers la trajectoire visée, puis on lève un peu la balle et on la ralentit
    if (tient && q === 'parfait') for (let i = 1; i <= 12 && !issue(vol(b, 'dur', { duree: 6, rebonds: 1 }), s, { double, service }).bon; i++) { const r = i < 4 ? 0.5 ** i : 0; vf = sol.v * (1 + n3 * r) * (i > 4 ? 1 - 0.03 * (i - 4) : 1); az = sol.az + n1 * r; el = sol.el + n2 * r + (i > 4 ? 0.008 * (i - 4) : 0); b = depart(p, s, az, el, vf, lift, c * (service ? 200 : FORCE.lat)); }
    for (const n of ['p', 'v', 'w']) b[n] = b[n].map((x) => Math.round(x * 1e5) / 1e5); return { b, q, v: Math.round(vf * 3.6), g };
  }

  // ═══ Déplacements ═══ vitesse et accélération limitées, pas fixes : le serveur et les écrans calculent le même chemin
  const DT = 1 / 60; function avancer(q, but, c, S, freine = true) { const dx = but[0] - q.x, dz = but[1] - q.z, d = Math.hypot(dx, dz), fr = c.a * (S?.glisse ? 0.62 : 0.85), vv = d < 0.01 ? 0 : Math.min(c.v, freine ? Math.sqrt(2 * fr * d) : c.v), tx = d ? (dx / d) * vv : 0, tz = d ? (dz / d) * vv : 0, ex = tx - q.vx, ez = tz - q.vz, e = Math.hypot(ex, ez), m = c.a * DT; if (e <= m) { q.vx = tx; q.vz = tz; } else { q.vx += (ex / e) * m; q.vz += (ez / e) * m; } q.x += q.vx * DT; q.z += q.vz * DT; return q; }
  // où est un joueur t secondes après le coup ? m = { x, z, vx, vz, but:[x,z], reac, c:{v,a} }
  function course(m, t, surface) { const q = { x: m.x, z: m.z, vx: m.vx || 0, vz: m.vz || 0 }, S = SURFACES[surface], n = Math.max(0, Math.floor((t = Math.min(t || 0, 20)) / DT)), at = [m.x, m.z]; let a = { ...q }; for (let i = 0; i <= n; i++) { if (i === n) a = { ...q }; avancer(q, i * DT < m.reac ? [q.x + q.vx * 0.08, q.z + q.vz * 0.08] : m.but, m.c, S); } void at; const f = borne(t / DT - n); return { x: mel(a.x, q.x, f), z: mel(a.z, q.z, f), vx: q.vx, vz: q.vz }; }
  const duree = (d, c) => (d < (c.v * c.v) / (2 * c.a) ? Math.sqrt((2 * d) / c.a) : c.v / c.a + (d - (c.v * c.v) / (2 * c.a)) / c.v);
  // place du corps pour frapper : la balle est sur le côté, un peu devant. main : +1 coup droit, −1 revers ; droitier : sa droite est +x·s
  const BRAS = { coup: 0.82, volee: 0.72, smash: 0.12 }, corps = (p, s, main, type, gauche) => [p[0] - (gauche ? -1 : 1) * s * main * (BRAS[type] ?? 0.82), p[2] + s * (type === 'smash' ? 0.3 : 0.38)];
  // meilleur point de frappe : pour chaque instant de la trajectoire, qui peut y être, et la balle est-elle à bonne hauteur ?
  // l : [{ id, x, z, vx, vz, c, reac, gauche, zone }] ; zone : moitié gardée en double (−1, 0, 1)
  function interception(o, s, l, surface, { service = false } = {}) {
    const portee = service ? ALLONGE * 1.35 : ALLONGE;
    const reb = o.E.filter((e) => e.quoi === 'rebond'), r1 = reb[0], r2 = reb[1], fin = Math.min(r2 ? r2.t : o.fin, 3.6); let best = null; if (!r1) return null;
    for (let i = 6; i < o.P.length && i / 120 < fin - 0.02; i += 2) { const t = i / 120, p = o.P[i], v = o.V[i]; if (p[2] * s < 0.35 || p[1] < 0.18 || p[1] > 2.78) continue; const avant = t < r1.t; if (avant && (service || r1.t - t < 0.05)) continue; if (Math.abs(p[2]) > 16.6 || Math.abs(p[0]) > 8.4) continue;
      for (const j of l) { const types = p[1] > 1.95 ? ['smash'] : [avant ? 'volee' : 'coup']; for (const type of types) { if (type === 'smash' && (v[1] > 1.5 || (Math.abs(p[2]) > 10.5 && avant))) continue; for (const main of type === 'smash' ? [1] : [1, -1]) {
        const c = corps(p, s, main, type, j.gauche), d = Math.hypot(c[0] - j.x - (j.vx || 0) * 0.12, c[1] - j.z - (j.vz || 0) * 0.12), jeu = t - j.reac - duree(Math.max(0, d - 0.15), j.c), hy = type === 'smash' ? 2.45 : type === 'volee' ? 1.25 : 0.95; let k = 1.7 * Math.abs(p[1] - hy) + (jeu < 0 ? 0.6 - jeu * 9 : jeu < 0.12 ? 0.6 - jeu * 5 : 0) + t * 0.16 + (main < 0 ? 0.1 : 0) + d * 0.13 + Math.max(0, Math.abs(p[2]) - L - 1.6) * 0.3 + (v[1] > 0 && !avant ? 0.35 : 0);
        if (avant) k += Math.abs(j.z) < 6.8 ? 0.15 : Math.abs(p[2]) < 7.5 && type !== 'smash' ? 1.6 : type === 'smash' ? 0.5 : 4; if (type === 'smash') k += avant ? -0.55 : 0.5; if (j.zone) k += Math.max(0, -p[0] * j.zone) * 0.55;
        if (!best || k < best.k) best = { k, j: j.id, t, p: [...p], type, main, but: c, jeu }; } } } }
    if (!best) return null; const j = l.find((x) => x.id === best.j), q = course({ ...j, but: best.but, reac: j.reac }, best.t, surface), ecart = Math.hypot(q.x - best.but[0], q.z - best.but[1]); best.ecart = ecart; best.gene = borne((ecart - 0.12) / (portee - 0.12)); best.manque = ecart > portee; best.entrant = Math.hypot(...vitesseA(o, best.t)); delete best.k; return best;
  }
  // où se replacer : fond de court, ou filet si l'on a frappé près du filet ; en double, chacun garde sa moitié
  function placement(s, { filet = false, vers = 0, zone = 0, double = false }) { if (double) return [zone * (filet ? 1.9 : 2.5) + vers * 0.12, s * (filet ? 3.1 : L + 0.4)]; return [filet ? vers * 0.32 : -vers * 0.1, s * (filet ? 3.2 : L + 0.75)]; }

  // Ce que devient un coup : dans les limites, faute, filet… limites : { double, service: { cote } }
  const dans = (x, z, s, { double = false, service = null } = {}) => { const m = R + 0.02, xl = x * s, zl = -z * s; if (zl < 0) return false; if (service) return zl <= SV + m && Math.abs(x) <= W1 + m && xl * service.cote <= m + 0.025; return zl <= L + m && Math.abs(x) <= (double ? W2 : W1) + m; };
  function issue(o, s, lim) { const f = o.E.find((e) => e.quoi === 'filet'), r = o.E.find((e) => e.quoi === 'rebond'), let_ = o.E.some((e) => e.quoi === 'bande' && (!r || e.t < r.t)); if (f && (!r || f.t < r.t)) return { bon: false, raison: 'filet', t: f.t + 0.25, p: f.p }; if (!r) return { bon: false, raison: 'dehors', t: o.fin, p: o.P[o.P.length - 1] }; if (r.p[2] * s > 0) return { bon: false, raison: 'filet', t: r.t, p: r.p }; const bon = dans(r.p[0], r.p[2], s, lim); return { bon, let: !!lim?.service && let_ && bon, raison: bon ? '' : 'dehors', ligne: r.ligne, t: r.t, p: r.p, t2: (o.E.filter((e) => e.quoi === 'rebond')[1] || { t: o.fin }).t }; }

  // ═══ L'ordinateur choisit son coup ═══
  function decider(n, { p, s, type, adv, double, gene, entrant, rnd, service = null, essai = 1, frappes = 0 }) {
    const N = NIVEAUX[n] || NIVEAUX.pro, W = double ? W2 : W1; let e = gauss(rnd) * N.temps * (1 + Math.min(0.8, frappes * 0.03) + gene * 0.8 + Math.max(0, entrant - 24) * 0.022); e = borne(e, -0.24, 0.17);
    if (service) return { geste: { f: borne(essai > 1 ? N.force * 0.5 : N.force * (0.82 + rnd() * 0.42)), d: (rnd() * 2 - 1) * N.angle, g: 'coup', l: essai > 1 ? 0.7 : rnd() * 0.5, c: (rnd() * 2 - 1) * 0.6 }, e: e * 0.6 };
    const a = adv[0] || { x: 0, z: -s * L }, auFilet = adv.some((q) => Math.abs(q.z) < 5), libre = -Math.sign(a.x || rnd() - 0.5), vise = (libre * s) * (0.35 + rnd() * 0.65) * N.angle * (rnd() < 0.78 ? 1 : -0.7); let g = 'coup', f = N.force * (0.72 + rnd() * 0.5) * (1 - gene * 0.4), l = rnd() < 0.72 ? 0.25 + rnd() * 0.6 : -0.3 - rnd() * 0.4; void W;
    if (type === 'smash') { f = 0.75 + rnd() * 0.25; l = 0; } else if (type === 'volee') { l = -0.2; f = 0.35 + N.force * 0.5 * rnd(); if (rnd() < N.ruse) g = 'amorti'; } else if (auFilet && rnd() < 0.2 + N.ruse) { g = 'lob'; f = 0.5; l = 0.3; } else if (gene > 0.75 && rnd() < 0.5) { g = 'lob'; f = 0.45; l = 0; } else if (Math.abs(p[2]) < L - 0.5 && Math.abs(a.z) > L - 0.5 && rnd() < N.ruse * 1.6) { g = 'amorti'; f = 0.3; } if (l < -0.2) f *= 0.8;
    return { geste: { f: borne(f, 0.12, 1.05), d: borne(vise, -1, 1), g, l, c: (rnd() - 0.5) * 0.5 }, e };
  }

  // ═══ Noms des coups ═══
  function nomCoup({ g, type, main, service, l = 0 }, p, but, s) { if (service) return 'Service'; if (type === 'smash') return 'Smash'; if (g === 'lob') return 'Lob'; if (g === 'amorti') return type === 'volee' ? 'Volée amortie' : 'Amorti'; const base = type === 'volee' ? 'Volée' : main > 0 ? 'Coup droit' : 'Revers'; void l; if (type === 'volee' || !but) return base; const a = p[0] * s, b = but[0] * s; return Math.abs(b) < 1.3 ? base : a * b < 0 ? `${base} croisé` : Math.abs(a) > 1.2 ? `${base} long de ligne` : `${base} ${b < 0 ? 'à gauche' : 'à droite'}`; }
  const nomEffet = ({ l = 0, c = 0 }) => (Math.abs(l) < 0.18 && Math.abs(c) < 0.3 ? 'À plat' : Math.abs(c) > Math.abs(l) + 0.2 ? 'Effet latéral' : l > 0 ? (l > 0.65 ? 'Gros lift' : 'Lift') : 'Coupé'), QUALITES = { parfait: 'Parfait !', bon: 'Bien frappé', tot: 'Trop tôt', tard: 'Trop tard' };

  // ═══ Le score officiel ═══
  function creerMatch({ format = 'rapide', camps, premier = 0 }) {
    const F = FORMATS[format] || FORMATS.rapide, M = { camps, format, pts: [0, 0], jeux: [0, 0], sets: [], gagnes: [0, 0], tb: F.jeux === 0, fini: null, nJeux: 0, premier, rang: 0 }; let depart0 = premier; const deux = camps[0].length === 2, cibleTB = () => (F.dernier && M.gagnes[0] === F.sets - 1 && M.gagnes[1] === F.sets - 1 ? F.dernier : F.tb);
    // ordre de service : les camps alternent, et en double les partenaires aussi
    const ordre = (n) => { const c = (depart0 + n) % 2; return { camp: c, j: camps[c][deux ? Math.floor(n / 2) % 2 : 0] }; };
    M.serveur = () => { if (!M.tb) return ordre(M.rang); const n = M.pts[0] + M.pts[1]; return ordre(M.rang + Math.floor((n + 1) / 2)); };
    M.coteService = () => ((M.pts[0] + M.pts[1]) % 2 ? -1 : 1);                                    // +1 : égalité (à droite du serveur), −1 : avantage
    M.cote = () => { const j = M.nJeux, t = M.tb ? Math.floor((M.pts[0] + M.pts[1]) / 6) : 0; return (Math.floor((j + 1) / 2) + t) % 2 ? -1 : 1; };       // côté du camp 0 : on change après chaque jeu impair, et tous les 6 points du tie-break
    M.receveur = () => { const s = M.serveur(), a = camps[1 - s.camp]; return deux ? a[M.coteService() > 0 ? 0 : 1] : a[0]; };
    const gagneJeu = (c, p = M.pts) => { const b = p[1 - c]; return M.tb ? p[c] >= cibleTB() && p[c] - b >= 2 : p[c] >= 4 && p[c] - b >= 2; }, gagneSet = (c, j) => (M.tb ? true : j[c] >= F.jeux && j[c] - j[1 - c] >= 2);
    M.enjeu = () => { for (const c of [M.serveur().camp, 1 - M.serveur().camp]) { const p = [...M.pts]; p[c]++; if (!gagneJeu(c, p)) continue; const j = [...M.jeux]; j[c]++; if (gagneSet(c, j)) return { camp: c, quoi: M.gagnes[c] + 1 >= F.sets ? 'match' : 'set' }; if (c !== M.serveur().camp) return { camp: c, quoi: 'break' }; } return null; };
    M.point = (c) => { const av = M.cote(), r = { camp: c, jeu: false, set: false, match: false, tb: false }; if (M.fini != null) return r; const etaitTb = M.tb, srv = M.serveur().camp; M.pts[c]++; if (gagneJeu(c)) { r.jeu = true; r.brk = !etaitTb && srv !== c; const p = M.pts; M.jeux[c]++; M.nJeux++; M.rang++; if (etaitTb || gagneSet(c, M.jeux)) { r.set = true; M.sets.push({ jeux: F.jeux ? [...M.jeux] : [...p], tb: etaitTb && F.jeux ? Math.min(...p) : null }); M.gagnes[c]++; M.jeux = [0, 0]; M.tb = F.jeux === 0; if (M.gagnes[c] >= F.sets) { r.match = true; M.fini = c; } } else if (M.jeux[0] === F.jeux && M.jeux[1] === F.jeux) { M.tb = true; r.tb = true; } M.pts = [0, 0]; } r.change = M.fini == null && M.cote() !== av; return r; };
    const N = ['0', '15', '30', '40']; M.affiche = () => { const [a, b] = M.pts; if (M.tb) return [String(a), String(b)]; if (a >= 3 && b >= 3) return a === b ? ['40', '40'] : a > b ? ['Av.', '40'] : ['40', 'Av.']; return [N[a], N[b]]; };
    const D = ['zéro', 'quinze', 'trente', 'quarante']; M.annonce = (nom) => { const c = M.serveur().camp, a = M.pts[c], b = M.pts[1 - c]; if (M.tb) return a === b ? `${a} partout` : `${Math.max(a, b)}, ${Math.min(a, b) || 'zéro'}, ${nom(a > b ? c : 1 - c)}`; if (a >= 3 && b >= 3) return a === b ? 'Égalité' : `Avantage ${nom(a > b ? c : 1 - c)}`; if (a === b) return a ? `${D[a]} A` : ''; return `${D[a]}, ${D[b]}`; };
    M.texte = (c = M.fini || 0) => M.sets.map((x) => `${x.jeux[c]}-${x.jeux[1 - c]}${x.tb != null ? ` (${x.tb})` : ''}`).join('  '); M.vue = () => ({ pts: M.affiche(), jeux: [...M.jeux], sets: M.sets, gagnes: [...M.gagnes], tb: M.tb, fini: M.fini, aSets: F.sets, serveur: M.fini == null ? M.serveur() : null, enjeu: M.fini == null ? M.enjeu() : null }); return M;
  }

  // ═══ Le tournoi ═══ tableau à élimination directe : 2 (match unique), 4, 8 ou 16
  const TOURS = { 1: 'Finale', 2: 'Demi-finales', 4: 'Quarts de finale', 8: 'Huitièmes de finale' };
  // entrants : [{ humain, force }] ; les humains sont placés le plus loin possible les uns des autres
  function creerTableau(entrants) { const n = entrants.length, ordre = [0]; while (ordre.length < n) { const m = ordre.length * 2; ordre.splice(0, ordre.length, ...ordre.flatMap((x) => [x, m - 1 - x])); } const tri = entrants.map((e, i) => i).sort((a, b) => (entrants[b].humain ? 1 : 0) - (entrants[a].humain ? 1 : 0)), places = ordre.map((k) => tri[k]), T = { n, tours: [] }; let k = n / 2, l = []; for (let i = 0; i < n; i += 2) l.push({ a: places[i], b: places[i + 1], g: null, score: '' }); T.tours.push(l); while (k > 1) { k /= 2; T.tours.push(Array.from({ length: k }, () => ({ a: null, b: null, g: null, score: '' }))); } return T; }
  const nomTour = (T, i) => TOURS[T.tours[i].length] || '';
  function gagner(T, i, k, c, score) { const m = T.tours[i][k]; m.g = c ? m.b : m.a; m.score = score; const s = T.tours[i + 1]?.[Math.floor(k / 2)]; if (s) s[k % 2 ? 'b' : 'a'] = m.g; return m.g; }
  // match entre joueurs de l'ordinateur : joué en un instant, point par point, avec les vraies règles
  function simuler(format, fa, fb, rnd) { const M = creerMatch({ format, camps: [['a'], ['b']], premier: rnd() < 0.5 ? 0 : 1 }); for (let i = 0; i < 900 && M.fini == null; i++) { const s = M.serveur().camp, p = borne(0.62 + (s ? fb - fa : fa - fb) * 0.16, 0.3, 0.85); M.point(rnd() < p ? s : 1 - s); } return { g: M.fini ?? 0, score: M.texte() }; }

  return { L, SV, W1, W2, R, MASSE, POTEAU, SURFACES, AIR, TIMING, FENETRES, FORCE, HUMAIN, ALLONGE, NIVEAUX, FORMATS, NOMS, QUALITES, borne, hasard, gauss, hFilet, surLigne, vol, position, vitesseA, depart, chute, resoudre, juger, frapper, course, corps, interception, placement, dans, issue, decider, nomCoup, nomEffet, creerMatch, creerTableau, nomTour, gagner, simuler };
});
