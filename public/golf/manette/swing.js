// ⛳ Détection du swing. Calcul pur (aucun accès au navigateur) : testé avec des mouvements simulés.
//
// Le téléphone prolonge les bras : son grand axe (Y) est le manche du club, le haut pointe vers le sol.
// 1. pouce posé + téléphone immobile → la position de départ est mémorisée (« prêt »)
// 2. élan : le manche s'écarte de la verticale        → angle positif
// 3. descente : l'angle revient vers zéro, vite       → la frappe a lieu au passage à zéro
// Puissance = hauteur du club au moment où la frappe part (celle que montre la barre) ; direction = torsion du poignet ; hauteur = inclinaison du manche.
const RAD = Math.PI / 180;
const mulQ = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
const conj = (q) => [-q[0], -q[1], -q[2], q[3]];
const tourne = (q, v) => { const t = mulQ(mulQ(q, [v[0], v[1], v[2], 0]), conj(q)); return [t[0], t[1], t[2]]; };
const axeQ = (x, y, z, a) => { const l = Math.hypot(x, y, z) || 1, s = Math.sin(a / 2) / l; return [x * s, y * s, z * s, Math.cos(a / 2)]; };
const unit = (q) => { const l = Math.hypot(...q); return q.map((v) => v / l); };
const croix = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

// ─── Orientation du téléphone : gyroscope (rapide) recalé par la gravité (stable) ───
// Repère du monde : Y vers le haut.
export function creerAttitude() {
  let q = null;
  return {
    get q() { return q; },
    remise() { q = null; },
    // w : rotation en rad/s (axes du téléphone) · haut : direction « vers le haut » (m/s², axes du téléphone)
    maj(w, haut, dt) {
      const n = haut ? Math.hypot(...haut) : 0;
      if (!q) {
        if (n < 5) return null;
        const u = haut.map((v) => v / n), c = croix(u, [0, 1, 0]), d = u[1];
        q = d < -0.9999 ? [1, 0, 0, 0] : unit([c[0], c[1], c[2], 1 + d]);
        return q;
      }
      const s = Math.hypot(...w);
      if (s > 1e-5) q = unit(mulQ(q, axeQ(w[0], w[1], w[2], s * dt)));
      // la gravité ne sert de repère que si le téléphone n'accélère pas
      if (n > 8.6 && n < 11 && s < 2.5) {
        const m = tourne(q, haut.map((v) => v / n)), c = croix(m, [0, 1, 0]), l = Math.hypot(...c);
        if (l > 1e-5) q = unit(mulQ(axeQ(c[0], c[1], c[2], Math.min(1, dt * 2.5) * Math.asin(Math.min(1, l))), q));
      }
      return q;
    },
  };
}

// ─── Barre de puissance ───
// Elle suit la hauteur du club, à la montée comme à la descente. Dès que le club part d'un coup vers la balle,
// elle se bloque sur la hauteur d'où la frappe est partie : taper plus fort n'ajoute rien.
export function creerJauge() {
  const J = { niveau: 0, bloque: false };
  let prec = 0, lis = 0, depart = 0, vif = 0;
  J.remise = () => { J.niveau = 0; J.bloque = false; prec = lis = depart = vif = 0; };
  J.maj = (th, dt, putter) => {
    dt = Math.max(dt, 1e-3);
    lis += ((prec - th) / dt - lis) * Math.min(1, dt / 0.03); prec = th;      // °/s vers la balle, lissé
    const seuil = Math.max(putter ? 24 : 70, depart * 1.5);                    // au-delà : c'est une frappe
    if (J.bloque) { if (lis > seuil * 0.4) return J; J.bloque = false; vif = 0; depart = Math.max(0, th); }   // geste retenu : la barre repart avec le club
    else if (lis > seuil) { J.bloque = true; J.niveau = depart; return J; }
    vif = lis > seuil * 0.3 ? vif + dt : 0;
    if (vif < 0.24 && vif > 0) { J.niveau = depart; return J; }                // début de frappe ou descente voulue ? on tranche vite
    depart = J.niveau = Math.max(0, th);
    return J;
  };
  return J;
}

