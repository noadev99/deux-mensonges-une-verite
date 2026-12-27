// 🎪 Le Funambule : physique de la bille sur sa plateforme, partagée par le serveur (qui arbitre) et par le téléphone (qui anticipe sa propre bille).
// Unités : mètres et secondes. Une bille b = { x, z, vx, vz, ix, iz, wx, wz } : position, vitesse, inclinaison du plateau (1 = à fond) et vitesse d'inclinaison.
((racine) => {
  const P = {
    R: 1.5, Rmin: 0.5, bille: 0.2,          // rayon du plateau au départ et à la fin, rayon de la bille
    A: 3.7, frein: 0.42,                    // accélération à pleine inclinaison, frottement de roulement
    ressort: 120, amorti: 15,               // le plateau suit le téléphone comme un ressort
    bord: 1.55, appui: 3.4,                 // vitesse qui saute le rebord, poussée qui le franchit
    angle: 0.26,                            // inclinaison affichée à fond (radians)
    retrecit: [42, 125],                    // le plateau rétrécit entre ces instants
  };
  const borne = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), doux = (k) => { k = borne(k); return k * k * (3 - 2 * k); };
  const ARMES = {
    boulet: { nom: 'Canon', emoji: '💣', v: 15, f: 1.5, recharge: 1.9 },
    dispersion: { nom: 'Dispersion', emoji: '🎇', v: 14, f: 0.62, recharge: 2.4, plombs: 5 },
    bombe: { nom: 'Bombe', emoji: '🧨', v: 10, f: 1.9, recharge: 2.8, souffle: 3.4 },
    vent: { nom: 'Canon à vent', emoji: '🌬️', v: 11, f: 1.75, recharge: 2.4 },
    missile: { nom: 'Missile', emoji: '🚀', v: 8.5, f: 1.45, recharge: 2.8 },
    super: { nom: 'Super canon', emoji: '⭐', v: 18, f: 2, recharge: 1.1 },
  };
  const EVTS = {
    tempete: { nom: 'Tempête !', emoji: '⛈️', aide: 'toutes les plateformes tremblent', d: 7 },
    vent: { nom: 'Rafales de vent !', emoji: '💨', aide: 'penche contre le vent', d: 7 },
    boulets: { nom: 'Pluie de boulets !', emoji: '☄️', aide: 'éloigne ta bille des cibles', d: 7 },
    gravite: { nom: 'Gravité folle !', emoji: '🪐', aide: 'doucement, tout va plus vite', d: 7 },
    pente: { nom: 'Plateformes penchées !', emoji: '📐', aide: 'compense la pente', d: 7 },
    super: { nom: 'Super canon !', emoji: '⭐', aide: 'tirez, tirez, tirez !', d: 8 },
  };
  const rayon = (t, essai) => (essai ? P.R : P.R + (P.Rmin * 1.35 - P.R) * doux((t - P.retrecit[0]) / (P.retrecit[1] - P.retrecit[0])) - P.Rmin * 0.35 * borne((t - 130) / 25));
  // un événement monte et redescend en douceur
  const force = (e, t) => borne((t - e.debut) / 0.8) * borne((e.fin - t) / 0.6);
  // ce que subit la plateforme i à l'instant t. M = { graine, niveau, essai, evts }
  function milieu(M, i, t) {
    const E = { R: rayon(t, M.essai), g: 1, bx: 0, bz: 0, vx: 0, vz: 0, bord: P.bord, appui: P.appui, remous: 0 };
    const T = Math.max(0, t), s = M.graine * 0.37 + i * 2.39, a = M.essai ? 0.05 : (0.07 + 0.33 * borne((T - 8) / 95)) * (1 + 0.18 * (M.niveau || 0)) * borne(T / 3);   // la plateforme bouge de plus en plus
    E.bx = a * (Math.sin(T * 0.83 + s) * 0.65 + Math.sin(T * 1.71 + s * 1.9) * 0.45); E.bz = a * (Math.cos(T * 0.71 + s * 1.3) * 0.65 + Math.sin(T * 1.49 + s * 2.7) * 0.45);
    if (!M.essai) { const f = 1 - 0.62 * borne((T - 40) / 90); E.bord *= f; E.appui *= 1 - 0.35 * borne((T - 40) / 90); }
    for (const e of M.evts || []) {
      if (t < e.debut || t > e.fin) continue; const f = force(e, t);
      if (e.type === 'tempete') { E.remous = f; E.bx += f * 0.5 * (Math.sin(t * 7.1 + s) + Math.sin(t * 4.3 + s * 2)) * 0.62; E.bz += f * 0.5 * (Math.cos(t * 6.3 + s * 1.4) + Math.sin(t * 5.1 + s)) * 0.62; }
      if (e.type === 'vent') { const b = f * (1.15 + 0.75 * Math.sin((t - e.debut) * 2.6)); E.vx += Math.sin(e.dir) * b; E.vz += Math.cos(e.dir) * b; }
      if (e.type === 'gravite') E.g = 1 + 0.95 * f;
      if (e.type === 'pente' && e.qui.includes(i)) { E.bx += Math.sin(e.dir + i) * 0.48 * f; E.bz += Math.cos(e.dir + i) * 0.48 * f; }
    }
    return E;
  }
  // un pas de calcul ; renvoie true si la bille quitte la plateforme
  function pas(b, cx, cz, E, dt) {
    const l = Math.hypot(cx, cz); if (l > 1) { cx /= l; cz /= l; }
    b.wx += ((cx + E.bx - b.ix) * P.ressort - b.wx * P.amorti) * dt; b.wz += ((cz + E.bz - b.iz) * P.ressort - b.wz * P.amorti) * dt; b.ix += b.wx * dt; b.iz += b.wz * dt;
    const ax = b.ix * P.A * E.g + E.vx, az = b.iz * P.A * E.g + E.vz, f = Math.exp(-P.frein * dt); b.vx = (b.vx + ax * dt) * f; b.vz = (b.vz + az * dt) * f; b.x += b.vx * dt; b.z += b.vz * dt;
    const r = Math.hypot(b.x, b.z), lim = Math.max(0.12, E.R - P.bille * 0.6); if (r <= lim) { b.libre = false; return false; }
    const nx = b.x / r, nz = b.z / r, v = b.vx * nx + b.vz * nz;
    if (!b.libre && v < E.bord && ax * nx + az * nz < E.appui) { b.x = nx * lim; b.z = nz * lim; if (v > 0) { b.vx -= nx * v * 1.3; b.vz -= nz * v * 1.3; } b.butee = v; return false; }   // le rebord la retient
    b.libre = true; return r > E.R + 0.08;
  }
  // choc en (qx, qz), venu de la direction (hx, hz) : la bille est chassée loin de l'impact et le plateau est secoué
  function choc(b, qx, qz, hx, hz, f, R = P.R) {
    let nx = b.x - qx, nz = b.z - qz; const d = Math.hypot(nx, nz); if (d < 0.05) { nx = hx; nz = hz; } else { nx /= d; nz /= d; }
    const k = f * (d < 0.4 ? 1.25 : 1) / (1 + (d / 1.5) ** 2); b.vx += nx * k * 0.75 + hx * f * 0.4; b.vz += nz * k * 0.75 + hz * f * 0.4; b.wx += ((qx / R) * 2.2 + hx * 1.2) * f; b.wz += ((qz / R) * 2.2 + hz * 1.2) * f;
  }
  const cercle = (n) => (n <= 1 ? 0 : Math.max(3.4, (n * 4.5) / 7.35));      // rayon de l'arène pour n plateformes
  const API = { P, ARMES, EVTS, borne, doux, rayon, milieu, pas, choc, cercle, force, ALLONGE: 1.4 };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else racine.FUNAMBULE = API;
})(typeof globalThis !== 'undefined' ? globalThis : window);
