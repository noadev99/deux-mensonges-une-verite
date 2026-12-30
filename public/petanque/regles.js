// ⚪ La pétanque : terrain, physique des boules, lancers, règles et joueurs de l'ordinateur.
// Le même fichier sert au serveur (qui calcule chaque lancer une fois pour tout le monde), aux écrans et aux tests. Unités : mètres, secondes, kilogrammes.
// Échelle réelle : boule de 73 mm et 700 g, cochonnet de 30 mm et 14 g, terrain de 15 m sur 4 m. Aucune distance ne vient de l'image ou de la caméra.
// Repère : x dans la longueur du terrain (−7,5 à 7,5), z dans la largeur (−2 à 2), y vers le haut.
(function (racine, fabrique) { const M = fabrique(); if (typeof module === 'object' && module.exports) module.exports = M; else racine.PETANQUE = M; })(globalThis, () => {
  const G = 9.81, DT = 1 / 960, IMAGE = 0.02, RAD = Math.PI / 180, LONG = 7.5, LARGE = 2, PLANCHE = 0.42, R = 0.0365, RC = 0.015, MB = 0.7, MC = 0.014, MIN = 6, MAX = 10;
  const borne = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), hyp = Math.hypot;
  const hasard = (g) => () => { g |= 0; g = (g + 0x6d2b79f5) | 0; let t = Math.imul(g ^ (g >>> 15), 1 | g); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const gauss = (r) => Math.sqrt(-2 * Math.log(1 - r() * 0.9999)) * Math.cos(6.2832 * r());

  // ═══ Le terrain : creux et bosses de quelques millimètres à un centimètre et demi, et grain du gravier ═══
  function creerTerrain(graine = 1, relief = 1) {
    const h = (i, j, k) => { let t = Math.imul(i * 374761393 + j * 668265263 + k * 2147483647 + graine * 1274126177, 1103515245); t = Math.imul(t ^ (t >>> 13), 1274126177); return ((t ^ (t >>> 16)) >>> 0) / 4294967296; };
    const br = (x, y, k) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, a = f * f * f * (f * (f * 6 - 15) + 10), b = g * g * g * (g * (g * 6 - 15) + 10); return (h(i, j, k) * (1 - a) + h(i + 1, j, k) * a) * (1 - b) + (h(i, j + 1, k) * (1 - a) + h(i + 1, j + 1, k) * a) * b - 0.5; };
    const hauteur = (x, z) => { const bord = borne((LARGE + 0.4 - Math.abs(z)) / 0.5) * borne((LONG + 0.4 - Math.abs(x)) / 0.6); return relief * bord * (br(x * 0.42, z * 0.5, 1) * 0.036 + br(x * 1.1 + 7, z * 1.2, 2) * 0.012 + br(x * 3.1, z * 3.3, 3) * 0.0022); };
    const pente = (x, z) => { const e = 0.03; return [(hauteur(x + e, z) - hauteur(x - e, z)) / (2 * e), (hauteur(x, z + e) - hauteur(x, z - e)) / (2 * e)]; };
    // grain : petite déviation propre à chaque endroit (un caillou est là, ou pas), et sol plus ou moins meuble
    return { graine, relief, hauteur, pente, grain: (x, z) => [relief * br(x * 27, z * 27, 5) * 2, relief * br(x * 27, z * 27, 6) * 2], meuble: (x, z) => 1 + relief * br(x * 0.9, z * 0.9, 7) * 0.5 };
  }
  const PLAT = creerTerrain(1, 0);

  // ═══ La physique ═══ corps : { id, p, v, w (rotation), r, m, dort, mort }
  const corps = (id, p, coch = false) => ({ id, p: [...p], v: [0, 0, 0], w: [0, 0, 0], r: coch ? RC : R, m: coch ? MC : MB, coch, dort: true, mort: false });
  // ⚙️ Réglages du terrain et des chocs. Pour un sol plus rapide, baisser « roule » ; plus freinant, le monter. Tout le reste (repère de force, ordinateur) suit tout seul.
  //   rebond : hauteur rendue par le gravier · adherence : accroche quand la boule tombe · glisse : frottement tant qu'elle glisse · roule / rouleC : frein du gravier sur une boule / le cochonnet qui roule
  //   vite : frein en plus par m/s (les gravillons poussés) · grain : déviations dues aux cailloux · enfonce : vitesse perdue quand elle s'enfonce en tombant
  const SOL = { rebond: 0.31, adherence: 0.52, glisse: 0.42, roule: 0.11, rouleC: 0.155, vite: 0.05, grain: 0.55, enfonce: 0.028 };
  //   rebond : acier contre acier · mou : le même, pour un simple contact · bois : acier contre cochonnet · frot : frottement entre deux boules
  const METAL = { rebond: 0.86, mou: 0.5, bois: 0.5, frot: 0.16 };
  function pas(C, T, dt, t, evts) {
    for (const b of C) {
      if (b.dort) continue; const p = b.p, v = b.v, w = b.w, sol = T.hauteur(p[0], p[2]) + b.r;
      b.vol = p[1] > sol + 0.0012 || v[1] - v[0] * T.pente(p[0], p[2])[0] - v[2] * T.pente(p[0], p[2])[1] > 0.1; p[0] += v[0] * dt; p[1] += v[1] * dt; p[2] += v[2] * dt; if (b.vol) { p[1] -= (G * dt * dt) / 2; v[1] -= G * dt; }
      // la ligne : une boule qui l'a franchie entièrement est nulle ; les planches l'arrêtent un peu plus loin
      if (!b.mort && (Math.abs(p[0]) > LONG + b.r || Math.abs(p[2]) > LARGE + b.r)) { b.mort = true; evts.push({ t, e: 'sortie', a: b.id }); }
      for (const [k, L] of [[0, LONG + PLANCHE], [2, LARGE + PLANCHE]]) if (Math.abs(p[k]) > L - b.r && Math.abs(p[k]) < L + 0.1 && p[1] < 0.2 && v[k] * p[k] > 0) { const f = Math.abs(v[k]); v[k] *= -0.32; p[k] = Math.sign(p[k]) * (L - b.r); w[0] *= 0.4; w[2] *= 0.4; if (f > 0.3) evts.push({ t, e: 'planche', a: b.id, f, p: [...p] }); }
      const h = T.hauteur(p[0], p[2]) + b.r; if (p[1] > h + (b.vol ? 0 : 0.0012)) continue;               // une boule qui roule colle au sol, même en descente
      const [gx, gz] = T.pente(p[0], p[2]), im = -(v[1] - v[0] * gx - v[2] * gz), choc = im > 0.28, [qx, qz] = T.grain(p[0], p[2]), k = choc ? 0.055 * borne(im / 3) : 0; let nx = -gx + qx * k, ny = 1, nz = -gz + qz * k; const l = hyp(nx, ny, nz); nx /= l; ny /= l; nz /= l; p[1] = h; const vn = v[0] * nx + v[1] * ny + v[2] * nz; let e = 0;
      if (vn < 0 || !b.vol) { if (choc) { e = Math.max(0.08, (b.coch ? 0.4 : SOL.rebond) - 0.028 * im); evts.push({ t: t + dt, e: 'pose', a: b.id, f: im, p: [p[0], p[1] - b.r, p[2]], d: [v[0], v[2]], k: [[b.id, ...p]] }); } const j = -(1 + e) * vn; v[0] += j * nx; v[1] += j * ny; v[2] += j * nz; if (choc) { frotter(b, nx, ny, nz, SOL.adherence * j); const lab = 1 - borne(im * SOL.enfonce, 0, 0.2); v[0] *= lab; v[2] *= lab; } }
      if (choc) continue;
      // au sol : glissade puis roulement, freiné par le gravier et dévié par la pente
      const s = hyp(v[0], v[2]), ux = v[0] + w[2] * b.r, uz = v[2] - w[0] * b.r, glisse = hyp(ux, uz), a = ny * G; v[0] += nx * a * dt * 0.72; v[2] += nz * a * dt * 0.72; v[0] += qx * dt * SOL.grain * borne(s); v[2] += qz * dt * SOL.grain * borne(s);
      if (glisse > 0.06) frotter(b, nx, ny, nz, SOL.glisse * G * dt); else { w[2] = -v[0] / b.r; w[0] = v[2] / b.r; } w[1] *= 1 - 1.4 * dt; if (s > 0.2 && Math.abs(w[1]) > 1) { const c = w[1] * 0.006 * dt; [v[0], v[2]] = [v[0] + v[2] * c, v[2] - v[0] * c]; }
      const f = (b.coch ? SOL.rouleC : SOL.roule) * T.meuble(p[0], p[2]) * (1 + SOL.vite * s) * G * dt, s2 = hyp(v[0], v[2]); if (s2 <= f || (s2 < 0.008 && hyp(gx, gz) < 0.11)) { v[0] = v[1] = v[2] = w[0] = w[1] = w[2] = 0; b.dort = true; } else { v[0] *= 1 - f / s2; v[2] *= 1 - f / s2; v[1] = v[0] * gx + v[2] * gz; }
    }
    for (let i = 0; i < C.length; i++) for (let j = i + 1; j < C.length; j++) rencontrer(C[i], C[j], dt, t, evts);
  }
  // Deux boules se touchent-elles PENDANT ce pas ? On calcule l'instant exact du contact, on y ramène les deux, on applique le choc, puis elles repartent pour le temps qui reste.
  // Même un tir à 13 m/s ne peut donc ni traverser une boule, ni la toucher au mauvais endroit.
  function rencontrer(a, b, dt, t, evts) {
    if (a.dort && b.dort) return; const s = a.r + b.r, dx = b.p[0] - a.p[0], dz = b.p[2] - a.p[2], vx = b.v[0] - a.v[0], vz = b.v[2] - a.v[2], loin = s + (Math.abs(vx) + Math.abs(vz)) * dt; if (Math.abs(dx) > loin || Math.abs(dz) > loin) return;
    const vy = b.v[1] - a.v[1], dy = b.p[1] - a.p[1], ox = dx - vx * dt, oy = dy - vy * dt, oz = dz - vz * dt, c = ox * ox + oy * oy + oz * oz - s * s; let tau = dt;
    if (c > 0) { const A = vx * vx + vy * vy + vz * vz, q = ox * vx + oy * vy + oz * vz, D = q * q - A * c; if (q >= 0 || D < 0 || A < 1e-12) return; tau = (-q - Math.sqrt(D)) / A; if (tau > dt) return; }
    const reste = dt - tau; for (const o of [a, b]) for (let k = 0; k < 3; k++) o.p[k] -= o.v[k] * reste; const nx = b.p[0] - a.p[0], ny = b.p[1] - a.p[1], nz = b.p[2] - a.p[2], d = hyp(nx, ny, nz) || 1e-6;
    cogner(a, b, nx / d, ny / d, nz / d, Math.max(0, s - d), t + tau, evts); for (const o of [a, b]) for (let k = 0; k < 3; k++) o.p[k] += o.v[k] * reste;
  }
  // frottement au point de contact : change la vitesse ET la rotation (sphère pleine : 2/7)
  function frotter(b, nx, ny, nz, max) {
    const v = b.v, w = b.w, r = b.r; let ux = v[0] - (w[1] * nz - w[2] * ny) * r, uy = v[1] - (w[2] * nx - w[0] * nz) * r, uz = v[2] - (w[0] * ny - w[1] * nx) * r; const q = ux * nx + uy * ny + uz * nz; ux -= q * nx; uy -= q * ny; uz -= q * nz; const u = hyp(ux, uy, uz); if (u < 1e-5) return;
    const j = Math.min(max, (2 / 7) * u); ux /= u; uy /= u; uz /= u; v[0] -= j * ux; v[1] -= j * uy; v[2] -= j * uz; const k = (5 * j) / (2 * r); w[0] += k * (ny * uz - nz * uy); w[1] += k * (nz * ux - nx * uz); w[2] += k * (nx * uy - ny * ux);
  }
  function cogner(a, b, nx, ny, nz, pen, t, evts) {
    const ia = 1 / a.m, ib = 1 / b.m, S = ia + ib, rx = b.v[0] - a.v[0], ry = b.v[1] - a.v[1], rz = b.v[2] - a.v[2], vn = rx * nx + ry * ny + rz * nz; if (vn >= 0) return; a.dort = b.dort = false;
    if (pen > 0) { a.p[0] -= (nx * pen * ia) / S; a.p[1] -= (ny * pen * ia) / S; a.p[2] -= (nz * pen * ia) / S; b.p[0] += (nx * pen * ib) / S; b.p[1] += (ny * pen * ib) / S; b.p[2] += (nz * pen * ib) / S; }
    const e = a.coch || b.coch ? METAL.bois : METAL.mou + (METAL.rebond - METAL.mou) * borne(-vn / 0.8), j = (-(1 + e) * vn) / S;
    a.v[0] -= j * nx * ia; a.v[1] -= j * ny * ia; a.v[2] -= j * nz * ia; b.v[0] += j * nx * ib; b.v[1] += j * ny * ib; b.v[2] += j * nz * ib;
    // frottement métal contre métal : la rotation d'une boule en entraîne un peu l'autre
    const cx = -(a.w[1] * nz - a.w[2] * ny) * a.r - (b.w[1] * nz - b.w[2] * ny) * b.r, cy = -(a.w[2] * nx - a.w[0] * nz) * a.r - (b.w[2] * nx - b.w[0] * nz) * b.r, cz = -(a.w[0] * ny - a.w[1] * nx) * a.r - (b.w[0] * ny - b.w[1] * nx) * b.r; let tx = rx - vn * nx + cx, ty = ry - vn * ny + cy, tz = rz - vn * nz + cz; const u = hyp(tx, ty, tz);
    if (u > 1e-4) { const f = Math.min(METAL.frot * j, u / (S * 3.5)); tx /= u; ty /= u; tz /= u; a.v[0] += f * tx * ia; a.v[1] += f * ty * ia; a.v[2] += f * tz * ia; b.v[0] -= f * tx * ib; b.v[1] -= f * ty * ib; b.v[2] -= f * tz * ib; for (const c of [a, b]) { const k = (5 * f) / (2 * c.r * c.m); c.w[0] += k * (ny * tz - nz * ty); c.w[1] += k * (nz * tx - nx * tz); c.w[2] += k * (nx * ty - ny * tx); } }
    if (-vn > 0.06) evts.push({ t, e: 'choc', a: a.id, b: b.id, f: -vn, p: [a.p[0] + nx * a.r, a.p[1] + ny * a.r, a.p[2] + nz * a.r], k: [[a.id, ...a.p], [b.id, ...b.p]] });
  }

  // ═══ Les lancers ═══  L : hauteur du lancer (degrés) · y : hauteur de la main · retro : effet arrière
  const STYLES = {
    rouler: { nom: 'Rouler', L: 9, y: 0.42, retro: 0, famille: 'pointer', aide: 'La boule part au ras du sol et roule jusqu\'au bout' }, demi: { nom: 'Demi-portée', L: 34, y: 0.72, retro: 0.25, famille: 'pointer', aide: 'Elle se pose à mi-chemin, puis roule' }, portee: { nom: 'Portée haute', L: 57, y: 0.85, retro: 0.6, famille: 'pointer', aide: 'Elle tombe presque à la verticale et s\'arrête vite' },
    direct: { nom: 'Tir direct', L: 13, y: 0.85, retro: 0.1, famille: 'tirer', avant: 0, aide: 'Tendu et puissant, droit sur la boule' }, devant: { nom: 'Tir devant', L: 22, y: 0.9, retro: 0.1, famille: 'tirer', avant: 0.18, aide: 'Elle touche le sol juste avant la boule, puis la frappe' }, fer: { nom: 'Tir au fer', L: 34, y: 0.95, retro: 0.9, famille: 'tirer', avant: 0, aide: 'En plein sur la boule, sans toucher le sol : le geste des champions' },
    cochonnet: { nom: 'Cochonnet', L: 32, y: 0.75, retro: 0, famille: 'cochonnet', aide: 'Entre 6 et 10 mètres' },
  };
  const V0 = 2.2, V1 = 12.5, force = (v) => borne((v - V0) / (V1 - V0)), vitesse = (k) => V0 + borne(k) * (V1 - V0);
  // cap : angle (radians) par rapport à l'axe du terrain, dans le sens du jeu
  function depart(cercle, sens, l) {
    const S = STYLES[l.s], L = (S.L + (l.dl || 0)) * RAD, c = Math.cos(l.cap), s = Math.sin(l.cap), fx = sens * c, fz = s, h = l.v * Math.cos(L), rot = (S.retro * l.v) / R;
    return { p: [cercle[0] + fx * 0.34, S.y, cercle[1] + fz * 0.34], v: [h * fx, l.v * Math.sin(L), h * fz], w: [-fz * rot, (l.effet || 0) * 60, fx * rot] };
  }
  const versCible = (cercle, sens, q) => Math.atan2(q[1] - cercle[1], sens * (q[0] - cercle[0]));
  // trajectoire en l'air jusqu'au premier contact avec le sol : c'est l'aperçu montré au joueur
  function apercu(T, cercle, sens, l, n = 36) { const d = depart(cercle, sens, l), r = l.s === 'cochonnet' ? RC : R, pts = []; let t = 0; const vt = (d.v[1] + Math.sqrt(d.v[1] ** 2 + 2 * G * Math.max(0, d.p[1] - r))) / G; for (let i = 0; i <= n; i++) { t = (vt * i) / n; pts.push([d.p[0] + d.v[0] * t, Math.max(T.hauteur(d.p[0] + d.v[0] * t, d.p[2] + d.v[2] * t) + r, d.p[1] + d.v[1] * t - (G * t * t) / 2), d.p[2] + d.v[2] * t]); } return { pts, chute: [pts[n][0], pts[n][2]], duree: vt }; }
  // vitesse qui convient, sur un terrain plat, pour s'arrêter (pointer) ou tomber (tirer) à la distance D du cercle
  const memo = new Map();
  function ideal(s, D) {
    D = borne(Math.round(D * 40) / 40, 1.5, 15); const k = s + D; if (memo.has(k)) return memo.get(k); const S = STYLES[s], L = S.L * RAD; let v;
    if (S.famille === 'tirer') { const d = D - S.avant - 0.34 - (s === 'devant' ? 0 : 0.045), y = s === 'devant' ? 0 : R * 0.5; v = Math.sqrt((G * d * d) / (2 * Math.cos(L) ** 2 * (S.y - R - y + d * Math.tan(L)))); }
    else { let a = 0.6, b = 13; for (let i = 0; i < 13; i++) { v = (a + b) / 2; const c = corps(0, [0, 0, 0], s === 'cochonnet'), d = depart([-7.3, 0], 1, { s, v, cap: 0 }); Object.assign(c, d, { dort: false }); let t = 0; while (!c.dort && t < 9) { pas([c], LISSE, DT * 2, t, []); t += DT * 2; } if (c.p[0] + 7.3 > D) b = v; else a = v; } }
    if (memo.size > 3000) memo.clear(); memo.set(k, v); return v;
  }
  const LISSE = { ...PLAT }; // terrain plat, sans bord : seule la distance compte

  // ═══ Du geste au lancer ═══ r : vitesse du bras comparée au geste d'étalonnage, qui vaut une demi-portée à REF mètres.
  // ⚙️ COURBE : progression de la force. 1 = la boule suit exactement la vitesse du bras ; plus petit = plus tolérant. Geste lent, lancer court ; geste vif, lancer puissant.
  // ⚙️ AIDES : coup de pouce au dosage quand le geste est DÉJÀ proche de la bonne force (part de l'écart gardée ; 1 = aucune aide). Il s'efface à mesure que l'écart grandit, et disparaît à AIDE_MAX.
  const REF = 8, COURBE = 0.85, AIDES = { pointer: 0.5, tirer: 0.35, cochonnet: 0.6 }, AIDE_MAX = 0.3;
  const puissanceGeste = (r) => ideal('demi', REF) * borne(r, 0.15, 3) ** COURBE;
  function lancerDe(geste, { cercle, sens, cible }) {
    const s = STYLES[geste.s] ? geste.s : 'demi', f = STYLES[s].famille, D = hyp(cible[0] - cercle[0], cible[1] - cercle[1]), v0 = ideal(s, D); let v = geste.v;
    if (geste.r) { const e = puissanceGeste(geste.r) / v0 - 1, a = AIDES[f]; v = v0 * (1 + e * (a + (1 - a) * borne(Math.abs(e) / AIDE_MAX))); }
    return { s, v: borne(v, 1.2, 13.5), cap: versCible(cercle, sens, cible) + borne(Number(geste.d) || 0, -0.35, 0.35), dl: borne(Number(geste.l) || 0, -7, 7), effet: borne(Number(geste.e) || 0, -1, 1) };
  }

  // ═══ Simulation complète d'un lancer ═══ enregistre tout : les écrans rejouent exactement la même chose
  function simuler(T, boules, coch, lancer, cercle, sens, id) {
    const C = boules.filter((b) => b.p && !b.mort).map((b) => corps(b.id, b.p)), lance = lancer.s === 'cochonnet' ? 'c' : id; if (coch && lance !== 'c') C.push(corps('c', coch, true)); const b0 = corps(lance, [0, 0, 0], lance === 'c'); Object.assign(b0, depart(cercle, sens, lancer), { dort: false }); C.push(b0);
    const evts = [], traces = {}, init = new Map(C.map((b) => [b.id, [...b.p]])); let t = 0, n = 0; const noter = () => { for (const b of C) { const q = traces[b.id], bouge = !b.dort || (q && !q.fini); if (!bouge) continue; const o = q || (traces[b.id] = n ? { t: n - 1, l: init.get(b.id).map((x) => Math.round(x * 5000)), fini: false } : { t: n, l: [], fini: false }); o.l.push(Math.round(b.p[0] * 5000), Math.round(b.p[1] * 5000), Math.round(b.p[2] * 5000)); o.fini = b.dort; } n++; };
    noter(); let suivant = IMAGE; while (t < 14 && C.some((b) => !b.dort)) { pas(C, T, DT, t, evts); t += DT; if (t >= suivant - 1e-9) { suivant += IMAGE; noter(); } } for (const b of C) b.dort = true; noter();
    // deltas : dix fois moins de texte à envoyer
    const b = {}; for (const [k, o] of Object.entries(traces)) { const l = o.l, d = l.slice(0, 3); for (let i = 3; i < l.length; i++) d.push(l[i] - l[i - 3]); b[k] = { t: o.t, d }; }
    // positions exactes à l'instant de chaque choc : sans elles, le rejeu couperait le virage entre deux images et les boules ne se toucheraient pas tout à fait
    for (const x of evts) if (x.k && x.f > 0.3) for (const [id, ...p] of x.k) if (b[id]) (b[id].k = b[id].k || []).push([Math.round(x.t * 1e4) / 1e4, ...p.map((v) => Math.round(v * 1e4) / 1e4)]);
    const e = []; const dern = {}; for (const x of evts) { const k = x.e + (x.a ?? '') + (x.b ?? ''); if (dern[k] != null && x.t - dern[k] < 0.05 && x.e !== 'sortie') continue; dern[k] = x.t; e.push({ ...x, k: undefined, t: Math.round(x.t * 1000) / 1000, f: x.f && Math.round(x.f * 100) / 100, p: x.p?.map((v) => Math.round(v * 1000) / 1000), d: x.d?.map((v) => Math.round(v * 100) / 100) }); }
    const fin = {}; for (const c of C) fin[c.id] = { p: c.p.map((v) => Math.round(v * 1e6) / 1e6), mort: c.mort, d: hyp(c.p[0] - init.get(c.id)[0], c.p[2] - init.get(c.id)[2]) };
    // un vrai tir : la boule visée est chassée ; un carreau : la boule lancée prend sa place
    const choc = e.find((x) => x.e === 'choc' && (x.a === lance || x.b === lance) && x.a !== 'c' && x.b !== 'c'), autre = choc && (choc.a === lance ? choc.b : choc.a), sol = choc && e.some((x) => x.e === 'pose' && x.a === lance && x.t < choc.t), chasse = choc && (fin[autre].d > 0.45 || fin[autre].mort);
    return { duree: Math.round(t * 1000) / 1000, b, e, fin, coup: choc ? { sur: autre, t: choc.t, f: choc.f, fer: !sol, chasse: !!chasse, carreau: !!chasse && !fin[lance].mort && hyp(fin[lance].p[0] - init.get(autre)[0], fin[lance].p[2] - init.get(autre)[2]) < 0.45 } : null };
  }
  // position d'une boule à l'instant t d'un enregistrement (null : elle n'a pas bougé)
  const lus = new WeakMap(); function relire(trace) { if (lus.has(trace)) return lus.get(trace); const d = trace.d, x = new Float32Array(d.length); for (let i = 0; i < d.length; i++) x[i] = i < 3 ? d[i] : d[i] + x[i - 3] * 1; for (let i = 0; i < x.length; i++) x[i] /= 5000; lus.set(trace, x); return x; }
  function position(trace, t, out = [0, 0, 0]) { const x = relire(trace), n = x.length / 3, k = borne(t / IMAGE - trace.t, 0, n - 1), i = Math.min(n - 2, Math.floor(k)), f = n < 2 ? 0 : k - i; if (n < 2) { out[0] = x[0]; out[1] = x[1]; out[2] = x[2]; return out; }
    if (trace.k) { const t0 = (i + trace.t) * IMAGE, t1 = t0 + IMAGE; let a = null, b = null; for (const c of trace.k) { if (c[0] <= t0 || c[0] >= t1) continue; if (c[0] <= t) a = c; else if (!b) b = c; } if ((a || b) && t < t1) { const ta = a ? a[0] : t0, tb = b ? b[0] : t1, g = borne((t - ta) / Math.max(1e-6, tb - ta)); for (let c = 0; c < 3; c++) { const p = a ? a[c + 1] : x[i * 3 + c], q = b ? b[c + 1] : x[i * 3 + 3 + c]; out[c] = p + (q - p) * g; } return out; } }
    for (let c = 0; c < 3; c++) out[c] = x[i * 3 + c] * (1 - f) + x[i * 3 + 3 + c] * f; return out; }

  // ═══ Le rejeu ═══ même horloge pour le serveur et les écrans : l'élan du bras, la boule, un ralenti à l'instant du tir réussi, puis un temps pour regarder
  const RALENTI = { avant: 0.16, apres: 0.2, vitesse: 0.15 };
  function rejeu(r, elan = 0.2) {
    const c = r.coup && r.coup.f > 3 && (r.coup.chasse || r.coup.fer) ? r.coup.t : null, a = c == null ? Infinity : Math.max(0, c - RALENTI.avant), b = c == null ? Infinity : c + RALENTI.apres, L = c == null ? 0 : (b - a) / RALENTI.vitesse, plus = c == null ? 0 : L - (b - a);
    return { elan, choc: c, total: elan + r.duree + plus + 1.5, temps: (t) => { t -= elan; if (t <= a) return t; if (t < a + L) return a + (t - a) * RALENTI.vitesse; return t - plus; }, lent: (t) => t - elan > a && t - elan < a + L };
  }
  // Lancer d'essai (entraînement et espace de test) : cochonnet à 8 m, sur un terrain assez régulier. Même physique et même mesure que la partie, et le téléphone et l'écran trouvent le même résultat.
  const ESSAI = { cercle: [-5.7, 0], sens: 1, coch: [2.3, 0], graine: 129 }; let terrainEssai = null;
  function essai(l, id = 'x') {
    const T = terrainEssai || (terrainEssai = creerTerrain(ESSAI.graine)), [x, z] = ESSAI.coch, r = simuler(T, [], [x, T.hauteur(x, z) + RC, z], { s: STYLES[l.s] ? l.s : 'demi', v: borne(Number(l.v) || 5, 1, 14), cap: borne(Number(l.c) || 0, -0.5, 0.5), dl: 0, effet: 0 }, ESSAI.cercle, 1, id), p = r.fin[id].p, c = r.fin.c.p, dx = p[0] - c[0], dz = p[2] - c[2];
    return { r, p, coch: c, mort: r.fin[id].mort, d: ecart(p, c), centres: hyp(dx, p[1] - c[1], dz), portee: hyp(p[0] - ESSAI.cercle[0], p[2] - ESSAI.cercle[1]), sens: Math.abs(dx) < Math.abs(dz) ? (dz > 0 ? 'trop à droite' : 'trop à gauche') : dx < 0 ? 'trop court' : 'trop long' };
  }
  // les deux boules à départager : la meilleure de chacun des deux camps en tête
  function aMesurer(P, seuil) { const c = P.classement(); if (c.length < 2 || c[0].d > 1.3) return null; const o = c.find((x) => x.b.camp !== c[0].b.camp); if (!o || o.d - c[0].d > seuil) return null; return { a: { id: c[0].b.id, camp: c[0].b.camp, d: c[0].d }, b: { id: o.b.id, camp: o.b.camp, d: o.d } }; }

  // ═══ La partie ═══  camps : [{ joueurs: [id…] }]
  const DOTATIONS = { tete: 3, doublette: 3, triplette: 2 };
  // LA distance du jeu, la seule : de la surface de la boule à la surface du cochonnet = distance entre les centres − rayon de la boule − rayon du cochonnet. En mètres, sans arrondi.
  const ecart = (p, c) => Math.max(0, hyp(p[0] - c[0], p[1] - c[1], p[2] - c[2]) - R - RC), EGAL = 2e-6;
  function dotation(mode, camps) { if (DOTATIONS[mode]) return camps.map((c) => c.map(() => DOTATIONS[mode])); if (mode === 'equipes') { const n = 6; return camps.map((c) => c.map((_, i) => Math.floor(n / c.length) + (i < n % c.length ? 1 : 0))); } const k = camps.length <= 4 ? 3 : 2; return camps.map((c) => c.map(() => k)); }
  function creerPartie({ camps, mode = 'tete', but = 13, graine = 1 }) {
    const P = { mode, but, graine, camps: camps.map((j) => ({ joueurs: [...j], points: 0 })), mene: 0, limite: camps.length > 3 ? (but > 7 ? 6 : 3) : camps.length === 3 ? (but > 7 ? 9 : 5) : 0, boules: [], coch: null, cercle: [-5.7, 0], sens: 1, main: 0, tours: camps.map(() => 0), dernier: null, fini: null, dot: dotation(mode, camps), score: [] };
    P.terrain = creerTerrain(graine);
    P.campDe = (id) => P.camps.findIndex((c) => c.joueurs.includes(id));
    P.nouvelleMene = () => { if (P.mene) { const x = P.coch || P.dernierCoch, s = P.sens; P.cercle = [s * borne(Math.abs(x[0]) * Math.sign(x[0] * s), 3.4, 6.2), borne(x[2], -1.1, 1.1)]; P.sens = -s; } P.mene++; P.coch = null; P.dernier = null; P.boules = []; P.camps.forEach((c, i) => c.joueurs.forEach((j, k) => { for (let n = 0; n < P.dot[i][k]; n++) P.boules.push({ id: `${i}-${k}-${n}`, camp: i, j, p: null, mort: false }); })); P.tours = P.camps.map(() => (P.mene - 1)); };
    P.restantes = (i) => P.boules.filter((b) => b.camp === i && !b.jouee).length; P.reste = (id) => P.boules.filter((b) => b.j === id && !b.jouee).length;
    P.jouees = () => P.boules.filter((b) => b.p && !b.mort); P.classement = () => (P.coch ? P.jouees().map((b) => ({ b, d: ecart(b.p, P.coch) })).sort((a, b) => a.d - b.d) : []);
    P.tenant = () => { const c = P.classement(); return c.length ? c[0].b.camp : null; };
    // le camp qui doit jouer : celui qui n'a pas le point, tant qu'il lui reste des boules ; à plusieurs camps, le plus mal placé
    P.campSuivant = () => { const T = P.tenant(), l = P.camps.map((_, i) => i).filter((i) => P.restantes(i) > 0); if (!l.length) return null; if (T == null) { if (P.dernier == null) return P.restantes(P.main) ? P.main : l[0]; const o = l.map((i) => [(i - P.dernier + P.camps.length) % P.camps.length || P.camps.length, i]).sort((a, b) => a[0] - b[0]); return o[0][1]; } const autres = l.filter((i) => i !== T); if (!autres.length) return T; const cl = P.classement(), m = (i) => cl.find((x) => x.b.camp === i)?.d ?? Infinity; return autres.sort((a, b) => m(b) - m(a) || ((a - P.main + P.camps.length) % P.camps.length) - ((b - P.main + P.camps.length) % P.camps.length))[0]; };
    // dans une équipe, chacun à son tour ; un partenaire peut prendre la main
    P.joueurSuivant = (i, saute = null) => { const l = P.camps[i].joueurs; for (let k = 0; k < l.length; k++) { const j = l[(P.tours[i] + k) % l.length]; if (P.reste(j) > 0 && j !== saute) return j; } return l.find((j) => P.reste(j) > 0) || l[0]; };
    P.poserCochonnet = (x, z) => { P.coch = [x, P.terrain.hauteur(x, z) + RC, z]; P.dernierCoch = P.coch; };
    P.cochonnetValable = (p) => { const d = hyp(p[0] - P.cercle[0], p[2] - P.cercle[1]); return d >= MIN && d <= MAX && Math.abs(p[2]) <= LARGE - 0.5 && Math.abs(p[0]) <= LONG - 0.5; };
    P.cible = () => (P.coch ? [P.coch[0], P.coch[2]] : [P.cercle[0] + P.sens * 8, P.cercle[1] * 0.3]);
    P.boule = (j) => P.boules.find((b) => b.j === j && !b.jouee);
    // applique un lancer ; rend l'enregistrement complet et ce qui a changé
    P.lancer = (j, l) => {
      const i = P.campDe(j), avant = P.tenant(), coch = l.s === 'cochonnet', b = coch ? null : P.boule(j); if (!coch && !b) return null; const r = simuler(P.terrain, P.boules, P.coch, l, P.cercle, P.sens, b?.id);
      if (coch) { const f = r.fin.c; r.valable = !f.mort && P.cochonnetValable(f.p); P.coch = r.valable ? [...f.p] : null; P.dernierCoch = P.coch || P.dernierCoch; return r; }
      b.jouee = true; for (const x of P.boules) if (r.fin[x.id]) { x.p = r.fin[x.id].p; x.mort = r.fin[x.id].mort; } if (r.fin.c) { P.dernierCoch = P.coch; P.coch = r.fin.c.mort ? null : r.fin.c.p; r.cochSorti = !!r.fin.c.mort; }
      P.dernier = i; const l2 = P.camps[i].joueurs; P.tours[i] = l2.indexOf(j) + 1; r.avant = avant; r.apres = P.tenant(); return r;
    };
    P.meneFinie = () => !P.coch || P.camps.every((_, i) => !P.restantes(i));
    // points : autant que de boules mieux placées que la meilleure boule adverse. Cochonnet sorti : nul, sauf si un seul camp a encore des boules.
    P.compter = () => {
      let camp = null, pts = 0, boules = [], raison = 'mene'; if (!P.coch) { const l = P.camps.map((_, i) => i).filter((i) => P.restantes(i)); raison = 'cochonnet'; if (l.length === 1) { camp = l[0]; pts = P.restantes(camp); } }
      else { const c = P.classement(); if (c.length) { camp = c[0].b.camp; const autre = c.find((x) => x.b.camp !== camp); if (autre && Math.abs(autre.d - c[0].d) < EGAL) { camp = null; raison = 'egalite'; } else { const g = c.filter((x) => x.b.camp === camp && (!autre || x.d < autre.d)); pts = g.length; boules = g.map((x) => x.b.id); } } }
      if (camp != null) { P.camps[camp].points += pts; P.main = camp; if (P.camps[camp].points >= P.but) P.fini = camp; }
      // chacun pour soi à 4 ou plus : nombre de mènes limité, puis le meilleur total gagne (une mène de plus tant qu'il y a égalité en tête)
      // mènes limitées ; une égalité qui dure deux mènes de plus revient au dernier à avoir marqué
      if (P.fini == null && P.limite && P.mene >= P.limite) { const o = P.camps.map((c, i) => [c.points, i]).sort((a, b) => b[0] - a[0]); if (o[0][0] > o[1][0]) P.fini = o[0][1]; else if (P.mene >= P.limite + 2) { const ex = o.filter((x) => x[0] === o[0][0]).map((x) => x[1]), d = [...P.score, { camp }].reverse().find((s) => ex.includes(s.camp)); P.fini = d ? d.camp : ex[0]; } } P.score.push({ camp, pts }); return { camp, pts, boules, raison };
    };
    return P;
  }

  // ═══ Les joueurs de l'ordinateur ═══
  const NIVEAUX = { debutant: { v: 0.065, cap: 0.024, tir: 0.25, nom: 'Débutant' }, habitue: { v: 0.036, cap: 0.013, tir: 0.55, nom: 'Habitué' }, champion: { v: 0.012, cap: 0.0042, tir: 0.85, nom: 'Champion' } };
  const NOMS = ['Marius', 'Fanny', 'Honoré', 'Mireille', 'Ange', 'Magali', 'Titin', 'Rosette'];
  function jouerIa(P, j, niveau = 'habitue', r = Math.random) {
    const N = NIVEAUX[niveau] || NIVEAUX.habitue, i = P.campDe(j), base = { cercle: P.cercle, sens: P.sens }; if (!P.coch) { const D = 6.8 + r() * 2.4, cible = [P.cercle[0] + P.sens * D, P.cercle[1] * 0.4 + (r() - 0.5) * 0.7]; return { ...lancerDe({ s: 'cochonnet', v: ideal('cochonnet', D) * (1 + gauss(r) * 0.02) }, { ...base, cible }), cible: null }; }
    const c = P.classement(), best = c[0], D = hyp(P.coch[0] - P.cercle[0], P.coch[2] - P.cercle[1]), tire = best && best.b.camp !== i && best.d < 0.38 && P.restantes(i) > 1 && r() < N.tir;
    if (tire) { const s = r() < 0.5 ? 'fer' : r() < 0.5 ? 'devant' : 'direct', cible = [best.b.p[0], best.b.p[2]], v = ideal(s, hyp(cible[0] - P.cercle[0], cible[1] - P.cercle[1])); return { ...lancerDe({ s, v: v * (1 + gauss(r) * N.v * 0.45), d: gauss(r) * N.cap * 0.75 }, { ...base, cible }), cible: best.b.id }; }
    // il a déjà essayé ce terrain des centaines de fois : deux lancers d'essai dans sa tête corrigent la pente
    const s = D > 8.6 ? (r() < 0.6 ? 'demi' : 'portee') : r() < 0.55 ? 'demi' : r() < 0.6 ? 'rouler' : 'portee', but = [P.coch[0] - P.sens * 0.1, P.coch[2]]; let v = ideal(s, D - 0.1), d = 0; for (let k = 0; k < 2; k++) { const l = lancerDe({ s, v, d }, { ...base, cible: but }), f = simuler(P.terrain, [], null, l, P.cercle, P.sens, 'x').fin.x.p, ex = (but[0] - f[0]) * P.sens, ez = but[1] - f[2]; v *= 1 + borne(ex / D, -0.3, 0.3) * 0.55; d += Math.atan2(ez, D) * 0.9; }
    return { ...lancerDe({ s, v: v * (1 + gauss(r) * N.v), d: d + gauss(r) * N.cap }, { ...base, cible: but }), cible: null };
  }
  const EQUIPES = [{ nom: 'Les Cigales', couleur: '#e0992e' }, { nom: 'Les Mistrals', couleur: '#2f7fb8' }], COULEURS = ['#e0992e', '#2f7fb8', '#5c9440', '#c4513a', '#8a63b0', '#d9c23c', '#2f9e93', '#d9738f'];
  return { G, DT, IMAGE, R, RC, LONG, LARGE, PLANCHE, MIN, MAX, REF, STYLES, SOL, METAL, AIDES, COURBE, AIDE_MAX, EGAL, puissanceGeste, NIVEAUX, NOMS, EQUIPES, COULEURS, V0, V1, force, vitesse, borne, hasard, gauss, creerTerrain, corps, pas, depart, versCible, apercu, ideal, lancerDe, simuler, position, rejeu, ESSAI, essai, aMesurer, ecart, dotation, creerPartie, jouerIa };
});
