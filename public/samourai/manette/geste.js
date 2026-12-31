// ⚔️ Détection des coups de sabre. Calcul pur (aucun accès au navigateur) : testé avec des mouvements simulés.
//
// Le haut du téléphone est la pointe du katana. On suit la VITESSE DE LA POINTE, pas une secousse :
//   vers le bas ou l'avant → « haut » (coup vertical, de haut en bas) · vers la gauche → « gauche » · vers la droite → « droite »
// • tourner le poignet sur lui-même ou lever le sabre ne déclenche rien
// • il faut à la fois de la vitesse (seuil réglable) et un vrai angle parcouru (22°) : une tape ou un tremblement ne suffisent pas
// • un mouvement modéré peut n'être que l'élan : on attend un instant de voir si la lame repart dans l'autre sens
// • juste après un coup, le retour du bras est ignoré, mais un vrai changement de direction passe : c'est la feinte
//
// LA GARDE (défense) : le téléphone est suivi en permanence, comme la raquette du tennis. Aucun coup à donner, seule sa position compte :
//   levé → « haut » · amené à gauche → « gauche » · amené à droite → « droite » · devant soi → aucune
// • pencher le téléphone ou le déplacer d'un bon coup : les deux marchent
// • entrer dans une zone demande un vrai mouvement, en sortir demande de revenir nettement : la garde ne clignote jamais
// • « devant soi » se recale tout doucement au repos, jamais pendant qu'on tient une garde
const RAD = Math.PI / 180, HAUT = [0, 1, 0];
// cote : part de la lame qui part sur le côté (0,34 ≈ 20° pour un sabre droit) · leve : degrés au-dessus de la position de repos · sortie : part à garder pour rester en zone
// main : déplacement de la main (m) qui suffit sans pencher · tenue : durée maximale (s) d'une garde prise ainsi · suivi : recalage du repos (s) · oubli : garde tenue sans bouger, on suppose que la personne s'est tournée (s)
export const GARDE = { cote: 0.34, leve: 27, sortie: 0.62, main: 0.1, tenue: 3, suivi: 4, oubli: 9 };
export const REGLAGES = { seuil: 260, min: 150, max: 420, angle: 22, net: 1.25, repos: 140, retour: 520, elan: 130 };
const scal = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], vect = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], norme = (a) => { const n = Math.hypot(...a) || 1; return [a[0] / n, a[1] / n, a[2] / n]; }, borne = (v, a = -1, b = 1) => Math.max(a, Math.min(b, v));
// vecteur du téléphone → monde (Y vers le haut)
export function tourner([x, y, z, w], v) { const t = vect([x, y, z], v).map((k) => k * 2), u = vect([x, y, z], t); return [v[0] + w * t[0] + u[0], v[1] + w * t[1] + u[1], v[2] + w * t[2] + u[2]]; }
const OPPOSE = { gauche: 'droite', droite: 'gauche' };

