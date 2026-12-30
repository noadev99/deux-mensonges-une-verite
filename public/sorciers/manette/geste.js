// 🪄 Les six gestes de la baguette. Calcul pur (aucun accès au navigateur) : testé avec des mouvements simulés.
//
// Le haut du téléphone est la pointe de la baguette. On suit deux choses, indépendamment de la façon de tenir le téléphone :
//   • la VITESSE DE LA POINTE (haut, bas, gauche, droite) → coup sec dans une direction, ou cercle quand la direction tourne sur elle-même
//   • la TORSION du poignet autour de la baguette → tornade
// Un geste n'est reconnu que s'il a assez de vitesse ET d'amplitude, et un coup sec part quand la pointe ralentit : le début d'un cercle n'est donc pas pris pour un coup.
// Le retour du bras est ignoré ; un vrai changement de direction passe : c'est la feinte.
import { tourner } from '../../samourai/manette/geste.js';
const RAD = Math.PI / 180, HAUT = [0, 1, 0];
export const REGLAGES = { seuil: 210, min: 120, max: 360, angle: 20, cercle: 280, torsion: 68, torsionV: 330, repos: 150, retour: 520, elan: 110, calme: 0.8 };
const scal = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], vect = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], norme = (a) => { const n = Math.hypot(...a) || 1; return [a[0] / n, a[1] / n, a[2] / n]; }, borne = (v, a = -1, b = 1) => Math.max(a, Math.min(b, v)), replier = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const OPPOSE = { feu: 'eclair', eclair: 'feu', glace: 'telekinesie', telekinesie: 'glace' };

