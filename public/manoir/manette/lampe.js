// 🔦 La lampe : le téléphone pointe, le faisceau suit. Vaut téléphone à plat (le haut pointe) comme téléphone levé (le dos pointe).
// Vers la télé = vers le fond du manoir. On se recentre d'un appui, ou en faisant glisser le doigt sur le cadran.
import { creerCapteurs } from '../../golf/manette/capteurs.js';
const PI = Math.PI, tour = (a) => Math.atan2(Math.sin(a), Math.cos(a)), GAIN = 1.5;
const vers = (q, v) => { const [x, y, z, w] = q, [a, b, c] = v, tx = 2 * (y * c - z * b), ty = 2 * (z * a - x * c), tz = 2 * (x * b - y * a); return [a + w * tx + y * tz - z * ty, b + w * ty + z * tx - x * tz, c + w * tz + x * ty - y * tx]; };
// cap du téléphone, dans le sens des aiguilles d'une montre vu du dessus ; null s'il ne pointe nulle part (à plat, écran vers le sol)
export function capDe(q) { const h = vers(q, [0, 1, 0]), d = vers(q, [0, 0, -1]), x = h[0] + d[0], z = h[2] + d[2]; return Math.hypot(x, z) < 0.25 ? null : Math.atan2(x, -z); }
export function creerLampe({ surAngle }) {
  let cap = null, brut = 0, zero = 0, lisse = -PI / 2, envoye = 9; const L = { angle: null, capteurs: null };
  // brut suit les tours complets : le gain ne fait pas sauter le faisceau quand on passe derrière soi
  L.capteurs = creerCapteurs((q) => { const c = capDe(q); if (c == null) return; if (cap == null) { cap = c; zero = brut = 0; } const d = tour(c - cap); cap = c; brut += d; poser(tour(-PI / 2 + (brut - zero) * GAIN)); });
  function poser(a) { lisse = tour(lisse + tour(a - lisse) * 0.55); L.angle = lisse; if (Math.abs(tour(lisse - envoye)) > 0.02) { envoye = lisse; surAngle(lisse); } }
  L.centrer = () => { zero = brut; lisse = -PI / 2; envoye = 9; if (L.actif) poser(-PI / 2); };
  L.viser = (a) => { if (L.actif) zero = brut - tour(a + PI / 2) / GAIN; lisse = a; envoye = 9; poser(a); };   // au doigt : le capteur repart de là
  Object.defineProperty(L, 'actif', { get: () => L.capteurs.etat === 'ok' }); L.arreter = () => { L.capteurs.arreter(); cap = null; }; return L;
}