export function creerGeste({ surCoup = () => {}, surGarde = () => {}, surZone = () => {} } = {}) {
  const G = { seuil: REGLAGES.seuil, garde: false, x: 0, y: 0, vitesse: 0, avant: null, dernier: null, zone: null, zx: 0, zy: 0, defense: false };
  let calme = 0, bas = 0, lat = 0, pic = 0, debut = 0, attente = null, tCoup = -1e9;
  const vider = () => { bas = lat = pic = 0; debut = 0; };
  G.remise = () => { G.avant = null; G.garde = false; calme = 0; attente = null; tCoup = -1e9; G.dernier = null; vider(); };

  // ─── La garde ───
  let face = null, repos = 28, vm = [0, 0, 0], dep = [0, 0, 0], prise = null, tenu = 0;
  const changer = (z, t) => { if (z === G.zone) return; G.zone = z; tenu = 0; surZone({ dir: z, t }); };
  G.recentrer = () => { face = null; prise = null; vm = [0, 0, 0]; dep = [0, 0, 0]; };
  function garder(pointe, vise, pitch, v, dt, t, acc, q) {
    if (!face) { face = [...vise]; repos = borne(pitch, 5, 52); } const gau = vect(HAUT, face); let x = -scal(pointe, gau) / GARDE.cote, y = (pitch - repos) / GARDE.leve;
    // la main elle-même : l'accélération, sans la pesanteur, donne un déplacement sur une courte durée
    if (acc) { const a = tourner(q, acc); a[1] -= 9.81; const f = Math.exp(-dt / 0.35), f2 = Math.exp(-dt / 0.3); for (let i = 0; i < 3; i++) { vm[i] = borne((vm[i] + a[i] * dt) * f, -4, 4); dep[i] = borne((dep[i] + vm[i] * dt) * f2, -0.5, 0.5); } }
    const dx = -scal(dep, gau), dy = dep[1]; if (prise) { prise.t += dt; const recul = prise.z === 'haut' ? -dy : prise.z === 'gauche' ? dx : -dx; if ((prise.t > 0.3 && recul > GARDE.main * 0.7) || prise.t > GARDE.tenue) prise = null; }
    const penche = Math.abs(x) > 0.75 || y > 0.75; if (penche) prise = null; else if (G.defense && !prise && v < 200) { const m = Math.max(Math.abs(dx), dy); if (m > GARDE.main && m > 1.4 * Math.min(Math.abs(dx), Math.abs(dy))) prise = { z: dy > Math.abs(dx) ? 'haut' : dx < 0 ? 'gauche' : 'droite', t: 0 }; }
    if (prise) { if (prise.z === 'haut') y = Math.max(y, 1.05); else x = prise.z === 'gauche' ? Math.min(x, -1.05) : Math.max(x, 1.05); }
    const L = { haut: y, gauche: -x, droite: x }; let z = G.zone, m = Object.keys(L).reduce((a, b) => (L[b] > L[a] ? b : a));
    if (z && L[z] < GARDE.sortie) z = null; if (L[m] >= 1 && (!z || (m !== z && L[m] > L[z] * 1.15))) z = m; changer(z, t); G.zx = borne(x); G.zy = borne(y);
    // au repos, « devant soi » suit la personne ; une garde tenue très longtemps sans bouger est sans doute un nouveau « devant soi »
    tenu += dt; if (calme > 0.25) { const libre = !G.zone && Math.abs(x) < 0.9, perdu = G.zone && G.zone !== 'haut' && tenu > GARDE.oubli; if (libre || perdu) { const k = 1 - Math.exp(-dt / (perdu ? 0.5 : GARDE.suivi)); face = norme([face[0] + (vise[0] - face[0]) * k, 0, face[2] + (vise[2] - face[2]) * k]); if (libre && y < 0.6) repos = borne(repos + (pitch - repos) * k, 5, 52); } }
  }
  function lancer(dir, t, d0, force) { G.dernier = { dir, t, force }; tCoup = t; attente = null; vider(); surCoup({ dir, t, debut: d0, force }); }

  // q : orientation · w : rotation (rad/s, axes du téléphone) · dt en secondes · t : instant de la mesure (ms)
  // acc : accélération et pesanteur (m/s², axes du téléphone), facultative
  G.maj = (q, w, dt, t, acc = null) => {
    if (!q) return; const pointe = tourner(q, [0, 1, 0]), dos = tourner(q, [0, 0, -1]), om = tourner(q, w);
    // l'avant : la direction horizontale de la pointe, ou celle du dos du téléphone s'il est tenu bien droit
    const hp = Math.hypot(pointe[0], pointe[2]), k = borne((hp - 0.25) / 0.25, 0, 1), vise = norme([pointe[0] * k + dos[0] * (1 - k), 0, pointe[2] * k + dos[2] * (1 - k)]);
    if (!G.avant) G.avant = vise; const av = G.avant, gau = vect(HAUT, av);
    const vp = vect(om, pointe), plonge = norme(vect(gau, pointe)), D = scal(vp, plonge) / RAD, L = scal(vp, gau) / RAD, v = Math.hypot(D, L); G.vitesse = v;
    // position de la lame, pour que le samouraï suive le téléphone
    let pitch = Math.atan2(pointe[1], scal(pointe, av)) / RAD; if (pitch < -120) pitch += 360; G.x = borne(-scal(pointe, gau) / 0.75); G.y = borne((pitch - 52) / 62); G.pitch = pitch;
    calme = v < 45 ? calme + dt : 0;
    const bon = pitch > 8 && pitch < 115; if (calme > 0.25) { const a = Math.min(1, dt * (G.garde ? 1.6 : 9)); if (bon) G.avant = norme([av[0] + (vise[0] - av[0]) * a, 0, av[2] + (vise[2] - av[2]) * a]); }
    const garde = G.garde ? pitch > 0 && pitch < 130 : bon && calme > 0.3; if (garde !== G.garde && (garde || calme > 0.3)) { G.garde = garde; if (garde) { G.recentrer(); } surGarde(garde); }
    garder(pointe, vise, pitch, v, dt, t, acc, q);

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
