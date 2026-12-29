// ⚔️ Détection des coups de sabre. Calcul pur (aucun accès au navigateur) : testé avec des mouvements simulés.
//
// Le haut du téléphone est la pointe du katana. On suit la VITESSE DE LA POINTE, pas une secousse :
//   vers le bas ou l'avant → « haut » (coup vertical, de haut en bas) · vers la gauche → « gauche » · vers la droite → « droite »
// • tourner le poignet sur lui-même ou lever le sabre ne déclenche rien
// • il faut à la fois de la vitesse (seuil réglable) et un vrai angle parcouru (22°) : une tape ou un tremblement ne suffisent pas
// • un mouvement modéré peut n'être que l'élan : on attend un instant de voir si la lame repart dans l'autre sens
// • juste après un coup, le retour du bras est ignoré, mais un vrai changement de direction passe : c'est la feinte
const RAD = Math.PI / 180, HAUT = [0, 1, 0];
export const REGLAGES = { seuil: 260, min: 150, max: 420, angle: 22, net: 1.25, repos: 140, retour: 520, elan: 130 };
const scal = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], vect = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], norme = (a) => { const n = Math.hypot(...a) || 1; return [a[0] / n, a[1] / n, a[2] / n]; }, borne = (v, a = -1, b = 1) => Math.max(a, Math.min(b, v));
// vecteur du téléphone → monde (Y vers le haut)
export function tourner([x, y, z, w], v) { const t = vect([x, y, z], v).map((k) => k * 2), u = vect([x, y, z], t); return [v[0] + w * t[0] + u[0], v[1] + w * t[1] + u[1], v[2] + w * t[2] + u[2]]; }
const OPPOSE = { gauche: 'droite', droite: 'gauche' };

export function creerGeste({ surCoup = () => {}, surGarde = () => {} } = {}) {
  const G = { seuil: REGLAGES.seuil, garde: false, x: 0, y: 0, vitesse: 0, avant: null, dernier: null };
  let calme = 0, bas = 0, lat = 0, pic = 0, debut = 0, attente = null, tCoup = -1e9;
  const vider = () => { bas = lat = pic = 0; debut = 0; };
  G.remise = () => { G.avant = null; G.garde = false; calme = 0; attente = null; tCoup = -1e9; G.dernier = null; vider(); };
  function lancer(dir, t, d0, force) { G.dernier = { dir, t, force }; tCoup = t; attente = null; vider(); surCoup({ dir, t, debut: d0, force }); }

  // q : orientation · w : rotation (rad/s, axes du téléphone) · dt en secondes · t : instant de la mesure (ms)
  G.maj = (q, w, dt, t) => {
    if (!q) return; const pointe = tourner(q, [0, 1, 0]), dos = tourner(q, [0, 0, -1]), om = tourner(q, w);
    // l'avant : la direction horizontale de la pointe, ou celle du dos du téléphone s'il est tenu bien droit
    const hp = Math.hypot(pointe[0], pointe[2]), k = borne((hp - 0.25) / 0.25, 0, 1), vise = norme([pointe[0] * k + dos[0] * (1 - k), 0, pointe[2] * k + dos[2] * (1 - k)]);
    if (!G.avant) G.avant = vise; const av = G.avant, gau = vect(HAUT, av);
    const vp = vect(om, pointe), plonge = norme(vect(gau, pointe)), D = scal(vp, plonge) / RAD, L = scal(vp, gau) / RAD, v = Math.hypot(D, L); G.vitesse = v;
    // position de la lame, pour que le samouraï suive le téléphone
    let pitch = Math.atan2(pointe[1], scal(pointe, av)) / RAD; if (pitch < -120) pitch += 360; G.x = borne(-scal(pointe, gau) / 0.75); G.y = borne((pitch - 52) / 62); G.pitch = pitch;
    calme = v < 45 ? calme + dt : 0;
    const bon = pitch > 8 && pitch < 115; if (calme > 0.25) { const a = Math.min(1, dt * (G.garde ? 1.6 : 9)); if (bon) G.avant = norme([av[0] + (vise[0] - av[0]) * a, 0, av[2] + (vise[2] - av[2]) * a]); }
    const garde = G.garde ? pitch > 0 && pitch < 130 : bon && calme > 0.3; if (garde !== G.garde && (garde || calme > 0.3)) { G.garde = garde; surGarde(garde); }

    if (v < G.seuil * 0.35) { if (attente && t > attente.fin) lancer(attente.dir, attente.t, attente.debut, attente.force); vider(); return; }
    if (!debut) debut = t; bas += D * dt; lat += L * dt; pic = Math.max(pic, v);
    const aL = Math.abs(lat), dir = aL > bas ? (lat > 0 ? 'gauche' : 'droite') : 'haut', fait = Math.max(aL, bas), autre = dir === 'haut' ? aL : Math.abs(bas);
    if (dir !== 'haut' && bas < 0 && -bas > aL) { if (-bas > 25) attente = null; if (D < 0) return; }        // on lève le sabre
    // le mouvement a changé de sens en route : on recompte à partir d'ici
    if ((D > 0) !== (bas > 0) && Math.abs(D) > G.seuil * 0.5 && Math.abs(D) > Math.abs(L)) { bas = D * dt; lat *= 0.3; debut = t; pic = v; } if ((L > 0) !== (lat > 0) && Math.abs(L) > G.seuil * 0.5 && Math.abs(L) > Math.abs(D)) { lat = L * dt; bas *= 0.3; debut = t; pic = v; }
    if (attente) { if (dir !== attente.dir && fait > 9 && v > attente.pic * 1.1) attente = null; else if (t > attente.fin || (dir === attente.dir && v > G.seuil * 1.6)) return lancer(attente.dir, attente.t, attente.debut, attente.force); }
    if (pic < G.seuil || fait < REGLAGES.angle || (fait < autre * REGLAGES.net && fait < 42)) return;
    const depuis = t - tCoup; if (depuis < REGLAGES.repos) return;
    if (depuis < REGLAGES.retour && G.dernier) { if (dir === G.dernier.dir) return; if ((dir === OPPOSE[G.dernier.dir] || (G.dernier.dir === 'haut' && bas < 0)) && (pic < G.seuil * 1.5 || fait < 36)) return; }
    const force = borne(pic / 900, 0, 1); if (pic >= G.seuil * 1.6) return lancer(dir, t, debut, force);
    if (!attente) attente = { dir, t, debut, force, pic, fin: t + REGLAGES.elan };
  };
  return G;
}
