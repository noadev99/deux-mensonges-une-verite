// 👁️ La vue à la première personne. À chaque image : le regard du téléphone est lu tel quel, les pas sont calculés ici même, et la caméra suit.
// Le serveur reste l'arbitre : ses réponses corrigent la position en douceur, sans jamais faire attendre ni sauter l'image.
import './plan.js';
import './regles.js';
import * as THREE from '../golf/vendor/three.js';
const P = globalThis.MANOIR_PLAN, M = globalThis.MANOIR, PI = Math.PI, borne = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));

// ─── Le corps ─── position prédite, et sa comparaison avec celle du serveur
export function creerCorps() {
  const o = { x: 0, z: 5, vx: 0, vz: 0, la: -PI / 2, bas: false, pret: false }; let passe = [], rx = 0, rz = 0;
  o.poser = (x, z) => { o.x = x; o.z = z; o.vx = o.vz = 0; passe = []; rx = rz = 0; o.pret = true; };
  // m : réponse du serveur (x, z, n : dernière commande reçue, d : depuis combien de temps) · envois : [numéro, instant d'envoi]
  o.corriger = (m, envois) => {
    if (!o.pret) { o.poser(m.x, m.z); return 0; } const e = m.n && envois.find((v) => v[0] === m.n); let a = o; if (e && passe.length) { const t = e[1] + m.d; let i = passe.length - 1; while (i > 0 && passe[i][0] > t) i--; const p = passe[i], q = passe[i + 1]; if (q && t > p[0]) { const k = (t - p[0]) / (q[0] - p[0]); a = { x: p[1] + (q[1] - p[1]) * k, z: p[2] + (q[2] - p[2]) * k }; } else a = { x: p[1], z: p[2] }; }
    const dx = m.x - a.x, dz = m.z - a.z, d = Math.hypot(dx, dz); if (d > 1.1) { o.poser(m.x, m.z); return d; } if (d > 0.025) { rx = dx; rz = dz; } else rx = rz = 0; return d;
  };
  o.avancer = (dt, t, cx, cz, { fantome, vitesse, clos, objets, bloque }) => {
    let l = null; if (bloque) o.vx = o.vz = 0; else if (fantome) M.flotter(o, cx, cz, dt, vitesse); else l = M.marcher(o, cx, cz, dt, clos, objets);
    const k = 1 - Math.exp(-dt * 5), ax = rx * k, az = rz * k; rx -= ax; rz -= az; o.x += ax; o.z += az; for (const p of passe) { p[1] += ax; p[2] += az; } passe.push([t, o.x, o.z]); if (passe.length > 90) passe.shift(); return l;
  };
  return o;
}

// ─── La caméra ───
export function creerOeil(camera, calme = false) {
  const O = { corps: creerCorps(), h: 1.58, sol: null, pas: 0, va: 0, choc: 0, recul: 0, la: -PI / 2, lv: 0, tH: 1, tV: 1, demi: PI }, av = new THREE.Vector3(), dr = new THREE.Vector3(), ht = new THREE.Vector3(); O.avant = av; O.droite = dr; O.haut = ht;
  O.frapper = (f = 1) => { O.choc = Math.max(O.choc, f); };
  O.cadrer = () => { const a = camera.aspect, v = a < 1 ? Math.min(86, (2 * Math.atan(Math.tan((49 * PI) / 360) / a) * 180) / PI) : 58, r = v + O.recul * 5; if (Math.abs(camera.fov - r) > 0.01) { camera.fov = r; } O.tV = Math.tan((r * PI) / 360); O.tH = O.tV * a; };
  O.maj = (dt, t, T, commandes, { fantome, vitesse, clos, objets, bloque, gele }) => {
    const g = commandes.regard.a(t), c = O.corps, j = commandes.joy, co = Math.cos(g.la), si = Math.sin(g.la), cx = -j.y * co - j.x * si, cz = -j.y * si + j.x * co; c.la = g.la; c.bas = commandes.bas && !fantome; commandes.envoi(bloque ? 0 : cx, bloque ? 0 : cz, g.la, g.lv, t); const ax = c.x, az = c.z, pousses = c.avancer(dt, t, cx, cz, { fantome, vitesse, clos, objets, bloque });
    const s = P.sol(c.x, c.z); if (O.sol == null || Math.abs(s - O.sol) > 1) O.sol = s; O.sol += (s - O.sol) * (1 - Math.exp(-dt * 16)); const d = Math.hypot(c.x - ax, c.z - az); O.va += (borne(d / Math.max(dt, 1e-3) / 2.35) - O.va) * (1 - Math.exp(-dt * 9)); O.pas += (d / 0.66) * PI;
    O.h += ((fantome ? (commandes.bas ? 0.8 : 1.6) : commandes.bas ? M.REGLES.yeuxBas : M.REGLES.yeux) - O.h) * (1 - Math.exp(-dt * 10)); O.choc = Math.max(0, O.choc - dt * 1.9); O.recul += ((O.choc > 0.5 ? 1 : 0) - O.recul) * (1 - Math.exp(-dt * 8)); O.cadrer(); O.la = g.la; O.lv = g.lv;
    // vie de la caméra : respiration et pas, à peine ; un seul vrai sursaut, quand le fantôme touche
    const w = calme ? 0 : 1, resp = gele ? 0 : w * Math.sin(T * 1.45), q = O.choc * O.choc * w, pas = fantome ? 0 : w * O.va; camera.position.set(c.x + Math.cos(g.la + PI / 2) * Math.sin(O.pas) * 0.009 * pas, O.sol + O.h + resp * 0.006 - Math.abs(Math.cos(O.pas)) * 0.016 * pas + (fantome ? w * 0.05 * Math.sin(T * 1.1) : 0), c.z + Math.sin(g.la + PI / 2) * Math.sin(O.pas) * 0.009 * pas);
    camera.rotation.order = 'YXZ'; camera.rotation.set(g.lv + resp * 0.0016 + q * 0.05 * Math.sin(T * 41), -g.la - PI / 2 + q * 0.04 * Math.sin(T * 33), q * 0.05 * Math.sin(T * 27)); camera.updateMatrixWorld(); av.setFromMatrixColumn(camera.matrixWorld, 2).negate(); dr.setFromMatrixColumn(camera.matrixWorld, 0); ht.setFromMatrixColumn(camera.matrixWorld, 1);
    O.demi = ouverture(g.lv, O.tH, O.tV); return pousses;
  };
  return O;
}
// demi-ouverture horizontale du regard, pour savoir quelles pièces dessiner : en levant ou en baissant les yeux, on en voit plus sur les côtés
export function ouverture(lv, tH, tV) { if (Math.abs(lv) + Math.atan(tV) > 1.45) return PI; let m = 0; for (const s of [-1, 1]) { const f = Math.cos(lv) - s * tV * Math.sin(lv); m = Math.max(m, Math.atan2(tH, f)); } return Math.min(PI, m + 0.05); }
