// 🔦 La lampe. En marchant, elle éclaire devant soi : rien à faire. À l'arrêt, tourner le téléphone balaie autour de soi, à partir de là où elle éclairait.
// Il n'y a donc jamais rien à recentrer, et tout marche aussi sans capteur.
import { creerCapteurs } from '../../golf/manette/capteurs.js';
const tour = (a) => Math.atan2(Math.sin(a), Math.cos(a)), GAIN = 1.5, SEUIL = 0.1;
const vers = (q, v) => { const [x, y, z, w] = q, [a, b, c] = v, tx = 2 * (y * c - z * b), ty = 2 * (z * a - x * c), tz = 2 * (x * b - y * a); return [a + w * tx + y * tz - z * ty, b + w * ty + z * tx - x * tz, c + w * tz + x * ty - y * tx]; };
// cap du téléphone, dans le sens des aiguilles d'une montre vu du dessus ; null s'il ne pointe nulle part (à plat, écran vers le sol)
export function capDe(q) { const h = vers(q, [0, 1, 0]), d = vers(q, [0, 0, -1]), x = h[0] + d[0], z = h[2] + d[2]; return Math.hypot(x, z) < 0.25 ? null : Math.atan2(x, -z); }
// marche() : le pouce est-il sur le joystick · ou() : où éclaire la lampe en ce moment · surAngle(a) : nouvelle direction, ou null pour « devant soi »
export function creerLampe({ marche, ou, surAngle }) {
  let cap = null, brut = 0, zero = 0, base = null, envoye = null; const L = {};
  // brut suit les tours complets : le gain ne fait pas sauter le faisceau quand on passe derrière soi
  L.bouger = (c) => {
    if (c == null) return; if (cap == null) cap = c; brut += tour(c - cap); cap = c;
    if (marche()) { zero = brut; base = null; if (envoye != null) { envoye = null; surAngle(null); } return; }
    const d = (brut - zero) * GAIN; if (base == null) { if (Math.abs(d) < SEUIL) return; base = tour(ou() - d); }   // petit tremblement de la main : la lampe ne bouge pas
    const a = tour(base + d); if (envoye == null || Math.abs(tour(a - envoye)) > 0.02) { envoye = a; surAngle(a); }
  };
  L.capteurs = creerCapteurs((q) => L.bouger(capDe(q)));
  L.arreter = () => { L.capteurs.arreter(); cap = base = envoye = null; zero = brut = 0; }; return L;
}
