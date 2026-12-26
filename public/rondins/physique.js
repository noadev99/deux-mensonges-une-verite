// 🪵 Physique de « Gare aux rondins » : un seul calcul, le même sur le serveur (qui a toujours raison) et sur les téléphones
// (qui s'en servent pour réagir sans attendre). Unités : mètres et secondes. x = droite, z = vers la caméra, y = hauteur.
// t = temps de la manche : négatif pendant le compte à rebours.
((racine) => {
  const DT = 1 / 60;
  const P = {
    rayon: 0.34, haut: 1.5,                     // le personnage : une capsule
    vitesse: 5.6, g: 24, saut: 9,               // saut : 1,69 m de haut, 0,75 s
    tampon: 0.14, coyote: 0.1,                  // saut demandé juste avant de toucher le sol / juste après l'avoir quitté
    grace: 0.09, enfonce: 0.7, marge: 0.09, frole: 0.08,   // tolérance avant d'être vraiment touché : temps de contact (ou distance parcourue par le rondin), profondeur, et un peu plus en l'air
    attente: 0.06,                              // le serveur laisse ce temps en plus à un saut déjà parti du téléphone pour arriver
    retard: 0.18,                               // un saut parti du téléphone est compté à partir du moment où le joueur a appuyé
  };
  // Plateformes : 5 couronnes de même largeur. Les deux couronnes du bord peuvent tomber à t = chutes[0] puis chutes[1].
  // chutes : aucune plateforme ne perd ses bords pour l'instant ([]), la difficulté vient seulement de la vitesse des rondins.
  const ARENES = {
    essai: { forme: 'carre', R: 6.5, chutes: [] },
    radeau: { forme: 'carre', R: 6.5, chutes: [] },
    pierre: { forme: 'rond', R: 7, chutes: [] },
    bascule: { forme: 'carre', R: 6.5, chutes: [] },
    carrousel: { forme: 'rond', R: 7, chutes: [], pivot: true },
    finale: { forme: 'rond', R: 6.75, chutes: [] },
  };
  const borne = (v, a, b) => Math.max(a, Math.min(b, v));
  const taille = (a, t) => a.R * (a.chutes.length && t >= a.chutes[1] ? 0.6 : a.chutes.length && t >= a.chutes[0] ? 0.8 : 1);
  // distance jusqu'au bord : positive sur la plateforme, négative au-dessus du vide
  const marge = (a, x, z, t) => { const R = taille(a, t); return a.forme === 'rond' ? R - Math.hypot(x, z) : R - Math.max(Math.abs(x), Math.abs(z)); };
  // ─── Rondins : leur position ne dépend que du temps, tout le monde les voit donc au même endroit ───
  // { id, type, t0 (arrivée au bord), a (direction), v, r (rayon), y (hauteur du centre), L (demi-longueur), o (décalage latéral), D (distance du bord) }
  // vitesse du carrousel : il démarre doucement à t = 1,2 s, puis accélère jusqu'à 80 s
  const W0 = 1.1, W1 = 0.015, vAngle = (t) => { t = Math.max(0, t - 1.2); return W0 * Math.min(1, t) + W1 * Math.min(78, t); };
  const angle = (t) => { t = Math.max(0, t - 1.2); const m = Math.min(78, t); return W0 * (t < 1 ? (t * t) / 2 : t - 0.5) + W1 * ((m * m) / 2 + 78 * (t - m)); };
  function rondin(r, t, o = {}) {
    if (r.type === 'pivot') {                    // le grand rondin du carrousel tourne autour du poteau
      const a = r.a + angle(t); o.x = o.z = 0; o.y = r.y; o.ax = Math.cos(a); o.az = -Math.sin(a); o.L = r.L; o.s = 0; o.vx = o.vz = 0; o.w = vAngle(t); o.tour = angle(t) * 4; o.sur = t > 1.5; return o;
    }
    const dx = Math.cos(r.a), dz = Math.sin(r.a), s = -r.D + r.v * (t - r.t0), hors = Math.abs(s) - r.D;
    o.x = dx * s - dz * r.o; o.z = dz * s + dx * r.o; o.ax = -dz; o.az = dx; o.L = r.L; o.s = s; o.vx = dx * r.v; o.vz = dz * r.v; o.w = 0; o.sur = hors <= 0.35;
    o.y = r.y; if (hors > 0) o.y += s < 0 ? 0.13 * hors * hors : -11 * (hors / r.v) ** 2;   // il descend du ciel, roule, puis tombe dans le vide
    o.tour = s / r.r; return o;
  }
  const O = {};
  // profondeur de contact entre la capsule du personnage et le rondin (> 0 : ils se touchent)
  function contact(j, r, t) {
    const o = rondin(r, t, O); if (!o.sur) return -1;
    const px = j.x - o.x, pz = j.z - o.z, l = borne(px * o.ax + pz * o.az, -o.L, o.L), dh = Math.hypot(px - o.ax * l, pz - o.az * l);
    const a = j.y + P.rayon, b = j.y + P.haut - P.rayon, dv = o.y < a ? a - o.y : o.y > b ? o.y - b : 0;
    return r.r + P.rayon - P.marge - (j.etat === 1 ? P.frole : 0) - Math.hypot(dh, dv);
  }

  // ─── Personnage ───
  const creer = (x, z) => ({ x, y: 0, z, vx: 0, vy: 0, vz: 0, cap: 0, etat: 0, sol: 0, veut: -9, n: null });
  // etat : 0 au sol · 1 en l'air · 2 projeté par un rondin · 3 tombé du bord · 4 disparu
  // cmd : { x, y (joystick), n (nombre d'appuis sur « saut ») }
  function pas(j, cmd, a, t, dt = DT) {
    if (j.etat === 4) return;
    if (j.etat >= 2) { j.vy -= P.g * dt; j.x += j.vx * dt; j.y += j.vy * dt; j.z += j.vz * dt; if (j.y < -26) j.etat = 4; return; }
    if (j.n == null) j.n = cmd.n || 0;
    if ((cmd.n || 0) !== j.n) { if (cmd.n > j.n) { j.veut = t; j.appui = cmd.t != null && t - cmd.t > 0 && t - cmd.t < 1 ? Math.min(P.retard, t - cmd.t) : 0; } j.n = cmd.n || 0; }   // un compteur remis à zéro n'est pas un saut
    const libre = t >= 0; let cx = libre ? borne(cmd.x || 0, -1, 1) : 0, cz = libre ? borne(cmd.y || 0, -1, 1) : 0; const n = Math.hypot(cx, cz); if (n > 1) { cx /= n; cz /= n; }
    const auSol = j.etat === 0;
    const v = P.vitesse, k = (n > 0.08 ? 8.5 : 6.5) * (auSol ? 1 : 0.5), e = 1 - Math.exp(-k * dt);
    j.vx += (cx * v - j.vx) * e; j.vz += (cz * v - j.vz) * e;
    if (n > 0.15) { let d = Math.atan2(cx, cz) - j.cap; d = Math.atan2(Math.sin(d), Math.cos(d)); j.cap += d * (1 - Math.exp(-14 * dt)); }
    if (libre && t - j.veut < P.tampon && (auSol || (t - j.sol < P.coyote && j.vy <= 0))) { const r = t - j.veut < DT / 2 ? j.appui || 0 : 0; j.vy = P.saut - P.g * r; j.y = Math.max(0, P.saut * r - (P.g * r * r) / 2); j.etat = 1; j.veut = -9; j.sol = -9; j.saut = t - r; }
    j.x += j.vx * dt; j.z += j.vz * dt;
    const m = marge(a, j.x, j.z, t);
    if (j.etat === 0) { j.sol = t; if (m < -0.12) { j.etat = 1; j.vy = 0; } }
    if (j.etat === 1) {
      j.vy -= P.g * dt; j.y += j.vy * dt;
      if (j.y <= 0) { if (m >= -0.12 && j.y > -0.45) { j.y = 0; j.vy = 0; j.etat = 0; j.sol = t; } else if (j.y < -0.5) { j.etat = 3; const l = Math.hypot(j.x, j.z) || 1; j.vx = j.vx * 0.5 + (j.x / l) * 1.6; j.vz = j.vz * 0.5 + (j.z / l) * 1.6; } }
    }
    if (a.pivot) { const l = Math.hypot(j.x, j.z), q = 0.55 + P.rayon; if (l < q) { const f = q / (l || 1); j.x = l ? j.x * f : q; j.z *= f; } }   // le poteau central
  }
  // ─── Touché ou pas ? Même règle sur le serveur et sur le téléphone ───
  // Chaque rondin a son propre contact : deux rondins en même temps ne s'annulent pas, et un rondin très rapide ne traverse personne.
  const delaiTouche = (j, r, t) => Math.min(P.grace, P.enfonce / Math.max(1, r.type === 'pivot' ? vAngle(t) * Math.hypot(j.x, j.z) : r.v));
  function juger(j, liste, t, attente = 0) {
    if (j.etat > 1) return null; let touche = null; const avant = j.contacts || {}, apres = {};
    for (const r of liste) {
      const c = contact(j, r, t); let k = avant[r.id]; if (c <= 0 && !k) continue;
      if (j.sauve === r.id && j.etat === 1 && t - j.sauveT < 0.6) { if (c > 0) apres[r.id] = k; continue; }         // sauvé de justesse : le saut est parti pendant la tolérance
      if (!k) k = { t, d: delaiTouche(j, r, t), sol: j.etat === 0, max: c, passe: false }; else if (c > k.max) k = { ...k, max: c };
      if (j.etat === 1 && j.saut > k.t - 0.03 && j.saut <= k.t + k.d + 0.001) { j.sauve = r.id; j.sauveT = t; if (c > 0) apres[r.id] = k; continue; }
      if (c <= 0 && !k.passe) { if (!k.sol || k.max < 0.3) continue; k = { ...k, passe: true }; }    // à peine frôlé : rien ; traversé de part en part : touché
      if (t - k.t >= k.d + attente) touche = r; else apres[r.id] = k;
    }
    j.contacts = apres; return touche;
  }
  // projeté : la vitesse est choisie pour retomber à coup sûr dans le vide
  function projeter(j, r, a, t) {
    const o = rondin(r, t, {}); let dx, dz, v = r.v;
    if (r.type === 'pivot') { const l = j.x * o.ax + j.z * o.az; dx = o.az; dz = -o.ax; if (l < 0) { dx = -dx; dz = -dz; } v = Math.abs(l) * o.w; const q = Math.hypot(j.x, j.z) || 1; dx += (j.x / q) * 0.7; dz += (j.z / q) * 0.7; const m = Math.hypot(dx, dz); dx /= m; dz /= m; } else { dx = o.vx / r.v; dz = o.vz / r.v; }
    let d = 0; while (d < 16 && marge(a, j.x + dx * d, j.z + dz * d, t) > -1) d += 0.25;
    const vy = 7.5 + d * 0.28, vol = (2 * vy) / P.g; v = Math.max(7, v * 1.15, d / vol); j.etat = 2; j.vx = dx * v; j.vz = dz * v; j.vy = vy; j.y = Math.max(0.05, j.y); j.cap = Math.atan2(-dx, -dz);
  }
  // deux personnages se bousculent ; en plein saut, on passe au-dessus des autres sans être arrêté
  // fp, fq : part du choc que chacun encaisse (un robot ne doit pas emporter un joueur)
  function bousculer(p, q, fp = 1, fq = 1) {
    if (p.etat > 1 || q.etat > 1 || p.y > 0.25 || q.y > 0.25) return 0;
    let dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz); const m = P.rayon * 2 + 0.12; if (d >= m) return 0; if (d < 0.01) { dx = 0.01; dz = 0; d = 0.01; } dx /= d; dz /= d;
    const c = Math.min(0.03, (m - d) / 2);   // on s'écarte en douceur, même en retombant sur quelqu'un
    p.x -= dx * c * fp; p.z -= dz * c * fp; q.x += dx * c * fq; q.z += dz * c * fq;
    const v = (p.vx - q.vx) * dx + (p.vz - q.vz) * dz; if (v <= 0) return 0; const i = v * 0.95; p.vx -= dx * i * fp; p.vz -= dz * i * fp; q.vx += dx * i * fq; q.vz += dz * i * fq; return v;
  }
  const API = { DT, P, ARENES, borne, taille, marge, rondin, contact, juger, creer, pas, projeter, bousculer, angle, vAngle };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else racine.RONDINS = API;
})(typeof globalThis !== 'undefined' ? globalThis : window);
