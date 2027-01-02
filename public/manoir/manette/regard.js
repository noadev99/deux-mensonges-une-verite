// 👁️ Le regard : l'orientation réelle du téléphone devient celle de la caméra. Calcul pur, sans accès au navigateur : testé avec des mouvements simulés.
//
// Repère de la maison et du téléphone : Y vers le haut. q : orientation du téléphone (ses axes → le monde), déjà fusionnée gyroscope + gravité.
// À la calibration, on retient la pose q0 et la direction h0 vers laquelle la personne fait face. Ensuite, la rotation vraiment faite depuis, R = q · q0⁻¹,
// est appliquée telle quelle au regard : tourner sur soi fait tourner le regard, lever le téléphone fait lever les yeux, quelle que soit la façon de le tenir
// (droit, incliné, debout ou couché). Aucune accélération n'intervient, aucun lissage : la mesure est suivie à l'image même où elle arrive.
const tour = (a) => Math.atan2(Math.sin(a), Math.cos(a)), borne = (v, a, b) => Math.max(a, Math.min(b, v));
const mul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]], conj = (q) => [-q[0], -q[1], -q[2], q[3]];
export const tourner = (q, v) => { const t = mul(mul(q, [v[0], v[1], v[2], 0]), conj(q)); return [t[0], t[1], t[2]]; };
export const HAUT_MAX = 1.35;
// direction horizontale vers laquelle fait face la personne : à angle droit du bord horizontal de l'écran. Reste juste même téléphone posé à plat.
// ecran : angle de l'écran en degrés (0 debout, 90 ou 270 couché)
export function devant(q, ecran = 0) {
  const a = (ecran * Math.PI) / 180; let d = tourner(q, [Math.cos(a), -Math.sin(a), 0]); const e = tourner(q, [Math.sin(a), Math.cos(a), 0]), dos = tourner(q, [0, 0, -1]);
  // rotation de l'écran verrouillée et téléphone tenu de travers : c'est l'autre bord qui est horizontal ; le dos du téléphone dit de quel côté on regarde
  if (Math.abs(d[1]) > Math.abs(e[1]) + 0.3) { d = e; if (d[2] * dos[0] - d[0] * dos[2] < 0) d = [-d[0], -d[1], -d[2]]; }
  const l = Math.hypot(d[0], d[2]); return l < 0.2 ? null : [d[2] / l, 0, -d[0] / l];
}

// la : direction dans la maison (−π/2 : vers le fond ; augmente vers la droite) · lv : hauteur du regard · gain : 1 = le regard tourne exactement comme le téléphone
export function creerRegard({ la = -Math.PI / 2, gain = 1 } = {}) {
  const R = { la, lv: 0, gain, pret: false, vLa: 0, vLv: 0, quand: 0, q: null }; let q0 = null, h0 = null, ecran0 = 0, base = la, brut = 0, cap = null, lvp = 0, decalage = 0;
  // la pose actuelle devient « droit devant ». Le regard garde sa direction, l'horizon revient au milieu : rien ne saute de côté.
  R.calibrer = (ecran = ecran0, garder = false) => { if (!R.q) return false; const h = devant(R.q, ecran); if (!h) return false; q0 = conj(R.q); h0 = h; ecran0 = ecran; base = R.la; brut = 0; cap = Math.atan2(h[0], -h[2]); decalage = garder ? R.lv : 0; if (!garder) R.lv = 0; lvp = 0; R.pret = true; R.vLa = R.vLv = 0; return true; };
  // t : instant de la mesure (ms)
  R.mesurer = (q, t = 0, ecran = ecran0) => {
    R.q = q; if (!R.pret) return; if (ecran !== ecran0) { R.calibrer(ecran, true); return; }   // l'écran vient de basculer : on repart de là sans que le regard bouge
    const f = tourner(mul(q, q0), h0), plat = Math.hypot(f[0], f[2]), dt = Math.max(0.004, (t - R.quand) / 1000), a = R.la, b = R.lv;
    if (plat > 0.12) { const c = Math.atan2(f[0], -f[2]); brut += tour(c - cap); cap = c; }   // tours complets suivis : on peut pivoter sur soi autant qu'on veut
    lvp = Math.asin(borne(f[1], -1, 1)); R.la = base + brut * R.gain; R.lv = borne(lvp + decalage, -HAUT_MAX, HAUT_MAX); if (decalage && Math.abs(lvp) > 0.02) decalage *= Math.max(0, 1 - dt * 0.6);
    if (dt < 0.06) { R.vLa = (R.la - a) / dt; R.vLv = (R.lv - b) / dt; } else R.vLa = R.vLv = 0; R.quand = t;
  };
  // doigt sur l'écran : tourne en plus du téléphone ; la hauteur ne suit le doigt que sans capteurs
  R.glisser = (dx, dy, doigt) => { base += dx; R.la += dx; if (doigt) R.lv = borne(R.lv + dy, -HAUT_MAX, HAUT_MAX); };
  R.viser = (v) => { base += v - R.la; R.la = v; };
  // regard à l'instant de l'image : la mesure tombe entre deux images, on la prolonge de quelques millisecondes.
  // Un téléphone posé, parfaitement immobile, n'envoie plus rien : la prolongation s'efface, et l'on voit exactement la dernière mesure
  R.a = (t) => { const age = R.pret && R.quand ? Math.max(0, (t - R.quand) / 1000) : 0, d = Math.min(age, 0.018) * borne(2 - age / 0.06, 0, 1); return { la: R.la + borne(R.vLa, -14, 14) * d, lv: borne(R.lv + borne(R.vLv, -14, 14) * d, -HAUT_MAX, HAUT_MAX) }; };
  return R;
}