// ─── Détecteur ───
// etat : 'libre' (pouce levé) → 'pose' (attend l'immobilité) → 'pret' → 'elan' → 'descente' → 'fini'
export function creerDetecteur({ pleine = 125, aide = 0.35, surEvenement = () => {} } = {}) {
  const D = { etat: 'libre', theta: 0, torsion: 0, pleine, aide, putter: false, vitesse: 0, jauge: creerJauge() };   // pleine : hauteur (en degrés) qui donne 100 %
  const J = D.jauge;
  let q0 = null, s0 = null, dos = null, calme = 0, max = 0, prec = null, tenu = false, lache = 0, tPose = 0;
  const dire = (type, d = {}) => surEvenement(type, d);
  const vers = (e) => { if (D.etat !== e) { D.etat = e; dire('etat', { etat: e }); } };

  D.tenir = (v) => {
    if (v === tenu) return;
    tenu = v; lache = 0;
    if (v) { calme = 0; tPose = 0; vers('pose'); }
    else if (D.etat === 'fini' || D.etat === 'pose' || D.etat === 'pret') { D.theta = 0; J.remise(); vers('libre'); }
  };
  D.puissance = () => Math.min(1.1, J.niveau / D.pleine);
  const annuler = (raison) => { dire('annule', { raison }); calme = 0; dos = null; max = 0; D.theta = 0; J.remise(); vers(tenu ? 'pose' : 'libre'); };

  // q : orientation · w : rotation (rad/s, axes du téléphone) · dt en secondes
  D.maj = (q, w, dt) => {
    if (!q) return;
    const s = tourne(q, [0, 1, 0]);                         // direction du manche dans le monde
    const vit = Math.hypot(w[0], w[2]) / RAD;               // °/s, sans la rotation du manche sur lui-même
    D.vitesse = vit; D.verticale = Math.acos(Math.max(-1, Math.min(1, -s[1]))) / RAD;   // 0 = pointe vers le sol
    if (!tenu && (D.etat === 'elan' || D.etat === 'descente')) { lache += dt; if (lache > 0.3) return annuler('pouce'); }

    if (D.etat === 'pose') {
      tPose += dt;
      const total = Math.hypot(...w) / RAD;
      calme = total < 22 ? calme + dt : 0;
      if (D.verticale > 72) { calme = 0; if (tPose > 1.2) { tPose = 0; dire('incline', {}); } return; }
      if (calme > 0.28) { q0 = q; s0 = s; dos = null; max = 0; D.theta = 0; J.remise(); prec = null; vers('pret'); }
      return;
    }
    if (D.etat !== 'pret' && D.etat !== 'elan' && D.etat !== 'descente' && D.etat !== 'fini') return;

    // écart horizontal du manche par rapport à la position de départ
    const h = [s[0] - s0[0], s[2] - s0[2]], l = Math.hypot(h[0], h[1]);
    if (D.etat === 'pret' && l > 0.05) dos = [h[0] / l, h[1] / l];
    if (D.etat === 'elan' && max < 45 && l > 0.1) {          // la direction de l'élan s'affine au début du geste
      const c = [dos[0] * 0.9 + (h[0] / l) * 0.1, dos[1] * 0.9 + (h[1] / l) * 0.1], k = Math.hypot(...c) || 1;
      if ((h[0] * dos[0] + h[1] * dos[1]) > 0) dos = [c[0] / k, c[1] / k];
    }
    if (!dos) return;
    const base = Math.atan2(s0[0] * dos[0] + s0[2] * dos[1], -s0[1]) / RAD;
    let th = Math.atan2(s[0] * dos[0] + s[2] * dos[1], -s[1]) / RAD - base;
    while (th - D.theta > 180) th -= 360;
    while (th - D.theta < -180) th += 360;
    const avant = D.theta; D.theta = th;

    if (D.etat === 'fini') return;
    J.maj(th, dt, D.putter);
    const seuil = D.putter ? 5 : 18;
    if (D.etat === 'pret') {
      if (th > seuil) { max = th; vers('elan'); }
      return;
    }
    max = Math.max(max, th);
    if (D.etat === 'elan') {
      if (J.bloque) vers('descente');
      else if (th < seuil * 0.5) return annuler('lent');      // club reposé doucement : pas de frappe
    } else if (!J.bloque && th > 0) vers('elan');
    if (D.etat === 'descente') {
      const r = mulQ(conj(q0), q), tor = 2 * Math.atan2(r[1], r[3]) / RAD, torsion = tor > 180 ? tor - 360 : tor < -180 ? tor + 360 : tor;
      if (th <= 0) {
        // frappe : on revient à l'instant exact du passage à zéro, entre deux mesures
        const k = prec && avant > 0 ? avant / (avant - th || 1) : 1;
        const face0 = prec ? prec.torsion + (torsion - prec.torsion) * k : torsion;
        const mort = Math.sign(face0) * Math.max(0, Math.abs(face0) - 4);         // petite tolérance
        const incl = D.verticale - Math.acos(Math.max(-1, Math.min(1, -s0[1]))) / RAD;
        D.torsion = face0;
        const coup = {
          power: Math.max(0.04, D.puissance()),
          face: Math.max(-14, Math.min(14, mort * D.aide)),
          loft: Math.max(-4, Math.min(4, incl * 0.25)), elan: J.niveau,
        };
        vers('fini'); dire('frappe', coup);
        return;
      }
      prec = { torsion };
    }
  };
  return D;
}

// ─── Tous les téléphones ne nomment pas les axes du gyroscope pareil (x,y,z ou z,x,y) ───
// La gravité tourne avec le téléphone : on garde la lecture qui prédit le mieux son mouvement.
export function creerAxes() {
  const err = { xyz: 0, zxy: 0 }; let debut = null, t = 0, prevu = null, bouge = 0;
  const lire = { xyz: (r) => [r.alpha, r.beta, r.gamma], zxy: (r) => [r.beta, r.gamma, r.alpha] };
  const A = {
    mode: 'xyz',
    lire: (r) => lire[A.mode](r).map((v) => (v || 0) * RAD),
    apprendre(r, g, dt) {
      if (!(dt > 0 && dt < 0.1)) { debut = null; return; }
      if (!debut) { debut = g.slice(); prevu = { xyz: g.slice(), zxy: g.slice() }; t = 0; bouge = 0; return; }
      for (const m of ['xyz', 'zxy']) {                      // dg/dt = −ω × g, suivi pendant un quart de seconde
        const w = lire[m](r).map((v) => (v || 0) * RAD), c = croix(w, prevu[m]);
        prevu[m] = prevu[m].map((v, i) => v - c[i] * dt);
        if (m === 'xyz') bouge += Math.hypot(...w) * dt;
      }
      t += dt;
      if (t < 0.25) return;
      const n = Math.hypot(...g), n0 = Math.hypot(...debut);
      if (bouge > 0.12 && n > 8.6 && n < 11 && n0 > 8.6 && n0 < 11) {
        for (const m of ['xyz', 'zxy']) err[m] = err[m] * 0.95 + Math.hypot(...g.map((v, i) => v - prevu[m][i]));
        const autre = A.mode === 'xyz' ? 'zxy' : 'xyz';
        if (err[autre] < err[A.mode] * 0.5 && err[A.mode] > 4) A.mode = autre;
      }
      debut = null;
    },
  };
  return A;
}
