// 🤠 Détection du dégainé. Calcul pur (aucun accès au navigateur) : testé avec des mouvements simulés.
//
// On ne regarde plus une secousse, mais l'ANGLE du bras :
// 1. bras le long du corps et immobile → la direction du bras est mémorisée (« pret ») : elle pend vers le sol,
//    donc c'est la direction de la gravité vue du téléphone, quelle que soit la façon de le tenir
// 2. le bras s'écarte nettement de cette position         → « leve » (avant le signal : faux départ)
// 3. il arrive à l'horizontale (90°, tolérance de 10°)    → « tir », à l'instant exact calculé entre deux mesures
// Une tape, un tremblement ou une secousse ne changent pas l'angle : ils ne déclenchent rien.
const RAD = Math.PI / 180;
export const ANGLE_TIR = 80, ANGLE_LEVE = 18, ANGLE_DEBUT = 10;
const borne = (v) => Math.max(-1, Math.min(1, v));
// « vers le bas » vu du téléphone, d'après son orientation q (monde : Y vers le haut)
export function versLeBas(q) { const [x, y, z, w] = q; return [-2 * (x * y + w * z), -(1 - 2 * (x * x + z * z)), -2 * (y * z - w * x)]; }

export function creerDegaine({ surEvenement = () => {} } = {}) {
  const D = { etat: 'libre', theta: 0, vitesse: 0, incline: 0, message: '' };
  let bas0 = null, calme = 0, tDebut = 0, tPrec = 0;
  const vers = (e) => { if (D.etat !== e) { D.etat = e; surEvenement('etat', { etat: e }); } };
  D.remise = () => { bas0 = null; calme = 0; D.theta = 0; vers('libre'); };

  // q : orientation · w : rotation (rad/s, axes du téléphone) · t : instant de la mesure (ms)
  D.maj = (q, w, dt, t) => {
    if (!q) return;
    const b = versLeBas(q);
    D.incline = Math.acos(borne(b[1])) / RAD;                       // 0 = le haut du téléphone pointe vers le sol
    const axe = bas0 || b, k = w[0] * axe[0] + w[1] * axe[1] + w[2] * axe[2];
    D.vitesse = Math.hypot(w[0] - k * axe[0], w[1] - k * axe[1], w[2] - k * axe[2]) / RAD;   // sans la rotation du poignet sur lui-même

    if (D.etat === 'libre') {
      const bon = D.incline < 50; D.message = bon ? '' : 'incline';
      calme = bon && D.vitesse < 28 ? calme + dt : 0;
      if (calme > 0.4) { bas0 = b; D.theta = 0; tPrec = t; tDebut = t; vers('pret'); }
      return;
    }
    const avant = D.theta, th = Math.acos(borne(b[0] * bas0[0] + b[1] * bas0[1] + b[2] * bas0[2])) / RAD; D.theta = th;
    const croise = (a) => tPrec + (t - tPrec) * borne((a - avant) / (th - avant || 1));       // instant du passage par l'angle a
    if (avant < ANGLE_DEBUT && th >= ANGLE_DEBUT) {
      tDebut = croise(ANGLE_DEBUT);
      // mesures manquantes (téléphone figé) : on remonte le geste à sa vitesse réelle, au lieu de l'étaler sur tout le trou et de le dater trop tôt
      if (t - tPrec > 50) tDebut = Math.max(tDebut, t - ((th - ANGLE_DEBUT) / Math.max(D.vitesse, 400)) * 1000);
    }
    if (D.etat === 'pret' && D.vitesse < 30) tDebut = t;             // tant que le bras est calme, même un peu écarté, le geste n'a pas commencé
    if (D.etat === 'pret') {
      if (D.incline > 62 && D.vitesse < 60 && th < ANGLE_LEVE) { D.remise(); tPrec = t; return; }   // il a glissé doucement hors position
      if (th < 14 && D.vitesse < 14) { bas0 = bas0.map((v, i) => v + (b[i] - v) * Math.min(1, dt * 0.4)); const n = Math.hypot(...bas0); bas0 = bas0.map((v) => v / n); }
      if (th >= ANGLE_LEVE) { vers('leve'); surEvenement('leve', { t: tDebut }); }
    }
    if (D.etat === 'leve') {
      if (th >= ANGLE_TIR) { const tir = Math.max(tDebut, avant < ANGLE_TIR ? croise(ANGLE_TIR) : t); vers('tire'); surEvenement('tir', { t: tir, depart: tDebut, angle: th }); }
      else if (th < ANGLE_DEBUT && D.vitesse < 60) vers('pret');
    }
    if (D.etat === 'tire' && th < 25 && D.vitesse < 60) D.remise();     // arme rangée : on reprendra la mesure au repos
    tPrec = t;
  };
  return D;
}