export function creerGeste({ surSort = () => {}, surCalibre = () => {} } = {}) {
  const G = { seuil: REGLAGES.seuil, calibre: false, progres: 0, x: 0, y: 0, roulis: 0, vitesse: 0, agite: 0, dernier: null, bruit: 0 };
  let avant = null, neutre = 35, calme = 0, seg = null, attente = null, tSort = -1e9, fp = null, mesure = null;
  G.remise = () => { seg = attente = null; tSort = -1e9; G.dernier = null; };
  // position naturelle : on demande une seconde sans bouger, puis cette position devient le centre
  G.calibrer = () => { G.calibre = false; G.progres = 0; mesure = null; G.remise(); };
  function lancer(sort, t, s) { G.dernier = { sort, t, vitesse: s.pic, amplitude: s.ampl, duree: t - s.t0 }; tSort = t; attente = null; surSort({ sort, t, debut: s.t0, vitesse: Math.round(s.pic), amplitude: Math.round(s.ampl), duree: Math.round(t - s.t0), force: borne((s.pic - G.seuil) / 700 + 0.25, 0, 1) }); }
  // juge un mouvement ; fini : la pointe s'est arrêtée
  function juger(s, t, v, fini) {
    if (s.juge) return; const net = Math.hypot(s.l, s.h), tour = Math.abs(s.tour) / RAD, tors = Math.abs(s.b);
    if (tors >= REGLAGES.torsion && s.picB >= REGLAGES.torsionV * (G.seuil / REGLAGES.seuil) && tors > s.chemin * 1.35) { s.juge = true; s.ampl = tors; s.pic = s.picB; if (t - tSort > REGLAGES.repos) { if (G.dernier?.sort === 'tornade' && t - tSort < REGLAGES.retour) return; lancer('tornade', t, s); } return; }
    if (tour >= REGLAGES.cercle && s.chemin >= 55 && s.pic >= G.seuil * 0.42) { s.juge = true; s.ampl = s.chemin; if (G.dernier?.sort === 'bouclier' && t - tSort < 450) return; if (t - tSort > REGLAGES.repos) lancer('bouclier', t, s); return; }
    if (s.pic < G.seuil || net < REGLAGES.angle || net < s.chemin * 0.8 || tors > s.chemin * 1.35) return;
    if (!(tour < 24 ? v < s.pic * 0.62 || net > 80 : tour < 75 && fini)) return;
    const al = Math.abs(s.l), ah = Math.abs(s.h); if (Math.max(al, ah) < Math.min(al, ah) * 1.2 && net < 45) { if (fini) s.juge = true; return; }
    const sort = al > ah ? (s.l > 0 ? 'glace' : 'telekinesie') : s.h > 0 ? 'feu' : 'eclair', depuis = t - tSort; if (depuis < REGLAGES.repos && !fini) return; s.juge = true; s.ampl = net; if (depuis < REGLAGES.repos) return;
    // le bras qui revient à sa place n'est pas un sort, sauf s'il repart franchement
    if (depuis < REGLAGES.retour && G.dernier) { if (sort === G.dernier.sort) return; if (sort === OPPOSE[G.dernier.sort] && (s.pic < Math.max(G.seuil * 1.5, G.dernier.vitesse * 0.8) || net < 34)) return; }
    if (s.pic >= G.seuil * 1.7) return lancer(sort, t, s); attente = { sort, s, t, fin: t + REGLAGES.elan };       // mouvement modéré : ce n'est peut-être que l'élan
  }
  // q : orientation · w : rotation (rad/s, axes du téléphone) · dt en secondes · t : instant de la mesure (ms)
  G.maj = (q, w, dt, t) => {
    if (!q) return; const p = tourner(q, [0, 1, 0]), dos = tourner(q, [0, 0, -1]), om = tourner(q, w), hp = Math.hypot(p[0], p[2]), k = borne((hp - 0.25) / 0.25, 0, 1);
    const vise = norme([p[0] * k + dos[0] * (1 - k), 0, p[2] * k + dos[2] * (1 - k)]), n0 = norme([p[0], 0, p[2]]); if (!avant) avant = vise;
    // rotation = lacet autour de la verticale + torsion autour de la baguette + bascule haut-bas
    // (même quand la baguette passe à la verticale, « devant » reste devant)
    if (!fp) fp = hp > 0.12 ? n0 : vise; const sens = scal(n0, fp) < 0 ? -1 : 1; if (hp > 0.12) fp = n0.map((c) => c * sens); const f = fp, av = scal(p, f), pitch = Math.atan2(p[1], av) / RAD, cote = vect(HAUT, f), cos = (av < 0 ? -1 : 1) * Math.max(0.3, Math.abs(av)), tor = scal(om, f) / cos, lac = om[1] - tor * p[1], L = (lac * av) / RAD, H = -scal(om, cote) / RAD, B = tor / RAD, v = Math.hypot(L, H); G.vitesse = v; G.agite += (Math.min(1, (v + Math.abs(B) * 0.5) / 420) - G.agite) * Math.min(1, dt * 14);
    calme = v < 50 && Math.abs(B) < 80 ? calme + dt : 0;
    if (!G.calibre) { if (calme > 0) { mesure = mesure || { n: 0, p: 0, v: 0 }; mesure.n++; mesure.p += pitch; mesure.v += v; G.progres = Math.min(1, calme / REGLAGES.calme); if (calme >= REGLAGES.calme) { neutre = borne(mesure.p / mesure.n, -20, 70); G.bruit = mesure.v / mesure.n; avant = vise; G.calibre = true; G.remise(); surCalibre({ inclinaison: Math.round(neutre), tremblement: Math.round(G.bruit) }); } } else { G.progres = 0; mesure = null; } return; }
    if (calme > 0.3) { const a = Math.min(1, dt * 1.4); avant = norme([avant[0] + (vise[0] - avant[0]) * a, 0, avant[2] + (vise[2] - avant[2]) * a]); }        // le joueur se tourne peu à peu : on le suit
    G.x = borne(-scal(p, vect(HAUT, avant)) / 0.75); G.y = borne((pitch - neutre) / 50); const droite = tourner(q, [1, 0, 0]); G.roulis = Math.atan2(-droite[1], Math.max(0.05, hp)) / RAD;

    const bas = Math.max(50, G.seuil * 0.33, G.bruit * 3), bouge = v > bas || Math.abs(B) > 170;
    if (attente) { if (t >= attente.fin) { const a = attente; lancer(a.sort, a.t, a.s); } else if (seg && seg.t0 > attente.t && v > attente.s.pic * 1.15) attente = null; }
    if (!bouge) { if (seg) { juger(seg, t, v, true); seg = null; } return; }
    const ang = Math.atan2(H, L);
    if (seg && v > bas && seg.ang != null) { const d = replier(ang - seg.ang); if (Math.abs(d) > 1.75) { juger(seg, t, 0, true); seg = null; } else seg.tour += d; }     // demi-tour franc : un autre mouvement commence
    if (!seg) seg = { t0: t, l: 0, h: 0, chemin: 0, tour: 0, b: 0, pic: 0, picB: 0, ang: null, juge: false };
    if (v > bas) seg.ang = ang; seg.l += L * dt; seg.h += H * dt; seg.chemin += v * dt; seg.b += B * dt; seg.pic = Math.max(seg.pic, v); seg.picB = Math.max(seg.picB, Math.abs(B));
    if (seg.juge && v < seg.pic * 0.35) { seg = null; return; } juger(seg, t, v, v < seg.pic * 0.3);
  };
  return G;
}
